"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AnnotatedImage from "../../components/AnnotatedImage";
import { useApp } from "../../components/AppContext";
import { runAudit } from "../../lib/api";

const CATEGORIES = ["Medicine", "Injection", "Consumable", "Test", "Room", "Other"];

export default function ReviewPage() {
  const router = useRouter();
  const { t, draftExtraction, previewImages, setActiveAudit, verifyResult } = useApp();

  const [hospitalName, setHospitalName] = useState("");
  const [billNo, setBillNo] = useState("");
  const [billDate, setBillDate] = useState("");
  const [patientName, setPatientName] = useState("");
  const [items, setItems] = useState([]);
  const [policy, setPolicy] = useState({
    insurer_name: "",
    policy_no: "",
    copay_pct: "",
    deductible: "",
    room_rent_limit: "",
    room_rent_clause: "",
    medicine_coverage_pct: "",
    medicine_limit: "",
    medicine_clause: "",
    sub_limits: [],
    exclusions: [],
  });
  const [rejection, setRejection] = useState({});
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const ext = draftExtraction?.extracted || {};
    const b = ext.bill || {};
    const p = ext.policy || {};
    const r = ext.rejection || {};

    setHospitalName(b.hospital_name || "");
    setBillNo(b.bill_no || "");
    setBillDate(b.bill_date || "");
    setPatientName(b.patient_name || "");
    setItems(
      (b.items || []).map((it) => ({
        name: it.name || "",
        category: it.category || "Medicine",
        quantity: it.quantity ?? 1,
        unit_price: it.unit_price ?? 0,
        billed_amount: it.billed_amount ?? 0,
        tax: it.tax ?? 0,
        mrp: it.mrp ?? "",
        already_claimed: it.already_claimed ?? 0,
        bbox: it.bbox || [],
      }))
    );
    setPolicy({
      insurer_name: p.insurer_name || "",
      policy_no: p.policy_no || "",
      copay_pct: p.copay_pct ?? "",
      deductible: p.deductible ?? "",
      room_rent_limit: p.room_rent_limit ?? "",
      room_rent_clause: p.room_rent_clause || "",
      medicine_coverage_pct: p.medicine_coverage_pct ?? "",
      medicine_limit: p.medicine_limit ?? "",
      medicine_clause: p.medicine_clause || "",
      sub_limits: p.sub_limits || [],
      exclusions: p.exclusions || [],
    });
    setRejection(r);
  }, [draftExtraction]);

  function updateItem(idx, key, val) {
    setItems((prev) =>
      prev.map((it, i) => (i === idx ? { ...it, [key]: val } : it))
    );
  }

  function addItemRow() {
    setItems((prev) => [
      ...prev,
      {
        name: "",
        category: "Medicine",
        quantity: 1,
        unit_price: 0,
        billed_amount: 0,
        tax: 0,
        mrp: "",
        already_claimed: 0,
        bbox: [],
      },
    ]);
  }

  function removeItemRow(idx) {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleRunAudit() {
    if (items.length === 0) {
      setErrorMsg("Add at least one bill item before running the audit.");
      return;
    }
    setErrorMsg("");
    setLoading(true);
    try {
      const cleanPolicy = {
        ...policy,
        copay_pct: policy.copay_pct === "" ? null : Number(policy.copay_pct),
        deductible: policy.deductible === "" ? null : Number(policy.deductible),
        room_rent_limit: policy.room_rent_limit === "" ? null : Number(policy.room_rent_limit),
        medicine_coverage_pct:
          policy.medicine_coverage_pct === "" ? null : Number(policy.medicine_coverage_pct),
        medicine_limit: policy.medicine_limit === "" ? null : Number(policy.medicine_limit),
      };

      const cleanItems = items.map((it) => ({
        ...it,
        quantity: Number(it.quantity || 1),
        unit_price: Number(it.unit_price || 0),
        billed_amount: Number(it.billed_amount || 0),
        tax: Number(it.tax || 0),
        mrp: it.mrp === "" || it.mrp === null ? null : Number(it.mrp),
        already_claimed: Number(it.already_claimed || 0),
      }));

      const audit = await runAudit({
        document_id: draftExtraction?.document_id || verifyResult?.document_id || null,
        hospital_name: hospitalName,
        bill_no: billNo,
        bill_date: billDate,
        patient_name: patientName,
        items: cleanItems,
        policy: cleanPolicy,
        rejection,
      });
      setActiveAudit(audit);
      router.push(`/report?id=${audit.id}`);
    } catch (err) {
      setErrorMsg(err.message || "Audit failed.");
    } finally {
      setLoading(false);
    }
  }

  const boxes = items
    .filter((it) => Array.isArray(it.bbox) && it.bbox.length === 4)
    .map((it) => ({
      label: `${it.name} (₹${it.billed_amount})`,
      color: "green",
      bbox: it.bbox,
    }));

  return (
    <div className="page-enter space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold gold-gradient-text">{t.review.title}</h1>
          <p className="mt-1 text-sm text-slate-300">{t.review.sub}</p>
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={handleRunAudit}
          className="gold-btn rounded-xl px-5 py-3 text-sm"
        >
          {loading ? "Auditing in Python..." : t.review.runAudit}
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-400/40 bg-red-500/15 px-4 py-3 text-sm text-red-200">
          {errorMsg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          {/* Bill Metadata */}
          <div className="glass-card rounded-3xl p-5">
            <h2 className="font-serif text-lg font-bold text-gold-300">Hospital & Bill Metadata</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <input
                value={hospitalName}
                onChange={(e) => setHospitalName(e.target.value)}
                placeholder="Hospital Name"
                className="rounded-xl border border-gold-400/25 bg-navy-950/70 px-3 py-2 text-sm text-white"
              />
              <input
                value={billNo}
                onChange={(e) => setBillNo(e.target.value)}
                placeholder="Bill Number"
                className="rounded-xl border border-gold-400/25 bg-navy-950/70 px-3 py-2 text-sm text-white"
              />
              <input
                value={billDate}
                onChange={(e) => setBillDate(e.target.value)}
                placeholder="Bill Date (YYYY-MM-DD)"
                className="rounded-xl border border-gold-400/25 bg-navy-950/70 px-3 py-2 text-sm text-white"
              />
              <input
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                placeholder="Patient Name"
                className="rounded-xl border border-gold-400/25 bg-navy-950/70 px-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          {/* Extracted Line Items */}
          <div className="glass-card rounded-3xl p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-lg font-bold text-gold-300">
                Extracted Line Items ({items.length})
              </h2>
              <button
                type="button"
                onClick={addItemRow}
                className="rounded-lg border border-gold-400/40 bg-gold-400/15 px-3 py-1.5 text-xs font-semibold text-gold-200 hover:bg-gold-400/25"
              >
                + Add Item
              </button>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-xs">
                <thead>
                  <tr className="border-b border-gold-400/20 text-slate-400">
                    <th className="py-2 pr-2">Name</th>
                    <th className="py-2 pr-2">Category</th>
                    <th className="py-2 pr-2">Qty</th>
                    <th className="py-2 pr-2">Unit ₹</th>
                    <th className="py-2 pr-2">Billed ₹</th>
                    <th className="py-2 pr-2">Tax ₹</th>
                    <th className="py-2 pr-2">MRP ₹</th>
                    <th className="py-2 pr-2">Claimed Earlier ₹</th>
                    <th className="py-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="py-2 pr-2">
                        <input
                          value={it.name}
                          onChange={(e) => updateItem(idx, "name", e.target.value)}
                          className="w-40 rounded-lg border border-white/15 bg-navy-950/70 px-2 py-1 text-white"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <select
                          value={it.category}
                          onChange={(e) => updateItem(idx, "category", e.target.value)}
                          className="rounded-lg border border-white/15 bg-navy-950/70 px-2 py-1 text-white"
                        >
                          {CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="number"
                          step="any"
                          value={it.quantity}
                          onChange={(e) => updateItem(idx, "quantity", e.target.value)}
                          className="w-16 rounded-lg border border-white/15 bg-navy-950/70 px-2 py-1 text-white"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="number"
                          step="any"
                          value={it.unit_price}
                          onChange={(e) => updateItem(idx, "unit_price", e.target.value)}
                          className="w-20 rounded-lg border border-white/15 bg-navy-950/70 px-2 py-1 text-white"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="number"
                          step="any"
                          value={it.billed_amount}
                          onChange={(e) => updateItem(idx, "billed_amount", e.target.value)}
                          className="w-20 rounded-lg border border-white/15 bg-navy-950/70 px-2 py-1 text-white"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="number"
                          step="any"
                          value={it.tax}
                          onChange={(e) => updateItem(idx, "tax", e.target.value)}
                          className="w-16 rounded-lg border border-white/15 bg-navy-950/70 px-2 py-1 text-white"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="number"
                          step="any"
                          value={it.mrp}
                          placeholder="-"
                          onChange={(e) => updateItem(idx, "mrp", e.target.value)}
                          className="w-16 rounded-lg border border-white/15 bg-navy-950/70 px-2 py-1 text-white"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="number"
                          step="any"
                          value={it.already_claimed}
                          onChange={(e) => updateItem(idx, "already_claimed", e.target.value)}
                          className="w-20 rounded-lg border border-white/15 bg-navy-950/70 px-2 py-1 text-white"
                        />
                      </td>
                      <td className="py-2">
                        <button
                          type="button"
                          onClick={() => removeItemRow(idx)}
                          className="rounded px-2 py-1 text-red-300 hover:bg-red-500/20"
                        >
                          ✕
                        </button>
                      </td>
                    </tr>
                  ))}
                  {items.length === 0 && (
                    <tr>
                      <td colSpan={9} className="py-6 text-center text-slate-400">
                        No items extracted yet. Upload a bill + policy on Home or click &quot;+ Add Item&quot;.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Policy Rules */}
          <div className="glass-card rounded-3xl p-5">
            <h2 className="font-serif text-lg font-bold text-gold-300">
              Policy Limits & Clauses (Leave blank if not in uploaded policy)
            </h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <input
                value={policy.insurer_name}
                onChange={(e) => setPolicy({ ...policy, insurer_name: e.target.value })}
                placeholder="Insurer Name"
                className="rounded-xl border border-gold-400/25 bg-navy-950/70 px-3 py-2 text-xs text-white"
              />
              <input
                value={policy.policy_no}
                onChange={(e) => setPolicy({ ...policy, policy_no: e.target.value })}
                placeholder="Policy Number"
                className="rounded-xl border border-gold-400/25 bg-navy-950/70 px-3 py-2 text-xs text-white"
              />
              <input
                type="number"
                value={policy.copay_pct}
                onChange={(e) => setPolicy({ ...policy, copay_pct: e.target.value })}
                placeholder="Co-pay % (e.g. 10)"
                className="rounded-xl border border-gold-400/25 bg-navy-950/70 px-3 py-2 text-xs text-white"
              />
              <input
                type="number"
                value={policy.deductible}
                onChange={(e) => setPolicy({ ...policy, deductible: e.target.value })}
                placeholder="Deductible ₹"
                className="rounded-xl border border-gold-400/25 bg-navy-950/70 px-3 py-2 text-xs text-white"
              />
              <input
                type="number"
                value={policy.room_rent_limit}
                onChange={(e) => setPolicy({ ...policy, room_rent_limit: e.target.value })}
                placeholder="Room Rent Limit / day ₹"
                className="rounded-xl border border-gold-400/25 bg-navy-950/70 px-3 py-2 text-xs text-white"
              />
              <input
                type="number"
                value={policy.medicine_coverage_pct}
                onChange={(e) => setPolicy({ ...policy, medicine_coverage_pct: e.target.value })}
                placeholder="Medicine Coverage % (e.g. 45)"
                className="rounded-xl border border-gold-400/25 bg-navy-950/70 px-3 py-2 text-xs text-white"
              />
            </div>

            {policy.sub_limits?.length > 0 && (
              <div className="mt-3 rounded-xl border border-white/10 bg-navy-950/60 p-3 text-xs">
                <div className="font-semibold text-gold-200">Extracted Sub-limits:</div>
                <ul className="mt-1 space-y-1 text-slate-300">
                  {policy.sub_limits.map((s, i) => (
                    <li key={i}>
                      • {s.category}: {s.coverage_pct != null ? `${s.coverage_pct}%` : ""}{" "}
                      {s.limit_amount != null ? `Cap ₹${s.limit_amount}` : ""} [{s.clause_ref || "Clause"}]
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {policy.exclusions?.length > 0 && (
              <div className="mt-3 rounded-xl border border-amber-400/25 bg-amber-500/10 p-3 text-xs">
                <div className="font-semibold text-amber-200">Extracted Exclusions:</div>
                <ul className="mt-1 space-y-1 text-amber-100">
                  {policy.exclusions.map((ex, i) => (
                    <li key={i}>
                      • {ex.item_pattern}: {ex.reason} [{ex.clause_ref || "Exclusion"}]
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* Right: Annotated Bill Preview */}
        <div className="lg:col-span-4">
          <AnnotatedImage
            imageUrl={draftExtraction?.bill_preview_images?.[0] || previewImages?.[0]}
            boxes={boxes}
            title="Extracted Item Bounding Boxes"
          />
        </div>
      </div>
    </div>
  );
}
