"""Deterministic fact-based letter drafting and ReportLab PDF export."""
import io
import json
import sqlite3
from datetime import datetime
from typing import Any, Dict, List, Optional

from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer


def _fmt_inr(val: Any) -> str:
    try:
        return f"Rs. {float(val):,.2f}"
    except (TypeError, ValueError):
        return "Rs. 0.00"


def build_letter_from_audit(
    audit: Dict[str, Any],
    items: List[Dict[str, Any]],
    flags: List[Dict[str, Any]],
    recipient_type: str = "insurer",
) -> Dict[str, str]:
    """Draft an Appeal / Ombudsman / Hospital Dispute letter strictly from audit facts."""
    today = datetime.now().strftime("%d %B %Y")
    hospital = audit.get("hospital_name") or "Hospital (Not specified)"
    bill_no = audit.get("bill_no") or "N/A"
    bill_date = audit.get("bill_date") or "N/A"
    patient = audit.get("patient_name") or "Policyholder / Patient"
    policy_no = audit.get("policy_no") or "N/A"
    insurer = audit.get("insurer_name") or "Insurance Provider / TPA"

    if recipient_type == "ombudsman":
        recipient_block = "To,\nThe Insurance Ombudsman,\nOffice of the Insurance Ombudsman"
        subject = f"Complaint & Appeal for Claim Re-evaluation – Policy {policy_no} | Bill {bill_no}"
    elif recipient_type == "hospital":
        recipient_block = f"To,\nThe Medical Superintendent / Billing Desk,\n{hospital}"
        subject = f"Request for Bill Justification & Itemized Correction – Bill {bill_no}"
    else:
        recipient_block = f"To,\nThe Claims Grievance Officer,\n{insurer}"
        subject = f"Appeal for Insurance Claim Settlement – Policy {policy_no} | Bill {bill_no}"

    overcharge_lines = [it for it in items if float(it.get("overcharge") or 0) > 0]
    flagged_lines = [f for f in flags if f.get("color") in ("red", "orange")]

    lines: List[str] = [
        f"Date: {today}",
        "",
        recipient_block,
        "",
        f"Subject: {subject}",
        "",
        "Respected Sir/Madam,",
        "",
        (
            f"I am writing regarding the hospital bill {bill_no} dated {bill_date} issued by {hospital} "
            f"for patient {patient} under Policy No. {policy_no}."
        ),
        "",
        "Summary of Audited Bill & Policy Figures (from uploaded documents):",
        f"- Total Billed (incl. tax): {_fmt_inr(audit.get('total_billed'))}",
        f"- Total Tax / GST Listed: {_fmt_inr(audit.get('total_tax'))}",
        f"- Payable Charges: {_fmt_inr(audit.get('total_payable'))}",
        f"- Non-Payable Charges: {_fmt_inr(audit.get('total_non_payable'))}",
        f"- Amount Above Reference / MRP: {_fmt_inr(audit.get('total_overcharge'))}",
        f"- Computed Claimable Amount: {_fmt_inr(audit.get('total_claimable'))}",
        f"- Estimated Patient Out-of-Pocket: {_fmt_inr(audit.get('patient_pays'))}",
        "",
    ]

    if overcharge_lines:
        lines.append("Items Charged Above Reference / Printed MRP (for clarification/justification):")
        for it in overcharge_lines[:12]:
            ref_p = it.get("reference_price")
            lines.append(
                f"  * {it.get('name')}: Billed {_fmt_inr(it.get('billed_amount'))}, "
                f"Reference ({it.get('reference_source')}) {_fmt_inr(ref_p)}, "
                f"Extra {_fmt_inr(it.get('overcharge'))}"
            )
        lines.append("")

    if flagged_lines:
        lines.append("Detected Discrepancies & Policy Observations:")
        for fl in flagged_lines[:15]:
            lines.append(f"  * {fl.get('reason')} [Source: {fl.get('source')}]")
        lines.append("")

    rejection_raw = audit.get("rejection_info_json")
    if rejection_raw:
        try:
            rej = json.loads(rejection_raw) if isinstance(rejection_raw, str) else rejection_raw
            if rej and (rej.get("claim_no") or rej.get("reasons")):
                lines.append(f"Reference Rejection Notice (Claim #{rej.get('claim_no') or 'N/A'}):")
                for r in rej.get("reasons") or []:
                    lines.append(f"  * {r.get('reason')} [Clause: {r.get('clause_ref') or 'Not cited'}]")
                lines.append("")
        except Exception:
            pass

    if recipient_type == "hospital":
        lines.extend([
            "Requested Action:",
            "Kindly provide written price justification, printed MRP batch details, and a corrected itemized bill for the discrepancies listed above.",
        ])
    else:
        lines.extend([
            "Requested Action:",
            "Kindly review the payable items, cited policy clauses, and computed claimable amount above, and process/reconsider the claim settlement accordingly.",
        ])

    lines.extend([
        "",
        "Disclaimer: Prepared from user-submitted bill and policy audit figures. Not legal or medical advice.",
        "",
        "Sincerely,",
        f"{patient}",
    ])

    return {
        "recipient_type": recipient_type,
        "subject": subject,
        "body": "\n".join(lines),
    }


