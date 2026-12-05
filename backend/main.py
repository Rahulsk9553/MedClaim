"""FastAPI backend for Medical Bill & Insurance Claim Audit (v2)."""
import json
import os
from contextlib import asynccontextmanager
from typing import Any, Dict, List, Optional

from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from audit_engine import run_authenticity_check, run_bill_audit
from db import get_connection, init_db, now_iso
from doc_utils import (
    FileValidationError,
    bytes_to_data_url,
    decode_qr_or_barcode,
    extract_pages_and_text,
    sha256_bytes,
    validate_upload,
)
from gemini_client import (
    GeminiNotConfiguredError,
    answer_assistant_question,
    extract_bill_and_policy,
    get_gemini_model,
    is_gemini_configured,
    verify_read_document,
)
from pdf_generator import (
    build_letter_from_audit,
    build_letter_from_document,
    generate_letter_pdf_bytes,
)

load_dotenv()


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="Medical Bill & Insurance Claim Audit API (v2)",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


# -------------------- Pydantic Schemas --------------------


class AuditRequest(BaseModel):
    document_id: Optional[int] = None
    hospital_name: str = ""
    bill_no: str = ""
    bill_date: str = ""
    patient_name: str = ""
    items: List[Dict[str, Any]] = Field(default_factory=list)
    policy: Dict[str, Any] = Field(default_factory=dict)
    rejection: Dict[str, Any] = Field(default_factory=dict)


class AssistantRequest(BaseModel):
    question: str
    language: str = "en-IN"
    page: str = "home"
    audit_id: Optional[int] = None
    audit_summary: Dict[str, Any] = Field(default_factory=dict)


class LetterGenerateRequest(BaseModel):
    audit_id: Optional[int] = None
    document_id: Optional[int] = None
    recipient_type: str = "insurer"


class LetterPdfRequest(BaseModel):
    letter_id: Optional[int] = None
    audit_id: Optional[int] = None
    document_id: Optional[int] = None
    recipient_type: str = "insurer"
    subject: str
    body: str


class RejectedPatchRequest(BaseModel):
    status: str = "Reviewed – genuine"
    audit_note: str = ""


class ReferencePriceItem(BaseModel):
    id: Optional[int] = None
    name: str
    category: str = "Medicine"
    price: float
    tax_rate: float = 0.0
    non_payable_demo: int = 0
    source: str = "DEMO"


class ReferencePricesUpdateRequest(BaseModel):
    items: List[ReferencePriceItem]


# -------------------- Endpoints --------------------


@app.get("/api/health")
def health() -> Dict[str, Any]:
    return {
        "status": "ok",
        "gemini_configured": is_gemini_configured(),
        "gemini_model": get_gemini_model(),
        "disclaimer": "Not legal or medical advice. Files are sent to Gemini for analysis.",
    }


