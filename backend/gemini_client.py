"""Gemini API wrapper (called exclusively from the backend)."""
import json
import os
import time
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from dotenv import dotenv_values
from google import genai
from google.genai import types

FALLBACK_MODELS = ["gemini-3.8-flash", "gemini-3.5-flash-lite"]

BASE_DIR = Path(__file__).resolve().parent


class GeminiNotConfiguredError(RuntimeError):
    """Raised when GEMINI_API_KEY is missing in backend/.env."""


def _read_gemini_env() -> Tuple[str, str]:
    env_vals = dotenv_values(BASE_DIR / ".env")
    api_key = (os.getenv("GEMINI_API_KEY") or env_vals.get("GEMINI_API_KEY") or "").strip()
    model = (os.getenv("GEMINI_MODEL") or env_vals.get("GEMINI_MODEL") or "gemini-4-hydrogen").strip()
    return api_key, model


def is_gemini_configured() -> bool:
    api_key, _ = _read_gemini_env()
    return bool(api_key)


def get_gemini_model() -> str:
    _, model = _read_gemini_env()
    return model


def get_client() -> genai.Client:
    api_key, _ = _read_gemini_env()
    if not api_key:
        raise GeminiNotConfiguredError(
            "GEMINI_API_KEY is not configured in backend/.env. Please add your Gemini API key and retry."
        )
    return genai.Client(api_key=api_key)


def _safe_json_loads(raw: str) -> Dict[str, Any]:
    text = (raw or "").strip()
    if text.startswith("```"):
        lines = text.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        text = "\n".join(lines).strip()
    return json.loads(text)


def _generate_with_retry(
    client: genai.Client,
    primary_model: str,
    contents: Any,
    config: types.GenerateContentConfig,
) -> Any:
    """Call Gemini with short retries and model fallback on transient 503/429 demand spikes."""
    candidates = [primary_model] + [m for m in FALLBACK_MODELS if m != primary_model]
    last_exc: Optional[Exception] = None
    for model_name in candidates:
        for attempt in range(2):
            try:
                return client.models.generate_content(
                    model=model_name,
                    contents=contents,
                    config=config,
                )
            except Exception as exc:
                last_exc = exc
                msg = str(exc).upper()
                if "503" in msg or "UNAVAILABLE" in msg or "429" in msg or "RESOURCE_EXHAUSTED" in msg:
                    time.sleep(1.5 * (attempt + 1))
                    continue
                raise
    if last_exc:
        raise last_exc
    raise RuntimeError("Gemini generation failed.")


def verify_read_document(
    pages: List[Tuple[bytes, str]],
    pdf_text: str = "",
) -> Dict[str, Any]:
    """Ask Gemini ONLY to read document fields and note visual edit observations."""
    client = get_client()
    model = get_gemini_model()

    prompt = (
        "You are a document reader assisting a hospital bill authenticity check. "
        "Read the uploaded hospital document image(s) carefully and return ONLY valid JSON with these exact keys:\n"
        "{\n"
        '  "hospital_name": string,\n'
        '  "bill_no": string,\n'
        '  "bill_date": string,\n'
        '  "patient_name": string,\n'
        '  "code_printed_text": string,\n'
        '  "subtotal": number or null,\n'
        '  "tax_total": number or null,\n'
        '  "printed_total": number or null,\n'
        '  "line_items": [{"name": string, "amount": number, "tax": number, "bbox": [ymin, xmin, ymax, xmax]}],\n'
        '  "code_bbox": [ymin, xmin, xmin_unused_ignore] -> wait: strictly 4 integers [ymin, xmin, ymax, xmax] scaled 0..1000 or [],\n'
        '  "edit_observations": [{"observation": string, "severity": "info"|"warning", "bbox": [ymin, xmin, ymax, xmax]}]\n'
        "}\n"
        "Rules:\n"
        "- Bounding boxes use [ymin, xmin, ymax, xmax] normalized 0 to 1000.\n"
        "- Never invent numbers or text that is not visible; use null or empty string if unreadable.\n"
        "- For edit_observations, list only concrete visual observations such as mismatched fonts, overwritten digits, pasted white boxes, misaligned totals, or inconsistent dates. Never claim proof of fraud.\n"
    )
    if pdf_text.strip():
        prompt += f"\nExtracted PDF text for cross-reference:\n{pdf_text[:4000]}\n"

    contents: List[Any] = [prompt]
    for img_bytes, mime in pages[:2]:
        contents.append(types.Part.from_bytes(data=img_bytes, mime_type=mime))

    response = _generate_with_retry(
        client,
        model,
        contents,
        types.GenerateContentConfig(
            response_mime_type="application/json",
            temperature=0.1,
        ),
    )
    return _safe_json_loads(response.text or "{}")


