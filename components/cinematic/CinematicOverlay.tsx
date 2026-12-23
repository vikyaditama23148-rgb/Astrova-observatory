"use client";
import { useEffect, useRef, useState } from "react";
import type { QualityLevel } from "@/lib/performance/quality";
import { verifyDownloadKeyword } from "@/lib/cinematic/exportGate";
import type { ExportProgress, ExportResolution } from "@/lib/cinematic/mp4Exporter";
import {
  CINEMATIC_DURATION_SEC,
  formatTimecode,
  type CinematicSceneDef,
  type CinematicShotDef,
  type NarrationCue,
  type OpeningPhaseId,
} from "@/lib/cinematic/timeline";

export type CinematicStage = "lobby" | "playing" | "paused" | "completed";

export interface CinematicOverlayProps {
  stage: CinematicStage;
  scene: CinematicSceneDef;
  shot: CinematicShotDef;
  cue: NarrationCue | null;
  openingPhase: OpeningPhaseId | null;
  qualityLevel: QualityLevel;
  soundOn: boolean;
  subtitlesOn: boolean;
  narrationOn: boolean;
  musicVolume: number;
  narrationVolume: number;
  mp4Supported: boolean;
  exportingMp4: boolean;
  exportProgress: ExportProgress | null;
  exportError: string | null;
  exportUrl: string | null;
  onPlay: () => void;
  onTogglePause: () => void;
  onSkipIntro: () => void;
  onReplay: () => void;
  onToggleSound: () => void;
  onToggleSubtitles: () => void;
  onToggleNarration: () => void;
  onMusicVolume: (v: number) => void;
  onNarrationVolume: (v: number) => void;
  onBeforeOpenExport: () => void;
  onStartMp4Export: (resolution: ExportResolution, includeSubtitles: boolean) => void;
  onCancelMp4Export: () => void;
  onClearExportState: () => void;
  onExit: () => void;
}

