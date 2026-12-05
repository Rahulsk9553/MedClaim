"""Deterministic Python checks for authenticity verification and bill/policy auditing."""
import hashlib
import json
import re
import sqlite3
from typing import Any, Dict, List, Optional, Tuple

from doc_utils import parse_qr_payload

HOSPITAL_PRICE_NOTE = (
    "Prices vary by hospital and the insurer may allow higher charges; "
    "this shows where the bill is above reference so you can ask for justification."
)

HOW_TO_VERIFY_NOTE = (
    "Confirm the bill number, date, and total directly with the hospital billing desk or "
    "your insurer's TPA. This app is not connected to any hospital registry and has not contacted the hospital."
)


def _norm_str(val: Any) -> str:
    return re.sub(r"[^a-z0-9]", "", str(val or "").lower())


def _parse_num(val: Any) -> Optional[float]:
    if val is None or val == "":
        return None
    if isinstance(val, (int, float)):
        return float(val)
    cleaned = re.sub(r"[^0-9.\-]", "", str(val))
    if not cleaned:
        return None
    try:
        return float(cleaned)
    except ValueError:
        return None


def _verify_ean_checksum(digits: str) -> bool:
    if not digits.isdigit() or len(digits) not in (8, 12, 13):
        return False
    nums = [int(d) for d in digits]
    check = nums[-1]
    body = nums[:-1]
    if len(digits) in (8, 12):
        # Odd positions from left (0-indexed even) * 3
        total = sum(n * (3 if i % 2 == 0 else 1) for i, n in enumerate(body))
    else:
        # EAN-13: 0-indexed odd * 3
        total = sum(n * (3 if i % 2 == 1 else 1) for i, n in enumerate(body))
    calc = (10 - (total % 10)) % 10
    return calc == check


def compute_bill_qr_checksum(hospital_code: str, bill_no: str, bill_date: str, amount: str) -> str:
    """Known format checksum for sample/standard hospital QR payloads (4-char uppercase hex)."""
    raw = f"{hospital_code.strip()}|{bill_no.strip()}|{bill_date.strip()}|{amount.strip()}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:4].upper()


def _extract_fields_from_pdf_text(pdf_text: str) -> Dict[str, Any]:
    """Fallback field reader when PDF contains selectable text (no invention)."""
    if not pdf_text.strip():
        return {}
    out: Dict[str, Any] = {}
    m_hosp = re.search(r"(?im)^Hospital\s*:\s*(.+)$", pdf_text)
    if m_hosp:
        out["hospital_name"] = m_hosp.group(1).strip()
    m_bill = re.search(r"(?im)^Bill\s*(?:No|Number|#)\s*:\s*([A-Za-z0-9\-/]+)", pdf_text)
    if m_bill:
        out["bill_no"] = m_bill.group(1).strip()
    m_date = re.search(r"(?im)^Date\s*:\s*([0-9]{4}-[0-9]{2}-[0-9]{2}|[0-9]{2}[/-][0-9]{2}[/-][0-9]{4})", pdf_text)
    if m_date:
        out["bill_date"] = m_date.group(1).strip()
    m_pat = re.search(r"(?im)^Patient\s*:\s*(.+)$", pdf_text)
    if m_pat:
        out["patient_name"] = m_pat.group(1).strip()
    m_tot = re.search(r"(?im)(?:Grand\s*Total|Total\s*Bill|Printed\s*Total)\s*[:\-]?\s*(?:Rs\.?|INR|₹)?\s*([0-9,]+\.?[0-9]*)", pdf_text)
    if m_tot:
        out["printed_total"] = _parse_num(m_tot.group(1))
    m_sub = re.search(r"(?im)Subtotal\s*[:\-]?\s*(?:Rs\.?|INR|₹)?\s*([0-9,]+\.?[0-9]*)", pdf_text)
    if m_sub:
        out["subtotal"] = _parse_num(m_sub.group(1))
    m_tax = re.search(r"(?im)Tax\s*(?:Total)?\s*[:\-]?\s*(?:Rs\.?|INR|₹)?\s*([0-9,]+\.?[0-9]*)", pdf_text)
    if m_tax:
        out["tax_total"] = _parse_num(m_tax.group(1))
    return out


