"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useApp } from "./AppContext";
import { LANGUAGES } from "../lib/i18n";

export default function Navbar() {
  const pathname = usePathname();
  const { language, setLanguage, t, healthInfo } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { href: "/", label: t.nav.upload },
    { href: "/verify", label: t.nav.verify },
    { href: "/review", label: t.nav.review },
    { href: "/report", label: t.nav.report },
    { href: "/medicines", label: t.nav.medicines },
    { href: "/letter", label: t.nav.letter },
    { href: "/rejected", label: t.nav.rejected },
    { href: "/history", label: t.nav.history },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-gold-400/20 bg-navy-950/85 backdrop-blur-xl">
      {/* Persistent safety & privacy notice */}
      <div className="border-b border-gold-400/15 bg-navy-900/90 px-4 py-1.5 text-center text-xs text-slate-300">
        <span className="inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
          <span className="font-medium text-gold-300">{t.disclaimerBanner}</span>
          {healthInfo && !healthInfo.gemini_configured && (
            <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
              Add GEMINI_API_KEY in backend/.env for AI extraction & voice Q&A
            </span>
          )}
        </span>
      </div>

      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-gold-400/40 bg-gradient-to-br from-gold-400/25 to-navy-800 shadow-lg transition-transform group-hover:scale-105">
            <svg className="h-6 w-6 text-gold-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l7 3v6c0 5-3.5 8.5-7 9.5-3.5-1-7-4.5-7-9.5V6l7-3z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M9.5 12.2l1.8 1.8 3.6-3.8" />
            </svg>
          </div>
          <div>
            <div className="font-serif text-lg font-bold tracking-tight gold-gradient-text">
              {t.appName}
            </div>
            <div className="hidden text-[11px] text-slate-400 sm:block">
              v2 • QR Verify • Medicine Audit
            </div>
          </div>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-1 lg:flex">
          {navItems.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-all ${
                  active
                    ? "border border-gold-400/45 bg-gold-400/15 text-gold-300 shadow-sm"
                    : "text-slate-300 hover:bg-white/5 hover:text-gold-200"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Language switcher + Mobile menu button */}
        <div className="flex items-center gap-2">
          <div
            className="flex items-center rounded-lg border border-gold-400/30 bg-navy-900/80 p-0.5"
            role="group"
            aria-label="Language switcher"
          >
            {LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => setLanguage(lang.code)}
                className={`rounded-md px-2 py-1 text-xs font-medium transition-all ${
                  language === lang.code
                    ? "bg-gold-400 text-navy-950 shadow"
                    : "text-slate-300 hover:text-gold-200"
                }`}
              >
                {lang.native}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="rounded-lg border border-gold-400/30 p-2 text-slate-200 hover:bg-white/5 lg:hidden"
            aria-label="Toggle navigation"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              {mobileOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <nav className="border-t border-gold-400/15 bg-navy-900/95 px-4 py-3 lg:hidden">
          <div className="grid grid-cols-2 gap-2">
            {navItems.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-lg px-3 py-2 text-sm font-medium ${
                    active
                      ? "border border-gold-400/45 bg-gold-400/15 text-gold-300"
                      : "bg-white/5 text-slate-200"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
