async function parseResponse(res) {
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const msg =
      (data && (data.detail || data.message || data.error)) ||
      text ||
      `Request failed with status ${res.status}`;
    throw new Error(typeof msg === "string" ? msg : JSON.stringify(msg));
  }
  return data;
}

export async function getHealth() {
  const res = await fetch("/api/health", { cache: "no-store" });
  return parseResponse(res);
}

export async function verifyDocument(file) {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch("/api/verify", { method: "POST", body: form });
  return parseResponse(res);
}

export async function extractDocuments({ bill, policy, rejectionLetter }) {
  const form = new FormData();
  form.append("bill", bill);
  if (policy) form.append("policy", policy);
  if (rejectionLetter) form.append("rejection_letter", rejectionLetter);
  const res = await fetch("/api/extract", { method: "POST", body: form });
  return parseResponse(res);
}

export async function runAudit(payload) {
  const res = await fetch("/api/audit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseResponse(res);
}

export async function listAudits() {
  const res = await fetch("/api/audits", { cache: "no-store" });
  return parseResponse(res);
}

export async function getAudit(id) {
  const res = await fetch(`/api/audits/${id}`, { cache: "no-store" });
  return parseResponse(res);
}

export async function deleteAudit(id) {
  const res = await fetch(`/api/audits/${id}`, { method: "DELETE" });
  return parseResponse(res);
}

export async function askAssistant(payload) {
  const res = await fetch("/api/assistant", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseResponse(res);
}

export async function generateLetter(payload) {
  const res = await fetch("/api/letter", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseResponse(res);
}

export async function downloadLetterPdf(payload) {
  const res = await fetch("/api/letter/pdf", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || `PDF export failed (${res.status})`);
  }
  return res.blob();
}

export async function listRejected() {
  const res = await fetch("/api/rejected", { cache: "no-store" });
  return parseResponse(res);
}

export async function patchRejected(id, payload) {
  const res = await fetch(`/api/rejected/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseResponse(res);
}

export async function deleteRejected(id) {
  const res = await fetch(`/api/rejected/${id}`, { method: "DELETE" });
  return parseResponse(res);
}

export async function getReferencePrices() {
  const res = await fetch("/api/reference-prices", { cache: "no-store" });
  return parseResponse(res);
}

export async function updateReferencePrices(items) {
  const res = await fetch("/api/reference-prices", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items }),
  });
  return parseResponse(res);
}

export function formatINR(val) {
  const num = Number(val || 0);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number.isFinite(num) ? num : 0);
}