def run_authenticity_check(
    file_hash: str,
    qr_info: Dict[str, Any],
    gemini_read: Optional[Dict[str, Any]],
    pdf_text: str,
    conn: sqlite3.Connection,
    gemini_warning: str = "",
) -> Dict[str, Any]:
    """Run all 6 deterministic authenticity checks and return verdict + reasons + regions."""
    pdf_fields = _extract_fields_from_pdf_text(pdf_text)
    doc_fields: Dict[str, Any] = {}
    if gemini_read:
        doc_fields.update(gemini_read)
    for k, v in pdf_fields.items():
        if not doc_fields.get(k) and v is not None:
            doc_fields[k] = v

    code_found = bool(qr_info.get("found"))
    code_value = (qr_info.get("value") or "").strip()
    code_bbox = qr_info.get("bbox") or doc_fields.get("code_bbox") or []
    parsed_qr = parse_qr_payload(code_value) if code_found else {}

    hospital = (doc_fields.get("hospital_name") or parsed_qr.get("hosp") or parsed_qr.get("hospital") or "").strip()
    bill_no = (doc_fields.get("bill_no") or "").strip()
    bill_date = (doc_fields.get("bill_date") or "").strip()
    printed_total = _parse_num(doc_fields.get("printed_total"))
    subtotal = _parse_num(doc_fields.get("subtotal"))
    tax_total = _parse_num(doc_fields.get("tax_total"))
    code_printed_text = (doc_fields.get("code_printed_text") or "").strip()
    line_items = doc_fields.get("line_items") or []
    edit_observations = doc_fields.get("edit_observations") or []

    checks: List[Dict[str, Any]] = []
    highlighted_regions: List[Dict[str, Any]] = []

    # 1. Code present and readable
    if code_found and code_value:
        checks.append({
            "id": "code_present",
            "title": "Code present and readable",
            "status": "pass",
            "reason": f"Decoded {qr_info.get('format', 'QR')} code: {code_value[:120]}",
        })
        if code_bbox:
            highlighted_regions.append({
                "label": "Decoded QR/Barcode",
                "color": "green",
                "bbox": code_bbox,
            })
    else:
        checks.append({
            "id": "code_present",
            "title": "Code present and readable",
            "status": "fail",
            "reason": "No readable QR code or barcode was detected on the uploaded page. Original hospital bills usually carry a verifiable code.",
        })

    # 2. Code matches printed text
    mismatches: List[str] = []
    matched_fields: List[str] = []
    if not code_found:
        checks.append({
            "id": "code_matches_text",
            "title": "Code matches printed text",
            "status": "unknown",
            "reason": "Cannot compare code payload because no readable code was decoded.",
        })
    else:
        qr_bill = parsed_qr.get("bill") or parsed_qr.get("bill_no") or ""
        qr_amt = _parse_num(parsed_qr.get("amt") or parsed_qr.get("amount"))
        qr_date = parsed_qr.get("date") or ""

        if qr_bill and bill_no:
            if _norm_str(qr_bill) != _norm_str(bill_no):
                mismatches.append(f"QR bill number '{qr_bill}' does not match printed bill number '{bill_no}'")
            else:
                matched_fields.append(f"bill #{bill_no}")

        if qr_amt is not None and printed_total is not None:
            if abs(qr_amt - printed_total) > 1.0:
                mismatches.append(f"QR amount ₹{qr_amt:,.2f} does not match printed total ₹{printed_total:,.2f}")
            else:
                matched_fields.append(f"total ₹{printed_total:,.2f}")

        if qr_date and bill_date:
            if _norm_str(qr_date) != _norm_str(bill_date):
                mismatches.append(f"QR date '{qr_date}' does not match printed date '{bill_date}'")
            else:
                matched_fields.append(f"date {bill_date}")

        if not qr_bill and qr_amt is None and code_printed_text:
            if _norm_str(code_value) != _norm_str(code_printed_text):
                mismatches.append(f"Decoded value '{code_value}' differs from printed text '{code_printed_text}'")
            else:
                matched_fields.append("printed code string")

        if mismatches:
            checks.append({
                "id": "code_matches_text",
                "title": "Code matches printed text",
                "status": "fail",
                "reason": "; ".join(mismatches) + ".",
            })
            if code_bbox:
                highlighted_regions.append({
                    "label": "QR / Printed Text Mismatch",
                    "color": "red",
                    "bbox": code_bbox,
                })
        elif matched_fields:
            checks.append({
                "id": "code_matches_text",
                "title": "Code matches printed text",
                "status": "pass",
                "reason": "QR payload agrees with printed " + ", ".join(matched_fields) + ".",
            })
        else:
            checks.append({
                "id": "code_matches_text",
                "title": "Code matches printed text",
                "status": "unknown",
                "reason": "Needs review: printed fields or structured QR keys were insufficient to cross-check.",
            })

    # 3. Code format valid
    if not code_found:
        checks.append({
            "id": "code_format_valid",
            "title": "Code format valid",
            "status": "unknown",
            "reason": "No code available for format or checksum check (Needs review).",
        })
    elif parsed_qr.get("chk") or parsed_qr.get("checksum"):
        hosp_code = parsed_qr.get("hosp") or parsed_qr.get("hospital") or ""
        b_no = parsed_qr.get("bill") or parsed_qr.get("bill_no") or ""
        b_dt = parsed_qr.get("date") or ""
        b_amt = parsed_qr.get("amt") or parsed_qr.get("amount") or ""
        given_chk = (parsed_qr.get("chk") or parsed_qr.get("checksum") or "").strip().upper()
        expected_chk = compute_bill_qr_checksum(hosp_code, b_no, b_dt, str(b_amt))
        if given_chk == expected_chk:
            checks.append({
                "id": "code_format_valid",
                "title": "Code format valid",
                "status": "pass",
                "reason": f"Structured hospital QR checksum ({given_chk}) verified.",
            })
        else:
            checks.append({
                "id": "code_format_valid",
                "title": "Code format valid",
                "status": "fail",
                "reason": f"QR checksum '{given_chk}' failed format validation (expected '{expected_chk}').",
            })
            if code_bbox:
                highlighted_regions.append({
                    "label": "Invalid Code Checksum",
                    "color": "red",
                    "bbox": code_bbox,
                })
    elif code_value.isdigit() and len(code_value) in (8, 12, 13):
        if _verify_ean_checksum(code_value):
            checks.append({
                "id": "code_format_valid",
                "title": "Code format valid",
                "status": "pass",
                "reason": f"Numeric {len(code_value)}-digit barcode passed check-digit validation.",
            })
        else:
            checks.append({
                "id": "code_format_valid",
                "title": "Code format valid",
                "status": "fail",
                "reason": f"Numeric {len(code_value)}-digit barcode failed check-digit validation.",
            })
    else:
        checks.append({
            "id": "code_format_valid",
            "title": "Code format valid",
            "status": "unknown",
            "reason": "Needs review: proprietary code format has no known checksum rule.",
        })

    # 4. Duplicate document / code reuse in SQLite
    cur = conn.cursor()
    dup_hash = cur.execute(
        "SELECT id, bill_no, hospital, created_at FROM documents WHERE hash = ? ORDER BY id DESC LIMIT 1",
        (file_hash,),
    ).fetchone()
    dup_code = None
    if code_value:
        dup_code = cur.execute(
            "SELECT id, bill_no, hospital, amount, created_at FROM documents WHERE code_value = ? ORDER BY id DESC LIMIT 1",
            (code_value,),
        ).fetchone()

    if dup_hash:
        checks.append({
            "id": "duplicate_document",
            "title": "Duplicate document check",
            "status": "fail",
            "reason": f"Exact file SHA-256 hash matches previously uploaded Document #{dup_hash['id']} (Bill {dup_hash['bill_no'] or 'N/A'}).",
        })
    elif dup_code:
        checks.append({
            "id": "duplicate_document",
            "title": "Duplicate document check",
            "status": "fail",
            "reason": (
                f"QR/barcode value '{code_value[:48]}' was already used on earlier Document #{dup_code['id']} "
                f"(Bill {dup_code['bill_no'] or 'N/A'}, ₹{dup_code['amount'] or 0:,.2f}). Possible code reuse."
            ),
        })
        if code_bbox:
            highlighted_regions.append({
                "label": "Reused QR/Barcode",
                "color": "red",
                "bbox": code_bbox,
            })
    else:
        checks.append({
            "id": "duplicate_document",
            "title": "Duplicate document check",
            "status": "pass",
            "reason": "No earlier document in database shares this file hash or QR/barcode value.",
        })

    # 5. Math consistency
    math_issues: List[str] = []
    if line_items and printed_total is not None:
        items_sum = round(sum((_parse_num(it.get("amount")) or 0.0) for it in line_items), 2)
        items_tax = round(sum((_parse_num(it.get("tax")) or 0.0) for it in line_items), 2)
        eff_tax = tax_total if tax_total is not None else items_tax
        expected_total = round(items_sum + eff_tax, 2)
        # Allow either tax-exclusive items + tax OR tax-inclusive items == printed_total
        if abs(expected_total - printed_total) > 1.5 and abs(items_sum - printed_total) > 1.5:
            math_issues.append(
                f"Total on bill is ₹{printed_total:,.2f} but line items add to ₹{items_sum:,.2f}"
                + (f" (plus tax ₹{eff_tax:,.2f} = ₹{expected_total:,.2f})" if eff_tax else "")
            )
    elif subtotal is not None and tax_total is not None and printed_total is not None:
        if abs((subtotal + tax_total) - printed_total) > 1.5:
            math_issues.append(
                f"Total on bill is ₹{printed_total:,.2f} but subtotal ₹{subtotal:,.2f} + tax ₹{tax_total:,.2f} = ₹{subtotal + tax_total:,.2f}"
            )

    if math_issues:
        checks.append({
            "id": "math_consistency",
            "title": "Math consistency",
            "status": "fail",
            "reason": "; ".join(math_issues) + ".",
        })
        for it in line_items:
            if it.get("bbox"):
                highlighted_regions.append({
                    "label": f"Line item ({it.get('name', 'Item')})",
                    "color": "orange",
                    "bbox": it["bbox"],
                })
    elif printed_total is not None and (line_items or (subtotal is not None and tax_total is not None)):
        checks.append({
            "id": "math_consistency",
            "title": "Math consistency",
            "status": "pass",
            "reason": f"Line items and taxes add up consistently to printed total ₹{printed_total:,.2f}.",
        })
    else:
        checks.append({
            "id": "math_consistency",
            "title": "Math consistency",
            "status": "unknown",
            "reason": "Needs review: could not read enough line-item totals to verify bill math.",
        })

    # 6. Visual edit signs (Gemini observations only, never proof)
    if gemini_warning:
        checks.append({
            "id": "edit_signs",
            "title": "Visual edit observations",
            "status": "unknown",
            "reason": gemini_warning,
        })
    elif edit_observations:
        obs_texts = [str(o.get("observation") or "").strip() for o in edit_observations if o.get("observation")]
        for o in edit_observations:
            if o.get("bbox"):
                highlighted_regions.append({
                    "label": f"Visual observation: {o.get('observation', '')[:45]}",
                    "color": "yellow",
                    "bbox": o["bbox"],
                })
        checks.append({
            "id": "edit_signs",
            "title": "Visual edit observations",
            "status": "unknown",
            "reason": "Observed visual anomalies (not proof): " + "; ".join(obs_texts),
        })
    else:
        checks.append({
            "id": "edit_signs",
            "title": "Visual edit observations",
            "status": "pass",
            "reason": "No obvious font mismatches, pasted blocks, or overwritten digits noted in Gemini visual read.",
        })

    # Verdict logic (evidence-based, never claims 100% fake/genuine)
    check_map = {c["id"]: c["status"] for c in checks}
    hard_failures = [
        cid for cid in ("code_matches_text", "code_format_valid", "duplicate_document", "math_consistency")
        if check_map.get(cid) == "fail"
    ]
    any_unknown = any(c["status"] == "unknown" for c in checks) or check_map.get("code_present") == "fail"

    if hard_failures:
        verdict = "Suspicious / likely fake"
    elif any_unknown:
        verdict = "Needs review"
    else:
        verdict = "Verified-consistent"

    reasons = [f"[{c['status'].upper()}] {c['title']}: {c['reason']}" for c in checks if c["status"] != "pass"]
    if not reasons:
        reasons = ["All automated consistency checks passed. Still not a guarantee without hospital verification."]

    # Plain-language complaint summary for suspicious documents
    fail_reasons = [c["reason"] for c in checks if c["status"] == "fail"]
    complaint_summary = " ".join(fail_reasons) if fail_reasons else "No hard discrepancies detected."

    # Use fallback amount from QR if printed_total missing
    record_amount = printed_total if printed_total is not None else (_parse_num(parsed_qr.get("amt") or parsed_qr.get("amount")) or 0.0)
    record_bill_no = bill_no or parsed_qr.get("bill") or parsed_qr.get("bill_no") or ""
    record_date = bill_date or parsed_qr.get("date") or ""

    return {
        "verdict": verdict,
        "checks": checks,
        "reasons": reasons,
        "highlighted_regions": highlighted_regions,
        "complaint_summary": complaint_summary,
        "how_to_verify": HOW_TO_VERIFY_NOTE,
        "decoded_code": qr_info,
        "extracted_details": {
            "hospital_name": hospital,
            "bill_no": record_bill_no,
            "bill_date": record_date,
            "patient_name": (doc_fields.get("patient_name") or "").strip(),
            "subtotal": subtotal,
            "tax_total": tax_total,
            "printed_total": record_amount,
            "code_printed_text": code_printed_text,
            "parsed_qr": parsed_qr,
        },
        "file_hash": file_hash,
    }