def extract_bill_and_policy(
    bill_pages: List[Tuple[bytes, str]],
    bill_pdf_text: str = "",
    policy_pages: Optional[List[Tuple[bytes, str]]] = None,
    policy_pdf_text: str = "",
    rejection_pages: Optional[List[Tuple[bytes, str]]] = None,
    rejection_pdf_text: str = "",
) -> Dict[str, Any]:
    """Extract bill items with bounding boxes and policy limits with clause references as JSON."""
    client = get_client()
    model = get_gemini_model()

    prompt = (
        "Extract structured data from the provided medical bill, optional insurance policy, and optional rejection letter.\n"
        "Return ONLY valid JSON matching this schema:\n"
        "{\n"
        '  "bill": {\n'
        '    "hospital_name": string,\n'
        '    "bill_no": string,\n'
        '    "bill_date": string,\n'
        '    "patient_name": string,\n'
        '    "subtotal": number,\n'
        '    "tax_total": number,\n'
        '    "grand_total": number,\n'
        '    "code_printed_text": string,\n'
        '    "items": [\n'
        "      {\n"
        '        "name": string,\n'
        '        "category": "Medicine" | "Injection" | "Consumable" | "Test" | "Room" | "Other",\n'
        '        "quantity": number,\n'
        '        "unit_price": number,\n'
        '        "billed_amount": number,\n'
        '        "tax": number,\n'
        '        "mrp": number or null,\n'
        '        "bbox": [ymin, xmin, ymax, xmax]\n'
        "      }\n"
        "    ]\n"
        "  },\n"
        '  "policy": {\n'
        '    "insurer_name": string,\n'
        '    "policy_no": string,\n'
        '    "sum_insured": number or null,\n'
        '    "copay_pct": number or null,\n'
        '    "deductible": number or null,\n'
        '    "room_rent_limit": number or null,\n'
        '    "room_rent_clause": string,\n'
        '    "medicine_coverage_pct": number or null,\n'
        '    "medicine_limit": number or null,\n'
        '    "medicine_clause": string,\n'
        '    "sub_limits": [{"category": string, "limit_amount": number or null, "coverage_pct": number or null, "clause_ref": string}],\n'
        '    "exclusions": [{"item_pattern": string, "reason": string, "clause_ref": string}],\n'
        '    "raw_clauses_summary": string\n'
        "  },\n"
        '  "rejection": {\n'
        '    "claim_no": string,\n'
        '    "rejected_amount": number or null,\n'
        '    "reasons": [{"reason": string, "clause_ref": string}]\n'
        "  }\n"
        "}\n"
        "Rules:\n"
        "- Bounding boxes [ymin, xmin, ymax, xmax] must be integers 0..1000 on the bill page.\n"
        "- NEVER invent policy clauses, limits, percentages, or prices. If no policy is uploaded or a field is not stated in the policy, set it to null or empty string.\n"
        "- Separate tax lines (GST etc.) into the item `tax` field or keep `tax_total` accurate.\n"
    )

    if bill_pdf_text.strip():
        prompt += f"\n--- BILL PDF TEXT ---\n{bill_pdf_text[:6000]}\n"
    if policy_pdf_text.strip():
        prompt += f"\n--- POLICY PDF TEXT ---\n{policy_pdf_text[:6000]}\n"
    if rejection_pdf_text.strip():
        prompt += f"\n--- REJECTION LETTER PDF TEXT ---\n{rejection_pdf_text[:4000]}\n"

    contents: List[Any] = [prompt]
    for idx, (img_bytes, mime) in enumerate(bill_pages[:3], start=1):
        contents.append(f"Bill page {idx}:")
        contents.append(types.Part.from_bytes(data=img_bytes, mime_type=mime))

    for idx, (img_bytes, mime) in enumerate((policy_pages or [])[:3], start=1):
        contents.append(f"Policy page {idx}:")
        contents.append(types.Part.from_bytes(data=img_bytes, mime_type=mime))

    for idx, (img_bytes, mime) in enumerate((rejection_pages or [])[:2], start=1):
        contents.append(f"Rejection letter page {idx}:")
        contents.append(types.Part.from_bytes(data=img_bytes, mime_type=mime))

    response = _generate_with_retry(
        client,
        model,
        contents,
        types.GenerateContentConfig(
            response_mime_type="application/json",
            temperature=0.1,
        ),
    )
    return _safe_json_loads(response.text or "{}")


LANGUAGE_NAMES = {
    "en-IN": "English",
    "hi-IN": "Hindi (Devanagari script)",
    "kn-IN": "Kannada (Kannada script)",
}


def answer_assistant_question(
    question: str,
    language: str,
    page: str,
    audit_summary: Dict[str, Any],
) -> str:
    """Answer user's voice/text question ONLY from the provided audit & policy data."""
    client = get_client()
    model = get_gemini_model()
    lang_label = LANGUAGE_NAMES.get(language, "English")

    prompt = (
        f"You are a helpful medical bill & insurance audit voice guide. Reply in {lang_label}.\n"
        f"Current page: {page}\n"
        "STRICT RULES:\n"
        "1. Answer ONLY using facts present in the AUDIT DATA JSON below.\n"
        "2. NEVER invent policy clauses, rules, prices, or legal/medical advice.\n"
        "3. If the answer is not present in the AUDIT DATA JSON, respond with: "
        '"Needs review / please check with your insurer." (translated clearly into the target language if Hindi or Kannada, keeping the exact meaning).\n'
        "4. Keep the reply concise (2-4 short sentences) so it sounds natural when read aloud by text-to-speech.\n\n"
        f"AUDIT DATA JSON:\n{json.dumps(audit_summary, ensure_ascii=False)[:8000]}\n\n"
        f"USER QUESTION:\n{question}\n"
    )

    response = _generate_with_retry(
        client,
        model,
        prompt,
        types.GenerateContentConfig(temperature=0.2),
    )
    return (response.text or "").strip()
