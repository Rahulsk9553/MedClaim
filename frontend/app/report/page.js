"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import AnnotatedImage from "../../components/AnnotatedImage";
import { useApp } from "../../components/AppContext";
import { formatINR, getAudit } from "../../lib/api";

const PRICE_BADGE = {
  Low: "border-emerald-400/50 bg-emerald-500/15 text-emerald-200",
  Normal: "border-gold-400/50 bg-gold-400/15 text-gold-200",
  High: "border-red-400/50 bg-red-500/20 text-red-200",
};

const FLAG_BADGE = {
  red: "border-red-400/50 bg-red-500/15 text-red-200",
  orange: "border-amber-400/50 bg-amber-500/15 text-amber-200",
  yellow: "border-yellow-400/40 bg-yellow-400/15 text-yellow-100",
  green: "border-emerald-400/40 bg-emerald-500/15 text-emerald-200",
};

function ReportContent() {
  const searchParams = useSearchParams();
  const auditIdParam = searchParams.get("id");
  const { t, activeAudit, setActiveAudit, previewImages } = useApp();

  const [audit, setAudit] = useState(activeAudit);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (auditIdParam) {
      setLoading(true);
      getAudit(auditIdParam)
        .then((data) => {
          setAudit(data);
          setActiveAudit(data);
        })
        .catch((err) => setErrorMsg(err.message || "Failed to load audit report."))
        .finally(() => setLoading(false));
    } else {
      setAudit(activeAudit);
    }
  }, [auditIdParam]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-12 w-1/2 rounded-xl skeleton-shimmer" />
        <div className="h-48 w-full rounded-3xl skeleton-shimmer" />
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div className="rounded-xl border border-red-400/40 bg-red-500/15 p-6 text-sm text-red-200">
        {errorMsg}
      </div>
    );
  }

  if (!audit) {
    return (
      <div className="glass-card rounded-3xl p-8 text-center">
        <h1 className="font-serif text-2xl font-bold text-gold-300">{t.report.title}</h1>
        <p className="mt-2 text-sm text-slate-300">
          No active audit report selected. Upload a bill or pick one from History.
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <Link href="/" className="gold-btn rounded-xl px-5 py-2.5 text-sm">
            Upload Bill
          </Link>
          <Link
            href="/history"
            className="rounded-xl border border-gold-400/40 px-5 py-2.5 text-sm text-gold-200"
          >
            View History
          </Link>
        </div>
      </div>
    );
  }

  const boxes = (audit.items || [])
    .filter((it) => Array.isArray(it.bbox) && it.bbox.length === 4)
    .map((it) => ({
      label: `${it.name}: ${it.flag_reason || "OK"}`,
      color: it.status_color || "yellow",
      bbox: it.bbox,
    }));

  const cards = [
    { label: "Total Billed", value: formatINR(audit.total_billed), accent: "text-white" },
    { label: "Payable Base", value: formatINR(audit.total_payable), accent: "text-slate-100" },
    { label: "Non-Payable", value: formatINR(audit.total_non_payable), accent: "text-amber-300" },
    { label: "Overcharge vs Ref", value: formatINR(audit.total_overcharge), accent: "text-orange-300" },
    { label: "Claimable Amount", value: formatINR(audit.total_claimable), accent: "text-emerald-300" },
    { label: "Patient Pays", value: formatINR(audit.patient_pays), accent: "text-gold-300" },
  ];

  return (
    <div className="page-enter space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold gold-gradient-text">{t.report.title}</h1>
          <p className="mt-1 text-sm text-slate-300">
            {audit.hospital_name || "Hospital"} • Bill #{audit.bill_no || "N/A"} • {audit.bill_date || ""}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href={`/medicines?id=${audit.id}`}
            className="rounded-xl border border-gold-400/45 bg-gold-400/15 px-4 py-2 text-xs font-semibold text-gold-200 hover:bg-gold-400/25"
          >
            View Medicines Table →
          </Link>
          <Link
            href={`/letter?audit_id=${audit.id}`}
            className="gold-btn rounded-xl px-4 py-2 text-xs"
          >
            Generate Appeal Letter →
          </Link>
        </div>
      </div>

      {/* Hospital Price Level Badge + Required Note */}
      <div className="glass-gold rounded-2xl p-4">
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`rounded-full border px-3 py-1 text-xs font-bold ${
              PRICE_BADGE[audit.hospital_price_level] || PRICE_BADGE.Normal
            }`}
          >
            Hospital Price Level: {audit.hospital_price_level}
          </span>
          <p className="text-xs text-slate-200">
            {audit.hospital_price_note ||
              "Prices vary by hospital and the insurer may allow higher charges; this shows where the bill is above reference so you can ask for justification."}
          </p>
        </div>
      </div>

      {/* 3D Tilt Summary Cards */}
      <div className="scene-3d grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {cards.map((c) => (
          <div key={c.label} className="glass-card tilt-3d rounded-2xl p-4">
            <div className="text-[11px] uppercase tracking-wider text-slate-400">{c.label}</div>
            <div className={`mt-1 font-serif text-xl font-bold ${c.accent}`}>{c.value}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Flags List */}
        <div className="glass-card rounded-3xl p-6 lg:col-span-7">
          <h2 className="font-serif text-xl font-bold text-gold-300">
            Audit Flags & Policy Observations ({(audit.flags || []).length})
          </h2>
          <div className="mt-4 space-y-3">
            {(audit.flags || []).length === 0 ? (
              <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">
                No discrepancy flags raised on this bill.
              </div>
            ) : (
              (audit.flags || []).map((fl, idx) => (
                <div
                  key={idx}
                  className={`rounded-xl border p-3.5 text-xs ${
                    FLAG_BADGE[fl.color] || FLAG_BADGE.yellow
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
                    <span>{fl.reason}</span>
                    {Number(fl.amount_impact) > 0 && (
                      <span>Impact: {formatINR(fl.amount_impact)}</span>
                    )}
                  </div>
                  <div className="mt-1 opacity-85">Source: {fl.source}</div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Annotated Bill Image */}
        <div className="lg:col-span-5">
          <AnnotatedImage
            imageUrl={previewImages?.[0]}
            boxes={boxes}
            title="Color-Coded Bill Highlights"
          />
        </div>
      </div>
    </div>
  );
}

export default function ReportPage() {
  return (
    <Suspense fallback={<div className="h-48 rounded-3xl skeleton-shimmer" />}>
      <ReportContent />
    </Suspense>
  );
}
