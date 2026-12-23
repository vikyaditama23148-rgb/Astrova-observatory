"use client";
import { useEffect } from "react";

export interface TheaterLauncherProps {
  onSelectFilm1: () => void;
  onSelectFilm2: () => void;
  onClose: () => void;
}

const CSS = `
.th-backdrop {
  position: fixed; inset: 0; z-index: 45; display: grid; place-items: center; padding: 20px;
  background: radial-gradient(ellipse at center, rgba(10, 16, 36, 0.84) 0%, rgba(2, 3, 10, 0.94) 75%);
  backdrop-filter: blur(10px);
}
.th-panel {
  width: min(860px, 100%); max-height: 92dvh; overflow-y: auto; padding: 26px 24px;
  background: rgba(8, 12, 24, 0.92); border: 1px solid var(--line); border-radius: 16px;
  box-shadow: 0 28px 80px rgba(0, 0, 0, 0.78); color: var(--text);
}
.th-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 18px; }
.th-eyebrow { margin: 0 0 4px; font-size: 0.7rem; letter-spacing: 0.28em; color: var(--accent); text-transform: uppercase; }
.th-title { margin: 0; font-size: clamp(1.15rem, 3vw, 1.5rem); font-weight: 400; letter-spacing: 0.14em; text-transform: uppercase; }
.th-close {
  min-width: 40px; min-height: 40px; padding: 0 12px; border-radius: 8px; cursor: pointer;
  background: transparent; border: 1px solid var(--line); color: var(--text); font-size: 0.82rem;
}
.th-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px; }
.th-card {
  display: flex; flex-direction: column; overflow: hidden; border-radius: 12px;
  background: rgba(5, 8, 18, 0.85); border: 1px solid var(--line);
  transition: border-color 0.2s ease, transform 0.2s ease;
}
.th-card:hover { border-color: var(--accent); transform: translateY(-2px); }
.th-card.is-film2 { border-color: rgba(246, 194, 122, 0.36); }
.th-card.is-film2:hover { border-color: #f6c27a; }
.th-preview {
  position: relative; height: 140px; overflow: hidden; display: grid; place-items: center;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}
.th-preview-f1 {
  background: radial-gradient(circle at 22% 55%, rgba(255, 178, 72, 0.42), transparent 46%),
              radial-gradient(circle at 72% 45%, rgba(90, 168, 255, 0.36), transparent 44%),
              linear-gradient(135deg, #020512 0%, #09142c 60%, #040714 100%);
}
.th-preview-f2 {
  background: radial-gradient(ellipse at 52% 48%, rgba(246, 194, 122, 0.36), rgba(90, 168, 255, 0.2) 38%, transparent 68%),
              conic-gradient(from 40deg at 52% 48%, rgba(127, 208, 255, 0.05), rgba(246, 194, 122, 0.16), rgba(127, 208, 255, 0.06), rgba(2, 3, 10, 0.1)),
              linear-gradient(135deg, #02030a 0%, #0c1228 55%, #02040c 100%);
}
.th-badge {
  position: absolute; top: 10px; left: 12px; padding: 3px 9px; border-radius: 999px; font-size: 0.66rem;
  letter-spacing: 0.16em; text-transform: uppercase; background: rgba(2, 3, 10, 0.72); border: 1px solid rgba(255, 255, 255, 0.18);
}
.th-dur {
  position: absolute; top: 10px; right: 12px; padding: 3px 8px; border-radius: 6px; font-size: 0.7rem;
  font-variant-numeric: tabular-nums; background: rgba(2, 3, 10, 0.72); color: var(--muted);
}
.th-preview-label { font-size: 0.92rem; font-weight: 300; letter-spacing: 0.28em; text-transform: uppercase; text-align: center; padding: 0 14px; text-shadow: 0 2px 14px rgba(0, 0, 0, 0.9); }
.th-body { padding: 16px; display: flex; flex-direction: column; flex: 1; gap: 8px; }
.th-body h3 { margin: 0; font-size: 1rem; letter-spacing: 0.08em; text-transform: uppercase; }
.th-body-sub { margin: 0; font-size: 0.72rem; letter-spacing: 0.14em; color: var(--accent); text-transform: uppercase; }
.th-card.is-film2 .th-body-sub { color: #f6c27a; }
.th-body p { margin: 0; font-size: 0.82rem; line-height: 1.5; color: #cbd7ea; }
.th-meta { font-size: 0.72rem; color: var(--muted); margin-top: auto; padding-top: 6px; }
.th-play {
  margin-top: 10px; min-height: 40px; border-radius: 8px; cursor: pointer; font-size: 0.82rem; font-weight: 600;
  border: 1px solid var(--accent); background: rgba(127, 208, 255, 0.16); color: var(--text);
}
.th-card.is-film2 .th-play { border-color: #f6c27a; background: rgba(246, 194, 122, 0.18); color: #fff6e6; }
`;

/**
 * Allows users to distinguish and enter either ASTROVA CINEMATIC I or ASTROVA CINEMATIC II.
 */
export function TheaterLauncher({ onSelectFilm1, onSelectFilm2, onClose }: TheaterLauncherProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="th-backdrop" role="dialog" aria-modal="true" aria-label="Pilih Film Dokumenter Sinematik">
      <style>{CSS}</style>
      <div className="th-panel">
        <div className="th-head">
          <div>
            <p className="th-eyebrow">Astrova Theater</p>
            <h2 className="th-title">Pilih Dokumenter Sinematik</h2>
          </div>
          <button type="button" className="th-close" onClick={onClose}>✕ Tutup</button>
        </div>

        <div className="th-grid">
          <article className="th-card">
            <div className="th-preview th-preview-f1">
              <span className="th-badge">Cinematic I</span>
              <span className="th-dur">02:22</span>
              <span className="th-preview-label">Solar System</span>
            </div>
            <div className="th-body">
              <h3>ASTROVA</h3>
              <p className="th-body-sub">A Journey Through The Solar System</p>
              <p>
                Perjalanan dokumenter ilmiah menyusuri Matahari, Bumi, planet dalam, dan raksasa gas di Tata Surya.
              </p>
              <span className="th-meta">7 Scene · Soundtrack: Spacedock (primalhousemusic)</span>
              <button type="button" className="th-play" onClick={onSelectFilm1}>
                Buka Cinematic I ›
              </button>
            </div>
          </article>

          <article className="th-card is-film2">
            <div className="th-preview th-preview-f2">
              <span className="th-badge">Cinematic II</span>
              <span className="th-dur">02:55</span>
              <span className="th-preview-label">Cosmic Origin</span>
            </div>
            <div className="th-body">
              <h3>THE ORIGIN OF EVERYTHING</h3>
              <p className="th-body-sub">A Blockbuster Journey Through Cosmic Time</p>
              <p>
                Epik 7 babak tentang ekspansi ruang semesta, bintang pertama, galaksi spiral, supernova, cakram protoplanet, hingga Bumi.
              </p>
              <span className="th-meta">7 Acts · Soundtrack: Infinite Space (Clavier-Music)</span>
              <button type="button" className="th-play" onClick={onSelectFilm2}>
                Buka Cinematic II ›
              </button>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
