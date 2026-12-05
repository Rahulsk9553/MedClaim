"""Generate fictional sample bill (with valid QR), sample policy, optional rejection letter, and fake bill with planted errors."""
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT_DIR / "backend"))

import fitz  # PyMuPDF
from reportlab.graphics.barcode import qr
from reportlab.graphics.shapes import Drawing
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas

from audit_engine import compute_bill_qr_checksum
from doc_utils import decode_qr_or_barcode


def _draw_qr(c: canvas.Canvas, payload: str, x: float, y: float, size: float = 34 * mm) -> None:
    widget = qr.QrCodeWidget(payload)
    bounds = widget.getBounds()
    w = bounds[2] - bounds[0]
    h = bounds[3] - bounds[1]
    d = Drawing(size, size, transform=[size / w, 0, 0, size / h, 0, 0])
    d.add(widget)
    d.drawOn(c, x, y)


def _pdf_to_png(pdf_path: Path, png_path: Path, dpi: int = 180) -> None:
    doc = fitz.open(str(pdf_path))
    pix = doc[0].get_pixmap(dpi=dpi, alpha=False)
    pix.save(str(png_path))
    doc.close()


def create_sample_bill(out_dir: Path) -> None:
    pdf_path = out_dir / "sample_bill.pdf"
    png_path = out_dir / "sample_bill.png"

    hosp_code = "ACGH"
    bill_no = "ACGH-2026-1042"
    bill_date = "2026-11-18"
    # Items sum + tax = 8453.50
    items = [
        ("General Ward Bed (Per Day)", "Room", 2, 3500.00, 7000.00, 0.00, 3500.00),
        ("CeftraShield 1g Injection", "Injection", 1, 550.00, 550.00, 66.00, 250.00),
        ("Paracecure 650mg Strip", "Medicine", 2, 30.00, 60.00, 3.00, 30.00),
        ("Complete Blood Panel", "Test", 1, 450.00, 450.00, 0.00, 450.00),
        ("Sterile Glove Pair", "Consumable", 4, 45.00, 180.00, 21.60, 45.00),
        ("IV Cannula Set", "Consumable", 1, 110.00, 110.00, 12.90, 120.00),
    ]
    subtotal = sum(it[4] for it in items)  # 8350.00
    tax_total = round(sum(it[5] for it in items), 2)  # 103.50
    grand_total = round(subtotal + tax_total, 2)  # 8453.50

    chk = compute_bill_qr_checksum(hosp_code, bill_no, bill_date, f"{grand_total:.2f}")
    qr_payload = f"HOSP={hosp_code};BILL={bill_no};DATE={bill_date};AMT={grand_total:.2f};CHK={chk}"

    c = canvas.Canvas(str(pdf_path), pagesize=A4)
    w, h = A4

    # Header
    c.setFillColor(colors.HexColor("#0F1B33"))
    c.rect(0, h - 34 * mm, w, 34 * mm, fill=1, stroke=0)
    c.setFillColor(colors.HexColor("#E8C468"))
    c.setFont("Helvetica-Bold", 18)
    c.drawString(20 * mm, h - 16 * mm, "AROGYA CARE GENERAL HOSPITAL (FICTIONAL SAMPLE)")
    c.setFillColor(colors.white)
    c.setFont("Helvetica", 10)
    c.drawString(20 * mm, h - 23 * mm, "42 Residency Road, Bengaluru 560025 | Reg No: KA-DEMO-9012")
    c.drawString(20 * mm, h - 28 * mm, "Hospital: Arogya Care General Hospital")

    # Bill metadata
    c.setFillColor(colors.black)
    c.setFont("Helvetica-Bold", 11)
    c.drawString(20 * mm, h - 46 * mm, f"Bill No: {bill_no}")
    c.drawString(20 * mm, h - 53 * mm, f"Date: {bill_date}")
    c.drawString(20 * mm, h - 60 * mm, "Patient: Ramesh Kulkarni (DEMO)")
    c.drawString(20 * mm, h - 67 * mm, "Policy No: SSFF-88412 | Insurer: Suraksha Shield General Insurance")

    # QR code top right
    _draw_qr(c, qr_payload, w - 58 * mm, h - 76 * mm, size=36 * mm)
    c.setFont("Helvetica", 7.5)
    c.drawString(w - 64 * mm, h - 81 * mm, f"Code: {bill_no} | Rs.{grand_total:.2f}")

    # Table header
    y = h - 92 * mm
    c.setFillColor(colors.HexColor("#E2E8F0"))
    c.rect(18 * mm, y - 2 * mm, w - 36 * mm, 8 * mm, fill=1, stroke=0)
    c.setFillColor(colors.black)
    c.setFont("Helvetica-Bold", 9)
    c.drawString(20 * mm, y, "Item Description")
    c.drawString(82 * mm, y, "Cat.")
    c.drawString(104 * mm, y, "Qty")
    c.drawString(118 * mm, y, "Rate")
    c.drawString(138 * mm, y, "MRP")
    c.drawString(156 * mm, y, "Tax")
    c.drawString(174 * mm, y, "Amount")

    y -= 9 * mm
    c.setFont("Helvetica", 9.5)
    for name, cat, qty, rate, amt, tax, mrp in items:
        c.drawString(20 * mm, y, name)
        c.drawString(82 * mm, y, cat)
        c.drawString(104 * mm, y, str(qty))
        c.drawString(118 * mm, y, f"{rate:.2f}")
        c.drawString(138 * mm, y, f"{mrp:.2f}")
        c.drawString(156 * mm, y, f"{tax:.2f}")
        c.drawString(174 * mm, y, f"{amt:.2f}")
        y -= 8 * mm

    # Totals
    y -= 6 * mm
    c.line(18 * mm, y + 4 * mm, w - 18 * mm, y + 4 * mm)
    c.setFont("Helvetica-Bold", 10.5)
    c.drawString(125 * mm, y - 3 * mm, f"Subtotal: Rs. {subtotal:,.2f}")
    c.drawString(125 * mm, y - 10 * mm, f"Tax Total: Rs. {tax_total:,.2f}")
    c.setFont("Helvetica-Bold", 12)
    c.drawString(125 * mm, y - 18 * mm, f"Grand Total: Rs. {grand_total:,.2f}")

    c.setFont("Helvetica-Oblique", 8.5)
    c.setFillColor(colors.HexColor("#475569"))
    c.drawString(20 * mm, 24 * mm, "DEMO FICTIONAL SAMPLE BILL FOR TESTING ONLY. Not a real hospital invoice.")
    c.showPage()
    c.save()

    _pdf_to_png(pdf_path, png_path)


