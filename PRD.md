# PRD: Medical Bill & Insurance Claim Audit App (v2)

> Updated to match the final implementation requirements.

## 1. Goal
Help patients and families check hospital bills against insurance policies, find overcharges and math errors, detect suspicious/fake documents, see exact claimable amounts per medicine/item, and generate editable appeal/complaint PDF letters — with a tri-lingual voice assistant in **Hindi, English, and Kannada** (`hi-IN`, `en-IN`, `kn-IN`).

## 2. Tech Stack (Strictly Enforced)
- **Frontend**: Next.js (App Router, JavaScript) + Tailwind CSS in `/frontend`
- **Backend**: Python FastAPI in `/backend`
- **Database**: SQLite using Python's built-in `sqlite3`
- **AI**: Gemini API (`google-genai`), called **only** from the backend (`GEMINI_MODEL=gemini-4-hydrogen`)
- **Voice**: Browser Web Speech API (`SpeechRecognition` + `speechSynthesis`), no extra service
- **Python Libraries**: `fastapi`, `google-genai`, `uvicorn`, `python-multipart`, `python-dotenv`, `PyMuPDF`, `reportlab`, `opencv-python-headless`
- **Excluded**: No Node/Express backend, login, Docker, cloud services, or other APIs.

## 3. Rules
1. `GEMINI_API_KEY` and `GEMINI_MODEL` live in `backend/.env`. `.env.example` and `.gitignore` are included. Never hardcode API keys.
2. Never invent clauses, rules, prices, or tax rates. Unsupported findings are marked `"Needs review"`.
3. Sample prices, sample tax rates, and sample non-payable items are labelled **`DEMO`** in the UI.
4. Always show `"Not legal or medical advice."` and `"Your files are sent to Gemini for analysis."`
5. Never store uploaded files on disk or in SQLite; store only extracted tables, flags, hashes, and letters.
6. Fake detection is evidence-based only (`Verified-consistent` / `Needs review` / `Suspicious / likely fake`), never claiming `"100% fake"` or `"100% genuine"`, always showing reasons.
7. Mobile-friendly UI with loading and error states everywhere, dark navy & gold luxury glassmorphism, CSS 3D effects only (card tilt, layered depth, animated hero), respectful `prefers-reduced-motion`.

## 4. Pages
1. **Home / Upload (`/`)**: Single primary upload slot (JPG/PNG/PDF, max 10 MB) + optional Policy & Rejection Letter slots + DEMO sample tray.
2. **Verify (`/verify`)**: Document authenticity check verdict (`Verified-consistent` / `Needs review` / `Suspicious / likely fake`), Fake Report card with reasons and highlighted regions, "How to verify" note, complaint helper.
3. **Review (`/review`)**: User checks and corrects Gemini-extracted bill items (with bounding boxes), already-claimed amounts, and policy clauses.
4. **Report (`/report`)**: Color-coded bill highlights (`red` error/fake, `orange` overcharge, `yellow` needs review, `green` OK), flags with source and impact, Hospital price level badge (`Low` / `Normal` / `High`) + disclaimer, grand totals.
5. **Medicines (`/medicines`)**: Per-line table (`name`, `category`, `quantity`, `billed price`, `tax/fees`, `reference price`, `overcharge`, `policy limit applied`, `claimable`, `already claimed`, `remaining limit`) + grand totals + overpriced highlights + editable `DEMO` reference table.
6. **Letter (`/letter`)**: Generate, edit, and download Appeal / Ombudsman / Hospital complaint letter as PDF.
7. **Rejected (`/rejected`)**: Red-highlighted list of suspicious/fake documents, top counters (`fake_count` & `total_amount_attempted`), Fake Report viewer, mark `"Reviewed – genuine"`, or delete.
8. **History (`/history`)**: View, reopen, and delete past audits.
9. **Voice Assistant**: Floating button on every page supporting `hi-IN`, `en-IN`, `kn-IN` with UI language switching and typing fallback.

## 5. API Endpoints
- `POST /api/extract`
- `POST /api/verify`
- `POST /api/audit`
- `POST /api/assistant`
- `POST /api/letter`
- `POST /api/letter/pdf`
- `GET /api/audits`, `GET /api/audits/{id}`, `DELETE /api/audits/{id}`
- `GET /api/rejected`, `PATCH /api/rejected/{id}`, `DELETE /api/rejected/{id}`
- `GET /api/reference-prices`, `PUT /api/reference-prices`

## 6. SQLite Database Tables
- `audits`, `bill_items`, `flags`, `letters`, `documents`, `reference_prices`
