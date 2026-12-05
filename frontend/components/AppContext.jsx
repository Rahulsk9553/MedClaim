"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { getHealth } from "../lib/api";
import { getTranslations } from "../lib/i18n";

const AppContext = createContext(null);

const STORAGE_KEY = "medclaim_audit_session_v2";

export function AppProvider({ children }) {
  const [language, setLanguage] = useState("en-IN");
  const [verifyResult, setVerifyResult] = useState(null);
  const [draftExtraction, setDraftExtraction] = useState(null);
  const [activeAudit, setActiveAudit] = useState(null);
  const [previewImages, setPreviewImages] = useState([]);
  const [healthInfo, setHealthInfo] = useState(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.language) setLanguage(parsed.language);
        if (parsed.verifyResult) setVerifyResult(parsed.verifyResult);
        if (parsed.draftExtraction) setDraftExtraction(parsed.draftExtraction);
        if (parsed.activeAudit) setActiveAudit(parsed.activeAudit);
        if (parsed.previewImages) setPreviewImages(parsed.previewImages);
      }
    } catch {
      // Ignore corrupted sessionStorage
    }
    setHydrated(true);

    getHealth()
      .then(setHealthInfo)
      .catch(() => setHealthInfo(null));
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      const payload = {
        language,
        verifyResult,
        draftExtraction,
        activeAudit,
        previewImages: (previewImages || []).slice(0, 1), // keep sessionStorage under quota
      };
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors on large base64 previews
    }
  }, [language, verifyResult, draftExtraction, activeAudit, previewImages, hydrated]);

  const t = getTranslations(language);

  return (
    <AppContext.Provider
      value={{
        language,
        setLanguage,
        t,
        verifyResult,
        setVerifyResult,
        draftExtraction,
        setDraftExtraction,
        activeAudit,
        setActiveAudit,
        previewImages,
        setPreviewImages,
        healthInfo,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