def create_fake_bill(out_dir: Path) -> None:
    """Create a fake bill with planted errors: reused/mismatched QR, wrong total, overwritten patch, overpriced meds."""
    pdf_path = out_dir / "fake_bill.pdf"
    png_path = out_dir / "fake_bill.png"

    # Reuses the exact QR payload from sample_bill (repeated code + mismatched bill/amount!)
    hosp_code = "ACGH"
    orig_bill = "ACGH-2026-1042"
    orig_date = "2026-11-18"
    orig_total = 8453.50
    chk = compute_bill_qr_checksum(hosp_code, orig_bill, orig_date, f"{orig_total:.2f}")
    reused_qr_payload = f"HOSP={hosp_code};BILL={orig_bill};DATE={orig_date};AMT={orig_total:.2f};CHK={chk}"

    # Printed bill claims different bill number, date, and inflated wrong total!
    items = [
        ("General Ward Bed (Per Day)", "Room", 2, 3500.00, 7000.00, 0.00, 3500.00),
        ("CeftraShield 1g Injection", "Injection", 1, 550.00, 550.00, 66.00, 250.00),
        ("Paracecure 650mg Strip", "Medicine", 2, 180.00, 360.00, 18.00, 30.00),
    ]
    # True sum = 7910 + 84 = 7994.00, but fake bill prints Grand Total = 18500.00!

    c = canvas.Canvas(str(pdf_path), pagesize=A4)
    w, h = A4

    c.setFillColor(colors.HexColor("#0F1B33"))
    c.rect(0, h - 34 * mm, w, 34 * mm, fill=1, stroke=0)
    c.setFillColor(colors.HexColor("#E8C468"))
    c.setFont("Helvetica-Bold", 18)
    c.drawString(20 * mm, h - 16 * mm, "AROGYA CARE GENERAL HOSPITAL (DEMO FAKE SAMPLE)")
    c.setFillColor(colors.white)
    c.setFont("Helvetica", 10)
    c.drawString(20 * mm, h - 23 * mm, "Hospital: Arogya Care General Hospital")

    c.setFillColor(colors.black)
    c.setFont("Helvetica-Bold", 11)
    c.drawString(20 * mm, h - 46 * mm, "Bill No: ACGH-2026-9999")
    c.drawString(20 * mm, h - 53 * mm, "Date: 2026-11-25")
    c.drawString(20 * mm, h - 60 * mm, "Patient: Ramesh Kulkarni (DEMO)")

    _draw_qr(c, reused_qr_payload, w - 58 * mm, h - 76 * mm, size=36 * mm)
    c.setFont("Helvetica", 7.5)
    c.drawString(w - 64 * mm, h - 81 * mm, "Code: ACGH-2026-9999 | Rs.18500.00")

    y = h - 92 * mm
    c.setFillColor(colors.HexColor("#E2E8F0"))
    c.rect(18 * mm, y - 2 * mm, w - 36 * mm, 8 * mm, fill=1, stroke=0)
    c.setFillColor(colors.black)
    c.setFont("Helvetica-Bold", 9)
    c.drawString(20 * mm, y, "Item Description")
    c.drawString(82 * mm, y, "Cat.")
    c.drawString(104 * mm, y, "Qty")
    c.drawString(118 * mm, y, "Rate")
    c.drawString(138 * mm, y, "MRP")
    c.drawString(156 * mm, y, "Tax")
    c.drawString(174 * mm, y, "Amount")

    y -= 9 * mm
    c.setFont("Helvetica", 9.5)
    for name, cat, qty, rate, amt, tax, mrp in items:
        c.drawString(20 * mm, y, name)
        c.drawString(82 * mm, y, cat)
        c.drawString(104 * mm, y, str(qty))
        c.drawString(118 * mm, y, f"{rate:.2f}")
        c.drawString(138 * mm, y, f"{mrp:.2f}")
        c.drawString(156 * mm, y, f"{tax:.2f}")
        c.drawString(174 * mm, y, f"{amt:.2f}")
        y -= 8 * mm

    # Simulated pasted white patch & mismatched font on total (planted visual edit sign + wrong math!)
    y -= 8 * mm
    c.line(18 * mm, y + 6 * mm, w - 18 * mm, y + 6 * mm)
    c.setFont("Helvetica-Bold", 10.5)
    c.drawString(125 * mm, y - 2 * mm, "Subtotal: Rs. 7,910.00")
    c.drawString(125 * mm, y - 9 * mm, "Tax Total: Rs. 84.00")

    # Draw tilted/offset white box with Courier font for manipulated total
    c.setFillColor(colors.HexColor("#F8FAFC"))
    c.setStrokeColor(colors.HexColor("#CBD5E1"))
    c.rect(123 * mm, y - 22 * mm, 66 * mm, 10 * mm, fill=1, stroke=1)
    c.setFillColor(colors.HexColor("#1E293B"))
    c.setFont("Courier-Bold", 13)
    c.drawString(125 * mm, y - 19 * mm, "Grand Total: Rs. 18,500.00")

    c.setFont("Helvetica-Oblique", 8.5)
    c.setFillColor(colors.HexColor("#475569"))
    c.drawString(20 * mm, 24 * mm, "DEMO FAKE BILL SAMPLE WITH PLANTED ERRORS (mismatched/reused QR, wrong total, inflated meds).")
    c.showPage()
    c.save()

    _pdf_to_png(pdf_path, png_path)


