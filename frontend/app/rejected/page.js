"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "../../components/AppContext";
import {
  deleteRejected,
  formatINR,
  listRejected,
  patchRejected,
} from "../../lib/api";

export default function RejectedPage() {
  const router = useRouter();
  const { t, setVerifyResult } = useApp();

  const [docs, setDocs] = useState([]);
  const [fakeCount, setFakeCount] = useState(0);
  const [totalAttempted, setTotalAttempted] = useState(0);
  const [selectedReport, setSelectedReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  async function loadData() {
    setErrorMsg("");
    setLoading(true);
    try {
      const res = await listRejected();
      setDocs(res.documents || []);
      setFakeCount(res.fake_count || 0);
      setTotalAttempted(res.total_amount_attempted || 0);
    } catch (err) {
      setErrorMsg(err.message || "Failed to load rejected documents.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleMarkGenuine(doc) {
    const note = window.prompt(
      "Optional audit note explaining why this document was reviewed as genuine:",
      "Verified directly with hospital billing desk."
    );
    if (note === null) return;
    setErrorMsg("");
    try {
      await patchRejected(doc.id, { status: "Reviewed – genuine", audit_note: note });
      await loadData();
    } catch (err) {
      setErrorMsg(err.message || "Failed to update document status.");
    }
  }

  async function handleDelete(docId) {
    setErrorMsg("");
    try {
      await deleteRejected(docId);
      if (selectedReport?.id === docId) setSelectedReport(null);
      await loadData();
    } catch (err) {
      setErrorMsg(err.message || "Failed to delete document.");
    }
  }

  function openFakeReport(doc) {
    setSelectedReport(doc);
    setVerifyResult({
      document_id: doc.id,
      verdict: doc.verdict,
      checks: doc.checks || [],
      reasons: doc.reasons || [],
      highlighted_regions: doc.highlighted_regions || [],
      complaint_summary: doc.complaint_summary || "",
      how_to_verify:
        "Confirm bill number, date, and total directly with the hospital billing desk or insurer TPA.",
      decoded_code: { found: Boolean(doc.code_value), value: doc.code_value },
      extracted_details: doc.extracted_details || {
        hospital_name: doc.hospital,
        bill_no: doc.bill_no,
        bill_date: doc.bill_date,
        printed_total: doc.amount,
      },
      file_hash: doc.hash,
    });
  }

  return (
    <div className="page-enter space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold gold-gradient-text">{t.rejected.title}</h1>
        <p className="mt-1 text-sm text-slate-300">{t.rejected.sub}</p>
      </div>

      {/* Top Counters */}
      <div className="scene-3d grid gap-4 sm:grid-cols-2">
        <div className="glass-card tilt-3d rounded-2xl border-red-500/45 bg-red-950/25 p-5">
          <div className="text-xs uppercase tracking-wider text-red-200">{t.rejected.fakeCount}</div>
          <div className="mt-1 font-serif text-3xl font-bold text-red-300">{fakeCount}</div>
        </div>
        <div className="glass-card tilt-3d rounded-2xl border-red-500/45 bg-red-950/25 p-5">
          <div className="text-xs uppercase tracking-wider text-red-200">
            {t.rejected.amountAttempted}
          </div>
          <div className="mt-1 font-serif text-3xl font-bold text-red-300">
            {formatINR(totalAttempted)}
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-400/40 bg-red-500/15 px-4 py-3 text-sm text-red-200">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="h-44 rounded-3xl skeleton-shimmer" />
      ) : docs.length === 0 ? (
        <div className="glass-card rounded-3xl p-8 text-center text-sm text-slate-300">
          No suspicious or fake documents flagged yet. Upload a document on the Upload page to check its authenticity.
        </div>
      ) : (
        <div className="glass-card rounded-3xl p-4 sm:p-6">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-xs">
              <thead>
                <tr className="border-b border-red-400/30 text-slate-300">
                  <th className="py-3 pr-3">Date</th>
                  <th className="py-3 pr-3">Hospital (As Extracted)</th>
                  <th className="py-3 pr-3">Bill No</th>
                  <th className="py-3 pr-3">Claimed Amount</th>
                  <th className="py-3 pr-3">Reasons</th>
                  <th className="py-3 pr-3">Status</th>
                  <th className="py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-red-400/20">
                {docs.map((doc) => {
                  const isReviewed = doc.status === "Reviewed – genuine";
                  return (
                    <tr
                      key={doc.id}
                      className={
                        isReviewed
                          ? "bg-emerald-500/10"
                          : "bg-red-500/15 hover:bg-red-500/20"
                      }
                    >
                      <td className="py-3 pr-3 text-slate-200">
                        {doc.bill_date || doc.created_at?.slice(0, 10)}
                      </td>
                      <td className="py-3 pr-3 font-semibold text-white">
                        {doc.hospital || "Unknown Hospital"}
                      </td>
                      <td className="py-3 pr-3 text-slate-200">{doc.bill_no || "N/A"}</td>
                      <td className="py-3 pr-3 font-bold text-red-200">{formatINR(doc.amount)}</td>
                      <td className="py-3 pr-3 max-w-xs text-slate-200">
                        <ul className="space-y-0.5">
                          {(doc.reasons || []).slice(0, 3).map((r, i) => (
                            <li key={i}>• {r}</li>
                          ))}
                        </ul>
                      </td>
                      <td className="py-3 pr-3">
                        <span
                          className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                            isReviewed
                              ? "border-emerald-400/40 bg-emerald-500/20 text-emerald-200"
                              : "border-red-400/50 bg-red-500/25 text-red-100"
                          }`}
                        >
                          {isReviewed ? "Reviewed – genuine" : doc.verdict}
                        </span>
                        {doc.audit_note && (
                          <div className="mt-1 text-[10px] text-emerald-200">Note: {doc.audit_note}</div>
                        )}
                      </td>
                      <td className="py-3 space-y-1.5">
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => openFakeReport(doc)}
                            className="rounded-lg border border-gold-400/40 bg-gold-400/15 px-2.5 py-1 font-semibold text-gold-200 hover:bg-gold-400/25"
                          >
                            Fake Report
                          </button>
                          <Link
                            href={`/letter?document_id=${doc.id}`}
                            className="rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 text-white hover:bg-white/20"
                          >
                            Complaint
                          </Link>
                          {!isReviewed && (
                            <button
                              type="button"
                              onClick={() => handleMarkGenuine(doc)}
                              className="rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 text-emerald-200 hover:bg-emerald-500/25"
                            >
                              Reviewed – genuine
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDelete(doc.id)}
                            className="rounded-lg border border-red-400/40 bg-red-500/20 px-2.5 py-1 text-red-200 hover:bg-red-500/35"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Selected Fake Report Drawer */}
      {selectedReport && (
        <div className="glass-card rounded-3xl border-red-500/50 p-6">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h2 className="font-serif text-xl font-bold text-red-200">
              Fake Report — Doc #{selectedReport.id} ({selectedReport.bill_no || "N/A"})
            </h2>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => router.push("/verify")}
                className="rounded-lg border border-gold-400/40 px-3 py-1 text-xs text-gold-200"
              >
                Open Full Verify View
              </button>
              <button
                type="button"
                onClick={() => setSelectedReport(null)}
                className="rounded-lg bg-white/10 px-3 py-1 text-xs text-white"
              >
                Close
              </button>
            </div>
          </div>
          <p className="mt-3 text-sm text-red-100">{selectedReport.complaint_summary}</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {(selectedReport.checks || []).map((c, idx) => (
              <div key={idx} className="rounded-xl border border-white/10 bg-navy-950/60 p-3 text-xs">
                <div className="font-bold text-white">
                  [{String(c.status).toUpperCase()}] {c.title}
                </div>
                <div className="mt-1 text-slate-300">{c.reason}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
