"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useApp } from "../../components/AppContext";
import { downloadLetterPdf, generateLetter } from "../../lib/api";

function LetterContent() {
  const searchParams = useSearchParams();
  const auditIdParam = searchParams.get("audit_id");
  const docIdParam = searchParams.get("document_id");
  const { t, activeAudit, verifyResult } = useApp();

  const effectiveAuditId = auditIdParam ? Number(auditIdParam) : activeAudit?.id || null;
  const effectiveDocId = docIdParam ? Number(docIdParam) : verifyResult?.document_id || null;

  const [recipientType, setRecipientType] = useState("insurer");
  const [letterId, setLetterId] = useState(null);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  useEffect(() => {
    try {
      const pending = sessionStorage.getItem("medclaim_pending_letter");
      if (pending) {
        const parsed = JSON.parse(pending);
        setLetterId(parsed.id || null);
        setRecipientType(parsed.recipient_type || "ombudsman");
        setSubject(parsed.subject || "");
        setBody(parsed.body || "");
        sessionStorage.removeItem("medclaim_pending_letter");
        return;
      }
    } catch {
      // ignore
    }

    if (effectiveAuditId || effectiveDocId) {
      handleGenerate(effectiveDocId && !effectiveAuditId ? "ombudsman" : "insurer");
    }
  }, [auditIdParam, docIdParam]);

  async function handleGenerate(targetRecipient = recipientType) {
    if (!effectiveAuditId && !effectiveDocId) {
      setErrorMsg("Run an audit or authenticity verification first to generate a fact-based letter.");
      return;
    }
    setErrorMsg("");
    setStatusMsg("");
    setLoading(true);
    try {
      const res = await generateLetter({
        audit_id: effectiveAuditId,
        document_id: effectiveAuditId ? null : effectiveDocId,
        recipient_type: targetRecipient,
      });
      setLetterId(res.id);
      setRecipientType(res.recipient_type);
      setSubject(res.subject);
      setBody(res.body);
      setStatusMsg("Letter drafted strictly from detected facts.");
    } catch (err) {
      setErrorMsg(err.message || "Failed to generate letter.");
    } finally {
      setLoading(false);
    }
  }

  async function handleDownloadPdf() {
    if (!subject.trim() || !body.trim()) {
      setErrorMsg("Subject and letter body cannot be empty.");
      return;
    }
    setErrorMsg("");
    setPdfLoading(true);
    try {
      const blob = await downloadLetterPdf({
        letter_id: letterId,
        audit_id: effectiveAuditId,
        document_id: effectiveDocId,
        recipient_type: recipientType,
        subject,
        body,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `claim-letter-${recipientType}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setStatusMsg("PDF downloaded successfully.");
    } catch (err) {
      setErrorMsg(err.message || "Failed to export PDF.");
    } finally {
      setPdfLoading(false);
    }
  }

  return (
    <div className="page-enter space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold gold-gradient-text">{t.letter.title}</h1>
        <p className="mt-1 text-sm text-slate-300">{t.letter.sub}</p>
      </div>

      <div className="glass-card rounded-3xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {[
              { id: "insurer", label: "Insurer Appeal" },
              { id: "ombudsman", label: "IRDAI / Ombudsman" },
              { id: "hospital", label: "Hospital Billing Desk" },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setRecipientType(opt.id);
                  handleGenerate(opt.id);
                }}
                className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                  recipientType === opt.id
                    ? "bg-gold-400 text-navy-950"
                    : "border border-gold-400/30 bg-navy-950/60 text-slate-200 hover:bg-white/5"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => handleGenerate(recipientType)}
              className="rounded-xl border border-gold-400/40 bg-navy-800 px-4 py-2 text-xs font-semibold text-gold-200 hover:bg-navy-700"
            >
              {loading ? "Generating..." : "Regenerate Draft"}
            </button>
            <button
              type="button"
              disabled={pdfLoading || !body.trim()}
              onClick={handleDownloadPdf}
              className="gold-btn rounded-xl px-5 py-2 text-xs"
            >
              {pdfLoading ? "Rendering PDF..." : "Download PDF"}
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-red-400/40 bg-red-500/15 px-4 py-3 text-sm text-red-200">
            {errorMsg}
          </div>
        )}
        {statusMsg && (
          <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-3 text-sm text-emerald-200">
            {statusMsg}
          </div>
        )}

        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-gold-200">Subject</label>
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Letter subject..."
              className="w-full rounded-xl border border-gold-400/25 bg-navy-950/80 px-4 py-2.5 text-sm text-white focus:border-gold-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-gold-200">
              Editable Letter Body
            </label>
            <textarea
              rows={18}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Drafted appeal or complaint letter will appear here..."
              className="w-full rounded-2xl border border-gold-400/25 bg-navy-950/80 p-4 font-mono text-xs leading-relaxed text-slate-100 focus:border-gold-400 focus:outline-none"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LetterPage() {
  return (
    <Suspense fallback={<div className="h-48 rounded-3xl skeleton-shimmer" />}>
      <LetterContent />
    </Suspense>
  );
}
