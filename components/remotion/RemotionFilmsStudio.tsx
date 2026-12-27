"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Player } from "@remotion/player";

import { PLANETS } from "@/data/planets";
import type { PlanetId } from "@/types/planet";
import {
  DEFAULT_COSMIC_JOURNEY_PROPS,
  DEFAULT_INTRO_PROPS,
  DEFAULT_OUTRO_PROPS,
  DEFAULT_PLANET_DOCUMENTARY_PROPS,
  DEFAULT_SOLAR_SYSTEM_JOURNEY_PROPS,
  FILM_I_AUDIO,
  FILM_II_AUDIO,
  REMOTION_DEFAULT_FPS,
  REMOTION_OPTIONAL_FPS,
} from "@/remotion/config/filmConfig";
import { CinematicIntro } from "@/remotion/compositions/CinematicIntro";
import { CinematicOutro } from "@/remotion/compositions/CinematicOutro";
import {
  CosmicJourney,
  getCosmicJourneyTotalDurationSec,
} from "@/remotion/compositions/CosmicJourney";
import { PlanetDocumentary } from "@/remotion/compositions/PlanetDocumentary";
import {
  SolarSystemJourney,
  getSolarSystemTotalDurationSec,
} from "@/remotion/compositions/SolarSystemJourney";

type FilmCompositionId =
  | "SolarSystemJourney"
  | "CosmicJourney"
  | "PlanetDocumentary"
  | "CinematicIntro"
  | "CinematicOutro";

type PreviewResolution = "720p" | "1080p";

const COMPOSITIONS: Array<{
  id: FilmCompositionId;
  label: string;
  tag: string;
  description: string;
  renderCmd: string;
}> = [
  {
    id: "SolarSystemJourney",
    label: "Film I — The Solar System",
    tag: "142s · Spacedock",
    description:
      "Dokumenter utama perjalanan Tata Surya dari pembukaan kosmik, Matahari, Bumi, planet dalam, raksasa gas, hingga tepi sistem.",
    renderCmd: "npm run cinematic:render",
  },
  {
    id: "CosmicJourney",
    label: "Film II — Cosmic Journey",
    tag: "175s · Infinite Space",
    description:
      "Kisah asal-usul semesta dalam 7 babak dengan musik Infinite Space — Clavier-Music serta epok visual kosmik.",
    renderCmd: "npm run cinematic:render:film2",
  },
  {
    id: "PlanetDocumentary",
    label: "Planet Documentary",
    tag: "24s · Modular",
    description:
      "Kajian fokus per planet menggunakan shader atmosfer & permukaan Astrova serta informasi ilmiah real-time.",
    renderCmd: "npx remotion render remotion/index.ts PlanetDocumentary out/planet.mp4",
  },
  {
    id: "CinematicIntro",
    label: "Cinematic Intro",
    tag: "25s · Opening",
    description: "Sekuens pembuka dengan animasi tipografi ASTROVA dan pendekatan kamera orbital.",
    renderCmd: "npx remotion render remotion/index.ts CinematicIntro out/intro.mp4",
  },
  {
    id: "CinematicOutro",
    label: "Cinematic Outro",
    tag: "11s · Credits",
    description: "Sekuens penutup dengan kredit kreator Viky Aditama dan identitas akademis.",
    renderCmd: "npx remotion render remotion/index.ts CinematicOutro out/outro.mp4",
  },
];

