"""Document validation, hashing, PyMuPDF rendering, and OpenCV QR/barcode decoding."""
import base64
import hashlib
import re
from typing import Any, Dict, List, Optional, Tuple

import cv2
import pymupdf as fitz
import numpy as np

MAX_FILE_BYTES = 10 * 1024 * 1024  # 10 MB
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".pdf"}
ALLOWED_MIME_TYPES = {"image/jpeg", "image/jpg", "image/png", "application/pdf"}


class FileValidationError(ValueError):
    """Raised when uploaded file violates type or size constraints."""


def validate_upload(filename: Optional[str], content_type: Optional[str], data: bytes) -> str:
    if not data:
        raise FileValidationError("Uploaded file is empty.")
    if len(data) > MAX_FILE_BYTES:
        raise FileValidationError("File exceeds the 10 MB size limit.")

    name = (filename or "").lower()
    ext = ""
    if "." in name:
        ext = "." + name.rsplit(".", 1)[-1]

    ctype = (content_type or "").lower().split(";")[0].strip()
    if ext not in ALLOWED_EXTENSIONS and ctype not in ALLOWED_MIME_TYPES:
        raise FileValidationError("Unsupported file type. Only JPG, PNG, and PDF are allowed.")

    is_pdf = ext == ".pdf" or ctype == "application/pdf" or data[:4] == b"%PDF"
    return "pdf" if is_pdf else "image"


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def bytes_to_data_url(img_bytes: bytes, mime: str = "image/png") -> str:
    b64 = base64.b64encode(img_bytes).decode("ascii")
    return f"data:{mime};base64,{b64}"


