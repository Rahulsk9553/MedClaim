"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useApp } from "../../components/AppContext";
import {
  formatINR,
  getAudit,
  getReferencePrices,
  updateReferencePrices,
} from "../../lib/api";

const PRICE_BADGE = {
  Low: "border-emerald-400/50 bg-emerald-500/15 text-emerald-200",
  Normal: "border-gold-400/50 bg-gold-400/15 text-gold-200",
  High: "border-red-400/50 bg-red-500/20 text-red-200",
};

function MedicinesContent() {
  const searchParams = useSearchParams();
  const auditIdParam = searchParams.get("id");
  const { t, activeAudit, setActiveAudit } = useApp();

  const [audit, setAudit] = useState(activeAudit);
  const [refs, setRefs] = useState([]);
  const [showRefs, setShowRefs] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [loading, setLoading] = useState(false);
  const [savingRefs, setSavingRefs] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (auditIdParam) {
      setLoading(true);
      getAudit(auditIdParam)
        .then((d) => {
          setAudit(d);
          setActiveAudit(d);
        })
        .catch((err) => setErrorMsg(err.message || "Failed to load audit."))
        .finally(() => setLoading(false));
    } else {
      setAudit(activeAudit);
    }

    getReferencePrices()
      .then((res) => setRefs(res.items || []))
      .catch(() => {});
  }, [auditIdParam]);

  function updateRefRow(idx, key, val) {
    setRefs((prev) => prev.map((r, i) => (i === idx ? { ...r, [key]: val } : r)));
  }

  function addRefRow() {
    setRefs((prev) => [
      ...prev,
      {
        name: "",
        category: "Medicine",
        price: 0,
        tax_rate: 5,
        non_payable_demo: 0,
        source: "DEMO",
      },
    ]);
  }

  function removeRefRow(idx) {
    setRefs((prev) => prev.filter((_, i) => i !== idx));
  }

  async function saveRefs() {
    setErrorMsg("");
    setStatusMsg("");
    setSavingRefs(true);
    try {
      const cleaned = refs
        .filter((r) => r.name.trim())
        .map((r) => ({
          ...r,
          price: Number(r.price || 0),
          tax_rate: Number(r.tax_rate || 0),
          non_payable_demo: Number(r.non_payable_demo ? 1 : 0),
          source: "DEMO",
        }));
      const res = await updateReferencePrices(cleaned);
      setRefs(res.items || []);
      setStatusMsg("DEMO reference price table saved to SQLite.");
    } catch (err) {
      setErrorMsg(err.message || "Failed to save reference prices.");
    } finally {
      setSavingRefs(false);
    }
  }

  const items = audit?.items || [];
  const normSearch = searchQuery.trim().toLowerCase();

  const filteredAuditItems = items.filter((it) => {
    const matchesCat = categoryFilter === "All" || (it.category || "").toLowerCase() === categoryFilter.toLowerCase();
    const matchesQuery =
      !normSearch ||
      (it.name || "").toLowerCase().includes(normSearch) ||
      (it.reference_source || "").toLowerCase().includes(normSearch);
    return matchesCat && matchesQuery;
  });

  const filteredRefs = refs
    .map((r, idx) => ({ ...r, _idx: idx }))
    .filter((r) => {
      const matchesCat = categoryFilter === "All" || (r.category || "").toLowerCase() === categoryFilter.toLowerCase();
      const matchesQuery = !normSearch || (r.name || "").toLowerCase().includes(normSearch);
      return matchesCat && matchesQuery;
    });

  return (
    <div className="page-enter space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold gold-gradient-text">{t.medicines.title}</h1>
          <p className="mt-1 text-sm text-slate-300">{t.medicines.sub}</p>
        </div>
        <button
          type="button"
          onClick={() => setShowRefs((v) => !v)}
          className="rounded-xl border border-gold-400/45 bg-gold-400/15 px-4 py-2 text-xs font-semibold text-gold-200 hover:bg-gold-400/25"
        >
          {showRefs ? "Hide DEMO Reference Table" : "Show DEMO Reference Table"}
        </button>
      </div>

      {/* Search & Category Filter */}
      <div className="glass-card flex flex-wrap items-center gap-3 rounded-2xl p-4">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search medicine or item name..."
          className="min-w-[220px] flex-1 rounded-xl border border-gold-400/25 bg-navy-950/75 px-3.5 py-2 text-xs text-white placeholder-slate-400 focus:border-gold-400 focus:outline-none"
        />
        <div className="flex flex-wrap gap-1.5">
          {["All", "Medicine", "Injection", "Consumable", "Test", "Room"].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                categoryFilter === cat
                  ? "bg-gold-400 text-navy-950"
                  : "border border-white/15 bg-navy-950/50 text-slate-300 hover:text-gold-200"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {loading && <div className="h-40 rounded-3xl skeleton-shimmer" />}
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

      {audit ? (
        <>
          {/* Hospital price level badge + disclaimer */}
          <div className="glass-gold rounded-2xl p-4">
            <div className="flex flex-wrap items-center gap-3">
              <span
                className={`rounded-full border px-3 py-1 text-xs font-bold ${
                  PRICE_BADGE[audit.hospital_price_level] || PRICE_BADGE.Normal
                }`}
              >
                Hospital Price Level: {audit.hospital_price_level}
              </span>
              <span className="rounded border border-gold-400/40 bg-gold-400/15 px-2 py-0.5 text-[11px] font-bold text-gold-300">
                DEMO Reference Rates
              </span>
              <p className="text-xs text-slate-200">
                Prices vary by hospital and the insurer may allow higher charges; this shows where the bill is above reference so you can ask for justification.
              </p>
            </div>
          </div>

          {/* Medicine-wise table */}
          <div className="glass-card rounded-3xl p-5">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px] text-left text-xs">
                <thead>
                  <tr className="border-b border-gold-400/25 text-slate-300">
                    <th className="py-3 pr-3">Medicine / Item Name</th>
                    <th className="py-3 pr-3">Category</th>
                    <th className="py-3 pr-3">Qty</th>
                    <th className="py-3 pr-3">Billed Price</th>
                    <th className="py-3 pr-3">Tax / Fees</th>
                    <th className="py-3 pr-3">Reference Price &amp; Matched Name</th>
                    <th className="py-3 pr-3">Overcharge</th>
                    <th className="py-3 pr-3">Policy Limit Applied</th>
                    <th className="py-3 pr-3">Claimable</th>
                    <th className="py-3 pr-3">Already Claimed</th>
                    <th className="py-3">Remaining Limit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {filteredAuditItems.map((it, idx) => {
                    const hasOvercharge = Number(it.overcharge || 0) > 0;
                    const needsReview =
                      it.policy_limit_applied === "Needs review" || it.reference_source === "Needs review";
                    return (
                      <tr
                        key={it.id || idx}
                        className={
                          hasOvercharge
                            ? "bg-amber-500/15"
                            : needsReview
                            ? "bg-yellow-500/5"
                            : ""
                        }
                      >
                        <td className="py-3 pr-3 font-medium text-white">
                          <div>{it.name}</div>
                          {it.flag_reason && (
                            <div className="mt-0.5 text-[11px] text-slate-300">{it.flag_reason}</div>
                          )}
                        </td>
                        <td className="py-3 pr-3 text-slate-300">{it.category}</td>
                        <td className="py-3 pr-3 text-slate-200">{it.quantity}</td>
                        <td className="py-3 pr-3 font-medium text-white">{formatINR(it.billed_amount)}</td>
                        <td className="py-3 pr-3 text-slate-300">{formatINR(it.tax)}</td>
                        <td className="py-3 pr-3">
                          {it.reference_price != null ? (
                            <div>
                              <div>
                                <span className="font-medium text-gold-200">
                                  {formatINR(it.reference_price)}
                                </span>
                                <span className="ml-1.5 rounded bg-gold-400/20 px-1.5 py-0.5 text-[10px] font-bold text-gold-300">
                                  {it.reference_source?.includes("DEMO") ? "DEMO" : "MRP"}
                                </span>
                              </div>
                              {it.reference_source && (
                                <div className="mt-0.5 text-[10px] text-slate-300">
                                  {it.reference_source}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="rounded bg-yellow-500/20 px-2 py-0.5 text-[11px] text-yellow-200">
                              Needs review
                            </span>
                          )}
                        </td>
                        <td className="py-3 pr-3">
                          {hasOvercharge ? (
                            <div className="font-bold text-amber-300">
                              +{formatINR(it.overcharge)}
                              <div className="text-[10px] font-normal text-amber-200">
                                Ref {formatINR(it.reference_price)}, Billed {formatINR(it.billed_amount)} ={" "}
                                {formatINR(it.overcharge)} extra
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-400">₹0.00</span>
                          )}
                        </td>
                        <td className="py-3 pr-3 text-slate-200">{it.policy_limit_applied}</td>
                        <td className="py-3 pr-3 font-semibold text-emerald-300">
                          {formatINR(it.claimable)}
                        </td>
                        <td className="py-3 pr-3 text-slate-300">{formatINR(it.already_claimed)}</td>
                        <td className="py-3 text-slate-300">
                          {it.remaining_limit != null ? formatINR(it.remaining_limit) : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-gold-400/40 bg-navy-950/70 font-bold text-white">
                    <td colSpan={3} className="py-3 pr-3 text-gold-300">
                      GRAND TOTALS (incl. tax in Total Billed)
                    </td>
                    <td className="py-3 pr-3">{formatINR(audit.total_billed)}</td>
                    <td className="py-3 pr-3">{formatINR(audit.total_tax)}</td>
                    <td className="py-3 pr-3 text-slate-400">—</td>
                    <td className="py-3 pr-3 text-amber-300">{formatINR(audit.total_overcharge)}</td>
                    <td className="py-3 pr-3 text-slate-400">
                      Non-payable: {formatINR(audit.total_non_payable)}
                    </td>
                    <td className="py-3 pr-3 text-emerald-300">{formatINR(audit.total_claimable)}</td>
                    <td className="py-3 pr-3">{formatINR(audit.total_claimed_so_far)}</td>
                    <td className="py-3 text-gold-300">{formatINR(audit.total_remaining)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="glass-card rounded-3xl p-8 text-center">
          <p className="text-sm text-slate-300">
            No audit loaded yet. Upload a bill on Home or open one from History to see line-by-line medicine pricing.
          </p>
          <Link href="/" className="gold-btn mt-4 inline-block rounded-xl px-5 py-2.5 text-sm">
            Go to Upload
          </Link>
        </div>
      )}

      {/* Editable DEMO Reference Prices Table */}
      {showRefs && (
        <div className="glass-card rounded-3xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-xl font-bold text-gold-300">
                {t.medicines.demoRefTitle}{" "}
                <span className="ml-2 rounded bg-gold-400/20 px-2 py-0.5 text-xs text-gold-300">
                  DEMO
                </span>
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Fictional baseline rates for offline testing. Edit prices, GST %, or non-payable flags and save.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={addRefRow}
                className="rounded-lg border border-gold-400/40 bg-gold-400/10 px-3 py-1.5 text-xs font-semibold text-gold-200"
              >
                + Add DEMO Item
              </button>
              <button
                type="button"
                disabled={savingRefs}
                onClick={saveRefs}
                className="gold-btn rounded-lg px-4 py-1.5 text-xs"
              >
                {savingRefs ? "Saving..." : "Save Table"}
              </button>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="border-b border-white/15 text-slate-400">
                  <th className="py-2 pr-2">Medicine / Item Name</th>
                  <th className="py-2 pr-2">Category</th>
                  <th className="py-2 pr-2">DEMO Unit Price ₹</th>
                  <th className="py-2 pr-2">DEMO GST %</th>
                  <th className="py-2 pr-2">Non-Payable (DEMO)</th>
                  <th className="py-2 pr-2">Source</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {filteredRefs.map((r) => (
                  <tr key={r._idx}>
                    <td className="py-2 pr-2">
                      <input
                        value={r.name}
                        onChange={(e) => updateRefRow(r._idx, "name", e.target.value)}
                        className="w-52 rounded-lg border border-white/15 bg-navy-950/70 px-2 py-1 font-medium text-white"
                      />
                    </td>
                    <td className="py-2 pr-2">
                      <input
                        value={r.category}
                        onChange={(e) => updateRefRow(r._idx, "category", e.target.value)}
                        className="w-28 rounded-lg border border-white/15 bg-navy-950/70 px-2 py-1 text-white"
                      />
                    </td>
                    <td className="py-2 pr-2">
                      <input
                        type="number"
                        step="any"
                        value={r.price}
                        onChange={(e) => updateRefRow(r._idx, "price", e.target.value)}
                        className="w-24 rounded-lg border border-white/15 bg-navy-950/70 px-2 py-1 text-white"
                      />
                    </td>
                    <td className="py-2 pr-2">
                      <input
                        type="number"
                        step="any"
                        value={r.tax_rate}
                        onChange={(e) => updateRefRow(r._idx, "tax_rate", e.target.value)}
                        className="w-20 rounded-lg border border-white/15 bg-navy-950/70 px-2 py-1 text-white"
                      />
                    </td>
                    <td className="py-2 pr-2">
                      <input
                        type="checkbox"
                        checked={Boolean(r.non_payable_demo)}
                        onChange={(e) =>
                          updateRefRow(r._idx, "non_payable_demo", e.target.checked ? 1 : 0)
                        }
                      />
                    </td>
                    <td className="py-2 pr-2">
                      <span className="rounded bg-gold-400/20 px-2 py-0.5 text-[10px] font-bold text-gold-300">
                        DEMO
                      </span>
                    </td>
                    <td className="py-2">
                      <button
                        type="button"
                        onClick={() => removeRefRow(r._idx)}
                        className="rounded px-2 py-1 text-red-300 hover:bg-red-500/20"
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default function MedicinesPage() {
  return (
    <Suspense fallback={<div className="h-48 rounded-3xl skeleton-shimmer" />}>
      <MedicinesContent />
    </Suspense>
  );
}