@app.post("/api/verify")
async def verify_document(file: UploadFile = File(...)) -> Dict[str, Any]:
    """Authenticity check for a single bill/receipt/prescription/discharge page."""
    raw_bytes = await file.read()
    try:
        file_kind = validate_upload(file.filename, file.content_type, raw_bytes)
        pages, pdf_text, _ = extract_pages_and_text(raw_bytes, file_kind, max_pages=2)
    except FileValidationError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    file_hash = sha256_bytes(raw_bytes)
    first_page_bytes, first_page_mime = pages[0]
    qr_info = decode_qr_or_barcode(first_page_bytes)

    gemini_read: Optional[Dict[str, Any]] = None
    gemini_warning = ""
    try:
        gemini_read = verify_read_document(pages, pdf_text=pdf_text)
    except GeminiNotConfiguredError as exc:
        gemini_warning = str(exc)
    except Exception as exc:
        gemini_warning = f"Gemini visual inspection could not complete: {exc}"

    conn = get_connection()
    try:
        result = run_authenticity_check(
            file_hash=file_hash,
            qr_info=qr_info,
            gemini_read=gemini_read,
            pdf_text=pdf_text,
            conn=conn,
            gemini_warning=gemini_warning,
        )

        details = result["extracted_details"]
        verdict = result["verdict"]
        status = "flagged" if verdict == "Suspicious / likely fake" else "verified" if verdict == "Verified-consistent" else "needs_review"

        cur = conn.cursor()
        cur.execute(
            """
            INSERT INTO documents (
                hash, code_value, hospital, bill_no, bill_date, amount,
                verdict, reasons_json, checks_json, highlighted_regions_json,
                complaint_summary, extracted_details_json, status, audit_note, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                file_hash,
                qr_info.get("value") or "",
                details.get("hospital_name") or "",
                details.get("bill_no") or "",
                details.get("bill_date") or "",
                float(details.get("printed_total") or 0.0),
                verdict,
                json.dumps(result["reasons"], ensure_ascii=False),
                json.dumps(result["checks"], ensure_ascii=False),
                json.dumps(result["highlighted_regions"], ensure_ascii=False),
                result["complaint_summary"],
                json.dumps(details, ensure_ascii=False),
                status,
                "",
                now_iso(),
            ),
        )
        doc_id = cur.lastrowid
        conn.commit()
    finally:
        conn.close()

    result["document_id"] = doc_id
    result["status"] = status
    result["gemini_warning"] = gemini_warning
    # Ephemeral preview returned to browser only (never stored on server)
    result["preview_image"] = bytes_to_data_url(first_page_bytes, first_page_mime)
    return result


@app.post("/api/extract")
async def extract_documents(
    bill: UploadFile = File(...),
    policy: Optional[UploadFile] = File(None),
    rejection_letter: Optional[UploadFile] = File(None),
) -> Dict[str, Any]:
    """Extract bill items (with bounding boxes) and policy limits (with clauses) via Gemini."""
    if not is_gemini_configured():
        raise HTTPException(
            status_code=503,
            detail="GEMINI_API_KEY is not configured in backend/.env. Please add your Gemini API key to run extraction.",
        )

    bill_bytes = await bill.read()
    try:
        bill_kind = validate_upload(bill.filename, bill.content_type, bill_bytes)
        bill_pages, bill_text, _ = extract_pages_and_text(bill_bytes, bill_kind, max_pages=3)
    except FileValidationError as exc:
        raise HTTPException(status_code=400, detail=f"Bill file error: {exc}")

    policy_pages = None
    policy_text = ""
    if policy is not None:
        p_bytes = await policy.read()
        if p_bytes:
            try:
                p_kind = validate_upload(policy.filename, policy.content_type, p_bytes)
                policy_pages, policy_text, _ = extract_pages_and_text(p_bytes, p_kind, max_pages=3)
            except FileValidationError as exc:
                raise HTTPException(status_code=400, detail=f"Policy file error: {exc}")

    rej_pages = None
    rej_text = ""
    if rejection_letter is not None:
        r_bytes = await rejection_letter.read()
        if r_bytes:
            try:
                r_kind = validate_upload(rejection_letter.filename, rejection_letter.content_type, r_bytes)
                rej_pages, rej_text, _ = extract_pages_and_text(r_bytes, r_kind, max_pages=2)
            except FileValidationError as exc:
                raise HTTPException(status_code=400, detail=f"Rejection letter error: {exc}")

    try:
        extracted = extract_bill_and_policy(
            bill_pages=bill_pages,
            bill_pdf_text=bill_text,
            policy_pages=policy_pages,
            policy_pdf_text=policy_text,
            rejection_pages=rej_pages,
            rejection_pdf_text=rej_text,
        )
    except GeminiNotConfiguredError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Gemini extraction failed: {exc}")

    qr_info = decode_qr_or_barcode(bill_pages[0][0])

    return {
        "file_hash": sha256_bytes(bill_bytes),
        "qr_info": qr_info,
        "extracted": extracted,
        "bill_preview_images": [bytes_to_data_url(b, m) for b, m in bill_pages],
    }


@app.post("/api/audit")
def create_audit(req: AuditRequest) -> Dict[str, Any]:
    """Run deterministic Python audit checks and persist audit, items, and flags in SQLite."""
    conn = get_connection()
    try:
        result = run_bill_audit(req.model_dump(), conn)
        cur = conn.cursor()
        created_at = now_iso()
        cur.execute(
            """
            INSERT INTO audits (
                document_id, hospital_name, bill_no, bill_date, patient_name,
                policy_no, insurer_name, total_billed, total_tax, total_payable,
                total_non_payable, total_overcharge, total_claimable,
                total_claimed_so_far, total_remaining, patient_pays,
                hospital_price_level, policy_rules_json, rejection_info_json, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                req.document_id,
                result["hospital_name"],
                result["bill_no"],
                result["bill_date"],
                result["patient_name"],
                result["policy_no"],
                result["insurer_name"],
                result["total_billed"],
                result["total_tax"],
                result["total_payable"],
                result["total_non_payable"],
                result["total_overcharge"],
                result["total_claimable"],
                result["total_claimed_so_far"],
                result["total_remaining"],
                result["patient_pays"],
                result["hospital_price_level"],
                json.dumps(req.policy or {}, ensure_ascii=False),
                json.dumps(req.rejection or {}, ensure_ascii=False),
                created_at,
            ),
        )
        audit_id = cur.lastrowid

        saved_items: List[Dict[str, Any]] = []
        saved_flags: List[Dict[str, Any]] = []

        for item in result["items"]:
            item_flags = item.pop("_item_flags", [])
            cur.execute(
                """
                INSERT INTO bill_items (
                    audit_id, name, category, quantity, unit_price, billed_amount,
                    tax, reference_price, reference_source, overcharge,
                    policy_limit_applied, claimable, already_claimed, remaining_limit,
                    status_color, flag_reason, bbox_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    audit_id,
                    item["name"],
                    item["category"],
                    item["quantity"],
                    item["unit_price"],
                    item["billed_amount"],
                    item["tax"],
                    item["reference_price"],
                    item["reference_source"],
                    item["overcharge"],
                    item["policy_limit_applied"],
                    item["claimable"],
                    item["already_claimed"],
                    item["remaining_limit"],
                    item["status_color"],
                    item["flag_reason"],
                    json.dumps(item.get("bbox") or []),
                ),
            )
            item_id = cur.lastrowid
            item["id"] = item_id
            saved_items.append(item)

            for fl in item_flags:
                cur.execute(
                    """
                    INSERT INTO flags (
                        audit_id, item_id, severity, color, code, reason,
                        source, amount_impact, bbox_json
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        audit_id,
                        item_id,
                        fl["severity"],
                        fl["color"],
                        fl["code"],
                        fl["reason"],
                        fl["source"],
                        fl["amount_impact"],
                        json.dumps(fl.get("bbox") or []),
                    ),
                )
                saved_flags.append({**fl, "id": cur.lastrowid, "item_id": item_id})

        # Audit-level flags (e.g., deductible)
        for fl in result["flags"]:
            if fl.get("code") == "DEDUCTIBLE":
                cur.execute(
                    """
                    INSERT INTO flags (
                        audit_id, item_id, severity, color, code, reason,
                        source, amount_impact, bbox_json
                    ) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, '[]')
                    """,
                    (
                        audit_id,
                        fl["severity"],
                        fl["color"],
                        fl["code"],
                        fl["reason"],
                        fl["source"],
                        fl["amount_impact"],
                    ),
                )
                saved_flags.append({**fl, "id": cur.lastrowid, "item_id": None})

        conn.commit()
    finally:
        conn.close()

    result["id"] = audit_id
    result["created_at"] = created_at
    result["items"] = saved_items
    result["flags"] = saved_flags
    return result