def create_sample_policy(out_dir: Path) -> None:
    pdf_path = out_dir / "sample_policy.pdf"
    c = canvas.Canvas(str(pdf_path), pagesize=A4)
    w, h = A4

    c.setFillColor(colors.HexColor("#0F1B33"))
    c.rect(0, h - 28 * mm, w, 28 * mm, fill=1, stroke=0)
    c.setFillColor(colors.HexColor("#E8C468"))
    c.setFont("Helvetica-Bold", 16)
    c.drawString(20 * mm, h - 14 * mm, "SURAKSHA SHIELD HEALTH INSURANCE POLICY (DEMO)")
    c.setFillColor(colors.white)
    c.setFont("Helvetica", 10)
    c.drawString(20 * mm, h - 21 * mm, "Insurer: Suraksha Shield General Insurance Co. Ltd. | Policy No: SSFF-88412")

    c.setFillColor(colors.black)
    y = h - 42 * mm
    lines = [
        ("Helvetica-Bold", 11, "Policy Schedule & Coverage Limits (Fictional DEMO Policy)"),
        ("Helvetica", 10, "Policyholder: Ramesh Kulkarni | Sum Insured: Rs. 5,00,000 | Co-pay: 10% | Deductible: Rs. 0"),
        ("", 0, ""),
        ("Helvetica-Bold", 10.5, "Clause 4.1 - Room Rent Sub-limit:"),
        ("Helvetica", 10, "General Ward / Twin Sharing room rent covered 90% up to Rs. 3,500 per day."),
        ("", 0, ""),
        ("Helvetica-Bold", 10.5, "Clause 5.2 - Medicines & Injections Coverage:"),
        ("Helvetica", 10, "Hospital-administered medicines and injections are payable at 45% of approved reference/MRP cost up to a sub-limit of Rs. 15,000."),
        ("", 0, ""),
        ("Helvetica-Bold", 10.5, "Clause 5.4 - Diagnostic Tests:"),
        ("Helvetica", 10, "Pathology and imaging tests covered at 90% up to Rs. 10,000 per hospitalization."),
        ("", 0, ""),
        ("Helvetica-Bold", 10.5, "Clause 5.5 - Medical Consumables:"),
        ("Helvetica", 10, "Essential surgical consumables (IV cannula, syringes) covered at 80% up to Rs. 5,000."),
        ("", 0, ""),
        ("Helvetica-Bold", 10.5, "Clause 6.1 - Non-Payable Exclusions:"),
        ("Helvetica", 10, "Excluded non-medical items: Sterile Glove Pair, Cotton & Dressing Kit, Admission Kit & Toiletries."),
    ]
    for font, sz, text in lines:
        if text:
            c.setFont(font, sz)
            c.drawString(20 * mm, y, text)
        y -= 7 * mm

    c.showPage()
    c.save()


