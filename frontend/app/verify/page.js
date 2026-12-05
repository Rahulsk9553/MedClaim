"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AnnotatedImage from "../../components/AnnotatedImage";
import { useApp } from "../../components/AppContext";
import { formatINR, generateLetter } from "../../lib/api";

const VERDICT_STYLES = {
  "Verified-consistent": "border-emerald-400/50 bg-emerald-500/15 text-emerald-200",
  "Needs review": "border-amber-400/50 bg-amber-500/15 text-amber-200",
  "Suspicious / likely fake": "border-red-500/60 bg-red-500/20 text-red-200",
};

const CHECK_BADGE = {
  pass: "bg-emerald-500/20 text-emerald-300 border-emerald-400/40",
  fail: "bg-red-500/20 text-red-200 border-red-400/50",
  unknown: "bg-amber-500/20 text-amber-200 border-amber-400/40",
};

export default function VerifyPage() {
  const router = useRouter();
  const { t, verifyResult, previewImages, setDraftExtraction } = useApp();
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  if (!verifyResult) {
    return (
      <div className="page-enter glass-card rounded-3xl p-8 text-center">
        <h1 className="font-serif text-2xl font-bold text-gold-300">{t.verify.title}</h1>
        <p className="mt-2 text-sm text-slate-300">
          No verification check has been run in this session yet. Upload a hospital bill photo or PDF on the Upload page.
        </p>
        <Link href="/" className="gold-btn mt-5 inline-block rounded-xl px-5 py-2.5 text-sm">
          Go to Upload
        </Link>
      </div>
    );
  }

  const isSuspicious = verifyResult.verdict === "Suspicious / likely fake";
  const details = verifyResult.extracted_details || {};
  const qr = verifyResult.decoded_code || {};

  async function handleDraftComplaint() {
    setErrorMsg("");
    setLoading(true);
    try {
      const letter = await generateLetter({
        document_id: verifyResult.document_id,
        recipient_type: "ombudsman",
      });
      sessionStorage.setItem("medclaim_pending_letter", JSON.stringify(letter));
      router.push(`/letter?document_id=${verifyResult.document_id}`);
    } catch (err) {
      setErrorMsg(err.message || "Could not draft complaint letter.");
    } finally {
      setLoading(false);
    }
  }

  function handleContinueToReview() {
    setDraftExtraction({
      document_id: verifyResult.document_id,
      file_hash: verifyResult.file_hash,
      qr_info: qr,
      bill_preview_images: verifyResult.preview_image ? [verifyResult.preview_image] : previewImages,
      extracted: {
        bill: {
          hospital_name: details.hospital_name || "",
          bill_no: details.bill_no || "",
          bill_date: details.bill_date || "",
          patient_name: details.patient_name || "",
          grand_total: details.printed_total || 0,
          items: [],
        },
        policy: {},
        rejection: {},
      },
    });
    router.push("/review");
  }

  return (
    <div className="page-enter space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold gold-gradient-text">{t.verify.title}</h1>
          <p className="mt-1 text-sm text-slate-300">{t.verify.sub}</p>
        </div>
        <div
          className={`rounded-2xl border px-4 py-2 text-sm font-bold ${
            VERDICT_STYLES[verifyResult.verdict] || VERDICT_STYLES["Needs review"]
          }`}
        >
          Verdict: {verifyResult.verdict}
        </div>
      </div>

      {verifyResult.gemini_warning && (
        <div className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 py-3 text-xs text-amber-200">
          {verifyResult.gemini_warning}
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-red-400/40 bg-red-500/15 px-4 py-3 text-sm text-red-200">
          {errorMsg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Fake Report / Checks */}
        <div className="space-y-6 lg:col-span-7">
          <div
            className={`glass-card rounded-3xl p-6 ${
              isSuspicious ? "border-red-500/60 bg-red-950/25" : ""
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <h2 className="font-serif text-xl font-bold text-white">
                {isSuspicious ? "Fake Report Card (Evidence-Based)" : "Authenticity Check Breakdown"}
              </h2>
              <span className="text-xs text-slate-400">Doc ID #{verifyResult.document_id}</span>
            </div>

            {verifyResult.complaint_summary && (
              <div
                className={`mt-4 rounded-xl border px-4 py-3 text-sm ${
                  isSuspicious
                    ? "border-red-400/40 bg-red-500/15 text-red-100"
                    : "border-emerald-400/30 bg-emerald-500/10 text-emerald-100"
                }`}
              >
                <span className="font-semibold">Summary: </span>
                {verifyResult.complaint_summary}
              </div>
            )}

            <div className="mt-4 space-y-3">
              {(verifyResult.checks || []).map((chk) => (
                <div
                  key={chk.id}
                  className="rounded-xl border border-white/10 bg-navy-950/60 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-white">{chk.title}</span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                        CHECK_BADGE[chk.status] || CHECK_BADGE.unknown
                      }`}
                    >
                      {chk.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-300">{chk.reason}</p>
                </div>
              ))}
            </div>

            {/* Extracted summary */}
            <div className="mt-5 grid gap-3 rounded-2xl border border-gold-400/20 bg-navy-950/60 p-4 text-xs sm:grid-cols-2">
              <div>
                <span className="text-slate-400">Hospital:</span>{" "}
                <span className="font-medium text-white">{details.hospital_name || "Needs review"}</span>
              </div>
              <div>
                <span className="text-slate-400">Bill No:</span>{" "}
                <span className="font-medium text-white">{details.bill_no || "Needs review"}</span>
              </div>
              <div>
                <span className="text-slate-400">Date:</span>{" "}
                <span className="font-medium text-white">{details.bill_date || "Needs review"}</span>
              </div>
              <div>
                <span className="text-slate-400">Printed Total:</span>{" "}
                <span className="font-medium text-gold-300">
                  {details.printed_total ? formatINR(details.printed_total) : "Needs review"}
                </span>
              </div>
              <div className="sm:col-span-2">
                <span className="text-slate-400">Decoded QR/Barcode:</span>{" "}
                <code className="break-all text-emerald-300">
                  {qr.found ? qr.value : "None detected"}
                </code>
              </div>
              <div className="sm:col-span-2">
                <span className="text-slate-400">SHA-256 Hash:</span>{" "}
                <code className="break-all text-slate-300">{verifyResult.file_hash}</code>
              </div>
            </div>

            {/* How to verify note */}
            <div className="mt-4 rounded-xl border border-gold-400/25 bg-gold-400/10 px-4 py-3 text-xs text-gold-100">
              <strong className="text-gold-300">{t.verify.howToVerify}: </strong>
              {verifyResult.how_to_verify}
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              {isSuspicious ? (
                <>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleDraftComplaint}
                    className="gold-btn rounded-xl px-5 py-2.5 text-sm"
                  >
                    {loading ? "Generating Complaint..." : t.verify.draftComplaint}
                  </button>
                  <Link
                    href="/rejected"
                    className="rounded-xl border border-red-400/40 bg-red-500/15 px-5 py-2.5 text-sm font-semibold text-red-100 hover:bg-red-500/25"
                  >
                    {t.verify.viewRejected}
                  </Link>
                </>
              ) : (
                <>
                  <Link href="/" className="gold-btn rounded-xl px-5 py-2.5 text-sm">
                    Upload Policy & Extract Full Audit
                  </Link>
                  <button
                    type="button"
                    onClick={handleContinueToReview}
                    className="rounded-xl border border-gold-400/40 bg-navy-800 px-5 py-2.5 text-sm font-semibold text-gold-200 hover:bg-navy-700"
                  >
                    {t.verify.continueAudit}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right: Annotated Image */}
        <div className="lg:col-span-5">
          <AnnotatedImage
            imageUrl={verifyResult.preview_image || previewImages?.[0]}
            boxes={verifyResult.highlighted_regions || []}
            title="Detected Code & Suspicious Regions"
          />
        </div>
      </div>
    </div>
  );
}