def _match_reference(name: str, refs: List[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    norm_name = _norm_str(name)
    if not norm_name:
        return None
    for r in refs:
        if _norm_str(r["name"]) == norm_name:
            return r
    for r in refs:
        rn = _norm_str(r["name"])
        if rn in norm_name or norm_name in rn:
            return r
    # Token overlap fallback (at least 2 meaningful tokens)
    tokens = {t for t in re.split(r"\W+", name.lower()) if len(t) >= 4}
    if tokens:
        for r in refs:
            rtoks = {t for t in re.split(r"\W+", r["name"].lower()) if len(t) >= 4}
            if len(tokens & rtoks) >= 2:
                return r
    return None


def _find_policy_rule_for_item(
    item_name: str,
    category: str,
    policy: Dict[str, Any],
) -> Tuple[str, Optional[float], Optional[float], bool, str]:
    """
    Returns: (policy_limit_applied, coverage_pct, limit_amount, is_excluded, clause_ref)
    Never invents clauses: returns ('Needs review', None, None, False, 'Needs review') if unsupported.
    """
    if not policy:
        return ("Needs review", None, None, False, "Needs review")

    norm_item = item_name.lower()
    for exc in policy.get("exclusions") or []:
        pat = (exc.get("item_pattern") or "").lower().strip()
        if pat and pat in norm_item:
            clause = exc.get("clause_ref") or "Policy Exclusion"
            return (f"Excluded ({clause})", 0.0, 0.0, True, clause)

    cat_lower = (category or "Other").lower()
    for sub in policy.get("sub_limits") or []:
        sub_cat = (sub.get("category") or "").lower()
        if sub_cat and (sub_cat == cat_lower or sub_cat in cat_lower or cat_lower in sub_cat):
            clause = sub.get("clause_ref") or f"{category} Sub-limit"
            cov = _parse_num(sub.get("coverage_pct"))
            if cov is None and _parse_num(policy.get("copay_pct")) is not None:
                cov = max(0.0, 100.0 - float(policy["copay_pct"]))
            lim = _parse_num(sub.get("limit_amount"))
            desc_parts = []
            if cov is not None:
                desc_parts.append(f"{cov:.0f}% payable")
            if lim is not None:
                desc_parts.append(f"Cap ₹{lim:,.0f}")
            desc = ", ".join(desc_parts) if desc_parts else "Covered"
            return (f"{desc} ({clause})", cov, lim, False, clause)

    if cat_lower in ("medicine", "injection") and (
        _parse_num(policy.get("medicine_coverage_pct")) is not None
        or _parse_num(policy.get("medicine_limit")) is not None
    ):
        cov = _parse_num(policy.get("medicine_coverage_pct"))
        lim = _parse_num(policy.get("medicine_limit"))
        clause = policy.get("medicine_clause") or "Policy Medicine Clause"
        desc_parts = []
        if cov is not None:
            desc_parts.append(f"{cov:.0f}% payable")
        if lim is not None:
            desc_parts.append(f"Cap ₹{lim:,.0f}")
        return (f"{', '.join(desc_parts)} ({clause})", cov, lim, False, clause)

    if cat_lower == "room" and _parse_num(policy.get("room_rent_limit")) is not None:
        lim = float(policy["room_rent_limit"])
        clause = policy.get("room_rent_clause") or "Policy Room Rent Clause"
        cov = 100.0 - float(policy["copay_pct"]) if _parse_num(policy.get("copay_pct")) is not None else 100.0
        return (f"{cov:.0f}% up to ₹{lim:,.0f}/day ({clause})", cov, lim, False, clause)

    if _parse_num(policy.get("copay_pct")) is not None:
        copay = float(policy["copay_pct"])
        cov = max(0.0, 100.0 - copay)
        return (f"{cov:.0f}% payable (Co-pay {copay:.0f}%)", cov, None, False, "Policy Co-pay Clause")

    return ("Needs review", None, None, False, "Needs review")


def run_bill_audit(
    payload: Dict[str, Any],
    conn: sqlite3.Connection,
) -> Dict[str, Any]:
    """Run deterministic Python audit across reviewed bill items, policy clauses, and DEMO references."""
    items_in = payload.get("items") or []
    policy = payload.get("policy") or {}

    cur = conn.cursor()
    refs = [dict(r) for r in cur.execute("SELECT * FROM reference_prices").fetchall()]

    audited_items: List[Dict[str, Any]] = []
    flags: List[Dict[str, Any]] = []
    seen_signatures: Dict[Tuple[str, float, str], int] = {}

    total_billed = 0.0
    total_tax = 0.0
    total_payable = 0.0
    total_non_payable = 0.0
    total_overcharge = 0.0
    total_claimable = 0.0
    total_claimed_so_far = 0.0
    total_remaining = 0.0

    matched_ref_count = 0
    above_ref_count = 0

    for idx, raw in enumerate(items_in):
        name = str(raw.get("name") or f"Item {idx + 1}").strip()
        category = str(raw.get("category") or "Other").strip()
        qty = _parse_num(raw.get("quantity"))
        if qty is None or qty <= 0:
            qty = 1.0
        unit_price = _parse_num(raw.get("unit_price")) or 0.0
        billed_amount = _parse_num(raw.get("billed_amount"))
        if billed_amount is None:
            billed_amount = round(qty * unit_price, 2)
        tax = _parse_num(raw.get("tax")) or 0.0
        printed_mrp = _parse_num(raw.get("mrp"))
        already_claimed = _parse_num(raw.get("already_claimed")) or 0.0
        bbox = raw.get("bbox") or []

        item_flags: List[Dict[str, Any]] = []
        status_color = "green"

        # 1. Line math check
        expected_line = round(qty * unit_price, 2)
        if unit_price > 0 and abs(expected_line - billed_amount) > 1.0:
            diff = round(billed_amount - expected_line, 2)
            status_color = "red"
            item_flags.append({
                "severity": "error",
                "color": "red",
                "code": "MATH_ERROR",
                "reason": f"Line math error: {qty:g} × ₹{unit_price:,.2f} = ₹{expected_line:,.2f}, but billed ₹{billed_amount:,.2f}.",
                "source": "Bill arithmetic",
                "amount_impact": abs(diff),
                "bbox": bbox,
            })

        # 2. Duplicate line item check
        sig = (_norm_str(name), round(unit_price, 2), category.lower())
        if sig in seen_signatures and category.lower() != "room":
            if status_color != "red":
                status_color = "orange"
            item_flags.append({
                "severity": "warning",
                "color": "orange",
                "code": "DUPLICATE_ITEM",
                "reason": f"Duplicate charge: '{name}' at ₹{unit_price:,.2f} also appears on line {seen_signatures[sig] + 1}.",
                "source": "Duplicate check",
                "amount_impact": billed_amount,
                "bbox": bbox,
            })
        else:
            seen_signatures[sig] = idx

        # 3. Reference price & overcharge check
        ref_match = _match_reference(name, refs)
        reference_price: Optional[float] = None
        reference_source = "Needs review"
        overcharge = 0.0

        if printed_mrp is not None and printed_mrp > 0:
            reference_price = round(printed_mrp * qty, 2) if printed_mrp < billed_amount and qty > 1 and abs(printed_mrp - unit_price) < abs(printed_mrp * qty - billed_amount) else round(printed_mrp, 2)
            # Standardize: if printed_mrp looks per-unit when qty > 1 and unit_price >= printed_mrp
            if qty > 1 and abs(unit_price - printed_amount_guess(printed_mrp, unit_price)) < 1e6:
                reference_price = round(printed_mrp * qty, 2) if unit_price > printed_mrp * 0.5 else round(printed_mrp, 2)
            reference_source = "Printed MRP"
        elif ref_match is not None:
            reference_price = round(float(ref_match["price"]) * qty, 2)
            reference_source = f"DEMO reference ({ref_match['name']})"

        if reference_price is not None:
            matched_ref_count += 1
            if billed_amount > reference_price + 0.5:
                above_ref_count += 1
                overcharge = round(billed_amount - reference_price, 2)
                if status_color != "red":
                    status_color = "orange"
                item_flags.append({
                    "severity": "warning",
                    "color": "orange",
                    "code": "OVERCHARGE",
                    "reason": (
                        f"Charged ₹{overcharge:,.2f} above {reference_source} "
                        f"(reference ₹{reference_price:,.2f}, billed ₹{billed_amount:,.2f} = ₹{overcharge:,.2f} extra)."
                    ),
                    "source": reference_source,
                    "amount_impact": overcharge,
                    "bbox": bbox,
                })
        else:
            if status_color == "green":
                status_color = "yellow"
            item_flags.append({
                "severity": "info",
                "color": "yellow",
                "code": "NO_REFERENCE",
                "reason": "No reference price or printed MRP found — Needs review.",
                "source": "Needs review",
                "amount_impact": 0.0,
                "bbox": bbox,
            })

        # 4. Tax check against DEMO tax_rate if matched
        if ref_match is not None and tax > 0:
            demo_tax_rate = float(ref_match.get("tax_rate") or 0.0)
            expected_tax = round(billed_amount * (demo_tax_rate / 100.0), 2)
            if tax > expected_tax + 1.5:
                if status_color != "red":
                    status_color = "orange"
                item_flags.append({
                    "severity": "warning",
                    "color": "orange",
                    "code": "TAX_VARIANCE",
                    "reason": f"Tax billed ₹{tax:,.2f} exceeds DEMO {demo_tax_rate:.0f}% tax rate (₹{expected_tax:,.2f}).",
                    "source": "DEMO tax rate table",
                    "amount_impact": round(tax - expected_tax, 2),
                    "bbox": bbox,
                })

        # 5. Policy limits & Non-payable check
        policy_limit_applied, cov_pct, sub_limit, is_excluded, clause_ref = _find_policy_rule_for_item(
            name, category, policy
        )
        is_demo_non_payable = bool(ref_match and int(ref_match.get("non_payable_demo") or 0) == 1)

        claimable_base = reference_price if (reference_price is not None and billed_amount > reference_price) else billed_amount
        claimable = 0.0
        remaining_limit: Optional[float] = None

        if is_excluded:
            total_non_payable += billed_amount + tax
            claimable = 0.0
            if status_color != "red":
                status_color = "orange"
            item_flags.append({
                "severity": "warning",
                "color": "orange",
                "code": "NON_PAYABLE_POLICY",
                "reason": f"Non-payable under uploaded policy ({clause_ref}).",
                "source": clause_ref,
                "amount_impact": billed_amount + tax,
                "bbox": bbox,
            })
        elif is_demo_non_payable:
            total_non_payable += billed_amount + tax
            claimable = 0.0
            policy_limit_applied = "Non-payable (DEMO)"
            if status_color != "red":
                status_color = "orange"
            item_flags.append({
                "severity": "warning",
                "color": "orange",
                "code": "NON_PAYABLE_DEMO",
                "reason": "Marked non-payable in DEMO consumables list (verify against IRDAI/policy non-medical list).",
                "source": "DEMO non-payable list",
                "amount_impact": billed_amount + tax,
                "bbox": bbox,
            })
        elif cov_pct is None:
            # Never invent policy rules!
            total_payable += billed_amount + tax
            claimable = 0.0
            if status_color == "green":
                status_color = "yellow"
            item_flags.append({
                "severity": "info",
                "color": "yellow",
                "code": "POLICY_NEEDS_REVIEW",
                "reason": "No matching uploaded policy clause for this item — Needs review.",
                "source": "Needs review",
                "amount_impact": 0.0,
                "bbox": bbox,
            })
        else:
            total_payable += billed_amount + tax
            raw_claimable = round(claimable_base * (cov_pct / 100.0), 2)
            if sub_limit is not None:
                # For room rent, sub_limit is often per-day -> scale by qty
                effective_limit = round(sub_limit * qty, 2) if category.lower() == "room" else sub_limit
                remaining_limit = round(max(0.0, effective_limit - already_claimed), 2)
                claimable = round(min(raw_claimable, remaining_limit), 2)
            else:
                claimable = raw_claimable

        total_billed += billed_amount + tax
        total_tax += tax
        total_overcharge += overcharge
        total_claimable += claimable
        total_claimed_so_far += already_claimed
        if remaining_limit is not None:
            total_remaining += remaining_limit

        flag_reason = " | ".join(f["reason"] for f in item_flags) if item_flags else "Consistent with reference and policy."

        audited_items.append({
            "name": name,
            "category": category,
            "quantity": qty,
            "unit_price": round(unit_price, 2),
            "billed_amount": round(billed_amount, 2),
            "tax": round(tax, 2),
            "reference_price": reference_price,
            "reference_source": reference_source,
            "overcharge": round(overcharge, 2),
            "policy_limit_applied": policy_limit_applied,
            "claimable": round(claimable, 2),
            "already_claimed": round(already_claimed, 2),
            "remaining_limit": remaining_limit,
            "status_color": status_color,
            "flag_reason": flag_reason,
            "bbox": bbox,
            "_item_flags": item_flags,
        })
        flags.extend(item_flags)

    # Apply overall policy deductible if stated
    deductible = _parse_num(policy.get("deductible")) or 0.0
    if deductible > 0 and total_claimable > 0:
        applied_ded = min(total_claimable, deductible)
        total_claimable = round(max(0.0, total_claimable - applied_ded), 2)
        flags.append({
            "severity": "info",
            "color": "yellow",
            "code": "DEDUCTIBLE",
            "reason": f"Policy deductible of ₹{deductible:,.2f} subtracted from total claimable.",
            "source": "Uploaded policy deductible",
            "amount_impact": applied_ded,
            "bbox": [],
        })

    # Hospital price level badge
    if matched_ref_count == 0:
        hospital_price_level = "Normal"
    else:
        ratio = above_ref_count / matched_ref_count
        if ratio > 0.35:
            hospital_price_level = "High"
        elif ratio >= 0.10:
            hospital_price_level = "Normal"
        else:
            hospital_price_level = "Low"

    patient_pays = round(max(0.0, total_billed - total_claimable), 2)

    return {
        "hospital_name": str(payload.get("hospital_name") or "").strip(),
        "bill_no": str(payload.get("bill_no") or "").strip(),
        "bill_date": str(payload.get("bill_date") or "").strip(),
        "patient_name": str(payload.get("patient_name") or "").strip(),
        "policy_no": str(policy.get("policy_no") or "").strip(),
        "insurer_name": str(policy.get("insurer_name") or "").strip(),
        "total_billed": round(total_billed, 2),
        "total_tax": round(total_tax, 2),
        "total_payable": round(total_payable, 2),
        "total_non_payable": round(total_non_payable, 2),
        "total_overcharge": round(total_overcharge, 2),
        "total_claimable": round(total_claimable, 2),
        "total_claimed_so_far": round(total_claimed_so_far, 2),
        "total_remaining": round(total_remaining, 2),
        "patient_pays": patient_pays,
        "hospital_price_level": hospital_price_level,
        "hospital_price_note": HOSPITAL_PRICE_NOTE,
        "items": audited_items,
        "flags": flags,
    }


def printed_amount_guess(mrp: float, unit_price: float) -> float:
    return abs(mrp - unit_price)
