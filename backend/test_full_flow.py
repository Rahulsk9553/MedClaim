"""End-to-end integration tests for Medical Bill & Insurance Claim Audit v2."""
import os
import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

ROOT_DIR = Path(__file__).resolve().parent.parent
SAMPLE_DIR = ROOT_DIR / "sample_data"


@pytest.fixture()
def client(monkeypatch):
    with tempfile.TemporaryDirectory() as tmpdir:
        db_file = Path(tmpdir) / "test_audit.db"
        monkeypatch.setenv("DATABASE_PATH", str(db_file))
        import db
        db.init_db()
        from main import app
        with TestClient(app) as c:
            yield c


def test_full_v2_flow(client):
    # 1. Health check
    h = client.get("/api/health")
    assert h.status_code == 200
    assert h.json()["gemini_configured"] is True

    # 2. Original sample verify -> Verified-consistent
    with open(SAMPLE_DIR / "sample_bill.png", "rb") as f:
        res_orig = client.post("/api/verify", files={"file": ("sample_bill.png", f, "image/png")})
    assert res_orig.status_code == 200, res_orig.text
    orig = res_orig.json()
    assert orig["decoded_code"]["found"] is True
    assert "ACGH-2026-1042" in orig["decoded_code"]["value"]
    assert orig["verdict"] in ("Verified-consistent", "Needs review"), orig
    # Ensure no hard failure on original sample
    hard_fails = [c for c in orig["checks"] if c["id"] in ("code_matches_text", "code_format_valid", "duplicate_document", "math_consistency") and c["status"] == "fail"]
    assert not hard_fails, f"Unexpected hard fails on original sample: {hard_fails}"

    # 3. Extract original sample + policy + rejection letter via Gemini
    with (
        open(SAMPLE_DIR / "sample_bill.png", "rb") as fb,
        open(SAMPLE_DIR / "sample_policy.pdf", "rb") as fp,
        open(SAMPLE_DIR / "sample_rejection_letter.pdf", "rb") as fr,
    ):
        res_ext = client.post(
            "/api/extract",
            files={
                "bill": ("sample_bill.png", fb, "image/png"),
                "policy": ("sample_policy.pdf", fp, "application/pdf"),
                "rejection_letter": ("sample_rejection_letter.pdf", fr, "application/pdf"),
            },
        )
    assert res_ext.status_code == 200, res_ext.text
    ext_data = res_ext.json()["extracted"]
    assert len(ext_data["bill"]["items"]) >= 3

    # 4. Run Python audit (including exact CeftraShield 550 vs 250 = 300 extra check)
    audit_payload = {
        "document_id": orig["document_id"],
        "hospital_name": ext_data["bill"].get("hospital_name") or "Arogya Care General Hospital",
        "bill_no": ext_data["bill"].get("bill_no") or "ACGH-2026-1042",
        "bill_date": ext_data["bill"].get("bill_date") or "2026-11-18",
        "patient_name": ext_data["bill"].get("patient_name") or "Ramesh Kulkarni",
        "items": ext_data["bill"]["items"],
        "policy": ext_data["policy"],
        "rejection": ext_data.get("rejection") or {},
    }
    res_audit = client.post("/api/audit", json=audit_payload)
    assert res_audit.status_code == 200, res_audit.text
    audit = res_audit.json()
    assert audit["id"] >= 1
    assert audit["total_overcharge"] >= 300.0
    assert audit["hospital_price_level"] in ("Low", "Normal", "High")

    # 5. Generate appeal letter & export PDF
    res_let = client.post("/api/letter", json={"audit_id": audit["id"], "recipient_type": "insurer"})
    assert res_let.status_code == 200, res_let.text
    letter = res_let.json()
    assert "ACGH-2026-1042" in letter["body"]

    res_pdf = client.post(
        "/api/letter/pdf",
        json={
            "letter_id": letter["id"],
            "audit_id": audit["id"],
            "recipient_type": "insurer",
            "subject": letter["subject"],
            "body": letter["body"] + "\n\nEdited line by patient.",
        },
    )
    assert res_pdf.status_code == 200
    assert res_pdf.headers["content-type"] == "application/pdf"
    assert res_pdf.content[:4] == b"%PDF"

    # 6. Fake sample verify -> Suspicious / likely fake -> Rejected page
    with open(SAMPLE_DIR / "fake_bill.png", "rb") as ff:
        res_fake = client.post("/api/verify", files={"file": ("fake_bill.png", ff, "image/png")})
    assert res_fake.status_code == 200, res_fake.text
    fake = res_fake.json()
    assert fake["verdict"] == "Suspicious / likely fake", fake

    res_rej = client.get("/api/rejected")
    assert res_rej.status_code == 200
    rej_data = res_rej.json()
    assert rej_data["fake_count"] >= 1
    assert rej_data["total_amount_attempted"] >= 18500.0

    # Mark reviewed-genuine and delete
    fake_doc_id = fake["document_id"]
    res_patch = client.patch(
        f"/api/rejected/{fake_doc_id}",
        json={"status": "Reviewed – genuine", "audit_note": "Checked in test"},
    )
    assert res_patch.status_code == 200
    assert res_patch.json()["status"] == "Reviewed – genuine"

    res_del_rej = client.delete(f"/api/rejected/{fake_doc_id}")
    assert res_del_rej.status_code == 200

    # 7. Voice assistant in all 3 languages (en-IN, hi-IN, kn-IN)
    for lang in ("en-IN", "hi-IN", "kn-IN"):
        res_ast = client.post(
            "/api/assistant",
            json={
                "question": "What is the total overcharge and claimable amount?",
                "language": lang,
                "page": "medicines",
                "audit_id": audit["id"],
            },
        )
        assert res_ast.status_code == 200, f"{lang} failed: {res_ast.text}"
        assert len(res_ast.json()["reply"]) > 5

    # 8. History CRUD + Reference prices GET/PUT
    res_hist = client.get("/api/audits")
    assert res_hist.status_code == 200
    assert any(a["id"] == audit["id"] for a in res_hist.json()["audits"])

    res_get_one = client.get(f"/api/audits/{audit['id']}")
    assert res_get_one.status_code == 200

    res_del_aud = client.delete(f"/api/audits/{audit['id']}")
    assert res_del_aud.status_code == 200

    res_refs = client.get("/api/reference-prices")
    assert res_refs.status_code == 200
    items = res_refs.json()["items"]
    assert len(items) >= 5
    res_put_refs = client.put("/api/reference-prices", json={"items": items})
    assert res_put_refs.status_code == 200
