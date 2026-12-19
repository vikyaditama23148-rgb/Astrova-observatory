"use client";
import { useState } from "react";
import { SUPERIOR_META, type QualityChoice, type QualityLevel } from "@/lib/performance/quality";
import type { AdaptiveSnapshot } from "@/lib/performance/superior";

const OPTIONS: { value: QualityChoice; label: string }[] = [
  { value: "auto", label: "Otomatis" },
  { value: "performance", label: "Performa" },
  { value: "balanced", label: "Seimbang" },
  { value: "high", label: "Tinggi" },
  { value: "ultra", label: "Ultra" },
  { value: "superior", label: "SUPERIOR" },
];

const STATE_LABEL: Record<AdaptiveSnapshot["state"], string> = {
  optimal: "Optimal",
  "adapting-down": "Menyesuaikan skala…",
  recovering: "Memulihkan detail…",
  stabilized: "Stabil adaptif",
};

const PULSE_CSS = `
@keyframes obsPulse { 0%, 100% { box-shadow: 0 0 0 0 rgba(127, 208, 255, 0); } 50% { box-shadow: 0 0 0 6px rgba(127, 208, 255, 0.6); } }
.obs-quality select.obs-pulse { animation: obsPulse 1s ease-in-out 3; border-color: var(--accent); }
.obs-quality-wrap { position: relative; display: flex; align-items: center; gap: 6px; flex: none; }
.obs-sup-pill {
  min-height: 32px; padding: 0 9px; border-radius: 6px; cursor: pointer;
  background: rgba(127, 208, 255, 0.14); border: 1px solid var(--accent);
  color: var(--accent); font-size: 0.72rem; font-weight: 600; letter-spacing: 0.04em;
  white-space: nowrap; font-variant-numeric: tabular-nums;
}
.obs-sup-pill:hover { background: rgba(127, 208, 255, 0.24); }
.obs-sup-popover {
  position: absolute; right: 0; top: calc(100% + 8px); z-index: 30;
  width: min(320px, calc(100vw - 32px)); padding: 12px 14px;
  background: rgba(8, 12, 24, 0.92); border: 1px solid var(--accent); border-radius: 10px;
  backdrop-filter: blur(10px); box-shadow: 0 10px 32px rgba(0, 0, 0, 0.55);
  color: var(--text); font-size: 0.78rem; line-height: 1.45;
}
.obs-sup-sub { margin: 0; font-size: 0.64rem; letter-spacing: 0.14em; color: var(--accent); text-transform: uppercase; }
.obs-sup-title { margin: 2px 0 4px; font-size: 0.95rem; font-weight: 700; letter-spacing: 0.1em; }
.obs-sup-desc { margin: 0 0 10px; font-size: 0.74rem; color: var(--muted); }
.obs-sup-grid { display: grid; grid-template-columns: 1fr auto; gap: 5px 10px; margin: 0 0 8px; padding-top: 8px; border-top: 1px solid var(--line); }
.obs-sup-grid dt { color: var(--muted); font-size: 0.74rem; }
.obs-sup-grid dd { margin: 0; text-align: right; font-variant-numeric: tabular-nums; font-weight: 500; }
.obs-sup-fx { margin: 0; padding-top: 8px; border-top: 1px solid var(--line); font-size: 0.72rem; color: #cfd9ea; }
`;

export function QualityMenu({
  choice,
  resolved,
  superiorSnapshot,
  onChange,
}: {
  choice: QualityChoice;
  resolved: QualityLevel;
  superiorSnapshot: AdaptiveSnapshot | null;
  onChange: (c: QualityChoice) => void;
}) {
  const [open, setOpen] = useState(false);
  const isSuperior = resolved === "superior";
  const snap = isSuperior ? superiorSnapshot : null;
  const activeEffects = snap
    ? [
        snap.config.cinematicShaders ? "Shader PBR Planet" : "Shader Standar",
        snap.config.volumetricCorona ? "Korona Volumetrik" : null,
        snap.config.bloom ? "Selective Bloom" : null,
        "ACES Filmic HDR",
        snap.config.msaaSamples > 0 ? `MSAA ${snap.config.msaaSamples}×` : null,
        snap.config.cloudShadows ? "Bayangan Awan & Cincin" : "Bayangan Cincin",
        snap.config.vignette ? "Vignette" : null,
      ].filter(Boolean)
    : [];

  return (
    <div className="obs-quality-wrap">
      <style>{PULSE_CSS}</style>
      <label
        className="obs-quality"
        style={{ whiteSpace: "nowrap", flex: "none" }}
        title={isSuperior ? `${SUPERIOR_META.label} — ${SUPERIOR_META.subtitle}` : `Kualitas aktif: ${OPTIONS.find((o) => o.value === resolved)?.label}`}
      >
        <span>Kualitas</span>
        {/* Fixed width: changing the mode must not resize this control and shift the neighbouring button. */}
        <select id="obs-quality-select" style={{ width: 112 }} value={choice} onChange={(e) => { setOpen(false); onChange(e.target.value as QualityChoice); }}>
          {OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </label>

      {isSuperior && snap && (
        <>
          <button
            type="button"
            className="obs-sup-pill"
            aria-expanded={open}
            aria-label="Status rendering adaptif SUPERIOR"
            onClick={() => setOpen((v) => !v)}
          >
            {Math.round(snap.renderScale * 100)}% · {snap.fps} FPS
          </button>

          {open && (
            <aside className="obs-sup-popover" role="region" aria-label="Detail mode SUPERIOR">
              <p className="obs-sup-sub">{SUPERIOR_META.subtitle}</p>
              <h3 className="obs-sup-title">{SUPERIOR_META.label}</h3>
              <p className="obs-sup-desc">{SUPERIOR_META.description}</p>
              <dl className="obs-sup-grid">
                <dt>Profil aktif</dt><dd>{SUPERIOR_META.label} ({snap.config.label})</dd>
                <dt>Rendering adaptif</dt><dd>{snap.contextLost ? "Context lost" : "Aktif"}</dd>
                <dt>Status adaptasi</dt><dd>{STATE_LABEL[snap.state]}</dd>
                <dt>Skala render</dt><dd>{Math.round(snap.renderScale * 100)}% (DPR {snap.effectiveDpr.toFixed(2)})</dd>
                <dt>Performa</dt><dd>{snap.fps} FPS · {snap.frameTimeMs} ms</dd>
                <dt>Draw calls / Memori</dt><dd>{snap.drawCalls} · ~{snap.textureMemoryMb} MB</dd>
              </dl>
              <p className="obs-sup-fx">
                <strong>Efek aktif:</strong> {activeEffects.join(" · ")}
              </p>
            </aside>
          )}
        </>
      )}
    </div>
  );
}