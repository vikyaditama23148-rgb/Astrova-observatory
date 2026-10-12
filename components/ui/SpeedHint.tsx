"use client";
import { useEffect } from "react";

const CSS = `
.obs-speedhint {
  position: absolute; z-index: 8; left: 50%; transform: translateX(-50%); top: 72px;
  width: min(460px, calc(100% - 36px)); padding: 12px 14px;
  background: var(--panel); border: 1px solid var(--accent); border-radius: 12px; backdrop-filter: blur(8px);
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.45);
}
.obs-speedhint h2 { margin: 0 0 4px; font-size: 0.9rem; letter-spacing: 0.04em; }
.obs-speedhint p { margin: 0 0 10px; font-size: 0.8rem; line-height: 1.45; color: #cfd9ea; }
.obs-speedhint-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.obs-speedhint-actions button {
  min-height: 40px; padding: 0 12px; border-radius: 8px; cursor: pointer; font-size: 0.8rem;
  background: transparent; border: 1px solid var(--line); color: var(--text);
}
.obs-speedhint-actions button.is-primary { border-color: var(--accent); background: rgba(127, 208, 255, 0.16); }
@media (max-width: 640px) { .obs-speedhint { top: 128px; } }
`;

const AUTO_HIDE_MS = 15000;

interface Props {
  speed: number;
  planetName: string;
  onPause: () => void;
  onSlow: () => void;
  onClose: () => void;
  onAutoHide: () => void;
}

/** Shown when a planet is selected while the simulation runs faster than 1x: a moving planet is hard to zoom into. */
export function SpeedHint({ speed, planetName, onPause, onSlow, onClose, onAutoHide }: Props) {
  useEffect(() => {
    const id = window.setTimeout(onAutoHide, AUTO_HIDE_MS);
    return () => window.clearTimeout(id);
  }, [onAutoHide]);

  return (
    <>
      <style>{CSS}</style>
      <aside className="obs-speedhint" role="status" aria-live="polite">
        <h2>Ingin melihat {planetName} lebih detail?</h2>
        <p>
          Simulasi sedang berjalan {speed}×, sehingga planet bergerak cepat dan kamera sulit mengikutinya saat Anda
          memperbesar. Jeda simulasi atau turunkan ke 1× agar planet lebih tenang dan mudah dilihat dari dekat.
        </p>
        <div className="obs-speedhint-actions">
          <button type="button" className="is-primary" onClick={onPause}>Jeda simulasi</button>
          <button type="button" onClick={onSlow}>Kecepatan 1×</button>
          <button type="button" onClick={onClose}>Mengerti</button>
        </div>
      </aside>
    </>
  );
}