const CSS = `
.cin-veil {
  position: fixed; inset: 0; z-index: 25; pointer-events: none;
  background: #02030a; transition: opacity 0.12s linear;
}
.cin-root {
  position: fixed; inset: 0; z-index: 30; pointer-events: none;
  display: flex; flex-direction: column; justify-content: space-between;
  padding: max(18px, env(safe-area-inset-top)) max(22px, env(safe-area-inset-right)) max(18px, env(safe-area-inset-bottom)) max(22px, env(safe-area-inset-left));
  color: var(--text);
}
.cin-root button, .cin-root input { pointer-events: auto; }
.cin-lobby {
  position: fixed; inset: 0; z-index: 35;
  display: grid; place-items: center; padding: 24px;
  background: radial-gradient(ellipse at center, rgba(10, 18, 38, 0.72) 0%, rgba(2, 3, 10, 0.92) 72%);
  backdrop-filter: blur(8px);
}
.cin-lobby-card {
  width: min(620px, 100%); text-align: center; padding: 34px 28px;
  background: rgba(8, 12, 24, 0.84); border: 1px solid var(--line); border-radius: 16px;
  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.7);
}
.cin-kicker { margin: 0 0 8px; font-size: 0.72rem; letter-spacing: 0.34em; color: var(--accent); text-transform: uppercase; }
.cin-title { margin: 0; font-size: clamp(1.8rem, 5vw, 3rem); font-weight: 300; letter-spacing: 0.32em; text-transform: uppercase; }
.cin-subtitle { margin: 10px 0 0; font-size: clamp(0.85rem, 2.2vw, 1.05rem); letter-spacing: 0.22em; color: #d9e5f7; text-transform: uppercase; }
.cin-meta { margin: 18px 0 22px; font-size: 0.82rem; color: var(--muted); letter-spacing: 0.12em; text-transform: uppercase; }
.cin-lobby-actions { display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; margin-bottom: 18px; }
.cin-btn {
  min-height: 42px; padding: 0 18px; border-radius: 999px; cursor: pointer; font-size: 0.82rem; letter-spacing: 0.06em;
  background: rgba(8, 12, 24, 0.72); border: 1px solid var(--line); color: var(--text);
  backdrop-filter: blur(8px); transition: border-color 0.2s ease, background 0.2s ease;
}
.cin-btn:hover { border-color: var(--accent); background: rgba(127, 208, 255, 0.14); }
.cin-btn-primary {
  border-color: var(--accent); background: rgba(127, 208, 255, 0.2); font-weight: 600;
}
.cin-lobby-toggles { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
.cin-chip {
  min-height: 34px; padding: 0 12px; border-radius: 8px; cursor: pointer; font-size: 0.76rem;
  background: transparent; border: 1px solid var(--line); color: var(--muted);
}
.cin-chip[aria-pressed="true"] { border-color: var(--accent); color: var(--text); background: rgba(127, 208, 255, 0.12); }

.cin-topbar { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; }
.cin-scene-tag {
  background: rgba(6, 10, 20, 0.62); border: 1px solid rgba(127, 208, 255, 0.22);
  border-radius: 999px; padding: 6px 14px; backdrop-filter: blur(6px);
  font-size: 0.72rem; letter-spacing: 0.16em; text-transform: uppercase; color: #dbe8fb;
}
.cin-controls { position: relative; display: flex; gap: 8px; align-items: center; flex-wrap: wrap; justify-content: flex-end; }
.cin-controls .cin-btn, .cin-controls .cin-chip { min-height: 36px; padding: 0 12px; font-size: 0.76rem; }
.cin-audio-pop {
  position: absolute; right: 0; top: calc(100% + 8px); z-index: 40;
  width: 240px; padding: 12px 14px; border-radius: 10px; pointer-events: auto;
  background: rgba(8, 12, 24, 0.92); border: 1px solid var(--line); backdrop-filter: blur(10px);
  display: grid; gap: 10px; font-size: 0.76rem;
}
.cin-audio-pop label { display: grid; gap: 4px; color: var(--muted); }

@keyframes cinTitleReveal {
  0% { opacity: 0; letter-spacing: 0.56em; transform: translateY(8px); }
  24% { opacity: 1; letter-spacing: 0.44em; transform: translateY(0); }
  82% { opacity: 1; letter-spacing: 0.42em; transform: translateY(0); }
  100% { opacity: 0.92; letter-spacing: 0.42em; transform: translateY(-2px); }
}
@keyframes cinWhisper {
  0% { opacity: 0; letter-spacing: 0.42em; }
  30% { opacity: 0.78; letter-spacing: 0.34em; }
  80% { opacity: 0.78; letter-spacing: 0.32em; }
  100% { opacity: 0; letter-spacing: 0.32em; }
}
@keyframes cinRuleExpand {
  from { transform: scaleX(0); opacity: 0; }
  to { transform: scaleX(1); opacity: 1; }
}
.cin-center {
  flex: 1; display: grid; place-items: center; text-align: center; pointer-events: none; padding: 16px;
}
.cin-whisper {
  margin: 0; font-size: clamp(0.74rem, 2vw, 0.96rem); font-weight: 300;
  text-transform: uppercase; color: rgba(218, 232, 255, 0.85);
  text-shadow: 0 2px 20px rgba(0, 0, 0, 0.9);
  animation: cinWhisper 9.6s ease-in-out both;
}
.cin-identity {
  max-width: 700px; padding: 20px 24px;
  text-shadow: 0 6px 32px rgba(0, 0, 0, 0.92);
  animation: cinTitleReveal 6.8s ease-out both;
}
.cin-identity-title {
  margin: 0; font-size: clamp(2.1rem, 6.4vw, 3.7rem); font-weight: 300;
  letter-spacing: 0.44em; text-indent: 0.44em; text-transform: uppercase; color: #f6f9ff;
}
.cin-identity-rule {
  width: min(260px, 62%); height: 1px; border: 0; margin: 18px auto;
  background: linear-gradient(90deg, transparent, var(--accent), transparent);
  transform-origin: center; animation: cinRuleExpand 1.8s ease-out 0.35s both;
}
.cin-identity-sub {
  margin: 0; font-size: clamp(0.74rem, 2vw, 0.98rem); font-weight: 400;
  letter-spacing: 0.3em; text-transform: uppercase; color: var(--accent);
}
.cin-credits {
  max-width: 680px; padding: 24px 20px;
  text-shadow: 0 4px 24px rgba(0, 0, 0, 0.9);
}
.cin-credits h2 { margin: 0; font-size: clamp(1.8rem, 5.2vw, 3rem); font-weight: 300; letter-spacing: 0.38em; text-indent: 0.38em; text-transform: uppercase; }
.cin-credits-sub { margin: 10px 0 0; font-size: clamp(0.78rem, 2.2vw, 0.98rem); letter-spacing: 0.28em; color: var(--accent); text-transform: uppercase; }
.cin-credits hr { width: min(240px, 60%); height: 1px; border: 0; margin: 22px auto; background: linear-gradient(90deg, transparent, var(--accent), transparent); }
.cin-credits-role { margin: 0 0 6px; font-size: 0.74rem; letter-spacing: 0.28em; text-transform: uppercase; color: var(--muted); }
.cin-credits-name { margin: 0 0 14px; font-size: clamp(1.5rem, 4.4vw, 2.4rem); font-weight: 500; letter-spacing: 0.16em; color: #ffffff; }
.cin-credits-acad { margin: 3px 0; font-size: clamp(0.76rem, 1.9vw, 0.9rem); letter-spacing: 0.16em; color: #cddaf0; text-transform: uppercase; }
.cin-credits-music { margin: 14px 0 0; font-size: 0.7rem; letter-spacing: 0.14em; color: var(--muted); text-transform: uppercase; }

.cin-bottom { display: flex; flex-direction: column; gap: 10px; align-items: center; }
.cin-edu-card {
  max-width: 640px; text-align: center; padding: 10px 18px; border-radius: 10px;
  background: rgba(6, 10, 20, 0.64); border: 1px solid rgba(127, 208, 255, 0.22); backdrop-filter: blur(6px);
}
.cin-edu-name { margin: 0 0 3px; font-size: 0.78rem; font-weight: 600; letter-spacing: 0.22em; color: var(--accent); text-transform: uppercase; }
.cin-edu-text { margin: 0; font-size: 0.88rem; line-height: 1.45; color: #eef4ff; }
.cin-subtitle-box {
  max-width: 680px; text-align: center; padding: 7px 14px; border-radius: 8px;
  background: rgba(2, 3, 10, 0.78); border: 1px solid rgba(255, 255, 255, 0.1);
  font-size: 0.84rem; line-height: 1.45; color: #f4f7ff;
}
.cin-progress-row {
  width: min(760px, 100%); display: flex; align-items: center; gap: 12px;
}
.cin-progress-track {
  flex: 1; height: 4px; border-radius: 999px; background: rgba(127, 208, 255, 0.2); overflow: hidden;
}
.cin-progress-fill {
  width: 0%; height: 100%; background: linear-gradient(90deg, #5aa8ff, #9be0ff);
}
.cin-timecode {
  font-variant-numeric: tabular-nums; font-size: 0.74rem; letter-spacing: 0.08em; color: var(--muted); min-width: 82px; text-align: right;
}
.cin-complete-actions { display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; margin-top: 18px; pointer-events: auto; }
.cin-modal-backdrop {
  position: fixed; inset: 0; z-index: 60; display: grid; place-items: center; padding: 20px;
  background: rgba(2, 3, 10, 0.82); backdrop-filter: blur(10px); pointer-events: auto;
}
.cin-modal {
  width: min(440px, 100%); padding: 22px 24px; border-radius: 14px;
  background: rgba(8, 12, 24, 0.96); border: 1px solid var(--line);
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.72); color: var(--text);
}
.cin-modal h3 { margin: 0 0 6px; font-size: 1rem; letter-spacing: 0.08em; text-transform: uppercase; }
.cin-modal p { margin: 0 0 14px; font-size: 0.82rem; line-height: 1.5; color: var(--muted); }
.cin-field { display: flex; gap: 8px; margin-bottom: 10px; }
.cin-input {
  flex: 1; min-height: 40px; padding: 0 12px; border-radius: 8px;
  background: rgba(2, 3, 10, 0.85); border: 1px solid var(--line); color: var(--text); font-size: 0.86rem;
}
.cin-input:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.cin-err { margin: 0 0 12px; font-size: 0.78rem; color: #ff8e8e; }
.cin-export-opts { display: grid; gap: 10px; margin-bottom: 16px; font-size: 0.82rem; }
.cin-export-opts select {
  width: 100%; min-height: 38px; padding: 0 10px; border-radius: 8px;
  background: rgba(2, 3, 10, 0.85); border: 1px solid var(--line); color: var(--text);
}
.cin-export-check { display: flex; align-items: center; gap: 8px; cursor: pointer; }
.cin-export-check input { width: 17px; height: 17px; accent-color: var(--accent); }
.cin-modal-actions { display: flex; gap: 8px; justify-content: flex-end; flex-wrap: wrap; }
`;