@app.get("/api/audits")
def list_audits() -> Dict[str, Any]:
    conn = get_connection()
    try:
        rows = conn.execute(
            """
            SELECT id, document_id, hospital_name, bill_no, bill_date, patient_name,
                   policy_no, insurer_name, total_billed, total_tax, total_overcharge,
                   total_claimable, patient_pays, hospital_price_level, created_at
            FROM audits
            ORDER BY id DESC
            """
        ).fetchall()
        return {"audits": [dict(r) for r in rows]}
    finally:
        conn.close()


@app.get("/api/audits/{audit_id}")
def get_audit(audit_id: int) -> Dict[str, Any]:
    conn = get_connection()
    try:
        row = conn.execute("SELECT * FROM audits WHERE id = ?", (audit_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Audit not found.")
        audit = dict(row)
        items_rows = conn.execute(
            "SELECT * FROM bill_items WHERE audit_id = ? ORDER BY id ASC", (audit_id,)
        ).fetchall()
        flags_rows = conn.execute(
            "SELECT * FROM flags WHERE audit_id = ? ORDER BY id ASC", (audit_id,)
        ).fetchall()
        letters_rows = conn.execute(
            "SELECT * FROM letters WHERE audit_id = ? ORDER BY id DESC", (audit_id,)
        ).fetchall()

        items = []
        for r in items_rows:
            d = dict(r)
            try:
                d["bbox"] = json.loads(d.get("bbox_json") or "[]")
            except Exception:
                d["bbox"] = []
            items.append(d)

        flags = []
        for r in flags_rows:
            d = dict(r)
            try:
                d["bbox"] = json.loads(d.get("bbox_json") or "[]")
            except Exception:
                d["bbox"] = []
            flags.append(d)

        audit["policy"] = json.loads(audit.get("policy_rules_json") or "{}")
        audit["rejection"] = json.loads(audit.get("rejection_info_json") or "{}")
        audit["items"] = items
        audit["flags"] = flags
        audit["letters"] = [dict(r) for r in letters_rows]
        audit["hospital_price_note"] = (
            "Prices vary by hospital and the insurer may allow higher charges; "
            "this shows where the bill is above reference so you can ask for justification."
        )
        return audit
    finally:
        conn.close()


@app.delete("/api/audits/{audit_id}")
def delete_audit(audit_id: int) -> Dict[str, Any]:
    conn = get_connection()
    try:
        cur = conn.cursor()
        cur.execute("DELETE FROM audits WHERE id = ?", (audit_id,))
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Audit not found.")
        conn.commit()
        return {"deleted": True, "id": audit_id}
    finally:
        conn.close()


@app.post("/api/assistant")
def assistant_reply(req: AssistantRequest) -> Dict[str, Any]:
    """Answer user's voice/text question using Gemini grounded strictly in audit data."""
    if not req.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty.")

    summary = dict(req.audit_summary or {})
    if req.audit_id:
        conn = get_connection()
        try:
            row = conn.execute("SELECT * FROM audits WHERE id = ?", (req.audit_id,)).fetchone()
            if row:
                items = [
                    dict(r)
                    for r in conn.execute(
                        "SELECT name, category, quantity, billed_amount, tax, reference_price, overcharge, policy_limit_applied, claimable, already_claimed, remaining_limit, flag_reason FROM bill_items WHERE audit_id = ?",
                        (req.audit_id,),
                    ).fetchall()
                ]
                flags = [
                    dict(r)
                    for r in conn.execute(
                        "SELECT severity, color, code, reason, source, amount_impact FROM flags WHERE audit_id = ?",
                        (req.audit_id,),
                    ).fetchall()
                ]
                a = dict(row)
                summary = {
                    "hospital_name": a["hospital_name"],
                    "bill_no": a["bill_no"],
                    "bill_date": a["bill_date"],
                    "patient_name": a["patient_name"],
                    "policy_no": a["policy_no"],
                    "insurer_name": a["insurer_name"],
                    "total_billed": a["total_billed"],
                    "total_tax": a["total_tax"],
                    "total_payable": a["total_payable"],
                    "total_non_payable": a["total_non_payable"],
                    "total_overcharge": a["total_overcharge"],
                    "total_claimable": a["total_claimable"],
                    "total_claimed_so_far": a["total_claimed_so_far"],
                    "total_remaining": a["total_remaining"],
                    "patient_pays": a["patient_pays"],
                    "hospital_price_level": a["hospital_price_level"],
                    "policy_rules": json.loads(a.get("policy_rules_json") or "{}"),
                    "items": items,
                    "flags": flags,
                }
        finally:
            conn.close()

    try:
        reply = answer_assistant_question(
            question=req.question.strip(),
            language=req.language,
            page=req.page,
            audit_summary=summary,
        )
        return {"reply": reply, "language": req.language}
    except GeminiNotConfiguredError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Assistant request failed: {exc}")


@app.post("/api/letter")
def generate_letter(req: LetterGenerateRequest) -> Dict[str, Any]:
    """Generate an appeal / Ombudsman / complaint letter from audit or Fake Report facts."""
    conn = get_connection()
    try:
        if req.audit_id:
            row = conn.execute("SELECT * FROM audits WHERE id = ?", (req.audit_id,)).fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="Audit not found.")
            items = [
                dict(r)
                for r in conn.execute("SELECT * FROM bill_items WHERE audit_id = ?", (req.audit_id,)).fetchall()
            ]
            flags = [
                dict(r)
                for r in conn.execute("SELECT * FROM flags WHERE audit_id = ?", (req.audit_id,)).fetchall()
            ]
            draft = build_letter_from_audit(dict(row), items, flags, recipient_type=req.recipient_type)
        elif req.document_id:
            doc = conn.execute("SELECT * FROM documents WHERE id = ?", (req.document_id,)).fetchone()
            if not doc:
                raise HTTPException(status_code=404, detail="Document not found.")
            draft = build_letter_from_document(dict(doc), recipient_type=req.recipient_type)
        else:
            raise HTTPException(status_code=400, detail="Provide audit_id or document_id to generate a letter.")

        ts = now_iso()
        cur = conn.cursor()
        cur.execute(
            """
            INSERT INTO letters (audit_id, document_id, recipient_type, subject, body, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (req.audit_id, req.document_id, draft["recipient_type"], draft["subject"], draft["body"], ts, ts),
        )
        letter_id = cur.lastrowid
        conn.commit()
        return {
            "id": letter_id,
            "audit_id": req.audit_id,
            "document_id": req.document_id,
            **draft,
        }
    finally:
        conn.close()


@app.post("/api/letter/pdf")
def export_letter_pdf(req: LetterPdfRequest) -> Response:
    """Save edited letter (optional) and return formatted PDF bytes."""
    conn = get_connection()
    try:
        ts = now_iso()
        cur = conn.cursor()
        if req.letter_id:
            cur.execute(
                "UPDATE letters SET subject = ?, body = ?, recipient_type = ?, updated_at = ? WHERE id = ?",
                (req.subject, req.body, req.recipient_type, ts, req.letter_id),
            )
            conn.commit()
        elif req.audit_id or req.document_id:
            cur.execute(
                """
                INSERT INTO letters (audit_id, document_id, recipient_type, subject, body, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (req.audit_id, req.document_id, req.recipient_type, req.subject, req.body, ts, ts),
            )
            conn.commit()
    finally:
        conn.close()

    pdf_bytes = generate_letter_pdf_bytes(req.subject, req.body)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="appeal-complaint-letter.pdf"'},
    )


@app.get("/api/rejected")
def list_rejected() -> Dict[str, Any]:
    """List documents flagged as Suspicious / likely fake (plus reviewed items with audit note)."""
    conn = get_connection()
    try:
        rows = conn.execute(
            """
            SELECT * FROM documents
            WHERE verdict = 'Suspicious / likely fake' OR status = 'Reviewed – genuine'
            ORDER BY id DESC
            """
        ).fetchall()

        docs: List[Dict[str, Any]] = []
        fake_count = 0
        total_amount_attempted = 0.0
        for r in rows:
            d = dict(r)
            d["reasons"] = json.loads(d.get("reasons_json") or "[]")
            d["checks"] = json.loads(d.get("checks_json") or "[]")
            d["highlighted_regions"] = json.loads(d.get("highlighted_regions_json") or "[]")
            d["extracted_details"] = json.loads(d.get("extracted_details_json") or "{}")
            docs.append(d)
            if d["status"] != "Reviewed – genuine":
                fake_count += 1
                total_amount_attempted += float(d.get("amount") or 0.0)

        return {
            "documents": docs,
            "fake_count": fake_count,
            "total_amount_attempted": round(total_amount_attempted, 2),
        }
    finally:
        conn.close()


@app.patch("/api/rejected/{doc_id}")
def mark_rejected_reviewed(doc_id: int, req: RejectedPatchRequest) -> Dict[str, Any]:
    conn = get_connection()
    try:
        cur = conn.cursor()
        row = cur.execute("SELECT id FROM documents WHERE id = ?", (doc_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Rejected document not found.")
        cur.execute(
            "UPDATE documents SET status = ?, audit_note = ? WHERE id = ?",
            (req.status, req.audit_note, doc_id),
        )
        conn.commit()
        updated = cur.execute("SELECT * FROM documents WHERE id = ?", (doc_id,)).fetchone()
        d = dict(updated)
        d["reasons"] = json.loads(d.get("reasons_json") or "[]")
        d["checks"] = json.loads(d.get("checks_json") or "[]")
        return d
    finally:
        conn.close()


@app.delete("/api/rejected/{doc_id}")
def delete_rejected(doc_id: int) -> Dict[str, Any]:
    conn = get_connection()
    try:
        cur = conn.cursor()
        cur.execute("DELETE FROM documents WHERE id = ?", (doc_id,))
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Document not found.")
        conn.commit()
        return {"deleted": True, "id": doc_id}
    finally:
        conn.close()


@app.get("/api/reference-prices")
def get_reference_prices() -> Dict[str, Any]:
    conn = get_connection()
    try:
        rows = conn.execute(
            "SELECT id, name, category, price, tax_rate, non_payable_demo, source FROM reference_prices ORDER BY category, name"
        ).fetchall()
        return {
            "source_label": "DEMO",
            "items": [dict(r) for r in rows],
        }
    finally:
        conn.close()


@app.put("/api/reference-prices")
def update_reference_prices(req: ReferencePricesUpdateRequest) -> Dict[str, Any]:
    conn = get_connection()
    try:
        cur = conn.cursor()
        cur.execute("DELETE FROM reference_prices")
        for item in req.items:
            if not item.name.strip():
                continue
            cur.execute(
                """
                INSERT INTO reference_prices (name, category, price, tax_rate, non_payable_demo, source)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    item.name.strip(),
                    item.category.strip() or "Medicine",
                    float(item.price),
                    float(item.tax_rate),
                    int(item.non_payable_demo),
                    item.source.strip() or "DEMO",
                ),
            )
        conn.commit()
        rows = cur.execute(
            "SELECT id, name, category, price, tax_rate, non_payable_demo, source FROM reference_prices ORDER BY category, name"
        ).fetchall()
        return {"source_label": "DEMO", "items": [dict(r) for r in rows]}
    finally:
        conn.close()
