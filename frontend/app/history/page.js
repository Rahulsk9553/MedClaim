"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useApp } from "../../components/AppContext";
import { deleteAudit, formatINR, listAudits } from "../../lib/api";

export default function HistoryPage() {
  const { t } = useApp();
  const [audits, setAudits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  async function loadAudits() {
    setErrorMsg("");
    setLoading(true);
    try {
      const res = await listAudits();
      setAudits(res.audits || []);
    } catch (err) {
      setErrorMsg(err.message || "Failed to load audit history.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAudits();
  }, []);

  async function handleDelete(id) {
    setErrorMsg("");
    try {
      await deleteAudit(id);
      setAudits((prev) => prev.filter((a) => a.id !== id));
    } catch (err) {
      setErrorMsg(err.message || "Failed to delete audit.");
    }
  }

  return (
    <div className="page-enter space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold gold-gradient-text">{t.history.title}</h1>
          <p className="mt-1 text-sm text-slate-300">{t.history.sub}</p>
        </div>
        <Link href="/" className="gold-btn rounded-xl px-4 py-2.5 text-xs">
          + New Audit
        </Link>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-400/40 bg-red-500/15 px-4 py-3 text-sm text-red-200">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="h-48 rounded-3xl skeleton-shimmer" />
      ) : audits.length === 0 ? (
        <div className="glass-card rounded-3xl p-8 text-center text-sm text-slate-300">
          No saved audits yet. Upload a hospital bill and run an audit to store it here.
        </div>
      ) : (
        <div className="scene-3d grid gap-4 md:grid-cols-2">
          {audits.map((a) => (
            <div key={a.id} className="glass-card tilt-3d rounded-2xl p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs text-slate-400">
                    Audit #{a.id} • {a.bill_date || a.created_at?.slice(0, 10)}
                  </div>
                  <h2 className="font-serif text-xl font-bold text-white">
                    {a.hospital_name || "Hospital Bill"}
                  </h2>
                  <div className="text-xs text-slate-300">
                    Bill #{a.bill_no || "N/A"} • Policy {a.policy_no || "None"}
                  </div>
                </div>
                <span className="rounded-full border border-gold-400/40 bg-gold-400/15 px-2.5 py-0.5 text-[11px] font-bold text-gold-300">
                  Price: {a.hospital_price_level}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-navy-950/60 p-3 text-xs">
                <div>
                  <div className="text-slate-400">Billed</div>
                  <div className="font-bold text-white">{formatINR(a.total_billed)}</div>
                </div>
                <div>
                  <div className="text-slate-400">Overcharge</div>
                  <div className="font-bold text-amber-300">{formatINR(a.total_overcharge)}</div>
                </div>
                <div>
                  <div className="text-slate-400">Claimable</div>
                  <div className="font-bold text-emerald-300">{formatINR(a.total_claimable)}</div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  href={`/report?id=${a.id}`}
                  className="gold-btn rounded-lg px-3 py-1.5 text-xs"
                >
                  Open Report
                </Link>
                <Link
                  href={`/medicines?id=${a.id}`}
                  className="rounded-lg border border-gold-400/40 bg-navy-800 px-3 py-1.5 text-xs text-gold-200"
                >
                  Medicines
                </Link>
                <Link
                  href={`/letter?audit_id=${a.id}`}
                  className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs text-white"
                >
                  Letter
                </Link>
                <button
                  type="button"
                  onClick={() => handleDelete(a.id)}
                  className="ml-auto rounded-lg border border-red-400/40 bg-red-500/15 px-3 py-1.5 text-xs text-red-200 hover:bg-red-500/30"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
