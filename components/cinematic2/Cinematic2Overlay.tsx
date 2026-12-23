"use client";
import { useEffect } from "react";
import type { QualityLevel } from "@/lib/performance/quality";
import {
  CINEMATIC2_DURATION_SEC,
  CINEMATIC2_SOUNDTRACK_META,
  formatCinematic2Timecode,
  type Cinematic2ActDef,
  type Cinematic2Cue,
} from "@/lib/cinematic2/timeline";

export type Cinematic2Stage = "lobby" | "playing" | "paused" | "completed";

export interface Cinematic2OverlayProps {
  stage: Cinematic2Stage;
  act: Cinematic2ActDef;
  cue: Cinematic2Cue | null;
  qualityLevel: QualityLevel;
  soundOn: boolean;
  subtitlesOn: boolean;
  onPlay: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
  onToggleSound: () => void;
  onToggleSubtitles: () => void;
  onSwitchToFilm1: () => void;
  onExit: () => void;
}

const CSS = `
.cin2-veil {
  position: fixed; inset: 0; z-index: 25; pointer-events: none;
  background: #02030a; transition: opacity 0.12s linear;
}
.cin2-root {
  position: fixed; inset: 0; z-index: 30; pointer-events: none;
  display: flex; flex-direction: column; justify-content: space-between;
  padding: max(18px, env(safe-area-inset-top)) max(22px, env(safe-area-inset-right)) max(18px, env(safe-area-inset-bottom)) max(22px, env(safe-area-inset-left));
  color: var(--text);
}
.cin2-root button { pointer-events: auto; }
.cin2-lobby {
  position: fixed; inset: 0; z-index: 35;
  display: grid; place-items: center; padding: 24px;
  background: radial-gradient(ellipse at center, rgba(16, 24, 48, 0.78) 0%, rgba(2, 3, 10, 0.94) 72%);
  backdrop-filter: blur(8px);
}
.cin2-lobby-card {
  width: min(650px, 100%); text-align: center; padding: 34px 28px;
  background: rgba(8, 12, 24, 0.88); border: 1px solid rgba(152, 206, 255, 0.34); border-radius: 16px;
  box-shadow: 0 28px 80px rgba(0, 0, 0, 0.78);
}
.cin2-kicker { margin: 0 0 8px; font-size: 0.72rem; letter-spacing: 0.34em; color: #f6c27a; text-transform: uppercase; }
.cin2-title { margin: 0; font-size: clamp(1.45rem, 4.4vw, 2.5rem); font-weight: 300; letter-spacing: 0.28em; text-transform: uppercase; }
.cin2-main-name { margin: 10px 0 0; font-size: clamp(1.05rem, 2.8vw, 1.45rem); font-weight: 500; letter-spacing: 0.24em; color: #eef5ff; text-transform: uppercase; }
.cin2-sub { margin: 8px 0 0; font-size: 0.8rem; letter-spacing: 0.2em; color: var(--accent); text-transform: uppercase; }
.cin2-meta { margin: 16px 0 22px; font-size: 0.78rem; color: var(--muted); letter-spacing: 0.1em; text-transform: uppercase; }
.cin2-actions { display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; margin-bottom: 16px; }
.cin2-btn {
  min-height: 42px; padding: 0 18px; border-radius: 999px; cursor: pointer; font-size: 0.82rem; letter-spacing: 0.06em;
  background: rgba(8, 12, 24, 0.74); border: 1px solid var(--line); color: var(--text);
  backdrop-filter: blur(8px); transition: border-color 0.2s ease, background 0.2s ease;
}
.cin2-btn:hover { border-color: var(--accent); background: rgba(127, 208, 255, 0.16); }
.cin2-btn-primary {
  border-color: #f6c27a; background: rgba(246, 194, 122, 0.18); font-weight: 600; color: #fff6e6;
}
.cin2-btn-primary:hover { border-color: #ffd79a; background: rgba(246, 194, 122, 0.28); }
.cin2-toggles { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
.cin2-chip {
  min-height: 34px; padding: 0 12px; border-radius: 8px; cursor: pointer; font-size: 0.76rem;
  background: transparent; border: 1px solid var(--line); color: var(--muted);
}
.cin2-chip[aria-pressed="true"] { border-color: var(--accent); color: var(--text); background: rgba(127, 208, 255, 0.12); }

.cin2-topbar { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; }
.cin2-act-badge {
  background: rgba(6, 10, 20, 0.66); border: 1px solid rgba(246, 194, 122, 0.28);
  border-radius: 999px; padding: 6px 14px; backdrop-filter: blur(6px);
  display: flex; align-items: center; gap: 10px; flex-wrap: wrap;
  font-size: 0.72rem; letter-spacing: 0.14em; text-transform: uppercase;
}
.cin2-act-code { color: #f6c27a; font-weight: 600; }
.cin2-act-epoch { color: var(--muted); font-size: 0.66rem; }
.cin2-controls { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; justify-content: flex-end; }
.cin2-controls .cin2-btn, .cin2-controls .cin2-chip { min-height: 36px; padding: 0 12px; font-size: 0.76rem; }

@keyframes cin2HeroIn {
  0% { opacity: 0; letter-spacing: 0.52em; transform: translateY(10px) scale(0.98); }
  25% { opacity: 1; letter-spacing: 0.36em; transform: none; }
  82% { opacity: 1; letter-spacing: 0.34em; transform: none; }
  100% { opacity: 0; letter-spacing: 0.32em; transform: translateY(-4px); }
}
.cin2-center { flex: 1; display: grid; place-items: center; text-align: center; pointer-events: none; padding: 16px; }
.cin2-hero-title {
  max-width: 760px; padding: 20px;
  text-shadow: 0 6px 36px rgba(0, 0, 0, 0.94);
  animation: cin2HeroIn 15s ease-in-out 2.5s both;
}
.cin2-hero-kicker { margin: 0 0 10px; font-size: clamp(0.76rem, 2vw, 0.96rem); letter-spacing: 0.38em; color: #f6c27a; text-transform: uppercase; }
.cin2-hero-main { margin: 0; font-size: clamp(1.9rem, 5.6vw, 3.4rem); font-weight: 300; letter-spacing: 0.32em; text-transform: uppercase; color: #f7faff; }
.cin2-hero-rule { width: min(260px, 60%); height: 1px; border: 0; margin: 18px auto; background: linear-gradient(90deg, transparent, #f6c27a, transparent); }

.cin2-credits { max-width: 700px; padding: 24px 20px; text-shadow: 0 4px 28px rgba(0, 0, 0, 0.95); }
.cin2-credits h2 { margin: 0; font-size: clamp(1.9rem, 5.2vw, 3.1rem); font-weight: 300; letter-spacing: 0.38em; text-indent: 0.38em; text-transform: uppercase; }
.cin2-credits-sub { margin: 10px 0 0; font-size: clamp(0.84rem, 2.3vw, 1.06rem); letter-spacing: 0.26em; color: #f6c27a; text-transform: uppercase; }
.cin2-credits hr { width: min(240px, 60%); height: 1px; border: 0; margin: 22px auto; background: linear-gradient(90deg, transparent, #f6c27a, transparent); }
.cin2-credits-role { margin: 0 0 6px; font-size: 0.74rem; letter-spacing: 0.28em; text-transform: uppercase; color: var(--muted); }
.cin2-credits-name { margin: 0 0 14px; font-size: clamp(1.5rem, 4.4vw, 2.4rem); font-weight: 500; letter-spacing: 0.16em; color: #ffffff; }
.cin2-credits-acad { margin: 3px 0; font-size: clamp(0.76rem, 1.9vw, 0.9rem); letter-spacing: 0.16em; color: #cddaf0; text-transform: uppercase; }
.cin2-credits-music { margin: 14px 0 0; font-size: 0.7rem; letter-spacing: 0.14em; color: var(--muted); text-transform: uppercase; }
.cin2-complete-actions { display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; margin-top: 18px; pointer-events: auto; }

.cin2-bottom { display: flex; flex-direction: column; gap: 10px; align-items: center; }
.cin2-caption-card {
  max-width: 680px; text-align: center; padding: 10px 18px; border-radius: 10px;
  background: rgba(6, 10, 20, 0.66); border: 1px solid rgba(246, 194, 122, 0.22); backdrop-filter: blur(6px);
}
.cin2-caption-title { margin: 0 0 3px; font-size: 0.76rem; font-weight: 600; letter-spacing: 0.2em; color: #f6c27a; text-transform: uppercase; }
.cin2-caption-text { margin: 0; font-size: 0.86rem; line-height: 1.45; color: #eef4ff; }
.cin2-subtitle-box {
  max-width: 680px; text-align: center; padding: 7px 14px; border-radius: 8px;
  background: rgba(2, 3, 10, 0.8); border: 1px solid rgba(255, 255, 255, 0.12);
  font-size: 0.84rem; line-height: 1.45; color: #f4f7ff;
}
.cin2-progress-row { width: min(780px, 100%); display: flex; align-items: center; gap: 12px; }
.cin2-progress-track { flex: 1; height: 4px; border-radius: 999px; background: rgba(246, 194, 122, 0.2); overflow: hidden; }
.cin2-progress-fill { width: 0%; height: 100%; background: linear-gradient(90deg, #f6c27a, #7fd0ff); }
.cin2-timecode { font-variant-numeric: tabular-nums; font-size: 0.74rem; letter-spacing: 0.08em; color: var(--muted); min-width: 84px; text-align: right; }
`;

