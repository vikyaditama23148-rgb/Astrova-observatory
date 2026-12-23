"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { INITIAL_VIEW, viewReducer } from "@/lib/camera/states";
import { MAIN_SITE_LOGIN_URL, MAIN_SITE_ORIGIN, parseContext } from "@/lib/integration/params";
import { detectCapabilities, type Capabilities } from "@/lib/performance/capabilities";
import { QUALITY, QUALITY_STORAGE_KEY, isQualityChoice, resolveQuality, type QualityChoice } from "@/lib/performance/quality";
import { SUPERIOR_TIERS, pickSuperiorTextureCap, type AdaptiveSnapshot, type AdaptiveTier } from "@/lib/performance/superior";
import { PLANET_BY_ID, isPlanetId } from "@/data/planets";
import { formatSimTime, type SpeedMultiplier } from "@/lib/simulation/clock";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { FallbackInfo } from "@/components/ui/FallbackInfo";
import { InfoCard } from "@/components/ui/InfoCard";
import { IntroCredits } from "@/components/ui/IntroCredits";
import { LayerMenu } from "@/components/ui/LayerMenu";
import { PlanetNav } from "@/components/ui/PlanetNav";
import { QualityHint } from "@/components/ui/QualityHint";
import { SpeedHint } from "@/components/ui/SpeedHint";
import { QualityMenu } from "@/components/ui/QualityMenu";
import { SimControls } from "@/components/ui/SimControls";
import { DEFAULT_LAYERS, type Layers, type ObservatoryScene, type SimState } from "./context";
import type { CinematicRunnerProps, Cinematic2RunnerProps } from "./SolarSystem";
import type { CinematicExportBridge } from "@/components/cinematic/CinematicDirector";
import { CinematicAudioManager } from "@/lib/cinematic/audio";
import { CinematicNarrationManager } from "@/lib/cinematic/narration";
import {
  exportCinematicMp4,
  isMp4ExportSupported,
  type ExportProgress,
  type ExportResolution,
} from "@/lib/cinematic/mp4Exporter";
import {
  CINEMATIC_SCENES,
  CINEMATIC_SHOTS,
  type CinematicSceneDef,
  type CinematicShotDef,
  type NarrationCue,
  type OpeningPhaseId,
} from "@/lib/cinematic/timeline";
import {
  CINEMATIC2_ACTS,
  CINEMATIC2_SOUNDTRACK_META,
  CINEMATIC2_SOUNDTRACK_URL,
  type Cinematic2ActDef,
  type Cinematic2Cue,
} from "@/lib/cinematic2/timeline";
import { CinematicOverlay, type CinematicStage } from "@/components/cinematic/CinematicOverlay";
import { Cinematic2Overlay, type Cinematic2Stage } from "@/components/cinematic2/Cinematic2Overlay";
import { TheaterLauncher } from "@/components/cinematic/TheaterLauncher";
import type * as THREE from "three";

const ObservatoryCanvas = dynamic(() => import("./ObservatoryCanvas"), { ssr: false });
const PLANET_COUNT = 8;
const HINT_DISMISSED_KEY = "astrova-observatory:quality-hint-dismissed";
const HINT_COUNT_KEY = "astrova-observatory:quality-hint-count";
const HINT_MAX_SHOWS = 3; // the hint appears on at most this many visits unless the user dismisses it earlier
const HINT_DELAY_MS = 5000;

