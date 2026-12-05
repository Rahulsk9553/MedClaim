"use client";

import React, { useState } from "react";

const COLOR_STYLES = {
  red: "border-red-500 bg-red-500/20 text-red-100",
  orange: "border-amber-500 bg-amber-500/20 text-amber-100",
  yellow: "border-yellow-400 bg-yellow-400/20 text-yellow-100",
  green: "border-emerald-400 bg-emerald-400/15 text-emerald-100",
};

export default function AnnotatedImage({ imageUrl, boxes = [], title = "Document Highlights" }) {
  const [activeIdx, setActiveIdx] = useState(null);

  if (!imageUrl) {
    return (
      <div className="glass-card flex h-64 flex-col items-center justify-center rounded-2xl p-6 text-center text-sm text-slate-400">
        <p>Preview image is only kept in your active browser session (never stored on the server).</p>
      </div>
    );
  }

  const validBoxes = (boxes || []).filter(
    (b) => Array.isArray(b.bbox) && b.bbox.length === 4 && b.bbox[2] > b.bbox[0] && b.bbox[3] > b.bbox[1]
  );

  return (
    <div className="glass-card rounded-2xl p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-gold-300">{title}</h3>
        <div className="flex flex-wrap gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1 text-red-300">
            <span className="h-2.5 w-2.5 rounded-sm bg-red-500" /> Error / Fake
          </span>
          <span className="inline-flex items-center gap-1 text-amber-300">
            <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" /> Overcharge
          </span>
          <span className="inline-flex items-center gap-1 text-yellow-200">
            <span className="h-2.5 w-2.5 rounded-sm bg-yellow-400" /> Needs review
          </span>
          <span className="inline-flex items-center gap-1 text-emerald-300">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-400" /> OK / QR
          </span>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-xl border border-gold-400/20 bg-white">
        <img src={imageUrl} alt={title} className="block w-full h-auto select-none" />
        {validBoxes.map((b, idx) => {
          const [ymin, xmin, ymax, xmax] = b.bbox;
          const styleClass = COLOR_STYLES[b.color] || COLOR_STYLES.yellow;
          return (
            <div
              key={idx}
              onMouseEnter={() => setActiveIdx(idx)}
              onMouseLeave={() => setActiveIdx(null)}
              style={{
                top: `${ymin / 10}%`,
                left: `${xmin / 10}%`,
                height: `${(ymax - ymin) / 10}%`,
                width: `${(xmax - xmin) / 10}%`,
              }}
              className={`absolute border-2 transition-all cursor-pointer ${styleClass} ${
                activeIdx === idx ? "z-20 ring-2 ring-white" : "z-10"
              }`}
              title={b.label}
            >
              {activeIdx === idx && b.label && (
                <div className="absolute -top-7 left-0 whitespace-nowrap rounded bg-navy-950/95 px-2 py-0.5 text-[11px] font-medium text-white shadow">
                  {b.label}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