def create_sample_rejection_letter(out_dir: Path) -> None:
    pdf_path = out_dir / "sample_rejection_letter.pdf"
    c = canvas.Canvas(str(pdf_path), pagesize=A4)
    w, h = A4

    c.setFont("Helvetica-Bold", 14)
    c.drawString(20 * mm, h - 25 * mm, "SURAKSHA SHIELD CLAIMS TPA - CLAIM DEDUCTION NOTICE (DEMO)")
    c.setFont("Helvetica", 10.5)
    lines = [
        "Claim No: CLM-2026-44109 | Policy No: SSFF-88412 | Bill No: ACGH-2026-1042",
        "Patient: Ramesh Kulkarni | Hospital: Arogya Care General Hospital",
        "Claimed Amount: Rs. 8,453.50 | Approved: Rs. 6,100.00 | Rejected / Deducted: Rs. 2,353.50",
        "",
        "Deduction Reasons:",
        "1. Excess medicine billing above MRP / reference rate on CeftraShield 1g Injection (Clause 5.2).",
        "2. Sterile Glove Pair deducted as non-payable hospital consumable (Clause 6.1).",
        "3. 10% standard policy co-pay applied across payable categories.",
    ]
    y = h - 42 * mm
    for ln in lines:
        c.drawString(20 * mm, y, ln)
        y -= 8 * mm

    c.showPage()
    c.save()


if __name__ == "__main__":
    out = Path(__file__).resolve().parent
    create_sample_bill(out)
    create_fake_bill(out)
    create_sample_policy(out)
    create_sample_rejection_letter(out)

    # Verify OpenCV decodes both sample QR codes cleanly
    for fname in ("sample_bill.png", "fake_bill.png"):
        res = decode_qr_or_barcode((out / fname).read_bytes())
        print(fname, "QR:", res)
        assert res["found"], f"Failed to decode QR on {fname}"
    print("All sample documents generated and verified.")