export function CinematicOverlay(props: CinematicOverlayProps) {
  const {
    stage,
    scene,
    shot,
    cue,
    openingPhase,
    qualityLevel,
    soundOn,
    subtitlesOn,
    narrationOn,
    musicVolume,
    narrationVolume,
    mp4Supported,
    exportingMp4,
    exportProgress,
    exportError,
    exportUrl,
    onPlay,
    onTogglePause,
    onSkipIntro,
    onReplay,
    onToggleSound,
    onToggleSubtitles,
    onToggleNarration,
    onMusicVolume,
    onNarrationVolume,
    onBeforeOpenExport,
    onStartMp4Export,
    onCancelMp4Export,
    onClearExportState,
    onExit,
  } = props;

  const totalTimecode = formatTimecode(CINEMATIC_DURATION_SEC);
  const [audioOpen, setAudioOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [keywordUnlocked, setKeywordUnlocked] = useState(false);
  const [keywordInput, setKeywordInput] = useState("");
  const [keywordVisible, setKeywordVisible] = useState(false);
  const [keywordError, setKeywordError] = useState<string | null>(null);
  const [resolution, setResolution] = useState<ExportResolution>(
    qualityLevel === "high" || qualityLevel === "ultra" || qualityLevel === "superior" ? "1080p" : "720p",
  );
  const [burnSubtitles, setBurnSubtitles] = useState(subtitlesOn);
  const inputRef = useRef<HTMLInputElement>(null);

  const openExportModal = () => {
    onBeforeOpenExport();
    setKeywordError(null);
    setBurnSubtitles(subtitlesOn);
    setExportModalOpen(true);
  };

  const closeExportModal = () => {
    if (exportingMp4) return;
    setExportModalOpen(false);
    setKeywordError(null);
    onClearExportState();
  };

  const submitKeyword = (e: React.FormEvent) => {
    e.preventDefault();
    if (verifyDownloadKeyword(keywordInput)) {
      setKeywordUnlocked(true);
      setKeywordError(null);
      setKeywordInput("");
    } else {
      setKeywordError("Kata kunci salah. Akses unduhan ditolak.");
      inputRef.current?.focus();
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (exportModalOpen) {
        if (e.key === "Escape" && !exportingMp4) {
          setExportModalOpen(false);
          setKeywordError(null);
          onClearExportState();
        }
        return;
      }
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
  }, [stage, exportModalOpen, exportingMp4, onClearExportState, onExit, onTogglePause, onToggleSound, onToggleSubtitles]);

  const showCredits = scene.id === "final-signature" || stage === "completed";
  const eduTitle = shot.displayName ?? scene.title;
  const eduBody = scene.educationalMessage ?? shot.factLabel ?? null;

  return (
    <>
      <style>{CSS}</style>
      <div id="cinematic-veil" className="cin-veil" style={{ opacity: stage === "lobby" ? 0 : undefined }} aria-hidden="true" />

      {stage === "lobby" && (
        <section className="cin-lobby" role="dialog" aria-modal="true" aria-label="Cinematic Experience">
          <div className="cin-lobby-card">
            <p className="cin-kicker">Scientific Cinematic Documentary</p>
            <h2 className="cin-title">ASTROVA</h2>
            <p className="cin-subtitle">A JOURNEY THROUGH THE SOLAR SYSTEM</p>
            <p className="cin-meta">Duration: {totalTimecode} · Quality: {qualityLevel.toUpperCase()}</p>

            <div className="cin-lobby-actions">
              <button type="button" className="cin-btn cin-btn-primary" onClick={onPlay}>
                ▶ Play Cinematic
              </button>
              <button type="button" className="cin-btn" onClick={openExportModal}>
                ⬇ Unduh MP4
              </button>
              <button type="button" className="cin-btn" onClick={onExit}>
                Exit Cinematic
              </button>
            </div>

            <div className="cin-lobby-toggles">
              <button type="button" className="cin-chip" aria-pressed={soundOn} onClick={onToggleSound}>
                Sound: {soundOn ? "On" : "Off"}
              </button>
              <button type="button" className="cin-chip" aria-pressed={subtitlesOn} onClick={onToggleSubtitles}>
                Subtitles: {subtitlesOn ? "On" : "Off"}
              </button>
              <button type="button" className="cin-chip" aria-pressed={narrationOn} onClick={onToggleNarration}>
                Narration (ID): {narrationOn ? "On" : "Off"}
              </button>
            </div>
          </div>
        </section>
      )}

      {stage !== "lobby" && (
        <div className="cin-root" role="region" aria-label="Pemutaran Dokumenter Sinematik">
          <div className="cin-topbar">
            <div className="cin-scene-tag" aria-live="polite">
              {scene.code} — {scene.title}
            </div>

            <div className="cin-controls">
              {stage !== "completed" && (
                <button type="button" className="cin-btn" onClick={onTogglePause}>
                  {stage === "playing" ? "⏸ Pause" : "▶ Resume"}
                </button>
              )}
              {scene.id === "grand-opening" && stage !== "completed" && (
                <button type="button" className="cin-btn" onClick={onSkipIntro}>
                  Skip Intro ›
                </button>
              )}
              <button type="button" className="cin-chip" aria-pressed={soundOn} onClick={onToggleSound}>
                {soundOn ? "Sound On" : "Sound Off"}
              </button>
              <button type="button" className="cin-chip" aria-pressed={subtitlesOn} onClick={onToggleSubtitles}>
                Subtitles
              </button>
              <button type="button" className="cin-chip" aria-expanded={audioOpen} onClick={() => setAudioOpen((v) => !v)}>
                Audio
              </button>
              <button type="button" className="cin-btn" onClick={openExportModal}>
                ⬇ Unduh MP4
              </button>
              <button type="button" className="cin-btn" onClick={onExit}>
                Exit Cinematic
              </button>

              {audioOpen && (
                <div className="cin-audio-pop" role="group" aria-label="Pengaturan audio sinematik">
                  <label>
                    Music Volume ({Math.round(musicVolume * 100)}%)
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(musicVolume * 100)}
                      onChange={(e) => onMusicVolume(Number(e.target.value) / 100)}
                    />
                  </label>
                  <label>
                    Narration Volume ({Math.round(narrationVolume * 100)}%)
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(narrationVolume * 100)}
                      onChange={(e) => onNarrationVolume(Number(e.target.value) / 100)}
                    />
                  </label>
                  <button type="button" className="cin-chip" aria-pressed={narrationOn} onClick={onToggleNarration}>
                    Narration (ID): {narrationOn ? "On" : "Off"}
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="cin-center">
            {scene.id === "grand-opening" && openingPhase === "cosmic-awakening" && (
              <p className="cin-whisper">A Scientific Documentary</p>
            )}

            {scene.id === "grand-opening" && openingPhase === "astrova-identity" && (
              <div className="cin-identity">
                <h2 className="cin-identity-title">ASTROVA</h2>
                <hr className="cin-identity-rule" />
                <p className="cin-identity-sub">A JOURNEY THROUGH THE SOLAR SYSTEM</p>
              </div>
            )}

            {showCredits && (
              <div className="cin-credits">
                <h2>ASTROVA</h2>
                <p className="cin-credits-sub">A JOURNEY THROUGH THE SOLAR SYSTEM</p>
                <hr />
                <p className="cin-credits-role">Created by</p>
                <p className="cin-credits-name">VIKY ADITAMA</p>
                <p className="cin-credits-acad">PROYEK SKRIPSI S1</p>
                <p className="cin-credits-acad">PROGRAM STUDI PENDIDIKAN GURU SEKOLAH DASAR</p>
                <p className="cin-credits-music">Soundtrack: Spacedock — primalhousemusic</p>

                {stage === "completed" && (
                  <div className="cin-complete-actions">
                    <button type="button" className="cin-btn cin-btn-primary" onClick={onExit}>
                      Enter Exploration Mode
                    </button>
                    <button type="button" className="cin-btn" onClick={openExportModal}>
                      ⬇ Unduh MP4
                    </button>
                    <button type="button" className="cin-btn" onClick={onReplay}>
                      ↺ Replay ({totalTimecode})
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="cin-bottom">
            {!showCredits && eduBody && (
              <div className="cin-edu-card" aria-live="polite">
                <p className="cin-edu-name">{eduTitle}</p>
                <p className="cin-edu-text">{eduBody}</p>
              </div>
            )}

            {subtitlesOn && cue && !showCredits && (
              <div className="cin-subtitle-box" aria-live="polite">
                {cue.subtitleId}
              </div>
            )}

            <div className="cin-progress-row" aria-label="Progres dokumenter">
              <div className="cin-progress-track">
                <div id="cinematic-progress-fill" className="cin-progress-fill" />
              </div>
              <span id="cinematic-timecode" className="cin-timecode">00:00 / {totalTimecode}</span>
            </div>
          </div>
        </div>
      )}

      {exportModalOpen && (
        <div className="cin-modal-backdrop" role="dialog" aria-modal="true" aria-label="Unduh Film Sinematik MP4">
          <div className="cin-modal">
            <h3>Unduh Film Sinematik (MP4)</h3>

            {!keywordUnlocked ? (
              <form onSubmit={submitKeyword}>
                <p>Masukkan kata kunci akses untuk membuka fitur unduhan video MP4 berdurasi penuh ({totalTimecode}).</p>
                <div className="cin-field">
                  <input
                    ref={inputRef}
                    type={keywordVisible ? "text" : "password"}
                    className="cin-input"
                    value={keywordInput}
                    onChange={(e) => {
                      setKeywordInput(e.target.value);
                      if (keywordError) setKeywordError(null);
                    }}
                    placeholder="Masukkan kata kunci…"
                    autoComplete="off"
                    autoFocus
                  />
                  <button
                    type="button"
                    className="cin-chip"
                    onClick={() => setKeywordVisible((v) => !v)}
                  >
                    {keywordVisible ? "Tutup" : "Lihat"}
                  </button>
                </div>
                {keywordError && <p className="cin-err" role="alert">{keywordError}</p>}
                <div className="cin-modal-actions">
                  <button type="button" className="cin-btn" onClick={closeExportModal}>Batal</button>
                  <button type="submit" className="cin-btn cin-btn-primary">Verifikasi</button>
                </div>
              </form>
            ) : !mp4Supported ? (
              <>
                <p className="cin-err">Peramban ini belum mendukung ekspor MP4. Gunakan Google Chrome, Microsoft Edge, atau Safari versi terbaru.</p>
                <div className="cin-modal-actions">
                  <button type="button" className="cin-btn" onClick={closeExportModal}>Tutup</button>
                </div>
              </>
            ) : exportingMp4 ? (
              <>
                <p>{exportProgress?.message ?? "Menyiapkan ekspor MP4…"}</p>
                <div className="cin-progress-track" style={{ marginBottom: 14 }}>
                  <div className="cin-progress-fill" style={{ width: `${exportProgress?.percent ?? 0}%`, transition: "width 0.15s ease" }} />
                </div>
                <div className="cin-modal-actions">
                  <button type="button" className="cin-btn" onClick={onCancelMp4Export}>Batalkan</button>
                </div>
              </>
            ) : exportUrl ? (
              <>
                <p>Berkas MP4 berdurasi penuh ({totalTimecode}) dengan soundtrack Spacedock telah siap dan diunduh.</p>
                <div className="cin-modal-actions">
                  <a
                    href={exportUrl}
                    download="ASTROVA-Journey-Through-The-Solar-System.mp4"
                    className="cin-btn cin-btn-primary"
                    style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }}
                  >
                    ⬇ Simpan Ulang MP4
                  </a>
                  <button type="button" className="cin-btn" onClick={closeExportModal}>Tutup</button>
                </div>
              </>
            ) : (
              <>
                <p>Akses terverifikasi. Render video MP4 berdurasi {totalTimecode} lengkap dengan soundtrack Spacedock (primalhousemusic).</p>
                <div className="cin-export-opts">
                  <label>
                    Resolusi Video
                    <select value={resolution} onChange={(e) => setResolution(e.target.value as ExportResolution)}>
                      <option value="720p">720p HD (1280×720) — Cepat</option>
                      <option value="1080p">1080p Full HD (1920×1080) — Detail Maksimal</option>
                    </select>
                  </label>
                  <label className="cin-export-check">
                    <input type="checkbox" checked={burnSubtitles} onChange={(e) => setBurnSubtitles(e.target.checked)} />
                    <span>Sertakan subtitle edukatif dalam video</span>
                  </label>
                </div>
                {exportError && <p className="cin-err" role="alert">{exportError}</p>}
                <div className="cin-modal-actions">
                  <button type="button" className="cin-btn" onClick={closeExportModal}>Batal</button>
                  <button type="button" className="cin-btn cin-btn-primary" onClick={() => onStartMp4Export(resolution, burnSubtitles)}>
                    Mulai Render &amp; Unduh MP4
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