export function ObservatoryApp() {
  const [caps, setCaps] = useState<Capabilities | null>(null);
  const [choice, setChoice] = useState<QualityChoice>("auto");
  const [view, dispatch] = useReducer(viewReducer, INITIAL_VIEW);
  const [speed, setSpeed] = useState<SpeedMultiplier>(10);
  const [rotationEnabled, setRotationEnabled] = useState(true);
  const [layers, setLayers] = useState<Layers>(DEFAULT_LAYERS);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [ready, setReady] = useState(false);
  const [upgraded, setUpgraded] = useState(0);
  const [debug, setDebug] = useState(false);
  const [returnTo, setReturnTo] = useState<string | null>(null);
  const [hintEligible, setHintEligible] = useState(false); // from storage: not dismissed and not shown too many times
  const [hintDelay, setHintDelay] = useState(false);
  const [hintClosed, setHintClosed] = useState(false); // closed during this visit
  const [speedHintIgnored, setSpeedHintIgnored] = useState(false); // "Mengerti": no more speed hints this visit
  const [speedHintDismissedFor, setSpeedHintDismissedFor] = useState<string | null>(null); // dismissed for this planet only
  const [introDone, setIntroDone] = useState(false); // opening credits; add ?intro=0 to the URL to skip them
  const [superiorTier, setSuperiorTier] = useState<AdaptiveTier>(0);
  const [superiorSnapshot, setSuperiorSnapshot] = useState<AdaptiveSnapshot | null>(null);

  // Theater launcher & Cinematic Documentaries
  const [theaterOpen, setTheaterOpen] = useState(false);

  // Cinematic I (142s) state
  const [cinematicOpen, setCinematicOpen] = useState(false);
  const [cinematicStage, setCinematicStage] = useState<CinematicStage>("lobby");
  const [cinematicScene, setCinematicScene] = useState<CinematicSceneDef>(CINEMATIC_SCENES[0]);
  const [cinematicShot, setCinematicShot] = useState<CinematicShotDef>(CINEMATIC_SHOTS[0]);
  const [cinematicCue, setCinematicCue] = useState<NarrationCue | null>(null);
  const [openingPhase, setOpeningPhase] = useState<OpeningPhaseId | null>("into-darkness");
  const [soundOn, setSoundOn] = useState(true);
  const [subtitlesOn, setSubtitlesOn] = useState(true);
  const [narrationOn, setNarrationOn] = useState(false);
  const [musicVolume, setMusicVolume] = useState(0.65);
  const [narrationVolume, setNarrationVolume] = useState(0.85);
  const [mp4Supported, setMp4Supported] = useState(false);
  const [exportingMp4, setExportingMp4] = useState(false);
  const [exportProgress, setExportProgress] = useState<ExportProgress | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportUrl, setExportUrl] = useState<string | null>(null);

  // Cinematic II (175s — THE ORIGIN OF EVERYTHING) state
  const [cinematic2Open, setCinematic2Open] = useState(false);
  const [cinematic2Stage, setCinematic2Stage] = useState<Cinematic2Stage>("lobby");
  const [cinematic2Act, setCinematic2Act] = useState<Cinematic2ActDef>(CINEMATIC2_ACTS[0]);
  const [cinematic2Cue, setCinematic2Cue] = useState<Cinematic2Cue | null>(null);
  const [sound2On, setSound2On] = useState(true);
  const [subtitles2On, setSubtitles2On] = useState(true);

  const sim = useRef<SimState>({ hours: 0, rotHours: 0, speed: 10, rotationEnabled: true });
  const bodies = useRef(new Map<string, THREE.Object3D>());
  const savedSimRef = useRef<SimState | null>(null);
  const cinematicElapsedRef = useRef(0);
  const cinematic2ElapsedRef = useRef(0);
  const audioRef = useRef<CinematicAudioManager | null>(null);
  const audio2Ref = useRef<CinematicAudioManager | null>(null);
  const narrationRef = useRef<CinematicNarrationManager | null>(null);
  const exportBridgeRef = useRef<CinematicExportBridge | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);
  const exportUrlRef = useRef<string | null>(null);

  // One-time client setup (deferred a frame: reads browser-only state without a synchronous setState in the effect).
  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      setCaps(detectCapabilities());
      setMp4Supported(isMp4ExportSupported());
      setReducedMotion(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      try {
        const stored = window.localStorage.getItem(QUALITY_STORAGE_KEY);
        if (isQualityChoice(stored)) setChoice(stored);
      } catch { /* storage may be blocked; ignore */ }
      try {
        const dismissed = window.localStorage.getItem(HINT_DISMISSED_KEY) === "1";
        const shown = parseInt(window.localStorage.getItem(HINT_COUNT_KEY) ?? "0", 10) || 0;
        setHintEligible(!dismissed && shown < HINT_MAX_SHOWS);
      } catch { setHintEligible(true); }
      const params = new URLSearchParams(window.location.search);
      const ctx = parseContext(params);
      setReturnTo(ctx.returnTo);
      setDebug(params.get("debug") === "1");
      if (params.get("intro") === "0") setIntroDone(true);
      if (ctx.selectedPlanet) dispatch({ type: "select", planetId: ctx.selectedPlanet });
    });
    return () => window.cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !cinematicOpen && !cinematic2Open && !theaterOpen) dispatch({ type: "reset" });
      if ((e.key === "d" || e.key === "D") && e.shiftKey && !(e.target instanceof HTMLSelectElement)) setDebug((v) => !v);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cinematicOpen, cinematic2Open, theaterOpen]);

  useEffect(() => {
    return () => {
      exportAbortRef.current?.abort();
      if (exportUrlRef.current) URL.revokeObjectURL(exportUrlRef.current);
      audioRef.current?.dispose();
      audio2Ref.current?.dispose();
      narrationRef.current?.dispose();
    };
  }, []);

  // Cheap DOM update for the sim-time label (no React re-render per frame).
  useEffect(() => {
    const id = window.setInterval(() => {
      const el = document.getElementById("obs-time");
      if (el) el.textContent = formatSimTime(sim.current.hours);
    }, 250);
    return () => window.clearInterval(id);
  }, []);

  const resolved = caps ? resolveQuality(choice, caps.hints) : "balanced";
  const quality = QUALITY[resolved];
  const noWebgl = caps !== null && !caps.webgl;
  const superiorConfig = SUPERIOR_TIERS[superiorTier];
  const maxTextureSize = caps ? pickSuperiorTextureCap(caps.hints, caps.hints.maxTextureSize) : 4096;

  // Quality hint: only for people on automatic quality whose level can still go up, a few seconds after the scene is ready.
  useEffect(() => {
    if (!ready || !introDone) return; // never show the hint over the opening credits
    const id = window.setTimeout(() => setHintDelay(true), HINT_DELAY_MS);
    return () => window.clearTimeout(id);
  }, [ready, introDone]);
  const showHint = hintEligible && hintDelay && !hintClosed && !noWebgl && choice === "auto" && (resolved === "performance" || resolved === "balanced");
  useEffect(() => {
    if (!showHint) return;
    try {
      const n = parseInt(window.localStorage.getItem(HINT_COUNT_KEY) ?? "0", 10) || 0;
      window.localStorage.setItem(HINT_COUNT_KEY, String(n + 1));
    } catch { /* ignore */ }
  }, [showHint]);
  const dismissHint = useCallback(() => {
    try { window.localStorage.setItem(HINT_DISMISSED_KEY, "1"); } catch { /* ignore */ }
    setHintClosed(true);
  }, []);
  const autoHideHint = useCallback(() => setHintClosed(true), []);
  const openQualityMenu = useCallback(() => {
    dismissHint();
    const el = document.getElementById("obs-quality-select") as (HTMLSelectElement & { showPicker?: () => void }) | null;
    if (!el) return;
    el.focus();
    el.classList.add("obs-pulse");
    window.setTimeout(() => el.classList.remove("obs-pulse"), 3500);
    try { el.showPicker?.(); } catch { /* not supported or no user activation; the highlight still shows */ }
  }, [dismissHint]);

  const changeSpeed = useCallback((s: SpeedMultiplier) => { sim.current.speed = s; setSpeed(s); }, []);
  const selectedPlanetId = view.planetId && isPlanetId(view.planetId) ? view.planetId : null;
  // Speed hint: a planet is selected while the simulation runs faster than 1x (zooming into a moving planet is hard).
  const showSpeedHint = introDone && selectedPlanetId !== null && speed > 1 && !speedHintIgnored && speedHintDismissedFor !== selectedPlanetId;
  const pauseFromHint = useCallback(() => { changeSpeed(0); setSpeedHintDismissedFor(selectedPlanetId); }, [changeSpeed, selectedPlanetId]);
  const slowFromHint = useCallback(() => { changeSpeed(1); setSpeedHintDismissedFor(selectedPlanetId); }, [changeSpeed, selectedPlanetId]);
  const closeSpeedHint = useCallback(() => setSpeedHintIgnored(true), []);
  const autoHideSpeedHint = useCallback(() => setSpeedHintDismissedFor(selectedPlanetId), [selectedPlanetId]);
  const toggleRotation = useCallback(() => {
    const next = !sim.current.rotationEnabled;
    sim.current.rotationEnabled = next;
    setRotationEnabled(next);
  }, []);
  const resetTime = useCallback(() => {
    // Hours = 0 puts every planet (and the Moon / asteroids) back at its starting phase; speed and pause state are kept.
    sim.current.hours = 0;
    sim.current.rotHours = 0;
    const el = document.getElementById("obs-time");
    if (el) el.textContent = formatSimTime(0);
  }, []);
  const toggleLayer = useCallback((key: keyof Layers) => setLayers((l) => ({ ...l, [key]: !l[key] })), []);
  const changeQuality = useCallback((c: QualityChoice) => {
    setChoice(c);
    try { window.localStorage.setItem(QUALITY_STORAGE_KEY, c); } catch { /* ignore */ }
    try { window.localStorage.setItem(HINT_DISMISSED_KEY, "1"); } catch { /* ignore */ } // they found the setting
    setHintClosed(true);
  }, []);
  const onSelect = useCallback((id: string) => dispatch({ type: "select", planetId: id }), []);
  const onTextureUpgraded = useCallback(() => setUpgraded((n) => Math.min(PLANET_COUNT, n + 1)), []);
  const onReady = useCallback(() => setReady(true), []);

  const ensureAudioManagers = useCallback(() => {
    if (!audioRef.current) audioRef.current = new CinematicAudioManager();
    if (!narrationRef.current) narrationRef.current = new CinematicNarrationManager();
    return { audio: audioRef.current, narration: narrationRef.current };
  }, []);

  const enterCinematic = useCallback(() => {
    setTheaterOpen(true);
  }, []);

  const enterFilm1 = useCallback(() => {
    audio2Ref.current?.dispose();
    audio2Ref.current = null;
    setCinematic2Open(false);
    setCinematic2Stage("lobby");
    setTheaterOpen(false);
    if (!savedSimRef.current) savedSimRef.current = { ...sim.current };
    cinematicElapsedRef.current = 0;
    setCinematicScene(CINEMATIC_SCENES[0]);
    setCinematicShot(CINEMATIC_SHOTS[0]);
    setCinematicCue(null);
    setOpeningPhase("into-darkness");
    setCinematicStage("lobby");
    setCinematicOpen(true);
  }, []);

  const ensureAudio2 = useCallback(() => {
    if (!audio2Ref.current) {
      audio2Ref.current = new CinematicAudioManager({
        url: CINEMATIC2_SOUNDTRACK_URL,
        encodedDurationSec: CINEMATIC2_SOUNDTRACK_META.encodedDurationSec,
        fadeInSec: CINEMATIC2_SOUNDTRACK_META.fadeInSec,
        fadeStartSec: CINEMATIC2_SOUNDTRACK_META.fadeStartSec,
      });
    }
    return audio2Ref.current;
  }, []);

  const enterFilm2 = useCallback(() => {
    exportAbortRef.current?.abort();
    audioRef.current?.dispose();
    audioRef.current = null;
    narrationRef.current?.dispose();
    narrationRef.current = null;
    setCinematicOpen(false);
    setCinematicStage("lobby");
    setTheaterOpen(false);
    if (!savedSimRef.current) savedSimRef.current = { ...sim.current };
    cinematic2ElapsedRef.current = 0;
    setCinematic2Act(CINEMATIC2_ACTS[0]);
    setCinematic2Cue(null);
    setCinematic2Stage("lobby");
    setCinematic2Open(true);
  }, []);

  const playCinematic2 = useCallback(() => {
    const audio2 = ensureAudio2();
    cinematic2ElapsedRef.current = 0;
    setCinematic2Act(CINEMATIC2_ACTS[0]);
    setCinematic2Cue(null);
    audio2.setMusicVolume(0.75);
    audio2.setMuted(!sound2On);
    audio2.start(0);
    setCinematic2Stage("playing");
  }, [ensureAudio2, sound2On]);

  const toggleCinematic2Pause = useCallback(() => {
    const audio2 = ensureAudio2();
    setCinematic2Stage((prev) => {
      if (prev === "playing") {
        audio2.pause();
        return "paused";
      }
      if (prev === "paused") {
        audio2.resume(cinematic2ElapsedRef.current);
        return "playing";
      }
      return prev;
    });
  }, [ensureAudio2]);

  const restartCinematic2 = useCallback(() => {
    playCinematic2();
  }, [playCinematic2]);

  const toggleCinematic2Sound = useCallback(() => {
    setSound2On((prev) => {
      const next = !prev;
      audio2Ref.current?.setMuted(!next);
      return next;
    });
  }, []);

  const toggleCinematic2Subtitles = useCallback(() => setSubtitles2On((v) => !v), []);

  const onCinematic2FrameSync = useCallback((elapsedSec: number) => {
    audio2Ref.current?.syncTimeline(elapsedSec);
  }, []);

  const onCinematic2StateChange = useCallback((act: Cinematic2ActDef, cue: Cinematic2Cue | null) => {
    setCinematic2Act(act);
    setCinematic2Cue(cue);
  }, []);

  const onCinematic2Complete = useCallback(() => {
    setCinematic2Stage("completed");
    audio2Ref.current?.pause();
  }, []);

  const exitCinematic2 = useCallback(() => {
    audio2Ref.current?.dispose();
    audio2Ref.current = null;
    if (savedSimRef.current) {
      sim.current.hours = savedSimRef.current.hours;
      sim.current.rotHours = savedSimRef.current.rotHours;
      sim.current.speed = savedSimRef.current.speed;
      sim.current.rotationEnabled = savedSimRef.current.rotationEnabled;
      savedSimRef.current = null;
    }
    setCinematic2Open(false);
    setCinematic2Stage("lobby");
  }, []);

  const playCinematic = useCallback(() => {
    const { audio, narration } = ensureAudioManagers();
    cinematicElapsedRef.current = 0;
    narration.resetHistory();
    narration.setEnabled(narrationOn);
    narration.setMuted(!soundOn);
    narration.setVolume(narrationVolume);
    audio.setMusicVolume(musicVolume);
    audio.setMuted(!soundOn);
    audio.start(0);
    setCinematicStage("playing");
  }, [ensureAudioManagers, narrationOn, soundOn, narrationVolume, musicVolume]);

  const toggleCinematicPause = useCallback(() => {
    const { audio, narration } = ensureAudioManagers();
    setCinematicStage((prev) => {
      if (prev === "playing") {
        audio.pause();
        narration.pause();
        return "paused";
      }
      if (prev === "paused") {
        audio.resume(cinematicElapsedRef.current);
        narration.resume();
        return "playing";
      }
      return prev;
    });
  }, [ensureAudioManagers]);

  const skipCinematicIntro = useCallback(() => {
    const { audio, narration } = ensureAudioManagers();
    const jumpSec = CINEMATIC_SCENES[1].startSec; // jump cleanly to 00:40 Scene 02 (The Sun)
    cinematicElapsedRef.current = jumpSec;
    audio.seek(jumpSec);
    narration.resetHistory();
    setCinematicScene(CINEMATIC_SCENES[1]);
    setCinematicShot(CINEMATIC_SHOTS[1]);
    setCinematicCue(null);
    setOpeningPhase(null);
  }, [ensureAudioManagers]);

  const clearExportState = useCallback(() => {
    setExportError(null);
    setExportProgress(null);
    if (exportUrlRef.current) {
      URL.revokeObjectURL(exportUrlRef.current);
      exportUrlRef.current = null;
    }
    setExportUrl(null);
  }, []);

  const cancelMp4Export = useCallback(() => {
    exportAbortRef.current?.abort();
  }, []);

  const beforeOpenExport = useCallback(() => {
    if (cinematicStage === "playing") {
      audioRef.current?.pause();
      narrationRef.current?.pause();
      setCinematicStage("paused");
    }
  }, [cinematicStage]);

  const registerExportBridge = useCallback((bridge: CinematicExportBridge | null) => {
    exportBridgeRef.current = bridge;
  }, []);

  const startMp4Export = useCallback(
    async (resolution: ExportResolution, includeSubtitles: boolean) => {
      clearExportState();
      const prevElapsed = cinematicElapsedRef.current;
      const ac = new AbortController();
      exportAbortRef.current = ac;
      setExportingMp4(true);
      setExportProgress({ phase: "preparing", percent: 0, message: "Menyiapkan renderer 3D untuk ekspor MP4…" });

      // Wait up to ~1s for CinematicDirector bridge if export was started from the lobby screen.
      let bridge = exportBridgeRef.current;
      for (let i = 0; i < 30 && !bridge && !ac.signal.aborted; i++) {
        await new Promise((r) => window.setTimeout(r, 32));
        bridge = exportBridgeRef.current;
      }

      if (!bridge) {
        setExportingMp4(false);
        setExportError("Renderer 3D belum siap. Silakan coba lagi.");
        exportAbortRef.current = null;
        return;
      }

      bridge.beginOfflineRender();
      try {
        const blob = await exportCinematicMp4({
          webglCanvas: bridge.webglCanvas,
          renderSceneAtTime: (t) => bridge.renderAtTime(t),
          resolution,
          includeSubtitles,
          signal: ac.signal,
          onProgress: (p) => setExportProgress(p),
        });

        const url = URL.createObjectURL(blob);
        exportUrlRef.current = url;
        setExportUrl(url);

        const a = document.createElement("a");
        a.href = url;
        a.download = "ASTROVA-Journey-Through-The-Solar-System.mp4";
        document.body.appendChild(a);
        a.click();
        a.remove();
      } catch (err) {
        if (!(err instanceof DOMException && err.name === "AbortError")) {
          setExportError(err instanceof Error ? err.message : "Gagal mengekspor video MP4.");
        }
      } finally {
        bridge.endOfflineRender(prevElapsed);
        exportAbortRef.current = null;
        setExportingMp4(false);
      }
    },
    [clearExportState],
  );

  const exitCinematic = useCallback(() => {
    exportAbortRef.current?.abort();
    clearExportState();
    setExportingMp4(false);
    audioRef.current?.dispose();
    audioRef.current = null;
    narrationRef.current?.dispose();
    narrationRef.current = null;
    if (savedSimRef.current) {
      sim.current.hours = savedSimRef.current.hours;
      sim.current.rotHours = savedSimRef.current.rotHours;
      sim.current.speed = savedSimRef.current.speed;
      sim.current.rotationEnabled = savedSimRef.current.rotationEnabled;
      savedSimRef.current = null;
    }
    setCinematicOpen(false);
    setCinematicStage("lobby");
  }, [clearExportState]);

  const toggleCinematicSound = useCallback(() => {
    setSoundOn((prev) => {
      const next = !prev;
      audioRef.current?.setMuted(!next);
      narrationRef.current?.setMuted(!next);
      return next;
    });
  }, []);

  const toggleCinematicSubtitles = useCallback(() => setSubtitlesOn((v) => !v), []);

  const toggleCinematicNarration = useCallback(() => {
    setNarrationOn((prev) => {
      const next = !prev;
      narrationRef.current?.setEnabled(next);
      return next;
    });
  }, []);

  const changeMusicVolume = useCallback((v: number) => {
    setMusicVolume(v);
    audioRef.current?.setMusicVolume(v);
  }, []);

  const changeNarrationVolume = useCallback((v: number) => {
    setNarrationVolume(v);
    narrationRef.current?.setVolume(v);
  }, []);

  const onCinematicFrameSync = useCallback((elapsedSec: number, _sceneIndex: number, isPlaying: boolean) => {
    audioRef.current?.syncTimeline(elapsedSec);
    narrationRef.current?.syncTimeline(elapsedSec, isPlaying);
  }, []);

  const onCinematicStateChange = useCallback(
    (sc: CinematicSceneDef, sh: CinematicShotDef, cue: NarrationCue | null, phase: OpeningPhaseId | null) => {
      setCinematicScene(sc);
      setCinematicShot(sh);
      setCinematicCue(cue);
      setOpeningPhase(phase);
    },
    [],
  );

  const onCinematicComplete = useCallback(() => {
    setCinematicStage("completed");
    audioRef.current?.pause();
  }, []);

  const cinematic1Active = cinematicOpen && (cinematicStage !== "lobby" || exportingMp4);
  const cinematic2Active = cinematic2Open && cinematic2Stage !== "lobby";
  const cinematicActive = cinematic1Active || cinematic2Active;

  const cinematicRunner: CinematicRunnerProps | null = useMemo(
    () => (cinematic1Active ? {
      playing: cinematicStage === "playing" && !exportingMp4,
      elapsedRef: cinematicElapsedRef,
      onFrameSync: onCinematicFrameSync,
      onStateChange: onCinematicStateChange,
      onComplete: onCinematicComplete,
      onRegisterExportBridge: registerExportBridge,
    } : null),
    [cinematic1Active, cinematicStage, exportingMp4, onCinematicFrameSync, onCinematicStateChange, onCinematicComplete, registerExportBridge],
  );

  const cinematic2Runner: Cinematic2RunnerProps | null = useMemo(
    () => (cinematic2Active ? {
      playing: cinematic2Stage === "playing",
      elapsedRef: cinematic2ElapsedRef,
      onFrameSync: onCinematic2FrameSync,
      onStateChange: onCinematic2StateChange,
      onComplete: onCinematic2Complete,
    } : null),
    [cinematic2Active, cinematic2Stage, onCinematic2FrameSync, onCinematic2StateChange, onCinematic2Complete],
  );

  const scene: ObservatoryScene = useMemo(
    () => ({
      sim,
      bodies,
      quality,
      qualityLevel: resolved,
      superiorTier,
      superiorConfig,
      maxTextureSize,
      view,
      cinematicActive,
      reducedMotion,
      onSelect,
      onTextureUpgraded,
      layers,
    }),
    [quality, resolved, superiorTier, superiorConfig, maxTextureSize, view, cinematicActive, reducedMotion, onSelect, onTextureUpgraded, layers],
  );

  return (
    <main className="obs-root">
      <div className="obs-canvas">
        {noWebgl ? (
          <FallbackInfo reason="Peramban atau perangkat ini tidak mendukung WebGL." />
        ) : caps ? (
          <ErrorBoundary fallback={(e) => <FallbackInfo reason={`Terjadi kesalahan saat memuat adegan 3D (${e.message}).`} />}>
            <ObservatoryCanvas
              scene={scene}
              hints={caps.hints}
              qualityLabel={resolved}
              debug={debug}
              cinematic={cinematicRunner}
              cinematic2={cinematic2Runner}
              onReady={onReady}
              onTierChange={setSuperiorTier}
              onSnapshot={setSuperiorSnapshot}
            />
          </ErrorBoundary>
        ) : null}
      </div>

      {!cinematicOpen && !cinematic2Open && (
        <>
          <header className="obs-header">
            <div>
              <h1>ASTROVA OBSERVATORY</h1>
              {view.planetId ? (
                <button
                  type="button"
                  onClick={() => dispatch({ type: "reset" })}
                  style={{ marginTop: 4, minHeight: 36, padding: "0 14px", borderRadius: 999, border: "1px solid var(--accent)", background: "var(--panel)", color: "var(--text)", fontSize: "0.8rem", cursor: "pointer", backdropFilter: "blur(6px)", whiteSpace: "nowrap" }}
                >
                  ← Kembali ke Tata Surya
                </button>
              ) : (
                <p>Jelajahi Tata Surya.</p>
              )}
            </div>
            <div className="obs-header-right" style={{ justifyContent: "flex-end" }}>
              <span className="obs-badge" title="Ukuran dan jarak dikompresi agar semua benda muat di layar">Visualisasi tidak sesuai skala</span>
              {ready && !noWebgl && (
                <button
                  type="button"
                  onClick={enterCinematic}
                  style={{
                    minHeight: 32, padding: "0 12px", borderRadius: 6, cursor: "pointer",
                    border: "1px solid var(--accent)", background: "rgba(127, 208, 255, 0.16)",
                    color: "var(--text)", fontSize: "0.74rem", fontWeight: 600, letterSpacing: "0.06em",
                    whiteSpace: "nowrap", flex: "none",
                  }}
                >
                  ▶ ENTER CINEMATIC EXPERIENCE
                </button>
              )}
              <QualityMenu choice={choice} resolved={resolved} superiorSnapshot={superiorSnapshot} onChange={changeQuality} />
              <a className="obs-return" style={{ whiteSpace: "nowrap", flex: "none" }} href={returnTo ?? MAIN_SITE_LOGIN_URL}>↩ Kembali ke Astrova</a>
            </div>
          </header>

          {debug && <div id="obs-debug" className="obs-debug" aria-hidden="true">memuat statistik…</div>}

          {view.planetId && (
            <InfoCard id={view.planetId} rotationEnabled={rotationEnabled} onToggleRotation={toggleRotation} />
          )}

          <LayerMenu layers={layers} onToggle={toggleLayer} />

          {showSpeedHint && selectedPlanetId && (
            <SpeedHint
              key={selectedPlanetId}
              speed={speed}
              planetName={PLANET_BY_ID[selectedPlanetId].name}
              onPause={pauseFromHint}
              onSlow={slowFromHint}
              onClose={closeSpeedHint}
              onAutoHide={autoHideSpeedHint}
            />
          )}

          {showHint && !showSpeedHint && (resolved === "performance" || resolved === "balanced") && (
            <QualityHint level={resolved} onOpenMenu={openQualityMenu} onDismiss={dismissHint} onAutoHide={autoHideHint} />
          )}

          <footer className="obs-footer">
            <PlanetNav selectedId={view.planetId} onSelect={onSelect} />
            <SimControls speed={speed} onSpeed={changeSpeed} onReset={resetTime} timeLabelId="obs-time" />
            <p style={{ margin: 0, fontSize: "0.68rem", color: "var(--muted)", textAlign: "center" }}>
              Astrova Observatory dikembangkan oleh Viky Aditama, bagian dari{" "}
              <a href={MAIN_SITE_ORIGIN} style={{ color: "inherit" }}>Astrova</a>.
            </p>
            <p style={{ margin: 0, fontSize: "0.68rem", color: "var(--muted)", textAlign: "center" }}>
              <a href="https://www.solarsystemscope.com/textures/" target="_blank" rel="noopener noreferrer" style={{ color: "inherit" }}>Solar System Scope</a>
              {" berlisensi "}
              <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer" style={{ color: "inherit" }}>CC BY 4.0</a>
              , berbasis Data NASA
            </p>
          </footer>
        </>
      )}

      {cinematicOpen && (
        <CinematicOverlay
          stage={cinematicStage}
          scene={cinematicScene}
          shot={cinematicShot}
          cue={cinematicCue}
          openingPhase={openingPhase}
          qualityLevel={resolved}
          soundOn={soundOn}
          subtitlesOn={subtitlesOn}
          narrationOn={narrationOn}
          musicVolume={musicVolume}
          narrationVolume={narrationVolume}
          mp4Supported={mp4Supported}
          exportingMp4={exportingMp4}
          exportProgress={exportProgress}
          exportError={exportError}
          exportUrl={exportUrl}
          onPlay={playCinematic}
          onTogglePause={toggleCinematicPause}
          onSkipIntro={skipCinematicIntro}
          onReplay={playCinematic}
          onToggleSound={toggleCinematicSound}
          onToggleSubtitles={toggleCinematicSubtitles}
          onToggleNarration={toggleCinematicNarration}
          onMusicVolume={changeMusicVolume}
          onNarrationVolume={changeNarrationVolume}
          onBeforeOpenExport={beforeOpenExport}
          onStartMp4Export={startMp4Export}
          onCancelMp4Export={cancelMp4Export}
          onClearExportState={clearExportState}
          onExit={exitCinematic}
        />
      )}

      {cinematic2Open && (
        <Cinematic2Overlay
          stage={cinematic2Stage}
          act={cinematic2Act}
          cue={cinematic2Cue}
          qualityLevel={resolved}
          soundOn={sound2On}
          subtitlesOn={subtitles2On}
          onPlay={playCinematic2}
          onTogglePause={toggleCinematic2Pause}
          onRestart={restartCinematic2}
          onToggleSound={toggleCinematic2Sound}
          onToggleSubtitles={toggleCinematic2Subtitles}
          onSwitchToFilm1={enterFilm1}
          onExit={exitCinematic2}
        />
      )}

      {theaterOpen && !cinematicOpen && !cinematic2Open && (
        <TheaterLauncher
          onSelectFilm1={enterFilm1}
          onSelectFilm2={enterFilm2}
          onClose={() => setTheaterOpen(false)}
        />
      )}

      {!ready && !noWebgl && (
        <div className="obs-loading" role="status">
          <div>
            <h2>ASTROVA OBSERVATORY</h2>
            <p>Menyiapkan observatorium…</p>
          </div>
        </div>
      )}
      {ready && upgraded < PLANET_COUNT && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: "absolute", top: "50%", left: "50%", transform: "translate(-50%, -50%)", zIndex: 40,
            width: "min(280px, calc(100% - 48px))", padding: "14px 18px", textAlign: "center", pointerEvents: "none",
            background: "var(--panel)", border: "1px solid var(--line)", borderRadius: 12, backdropFilter: "blur(8px)",
          }}
        >
          <p style={{ margin: "0 0 10px", fontSize: "0.82rem", color: "var(--text)" }}>
            Menyempurnakan tekstur {upgraded}/{PLANET_COUNT}
          </p>
          <div style={{ height: 4, borderRadius: 999, background: "rgba(127, 208, 255, 0.18)", overflow: "hidden" }}>
            <div style={{ width: `${(upgraded / PLANET_COUNT) * 100}%`, height: "100%", background: "var(--accent)", transition: "width 0.3s ease" }} />
          </div>
        </div>
      )}
      {!introDone && <IntroCredits onDone={() => setIntroDone(true)} />}
    </main>
  );
}