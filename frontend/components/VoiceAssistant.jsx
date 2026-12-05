"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { askAssistant, formatINR } from "../lib/api";
import { LANGUAGES } from "../lib/i18n";
import { useApp } from "./AppContext";

function routeToPageKey(pathname) {
  if (!pathname || pathname === "/") return "home";
  const seg = pathname.replace(/^\//, "").split("/")[0];
  return seg || "home";
}

export default function VoiceAssistant() {
  const pathname = usePathname();
  const { language, setLanguage, t, activeAudit, verifyResult, draftExtraction } = useApp();

  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([]);
  const [listening, setListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [speechSupported, setSpeechSupported] = useState(true);
  const [voiceWarning, setVoiceWarning] = useState("");

  const recognitionRef = useRef(null);
  const pageKey = routeToPageKey(pathname);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    setSpeechSupported(Boolean(SpeechRec));
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const checkVoices = () => {
      const voices = window.speechSynthesis.getVoices() || [];
      if (voices.length > 0 && language === "kn-IN") {
        const hasKn = voices.some((v) => v.lang && v.lang.toLowerCase().startsWith("kn"));
        setVoiceWarning(hasKn ? "" : t.assistant.noKannadaVoice);
      } else {
        setVoiceWarning("");
      }
    };
    checkVoices();
    window.speechSynthesis.onvoiceschanged = checkVoices;
    return () => {
      if (window.speechSynthesis) window.speechSynthesis.onvoiceschanged = null;
    };
  }, [language, t.assistant.noKannadaVoice]);

  function speakText(text) {
    if (typeof window === "undefined" || !("speechSynthesis" in window) || !text) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = language;
      const voices = window.speechSynthesis.getVoices() || [];
      const exact = voices.find((v) => v.lang?.toLowerCase() === language.toLowerCase());
      const prefix = voices.find((v) => v.lang?.toLowerCase().startsWith(language.split("-")[0]));
      if (exact || prefix) utter.voice = exact || prefix;
      window.speechSynthesis.speak(utter);
    } catch {
      // Text fallback already visible in chat
    }
  }

  function stopSpeaking() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  function buildLocalSummary() {
    if (activeAudit) {
      return {
        hospital_name: activeAudit.hospital_name,
        bill_no: activeAudit.bill_no,
        total_billed: activeAudit.total_billed,
        total_tax: activeAudit.total_tax,
        total_non_payable: activeAudit.total_non_payable,
        total_overcharge: activeAudit.total_overcharge,
        total_claimable: activeAudit.total_claimable,
        patient_pays: activeAudit.patient_pays,
        hospital_price_level: activeAudit.hospital_price_level,
        items: (activeAudit.items || []).slice(0, 20),
        flags: (activeAudit.flags || []).slice(0, 20),
      };
    }
    if (verifyResult) {
      return {
        verdict: verifyResult.verdict,
        complaint_summary: verifyResult.complaint_summary,
        extracted_details: verifyResult.extracted_details,
        checks: verifyResult.checks,
      };
    }
    if (draftExtraction) {
      return draftExtraction;
    }
    return { note: "No active audit loaded yet on this page." };
  }

  function handleGuideMe() {
    const guideText = t.assistant.guides[pageKey] || t.assistant.guides.home;
    setMessages((prev) => [...prev, { role: "assistant", text: guideText }]);
    speakText(guideText);
  }

  function handleReadResults() {
    let text = "";
    if (pageKey === "verify" && verifyResult) {
      text = `Verdict: ${verifyResult.verdict}. ${verifyResult.complaint_summary || ""}`;
    } else if (activeAudit) {
      const overItems = (activeAudit.items || []).filter((i) => Number(i.overcharge) > 0);
      const overStr =
        overItems.length > 0
          ? ` Overpriced items: ${overItems
              .slice(0, 3)
              .map((i) => `${i.name} is ${formatINR(i.overcharge)} above reference`)
              .join("; ")}.`
          : "";
      text = `Hospital ${activeAudit.hospital_name || "bill"}. Total billed ${formatINR(
        activeAudit.total_billed
      )}. Total overcharge ${formatINR(activeAudit.total_overcharge)}. Claimable amount ${formatINR(
        activeAudit.total_claimable
      )}. Patient pays ${formatINR(activeAudit.patient_pays)}.${overStr}`;
    } else if (verifyResult) {
      text = `Authenticity verdict is ${verifyResult.verdict}. ${verifyResult.complaint_summary || ""}`;
    } else {
      text = t.assistant.guides[pageKey] || t.assistant.guides.home;
    }
    setMessages((prev) => [...prev, { role: "assistant", text }]);
    speakText(text);
  }

  async function submitQuestion(textToAsk) {
    const q = (textToAsk ?? question).trim();
    if (!q) return;
    setErrorMsg("");
    setMessages((prev) => [...prev, { role: "user", text: q }]);
    setQuestion("");
    setLoading(true);
    try {
      const res = await askAssistant({
        question: q,
        language,
        page: pageKey,
        audit_id: activeAudit?.id || null,
        audit_summary: buildLocalSummary(),
      });
      const reply = res.reply || "Needs review / please check with your insurer.";
      setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
      speakText(reply);
    } catch (err) {
      setErrorMsg(err.message || "Failed to get assistant response.");
    } finally {
      setLoading(false);
    }
  }

  function toggleListening() {
    if (typeof window === "undefined") return;
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setSpeechSupported(false);
      return;
    }
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    setErrorMsg("");
    const rec = new SpeechRec();
    rec.lang = language;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      setListening(false);
      if (transcript.trim()) {
        submitQuestion(transcript.trim());
      }
    };
    rec.onerror = (event) => {
      setListening(false);
      setErrorMsg(`Voice input error (${event.error || "mic unavailable"}). You can type your question below.`);
    };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-3 sm:bottom-6 sm:right-6">
      {open && (
        <div className="glass-card w-[calc(100vw-2rem)] max-w-md rounded-2xl p-4 shadow-2xl">
          <div className="flex items-center justify-between border-b border-gold-400/20 pb-3">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gold-400/20 text-gold-300">
                <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z" />
                </svg>
              </span>
              <div>
                <h3 className="text-sm font-semibold text-gold-300">{t.assistant.title}</h3>
                <p className="text-[11px] text-slate-400">Hindi • English • Kannada</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                setOpen(false);
              }}
              className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              aria-label="Close voice assistant"
            >
              ✕
            </button>
          </div>

          {/* Language pills */}
          <div className="mt-2.5 flex items-center justify-between gap-2">
            <div className="flex gap-1">
              {LANGUAGES.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => setLanguage(l.code)}
                  className={`rounded-md px-2 py-1 text-xs font-medium ${
                    language === l.code
                      ? "bg-gold-400 text-navy-950"
                      : "bg-white/5 text-slate-300 hover:bg-white/10"
                  }`}
                >
                  {l.native}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={stopSpeaking}
              className="text-xs text-slate-400 hover:text-gold-300"
            >
              Mute TTS
            </button>
          </div>

          {/* Quick guide & read aloud buttons */}
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleGuideMe}
              className="rounded-lg border border-gold-400/30 bg-gold-400/10 px-2.5 py-1.5 text-xs font-medium text-gold-200 hover:bg-gold-400/20"
            >
              {t.assistant.guideMe}
            </button>
            <button
              type="button"
              onClick={handleReadResults}
              className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/20"
            >
              {t.assistant.readResults}
            </button>
          </div>

          {!speechSupported && (
            <p className="mt-2 rounded-lg border border-amber-400/30 bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-200">
              {t.assistant.unsupported}
            </p>
          )}
          {voiceWarning && (
            <p className="mt-2 rounded-lg border border-amber-400/30 bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-200">
              {voiceWarning}
            </p>
          )}

          {/* Chat log */}
          <div className="mt-3 max-h-52 space-y-2 overflow-y-auto rounded-xl bg-navy-950/60 p-2.5 text-xs">
            {messages.length === 0 ? (
              <p className="text-slate-400">
                {t.assistant.guides[pageKey] || t.assistant.guides.home}
              </p>
            ) : (
              messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`rounded-lg px-2.5 py-2 ${
                    m.role === "user"
                      ? "ml-6 bg-gold-400/20 text-gold-100"
                      : "mr-4 bg-white/10 text-slate-100"
                  }`}
                >
                  {m.text}
                </div>
              ))
            )}
            {loading && <div className="h-6 rounded-lg skeleton-shimmer" />}
          </div>

          {errorMsg && (
            <p className="mt-2 rounded-lg border border-red-400/40 bg-red-500/15 px-2.5 py-1.5 text-xs text-red-200">
              {errorMsg}
            </p>
          )}

          {/* Input + Mic + Send */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitQuestion();
            }}
            className="mt-3 flex items-center gap-2"
          >
            <button
              type="button"
              onClick={toggleListening}
              disabled={!speechSupported || loading}
              className={`shrink-0 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                listening
                  ? "animate-pulse bg-red-500 text-white"
                  : "border border-gold-400/40 bg-navy-800 text-gold-300 hover:bg-navy-700 disabled:opacity-40"
              }`}
            >
              {listening ? t.assistant.listening : `🎤 ${t.assistant.speak}`}
            </button>
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={t.assistant.placeholder}
              className="min-w-0 flex-1 rounded-xl border border-gold-400/25 bg-navy-950/80 px-3 py-2 text-xs text-white placeholder-slate-400 focus:border-gold-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !question.trim()}
              className="gold-btn shrink-0 rounded-xl px-3 py-2 text-xs"
            >
              {t.assistant.send}
            </button>
          </form>
        </div>
      )}

      {/* Floating toggle button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="gold-btn flex items-center gap-2 rounded-full px-4 py-3 text-sm shadow-2xl"
        aria-label={t.assistant.title}
      >
        <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z" />
        </svg>
        <span>{t.assistant.title}</span>
      </button>
    </div>
  );
}
