"use client";
import { useEffect, useRef, type MutableRefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useScene } from "@/components/observatory/context";
import { evaluateCinematicCamera, type CinematicCameraPose } from "@/lib/cinematic/camera";
import {
  CINEMATIC_DURATION_SEC,
  formatTimecode,
  getActiveCueAtTime,
  getOpeningPhaseAtTime,
  getSceneAtTime,
  getShotAtTime,
  type CinematicSceneDef,
  type CinematicShotDef,
  type NarrationCue,
  type OpeningPhaseId,
} from "@/lib/cinematic/timeline";

export interface CinematicExportBridge {
  webglCanvas: HTMLCanvasElement;
  beginOfflineRender: () => void;
  renderAtTime: (elapsedSec: number) => { fadeBlack: number };
  endOfflineRender: (restoreElapsedSec: number) => void;
}

function syncCinematicClock(simRef: MutableRefObject<{ hours: number; rotHours: number }>, t: number): number {
  const hours = t * 0.8;
  simRef.current.hours = hours;
  simRef.current.rotHours = t * 1.4;
  return hours;
}

function applyCinematicCameraPose(
  camera: THREE.Camera,
  gl: THREE.WebGLRenderer,
  pose: CinematicCameraPose,
): void {
  camera.position.copy(pose.position);
  camera.lookAt(pose.target);
  if (camera instanceof THREE.PerspectiveCamera && Math.abs(camera.fov - pose.fov) > 0.02) {
    camera.fov = pose.fov;
    camera.updateProjectionMatrix();
  }
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  gl.toneMappingExposure = pose.exposure;
}

const TOTAL_TIMECODE = formatTimecode(CINEMATIC_DURATION_SEC);

function updateDomTimeline(t: number, fadeBlack: number): void {
  const fill = document.getElementById("cinematic-progress-fill");
  if (fill) fill.style.width = `${(t / CINEMATIC_DURATION_SEC) * 100}%`;
  const tc = document.getElementById("cinematic-timecode");
  if (tc) tc.textContent = `${formatTimecode(t)} / ${TOTAL_TIMECODE}`;
  const veil = document.getElementById("cinematic-veil");
  if (veil) veil.style.opacity = String(fadeBlack.toFixed(3));
}

export interface CinematicDirectorProps {
  playing: boolean;
  elapsedRef: MutableRefObject<number>;
  onFrameSync: (elapsedSec: number, sceneIndex: number, isPlaying: boolean) => void;
  onStateChange: (
    scene: CinematicSceneDef,
    shot: CinematicShotDef,
    cue: NarrationCue | null,
    openingPhase: OpeningPhaseId | null,
  ) => void;
  onComplete: () => void;
  onRegisterExportBridge?: (bridge: CinematicExportBridge | null) => void;
}

/**
 * In-Canvas 3D orchestrator for the 142-second ASTROVA documentary.
 * Drives camera trajectories, lighting exposure, and direct DOM progress bars at 60 FPS
 * without triggering per-frame React re-renders, and exposes a deterministic frame stepper for MP4 export.
 */
export function CinematicDirector({
  playing,
  elapsedRef,
  onFrameSync,
  onStateChange,
  onComplete,
  onRegisterExportBridge,
}: CinematicDirectorProps) {
  const { sim } = useScene();
  const { camera, gl, advance, setFrameloop } = useThree();
  const poseRef = useRef<CinematicCameraPose>({
    position: new THREE.Vector3(),
    target: new THREE.Vector3(),
    fov: 45,
    exposure: 1.0,
    fadeBlack: 1,
  });
  const lastSceneIdRef = useRef<string | null>(null);
  const lastShotIdRef = useRef<string | null>(null);
  const lastCueIdRef = useRef<string | null>(null);
  const lastPhaseRef = useRef<OpeningPhaseId | null>(null);
  const completedRef = useRef(false);
  const offlineRef = useRef(false);
  const offlineTsRef = useRef(0);

  useEffect(() => {
    if (!onRegisterExportBridge) return;
    const bridge: CinematicExportBridge = {
      webglCanvas: gl.domElement,
      beginOfflineRender: () => {
        offlineRef.current = true;
        offlineTsRef.current = performance.now() + 33.333;
        setFrameloop("never");
      },
      renderAtTime: (t: number) => {
        elapsedRef.current = t;
        offlineTsRef.current += 1000 / 30;
        advance(offlineTsRef.current, true);
        return { fadeBlack: poseRef.current.fadeBlack };
      },
      endOfflineRender: (restoreElapsedSec: number) => {
        offlineRef.current = false;
        elapsedRef.current = restoreElapsedSec;
        setFrameloop("always");
        advance(performance.now() + 16, true);
      },
    };
    onRegisterExportBridge(bridge);
    return () => {
      offlineRef.current = false;
      setFrameloop("always");
      onRegisterExportBridge(null);
    };
  }, [gl, advance, setFrameloop, elapsedRef, onRegisterExportBridge]);

  // Immediately position camera on mount / seek so there is no flash of the previous view.
  useEffect(() => {
    if (offlineRef.current) return;
    const t = elapsedRef.current;
    completedRef.current = t >= CINEMATIC_DURATION_SEC;
    const hours = syncCinematicClock(sim, t);
    const pose = evaluateCinematicCamera(t, hours, poseRef.current);
    applyCinematicCameraPose(camera, gl, pose);
    updateDomTimeline(t, pose.fadeBlack);

    const scene = getSceneAtTime(t);
    const shot = getShotAtTime(t);
    const cue = getActiveCueAtTime(t);
    const phase = getOpeningPhaseAtTime(t);
    lastSceneIdRef.current = scene.id;
    lastShotIdRef.current = shot.id;
    lastCueIdRef.current = cue?.id ?? null;
    lastPhaseRef.current = phase;
    onFrameSync(t, scene.index, playing);
    onStateChange(scene, shot, cue, phase);
  }, [camera, gl, sim, elapsedRef, playing, onFrameSync, onStateChange]);

  useFrame((_, dt) => {
    if (offlineRef.current) {
      const t = elapsedRef.current;
      const hours = syncCinematicClock(sim, t);
      const pose = evaluateCinematicCamera(t, hours, poseRef.current);
      applyCinematicCameraPose(camera, gl, pose);
      return;
    }

    if (playing && elapsedRef.current < CINEMATIC_DURATION_SEC) {
      elapsedRef.current = Math.min(CINEMATIC_DURATION_SEC, elapsedRef.current + Math.min(dt, 0.1));
    }

    const t = elapsedRef.current;
    const hours = syncCinematicClock(sim, t);

    const pose = evaluateCinematicCamera(t, hours, poseRef.current);
    applyCinematicCameraPose(camera, gl, pose);
    updateDomTimeline(t, pose.fadeBlack);

    const scene = getSceneAtTime(t);
    const shot = getShotAtTime(t);
    const cue = getActiveCueAtTime(t);
    const phase = getOpeningPhaseAtTime(t);

    onFrameSync(t, scene.index, playing);

    if (
      scene.id !== lastSceneIdRef.current ||
      shot.id !== lastShotIdRef.current ||
      (cue?.id ?? null) !== lastCueIdRef.current ||
      phase !== lastPhaseRef.current
    ) {
      lastSceneIdRef.current = scene.id;
      lastShotIdRef.current = shot.id;
      lastCueIdRef.current = cue?.id ?? null;
      lastPhaseRef.current = phase;
      onStateChange(scene, shot, cue, phase);
    }

    if (t >= CINEMATIC_DURATION_SEC && !completedRef.current) {
      completedRef.current = true;
      onComplete();
    }
  });

  return null;
}