export const RemotionFilmsStudio: React.FC = () => {
  const [selectedId, setSelectedId] = useState<FilmCompositionId>("SolarSystemJourney");
  const [fps, setFps] = useState<number>(REMOTION_DEFAULT_FPS);
  const [resolution, setResolution] = useState<PreviewResolution>("720p");
  const [includeSubtitles, setIncludeSubtitles] = useState<boolean>(true);
  const [includeGrain, setIncludeGrain] = useState<boolean>(true);
  const [audioEnabled, setAudioEnabled] = useState<boolean>(true);
  const [planetId, setPlanetId] = useState<PlanetId>("saturn");

  const activeMeta = useMemo(
    () => COMPOSITIONS.find((c) => c.id === selectedId) ?? COMPOSITIONS[0],
    [selectedId],
  );

  const dims =
    resolution === "1080p"
      ? { width: 1920, height: 1080 }
      : { width: 1280, height: 720 };

  const solarProps = useMemo(
    () => ({
      ...DEFAULT_SOLAR_SYSTEM_JOURNEY_PROPS,
      fps,
      includeSubtitles,
      includeGrain,
      audioEnabled,
    }),
    [audioEnabled, fps, includeGrain, includeSubtitles],
  );

  const cosmicProps = useMemo(
    () => ({
      ...DEFAULT_COSMIC_JOURNEY_PROPS,
      fps,
      includeSubtitles,
      includeGrain,
      audioEnabled,
    }),
    [audioEnabled, fps, includeGrain, includeSubtitles],
  );

  const planetProps = useMemo(
    () => ({
      ...DEFAULT_PLANET_DOCUMENTARY_PROPS,
      planetId,
      includeGrain,
      audioEnabled,
    }),
    [audioEnabled, includeGrain, planetId],
  );

  const introProps = useMemo(
    () => ({
      ...DEFAULT_INTRO_PROPS,
      includeGrain,
    }),
    [includeGrain],
  );

  const outroProps = useMemo(
    () => ({
      ...DEFAULT_OUTRO_PROPS,
      includeGrain,
    }),
    [includeGrain],
  );

  const durationSec =
    selectedId === "SolarSystemJourney"
      ? getSolarSystemTotalDurationSec(solarProps)
      : selectedId === "CosmicJourney"
        ? getCosmicJourneyTotalDurationSec(cosmicProps)
        : selectedId === "PlanetDocumentary"
          ? planetProps.durationSec
          : selectedId === "CinematicIntro"
            ? introProps.durationSec
            : outroProps.durationSec;

  const durationInFrames = Math.max(1, Math.round(durationSec * fps));

  const activeSoundtrackLabel =
    selectedId === "CosmicJourney"
      ? `${FILM_II_AUDIO.title} — ${FILM_II_AUDIO.artist}`
      : selectedId === "SolarSystemJourney" || selectedId === "PlanetDocumentary"
        ? `${FILM_I_AUDIO.title} — ${FILM_I_AUDIO.artist}`
        : "Instrumental Visual Sequence";

  return (
    <main className="films-shell">
      <div className="films-container">
        <header className="films-topbar">
          <div className="films-brand">
            <span className="films-kicker">ASTROVA REMOTION ENGINE · PUBLIC PREVIEW</span>
            <h1 className="films-title">Astrova Cinematic Films</h1>
            <p className="films-subtitle">
              Pemutar komposisi Remotion terpisah dari Observatorium 3D utama untuk meninjau Film I, Film II, dan modul dokumenter secara publik.
            </p>
          </div>
          <Link href="/" className="films-back-link">
            ← Kembali ke Observatorium
          </Link>
        </header>

        <nav className="films-tabs" aria-label="Pilih Komposisi Film">
          {COMPOSITIONS.map((comp) => (
            <button
              key={comp.id}
              type="button"
              className="films-tab"
              aria-pressed={selectedId === comp.id}
              onClick={() => setSelectedId(comp.id)}
            >
              <div style={{ fontWeight: 600 }}>{comp.label}</div>
              <div style={{ fontSize: "0.74rem", opacity: 0.72, marginTop: 2 }}>{comp.tag}</div>
            </button>
          ))}
        </nav>

        <div className="films-stage-grid">
          <section className="films-player-card" aria-label="Pemutar Remotion">
            <div className="films-player-frame">
              {selectedId === "SolarSystemJourney" ? (
                <Player
                  component={SolarSystemJourney}
                  inputProps={solarProps}
                  durationInFrames={durationInFrames}
                  compositionWidth={dims.width}
                  compositionHeight={dims.height}
                  fps={fps}
                  controls
                  showVolumeControls
                  allowFullscreen
                  clickToPlay
                  acknowledgeRemotionLicense
                  style={{ width: "100%", height: "100%" }}
                />
              ) : selectedId === "CosmicJourney" ? (
                <Player
                  component={CosmicJourney}
                  inputProps={cosmicProps}
                  durationInFrames={durationInFrames}
                  compositionWidth={dims.width}
                  compositionHeight={dims.height}
                  fps={fps}
                  controls
                  showVolumeControls
                  allowFullscreen
                  clickToPlay
                  acknowledgeRemotionLicense
                  style={{ width: "100%", height: "100%" }}
                />
              ) : selectedId === "PlanetDocumentary" ? (
                <Player
                  component={PlanetDocumentary}
                  inputProps={planetProps}
                  durationInFrames={durationInFrames}
                  compositionWidth={dims.width}
                  compositionHeight={dims.height}
                  fps={fps}
                  controls
                  showVolumeControls
                  allowFullscreen
                  clickToPlay
                  acknowledgeRemotionLicense
                  style={{ width: "100%", height: "100%" }}
                />
              ) : selectedId === "CinematicIntro" ? (
                <Player
                  component={CinematicIntro}
                  inputProps={introProps}
                  durationInFrames={durationInFrames}
                  compositionWidth={dims.width}
                  compositionHeight={dims.height}
                  fps={fps}
                  controls
                  allowFullscreen
                  clickToPlay
                  acknowledgeRemotionLicense
                  style={{ width: "100%", height: "100%" }}
                />
              ) : (
                <Player
                  component={CinematicOutro}
                  inputProps={outroProps}
                  durationInFrames={durationInFrames}
                  compositionWidth={dims.width}
                  compositionHeight={dims.height}
                  fps={fps}
                  controls
                  allowFullscreen
                  clickToPlay
                  acknowledgeRemotionLicense
                  style={{ width: "100%", height: "100%" }}
                />
              )}
            </div>

            <div className="films-meta-bar">
              <span>
                <strong>{activeMeta.label}</strong> · {durationSec}s ({durationInFrames} frames @ {fps} fps)
              </span>
              <span>Audio: {activeSoundtrackLabel}</span>
            </div>
          </section>

          <aside className="films-sidebar">
            <div className="films-panel">
              <h2>Pengaturan Preview</h2>

              <div className="films-control-row">
                <label htmlFor="films-res">Resolusi Canvas</label>
                <select
                  id="films-res"
                  value={resolution}
                  onChange={(e) => setResolution(e.target.value as PreviewResolution)}
                >
                  <option value="720p">1280 × 720 (Lancar)</option>
                  <option value="1080p">1920 × 1080 (Full HD)</option>
                </select>
              </div>

              <div className="films-control-row">
                <label htmlFor="films-fps">Frame Rate</label>
                <select
                  id="films-fps"
                  value={fps}
                  onChange={(e) => setFps(Number(e.target.value))}
                >
                  <option value={REMOTION_DEFAULT_FPS}>24 FPS (Cinematic)</option>
                  <option value={REMOTION_OPTIONAL_FPS}>30 FPS (Smooth)</option>
                </select>
              </div>

              {selectedId === "PlanetDocumentary" ? (
                <div className="films-control-row">
                  <label htmlFor="films-planet">Fokus Planet</label>
                  <select
                    id="films-planet"
                    value={planetId}
                    onChange={(e) => setPlanetId(e.target.value as PlanetId)}
                  >
                    {PLANETS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              {(selectedId === "SolarSystemJourney" || selectedId === "CosmicJourney") ? (
                <label className="films-toggle">
                  <input
                    type="checkbox"
                    checked={includeSubtitles}
                    onChange={(e) => setIncludeSubtitles(e.target.checked)}
                  />
                  Tampilkan Subtitle Dokumenter
                </label>
              ) : null}

              <label className="films-toggle">
                <input
                  type="checkbox"
                  checked={includeGrain}
                  onChange={(e) => setIncludeGrain(e.target.checked)}
                />
                Film Grain &amp; Vignette
              </label>

              {(selectedId === "SolarSystemJourney" ||
                selectedId === "CosmicJourney" ||
                selectedId === "PlanetDocumentary") ? (
                <label className="films-toggle">
                  <input
                    type="checkbox"
                    checked={audioEnabled}
                    onChange={(e) => setAudioEnabled(e.target.checked)}
                  />
                  Putar Soundtrack
                </label>
              ) : null}
            </div>

            <div className="films-panel">
              <h2>Tentang Komposisi</h2>
              <p className="films-note">{activeMeta.description}</p>
              <div className="films-cli-box">{activeMeta.renderCmd}</div>
              <p className="films-note">
                Preview ini berjalan di browser Anda melalui <code>@remotion/player</code>. Untuk ekspor file MP4 H.264 penuh (1080p/4K), jalankan perintah di atas secara lokal tanpa membebani server Vercel.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
};