export function Cinematic2Overlay({
  stage,
  act,
  cue,
  qualityLevel,
  soundOn,
  subtitlesOn,
  onPlay,
  onTogglePause,
  onRestart,
  onToggleSound,
  onToggleSubtitles,
  onSwitchToFilm1,
  onExit,
}: Cinematic2OverlayProps) {
  const totalTimecode = formatCinematic2Timecode(CINEMATIC2_DURATION_SEC);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onExit();
      if (stage === "playing" || stage === "paused") {
        if (e.code === "Space" && !(e.target instanceof HTMLButtonElement)) {
          e.preventDefault();
          onTogglePause();
        } else if (e.key === "m" || e.key === "M") {
          onToggleSound();
        } else if (e.key === "c" || e.key === "C") {
          onToggleSubtitles();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stage, onExit, onTogglePause, onToggleSound, onToggleSubtitles]);

  const showCredits = act.id === "we-are-the-universe" || stage === "completed";

  return (
    <>
      <style>{CSS}</style>
      <div id="cinematic2-veil" className="cin2-veil" style={{ opacity: stage === "lobby" ? 0 : undefined }} aria-hidden="true" />

      {stage === "lobby" && (
        <section className="cin2-lobby" role="dialog" aria-modal="true" aria-label="Astrova Cinematic II">
          <div className="cin2-lobby-card">
            <p className="cin2-kicker">Monumental Cosmic Blockbuster</p>
            <h2 className="cin2-title">ASTROVA CINEMATIC II</h2>
            <p className="cin2-main-name">THE ORIGIN OF EVERYTHING</p>
            <p className="cin2-sub">A BLOCKBUSTER JOURNEY THROUGH COSMIC TIME</p>
            <p className="cin2-meta">
              Duration: {totalTimecode} · Soundtrack: {CINEMATIC2_SOUNDTRACK_META.title} ({CINEMATIC2_SOUNDTRACK_META.artist}) · Quality: {qualityLevel.toUpperCase()}
            </p>

            <div className="cin2-actions">
              <button type="button" className="cin2-btn cin2-btn-primary" onClick={onPlay}>
                ▶ Play Cinematic II
              </button>
              <button type="button" className="cin2-btn" onClick={onSwitchToFilm1}>
                Switch to Cinematic I
              </button>
              <button type="button" className="cin2-btn" onClick={onExit}>
                Exit Cinematic
              </button>
            </div>

            <div className="cin2-toggles">
              <button type="button" className="cin2-chip" aria-pressed={soundOn} onClick={onToggleSound}>
                Sound: {soundOn ? "On" : "Off"}
              </button>
              <button type="button" className="cin2-chip" aria-pressed={subtitlesOn} onClick={onToggleSubtitles}>
                Subtitles: {subtitlesOn ? "On" : "Off"}
              </button>
            </div>
          </div>
        </section>
      )}

      {stage !== "lobby" && (
        <div className="cin2-root" role="region" aria-label="Pemutaran Astrova Cinematic II">
          <div className="cin2-topbar">
            <div className="cin2-act-badge" aria-live="polite">
              <span className="cin2-act-code">{act.code} — {act.title}</span>
              <span className="cin2-act-epoch">{act.epochLabel}</span>
            </div>

            <div className="cin2-controls">
              {stage !== "completed" && (
                <button type="button" className="cin2-btn" onClick={onTogglePause}>
                  {stage === "playing" ? "⏸ Pause" : "▶ Resume"}
                </button>
              )}
              <button type="button" className="cin2-btn" onClick={onRestart}>
                ↺ Restart
              </button>
              <button type="button" className="cin2-chip" aria-pressed={soundOn} onClick={onToggleSound}>
                {soundOn ? "Sound On" : "Sound Off"}
              </button>
              <button type="button" className="cin2-chip" aria-pressed={subtitlesOn} onClick={onToggleSubtitles}>
                Subtitles
              </button>
              <button type="button" className="cin2-btn" onClick={onExit}>
                Exit Cinematic
              </button>
            </div>
          </div>

          <div className="cin2-center">
            {act.id === "before-everything" && (
              <div className="cin2-hero-title">
                <p className="cin2-hero-kicker">ASTROVA CINEMATIC II</p>
                <h2 className="cin2-hero-main">THE ORIGIN OF EVERYTHING</h2>
                <hr className="cin2-hero-rule" />
              </div>
            )}

            {showCredits && (
              <div className="cin2-credits">
                <h2>ASTROVA</h2>
                <p className="cin2-credits-sub">THE ORIGIN OF EVERYTHING</p>
                <hr />
                <p className="cin2-credits-role">Created by</p>
                <p className="cin2-credits-name">VIKY ADITAMA</p>
                <p className="cin2-credits-acad">PROYEK SKRIPSI S1</p>
                <p className="cin2-credits-acad">PROGRAM STUDI PENDIDIKAN GURU SEKOLAH DASAR</p>
                <p className="cin2-credits-music">
                  Soundtrack: {CINEMATIC2_SOUNDTRACK_META.title} — {CINEMATIC2_SOUNDTRACK_META.artist} ({CINEMATIC2_SOUNDTRACK_META.source})
                </p>

                {stage === "completed" && (
                  <div className="cin2-complete-actions">
                    <button type="button" className="cin2-btn cin2-btn-primary" onClick={onExit}>
                      Enter Exploration Mode
                    </button>
                    <button type="button" className="cin2-btn" onClick={onRestart}>
                      ↺ Replay ({totalTimecode})
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="cin2-bottom">
            {!showCredits && (
              <div className="cin2-caption-card" aria-live="polite">
                <p className="cin2-caption-title">{act.title} · {act.cameraTechnique}</p>
                <p className="cin2-caption-text">{act.caption}</p>
              </div>
            )}

            {subtitlesOn && cue && !showCredits && (
              <div className="cin2-subtitle-box" aria-live="polite">
                {cue.subtitleId}
              </div>
            )}

            <div className="cin2-progress-row" aria-label="Progres dokumenter Cinematic II">
              <div className="cin2-progress-track">
                <div id="cinematic2-progress-fill" className="cin2-progress-fill" />
              </div>
              <span id="cinematic2-timecode" className="cin2-timecode">00:00 / {totalTimecode}</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
