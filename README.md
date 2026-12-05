# MedClaim Audit v2 — Medical Bill & Insurance Claim Audit App

A full-stack luxury web application for verifying hospital bill authenticity, detecting overcharges and arithmetic errors against insurance policies and reference rates, calculating medicine-wise claimable amounts, drafting appeal/Ombudsman PDF letters, and guiding users via a tri-lingual (**English, Hindi, Kannada**) voice assistant.

> **Disclaimer:** Not legal or medical advice. Your files are sent to Gemini for analysis. Uploaded files are processed in memory and are **not** stored on the server.

---

## Tech Stack
- **Frontend:** Next.js (App Router, JavaScript) + Tailwind CSS (`/frontend`)
- **Backend:** Python FastAPI (`/backend`)
- **Database:** SQLite via Python built-in `sqlite3` (`backend/audit.db`)
- **AI:** Google Gemini API (`google-genai`, called only from the backend, `gemini-4-hydrogen`)
- **Document & Vision:** `PyMuPDF`, `opencv-python-headless`, `reportlab`
- **Voice:** Browser Web Speech API (`SpeechRecognition` + `speechSynthesis`) with typing fallback

---

## Setup & Installation

### 1. Configure Environment (`backend/.env`)
Copy `backend/.env.example` to `backend/.env` and set your Gemini API key:
```ini
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-4-hydrogen
DATABASE_PATH=audit.db
```
*(Never commit `backend/.env` or hardcode `GEMINI_API_KEY` in source files.)*

### 2. Backend Setup (Python Virtual Environment)
From the project root:
```powershell
python -m venv backend\.venv
.\backend\.venv\Scripts\pip.exe install -r backend\requirements.txt
```

### 3. Frontend Setup
```powershell
cd frontend
npm install
```

---

## Running the App (`localhost:3000` & Local Network `0.0.0.0`)

Start the **FastAPI backend** on port `8000`:
```powershell
cd backend
.\.venv\Scripts\uvicorn.exe main:app --host 0.0.0.0 --port 8000
```

Start the **Next.js frontend** on port `3000` (Next.js rewrites automatically proxy `/api/*` to `http://127.0.0.1:8000/api/*`):
```powershell
cd frontend
npm run dev
```
*(In `frontend/package.json`, `npm run dev` and `npm run start` already pass `-H 0.0.0.0 -p 3000`.)*

Open in browser:
- Local: `http://localhost:3000`
- Local network: `http://<YOUR_LAN_IP>:3000`

---

## Running Automated Tests & Sample Data

Regenerate fictional sample bills (`sample_bill.png/.pdf`, `fake_bill.png/.pdf`, `sample_policy.pdf`, `sample_rejection_letter.pdf`):
```powershell
.\backend\.venv\Scripts\python.exe sample_data\generate_samples.py
```

Run end-to-end backend + Gemini + OpenCV + ReportLab integration tests:
```powershell
cd backend
.\.venv\Scripts\pytest.exe -v test_full_flow.py
```

---

## Honest Limitations
1. **Fake detection** is based on QR/barcode readability, payload consistency against printed text, duplicate file hash / code reuse checks in SQLite, arithmetic consistency, and Gemini visual edit observations. Without access to a hospital's own billing database, it **cannot prove** a document is genuine or 100% fake.
2. **Tax rates, non-payable consumables, and reference medicine prices** are **`DEMO`** values until the user edits them or supplies official rate schedules.
3. **Voice quality & speech recognition** for Kannada (`kn-IN`), Hindi (`hi-IN`), and English (`en-IN`) depend on browser support (Chrome or Edge recommended) and installed OS/device voices; text input and text replies always work as a fallback.
