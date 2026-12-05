"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "../components/AppContext";
import { extractDocuments, verifyDocument } from "../lib/api";

const MAX_BYTES = 10 * 1024 * 1024;

function validateClientFile(file) {
  if (!file) return null;
  if (file.size > MAX_BYTES) {
    return `${file.name} exceeds the 10 MB limit.`;
  }
  const okExt = /\.(jpe?g|png|pdf)$/i.test(file.name);
  const okMime = ["image/jpeg", "image/png", "application/pdf"].includes(file.type);
  if (!okExt && !okMime) {
    return `${file.name} is not a supported JPG, PNG, or PDF file.`;
  }
  return null;
}

export default function HomePage() {
  const router = useRouter();
  const { t, setVerifyResult, setDraftExtraction, setPreviewImages } = useApp();

  const [billFile, setBillFile] = useState(null);
  const [policyFile, setPolicyFile] = useState(null);
  const [rejectionFile, setRejectionFile] = useState(null);
  const [loadingMode, setLoadingMode] = useState(""); // "verify" | "extract" | "sample" | ""
  const [errorMsg, setErrorMsg] = useState("");

  function handleFilePick(setter) {
    return (e) => {
      setErrorMsg("");
      const f = e.target.files?.[0] || null;
      if (f) {
        const err = validateClientFile(f);
        if (err) {
          setErrorMsg(err);
          return;
        }
      }
      setter(f);
    };
  }

  async function runVerify() {
    if (!billFile) {
      setErrorMsg("Please select one hospital bill / document (JPG, PNG, or PDF, max 10 MB).");
      return;
    }
    setErrorMsg("");
    setLoadingMode("verify");
    try {
      const res = await verifyDocument(billFile);
      setVerifyResult(res);
      if (res.preview_image) setPreviewImages([res.preview_image]);
      router.push("/verify");
    } catch (err) {
      setErrorMsg(err.message || "Verification failed.");
    } finally {
      setLoadingMode("");
    }
  }

  async function runExtract() {
    if (!billFile) {
      setErrorMsg("Please select a hospital bill file before extracting.");
      return;
    }
    setErrorMsg("");
    setLoadingMode("extract");
    try {
      const res = await extractDocuments({
        bill: billFile,
        policy: policyFile,
        rejectionLetter: rejectionFile,
      });
      setDraftExtraction(res);
      if (res.bill_preview_images) setPreviewImages(res.bill_preview_images);
      router.push("/review");
    } catch (err) {
      setErrorMsg(err.message || "Extraction failed.");
    } finally {
      setLoadingMode("");
    }
  }

  async function loadSampleFiles(type) {
    setErrorMsg("");
    setLoadingMode("sample");
    try {
      const billUrl = type === "fake" ? "/samples/fake_bill.png" : "/samples/sample_bill.png";
      const billName = type === "fake" ? "fake_bill.png" : "sample_bill.png";
      const billRes = await fetch(billUrl);
      const billBlob = await billRes.blob();
      const loadedBill = new File([billBlob], billName, { type: "image/png" });
      setBillFile(loadedBill);

      if (type === "original") {
        const polRes = await fetch("/samples/sample_policy.pdf");
        const polBlob = await polRes.blob();
        setPolicyFile(new File([polBlob], "sample_policy.pdf", { type: "application/pdf" }));

        const rejRes = await fetch("/samples/sample_rejection_letter.pdf");
        const rejBlob = await rejRes.blob();
        setRejectionFile(new File([rejBlob], "sample_rejection_letter.pdf", { type: "application/pdf" }));
      } else {
        setPolicyFile(null);
        setRejectionFile(null);
      }
    } catch {
      setErrorMsg("Failed to load sample files.");
    } finally {
      setLoadingMode("");
    }
  }

  return (
    <div className="page-enter space-y-8">
      {/* Luxury 3D Animated Hero */}
      <section className="glass-card relative overflow-hidden rounded-3xl p-6 sm:p-10">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-gold-400/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-blue-500/10 blur-3xl" />

        <div className="grid items-center gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-gold-400/40 bg-gold-400/10 px-3.5 py-1 text-xs font-semibold text-gold-300">
              <span className="h-2 w-2 rounded-full bg-gold-400" />
              {t.home.heroBadge}
            </span>
            <h1 className="font-serif text-3xl font-bold leading-tight text-white sm:text-4xl lg:text-5xl">
              <span className="gold-gradient-text">{t.home.heroTitle}</span>
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
              {t.home.heroSub}
            </p>
            <div className="flex flex-wrap gap-3 pt-1 text-xs text-slate-300">
              <span className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5">
                ✓ QR / Barcode + SHA-256 Duplicate Check
              </span>
              <span className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5">
                ✓ Medicine Overcharge vs DEMO Reference
              </span>
              <span className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5">
                ✓ Appeal & Ombudsman PDF
              </span>
            </div>
          </div>

          {/* CSS 3D Floating Shield + Bill Illustration */}
          <div className="scene-3d flex justify-center lg:col-span-5">
            <div className="hero-float-3d relative w-full max-w-xs">
              <div className="glass-gold rounded-2xl p-5 shadow-2xl">
                <div className="layer-depth-1 flex items-center justify-between border-b border-gold-400/25 pb-3">
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-gold-300">
                      Hospital Bill Audit
                    </div>
                    <div className="font-serif text-lg font-bold text-white">ACGH-2026-1042</div>
                  </div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/40">
                    <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
                    </svg>
                  </div>
                </div>
                <div className="layer-depth-2 mt-4 space-y-2.5 text-xs">
                  <div className="flex justify-between rounded-lg bg-navy-950/60 px-3 py-2">
                    <span className="text-slate-300">QR Consistency</span>
                    <span className="font-semibold text-emerald-300">Verified-consistent</span>
                  </div>
                  <div className="flex justify-between rounded-lg bg-navy-950/60 px-3 py-2">
                    <span className="text-slate-300">CeftraShield 1g Inj (DEMO)</span>
                    <span className="font-semibold text-amber-300">+₹300 extra</span>
                  </div>
                  <div className="flex justify-between rounded-lg bg-navy-950/60 px-3 py-2">
                    <span className="text-slate-300">Claimable Estimate</span>
                    <span className="font-semibold text-gold-300">Clause-backed</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Upload Form */}
      <section className="scene-3d grid gap-6 lg:grid-cols-12">
        <div className="glass-card tilt-3d rounded-3xl p-6 lg:col-span-8">
          <h2 className="font-serif text-2xl font-bold text-gold-300">Upload Documents</h2>
          <p className="mt-1 text-xs text-slate-400">
            One photo/PDF is enough for the Authenticity & Fake Check. Add optional Policy and Rejection Letter to audit claimable amounts.
          </p>

          <div className="mt-5 space-y-4">
            {/* Primary bill slot */}
            <label className="block cursor-pointer rounded-2xl border-2 border-dashed border-gold-400/40 bg-navy-950/50 p-5 transition hover:border-gold-400 hover:bg-navy-900/60">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="text-sm font-semibold text-white">{t.home.billLabel}</div>
                  <div className="text-xs text-slate-400">
                    {billFile ? `Selected: ${billFile.name} (${(billFile.size / 1024).toFixed(1)} KB)` : "Click to choose JPG, PNG, or PDF (max 10 MB)"}
                  </div>
                </div>
                <span className="mt-2 inline-block rounded-lg border border-gold-400/40 bg-gold-400/15 px-3 py-1.5 text-xs font-medium text-gold-200 sm:mt-0">
                  {billFile ? "Change File" : "Browse File"}
                </span>
              </div>
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                onChange={handleFilePick(setBillFile)}
                className="hidden"
              />
            </label>

            {/* Optional policy & rejection slots */}
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block cursor-pointer rounded-2xl border border-gold-400/25 bg-navy-950/40 p-4 transition hover:border-gold-400/60">
                <div className="text-xs font-semibold text-gold-200">{t.home.policyLabel}</div>
                <div className="mt-1 truncate text-xs text-slate-400">
                  {policyFile ? `✓ ${policyFile.name}` : "Optional PDF / JPG / PNG"}
                </div>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                  onChange={handleFilePick(setPolicyFile)}
                  className="hidden"
                />
              </label>

              <label className="block cursor-pointer rounded-2xl border border-gold-400/25 bg-navy-950/40 p-4 transition hover:border-gold-400/60">
                <div className="text-xs font-semibold text-gold-200">{t.home.rejectionLabel}</div>
                <div className="mt-1 truncate text-xs text-slate-400">
                  {rejectionFile ? `✓ ${rejectionFile.name}` : "Optional PDF / JPG / PNG"}
                </div>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                  onChange={handleFilePick(setRejectionFile)}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {errorMsg && (
            <div className="mt-4 rounded-xl border border-red-400/40 bg-red-500/15 px-4 py-3 text-sm text-red-200">
              {errorMsg}
            </div>
          )}

          {loadingMode && (
            <div className="mt-4 space-y-2 rounded-xl border border-gold-400/30 bg-navy-950/60 p-4">
              <div className="text-xs font-medium text-gold-300">
                {loadingMode === "verify"
                  ? "Running OpenCV QR/barcode decode, SHA-256 duplicate check, and Gemini visual read..."
                  : loadingMode === "extract"
                  ? "Sending pages to Gemini to extract bill items, bounding boxes, and policy clauses..."
                  : "Loading fictional DEMO sample files..."}
              </div>
              <div className="h-2.5 w-full rounded-full skeleton-shimmer" />
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={!billFile || Boolean(loadingMode)}
              onClick={runVerify}
              className="gold-btn rounded-xl px-5 py-3 text-sm"
            >
              {loadingMode === "verify" ? "Checking Authenticity..." : t.home.verifyBtn}
            </button>

            <button
              type="button"
              disabled={!billFile || Boolean(loadingMode)}
              onClick={runExtract}
              className="rounded-xl border border-gold-400/50 bg-navy-800/80 px-5 py-3 text-sm font-semibold text-gold-200 transition hover:bg-navy-700 disabled:opacity-50"
            >
              {loadingMode === "extract" ? "Extracting with Gemini..." : t.home.extractBtn}
            </button>
          </div>
        </div>

        {/* Sample Data Tray */}
        <div className="glass-card tilt-3d rounded-3xl p-6 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-lg font-bold text-gold-300">{t.home.samplesTitle}</h3>
            <span className="rounded-full border border-gold-400/40 bg-gold-400/15 px-2.5 py-0.5 text-[11px] font-bold text-gold-300">
              DEMO
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-400">{t.home.samplesNote}</p>

          <div className="mt-4 space-y-3">
            <button
              type="button"
              disabled={Boolean(loadingMode)}
              onClick={() => loadSampleFiles("original")}
              className="w-full rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-4 py-3 text-left transition hover:bg-emerald-500/20"
            >
              <div className="text-sm font-semibold text-emerald-200">Load Original Sample + Policy</div>
              <div className="text-xs text-slate-300">
                Valid QR code, matching math, CeftraShield ₹550 vs DEMO ₹250
              </div>
            </button>

            <button
              type="button"
              disabled={Boolean(loadingMode)}
              onClick={() => loadSampleFiles("fake")}
              className="w-full rounded-xl border border-red-400/35 bg-red-500/10 px-4 py-3 text-left transition hover:bg-red-500/20"
            >
              <div className="text-sm font-semibold text-red-200">Load Fake Bill Sample (DEMO)</div>
              <div className="text-xs text-slate-300">
                Planted errors: reused/mismatched QR, wrong total ₹18,500, pasted total box
              </div>
            </button>

            <div className="border-t border-white/10 pt-3 text-xs text-slate-400">
              <div className="mb-1.5 font-medium text-slate-300">Direct Downloads:</div>
              <div className="flex flex-wrap gap-2">
                <a href="/samples/sample_bill.pdf" download className="rounded bg-white/5 px-2 py-1 hover:text-gold-300">
                  sample_bill.pdf
                </a>
                <a href="/samples/sample_policy.pdf" download className="rounded bg-white/5 px-2 py-1 hover:text-gold-300">
                  sample_policy.pdf
                </a>
                <a href="/samples/fake_bill.pdf" download className="rounded bg-white/5 px-2 py-1 hover:text-gold-300">
                  fake_bill.pdf
                </a>
                <a href="/samples/sample_rejection_letter.pdf" download className="rounded bg-white/5 px-2 py-1 hover:text-gold-300">
                  sample_rejection.pdf
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