def build_letter_from_document(
    doc: Dict[str, Any],
    recipient_type: str = "ombudsman",
) -> Dict[str, str]:
    """Draft a complaint letter strictly from detected Fake Report / authenticity discrepancies."""
    today = datetime.now().strftime("%d %B %Y")
    hospital = doc.get("hospital") or "Hospital (As Extracted)"
    bill_no = doc.get("bill_no") or "N/A"
    bill_date = doc.get("bill_date") or "N/A"
    amount = _fmt_inr(doc.get("amount"))
    verdict = doc.get("verdict") or "Suspicious / likely fake"

    if recipient_type == "hospital":
        recipient_block = f"To,\nThe Medical Superintendent / Billing Verification Desk,\n{hospital}"
    elif recipient_type == "insurer":
        recipient_block = "To,\nThe Claims Fraud & Grievance Cell,\nInsurance Provider / TPA"
    else:
        recipient_block = "To,\nThe Insurance Ombudsman / IRDAI Grievance Cell,\nOffice of the Insurance Ombudsman"

    subject = f"Verification Request & Complaint Regarding Suspicious Medical Bill {bill_no}"

    checks = []
    try:
        checks = json.loads(doc.get("checks_json") or "[]")
    except Exception:
        checks = []

    lines: List[str] = [
        f"Date: {today}",
        "",
        recipient_block,
        "",
        f"Subject: {subject}",
        "",
        "Respected Sir/Madam,",
        "",
        (
            f"I wish to report and request formal verification of a medical document bearing "
            f"Bill No. {bill_no} dated {bill_date} showing hospital name '{hospital}' "
            f"for a claimed amount of {amount}."
        ),
        "",
        f"Automated Document Consistency Assessment: {verdict}",
        f"Document SHA-256 Hash: {doc.get('hash', '')}",
        f"Decoded QR/Barcode Value: {doc.get('code_value') or 'None / Unreadable'}",
        "",
        "Detected Factual Discrepancies:",
    ]

    failed_or_warn = [c for c in checks if c.get("status") != "pass"]
    if failed_or_warn:
        for c in failed_or_warn:
            lines.append(f"  * [{c.get('status', '').upper()}] {c.get('title')}: {c.get('reason')}")
    else:
        lines.append(f"  * {doc.get('complaint_summary') or 'See attached verification details.'}")

    lines.extend([
        "",
        "Summary of Findings:",
        doc.get("complaint_summary") or "Document consistency checks flagged discrepancies requiring hospital verification.",
        "",
        "Requested Action:",
        "Please verify the authenticity of this bill directly with the hospital billing department and take appropriate action.",
        "",
        "Note: This assessment is evidence-based on code readability, duplicate checks, arithmetic consistency, and visual observations; it does not claim hospital registry verification and is not legal or medical advice.",
        "",
        "Sincerely,",
        "Complainant / Policyholder",
    ])

    return {
        "recipient_type": recipient_type,
        "subject": subject,
        "body": "\n".join(lines),
    }


def _xml_escape(text: str) -> str:
    return (
        text.replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
    )


def generate_letter_pdf_bytes(subject: str, body: str) -> bytes:
    """Render edited letter text into a clean A4 PDF using ReportLab."""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=20 * mm,
        rightMargin=20 * mm,
        topMargin=20 * mm,
        bottomMargin=20 * mm,
        title=subject or "Appeal / Complaint Letter",
    )
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "LetterSubject",
        parent=styles["Heading2"],
        fontSize=12,
        leading=16,
        spaceAfter=10,
    )
    body_style = ParagraphStyle(
        "LetterBody",
        parent=styles["Normal"],
        fontSize=10.5,
        leading=15,
        spaceAfter=4,
    )

    story: List[Any] = []
    if subject.strip():
        story.append(Paragraph(_xml_escape(subject.strip()), title_style))
        story.append(Spacer(1, 4))

    for para_line in (body or "").splitlines():
        if not para_line.strip():
            story.append(Spacer(1, 6))
        else:
            story.append(Paragraph(_xml_escape(para_line), body_style))

    doc.build(story)
    return buffer.getvalue()