def extract_pages_and_text(
    data: bytes, file_kind: str, max_pages: int = 3
) -> Tuple[List[Tuple[bytes, str]], str, Tuple[int, int]]:
    """
    Convert uploaded PDF or image into PNG/JPEG page byte tuples + extracted PDF text.
    Never writes uploaded files to disk.
    Returns: (pages, pdf_text, (first_page_width, first_page_height))
    """
    if file_kind == "pdf":
        doc = fitz.open(stream=data, filetype="pdf")
        pages: List[Tuple[bytes, str]] = []
        texts: List[str] = []
        first_dims = (1000, 1400)
        for idx in range(min(len(doc), max_pages)):
            page = doc[idx]
            texts.append(page.get_text("text"))
            pix = page.get_pixmap(dpi=180, alpha=False)
            if idx == 0:
                first_dims = (pix.width, pix.height)
            pages.append((pix.tobytes("png"), "image/png"))
        # Read remaining text if > max_pages
        for idx in range(max_pages, len(doc)):
            texts.append(doc[idx].get_text("text"))
        doc.close()
        if not pages:
            raise FileValidationError("PDF has no readable pages.")
        return pages, "\n".join(texts).strip(), first_dims

    # Image bytes
    arr = np.frombuffer(data, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise FileValidationError("Could not decode uploaded image. Ensure it is a valid JPG or PNG.")
    h, w = img.shape[:2]
    ok, encoded = cv2.imencode(".png", img)
    if not ok:
        raise FileValidationError("Failed to normalize uploaded image.")
    return [(encoded.tobytes(), "image/png")], "", (w, h)


def _normalize_points_to_bbox(points: np.ndarray, width: int, height: int) -> List[int]:
    if points is None or width <= 0 or height <= 0:
        return []
    pts = points.reshape(-1, 2)
    xmin = max(0, min(1000, int((float(np.min(pts[:, 0])) / width) * 1000)))
    xmax = max(0, min(1000, int((float(np.max(pts[:, 0])) / width) * 1000)))
    ymin = max(0, min(1000, int((float(np.min(pts[:, 1])) / height) * 1000)))
    ymax = max(0, min(1000, int((float(np.max(pts[:, 1])) / height) * 1000)))
    return [ymin, xmin, ymax, xmax]


def decode_qr_or_barcode(image_bytes: bytes) -> Dict[str, Any]:
    """
    Detect and decode QR code or 1D barcode using OpenCV.
    Tries multiple preprocessing passes for robustness on photos.
    """
    arr = np.frombuffer(image_bytes, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        return {"found": False, "value": "", "format": "", "bbox": []}

    h, w = img.shape[:2]
    qr_detector = cv2.QRCodeDetector()

    candidates: List[Tuple[str, np.ndarray, float]] = [("orig", img, 1.0)]
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    candidates.append(("gray", gray, 1.0))

    # Upscaled grayscale helps small QR codes
    up = cv2.resize(gray, None, fx=1.5, fy=1.5, interpolation=cv2.INTER_CUBIC)
    candidates.append(("up1.5", up, 1.5))

    # Binary threshold
    _, thresh = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    candidates.append(("otsu", thresh, 1.0))

    for _, mat, scale in candidates:
        try:
            data, points, _ = qr_detector.detectAndDecode(mat)
            if data:
                bbox = []
                if points is not None:
                    scaled_pts = points / scale
                    bbox = _normalize_points_to_bbox(scaled_pts, w, h)
                return {
                    "found": True,
                    "value": data.strip(),
                    "format": "QR",
                    "bbox": bbox,
                }
        except cv2.error:
            pass

    # Try OpenCV multi-QR detector
    try:
        ok, decoded_info, points, _ = qr_detector.detectAndDecodeMulti(img)
        if ok and decoded_info:
            for idx, val in enumerate(decoded_info):
                if val:
                    bbox = (
                        _normalize_points_to_bbox(points[idx], w, h)
                        if points is not None and idx < len(points)
                        else []
                    )
                    return {
                        "found": True,
                        "value": val.strip(),
                        "format": "QR",
                        "bbox": bbox,
                    }
    except cv2.error:
        pass

    # Try OpenCV BarcodeDetector if available in opencv-python-headless
    if hasattr(cv2, "barcode") and hasattr(cv2.barcode, "BarcodeDetector"):
        try:
            bd = cv2.barcode.BarcodeDetector()
            res = bd.detectAndDecodeWithType(img)
            # OpenCV versions return (ok, decoded_info, decoded_type, points) or (decoded_info, points, decoded_type)
            if isinstance(res, tuple) and len(res) >= 3:
                if isinstance(res[0], bool):
                    ok, info, btype, pts = res[0], res[1], res[2], res[3] if len(res) > 3 else None
                    if ok and info:
                        for idx, val in enumerate(info):
                            if val:
                                bbox = _normalize_points_to_bbox(pts[idx], w, h) if pts is not None else []
                                fmt = btype[idx] if btype and idx < len(btype) else "BARCODE"
                                return {"found": True, "value": val.strip(), "format": str(fmt), "bbox": bbox}
        except Exception:
            pass

    return {"found": False, "value": "", "format": "", "bbox": []}


def parse_qr_payload(code_value: str) -> Dict[str, str]:
    """
    Parse structured QR payloads such as:
    - Key-value: HOSP=CityCare;BILL=BILL-2026-1042;DATE=2026-11-18;AMT=18500;CHK=9A4F
    - Pipe-delimited: HOSP|BILLNO|DATE|AMOUNT|CHK
    - JSON object string
    """
    raw = (code_value or "").strip()
    if not raw:
        return {}

    # JSON
    if raw.startswith("{") and raw.endswith("}"):
        try:
            import json
            obj = json.loads(raw)
            if isinstance(obj, dict):
                return {str(k).lower(): str(v) for k, v in obj.items()}
        except Exception:
            pass

    # Key=Value separated by ; or & or |
    kv_matches = re.findall(r"([A-Za-z_]+)\s*[:=]\s*([^;|&,\n]+)", raw)
    if len(kv_matches) >= 2:
        out: Dict[str, str] = {}
        for k, v in kv_matches:
            out[k.strip().lower()] = v.strip()
        return out

    # Pipe-delimited positional: HOSP|BILL|DATE|AMOUNT|CHK
    if "|" in raw:
        parts = [p.strip() for p in raw.split("|")]
        out = {}
        if len(parts) >= 1:
            out["hospital"] = parts[0]
        if len(parts) >= 2:
            out["bill_no"] = parts[1]
        if len(parts) >= 3:
            out["date"] = parts[2]
        if len(parts) >= 4:
            out["amount"] = parts[3]
        if len(parts) >= 5:
            out["checksum"] = parts[4]
        return out

    return {"raw": raw}
