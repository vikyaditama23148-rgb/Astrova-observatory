"use client";
import { useEffect, useRef, type MutableRefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useScene } from "@/components/observatory/context";
import { evaluateCinematic2Camera, type Cinematic2CameraPose } from "@/lib/cinematic2/camera";
import {
  CINEMATIC2_DURATION_SEC,
  formatCinematic2Timecode,
  getActAtTime,
  getCinematic2CueAtTime,
  type Cinematic2ActDef,
  type Cinematic2Cue,
} from "@/lib/cinematic2/timeline";

const TOTAL_TIMECODE = formatCinematic2Timecode(CINEMATIC2_DURATION_SEC);

function syncClock2(simRef: MutableRefObject<{ hours: number; rotHours: number }>, t: number): number {
  const hours = Math.max(0, t - 134) * 1.1;
  simRef.current.hours = hours;
  simRef.current.rotHours = Math.max(0, t - 134) * 2.2;
  return hours;
}

function applyPose2(camera: THREE.Camera, gl: THREE.WebGLRenderer, pose: Cinematic2CameraPose): void {
  camera.position.copy(pose.position);
  camera.lookAt(pose.target);
  if (camera instanceof THREE.PerspectiveCamera && Math.abs(camera.fov - pose.fov) > 0.02) {
    camera.fov = pose.fov;
    camera.updateProjectionMatrix();
  }
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  gl.toneMappingExposure = pose.exposure;
}

function syncSolarVisibility(solarGroupRef: MutableRefObject<THREE.Group | null>, visible: boolean): void {
  if (solarGroupRef.current) {
    solarGroupRef.current.visible = visible;
  }
}

function updateDom2(t: number, fadeBlack: number): void {
  const fill = document.getElementById("cinematic2-progress-fill");
  if (fill) fill.style.width = `${(t / CINEMATIC2_DURATION_SEC) * 100}%`;
  const tc = document.getElementById("cinematic2-timecode");
  if (tc) tc.textContent = `${formatCinematic2Timecode(t)} / ${TOTAL_TIMECODE}`;
  const veil = document.getElementById("cinematic2-veil");
  if (veil) veil.style.opacity = String(fadeBlack.toFixed(3));
}

export interface Cinematic2DirectorProps {
  playing: boolean;
  elapsedRef: MutableRefObject<number>;
  solarGroupRef: MutableRefObject<THREE.Group | null>;
  onFrameSync: (elapsedSec: number) => void;
  onStateChange: (act: Cinematic2ActDef, cue: Cinematic2Cue | null) => void;
  onComplete: () => void;
}

/**
 * In-Canvas 3D orchestrator for ASTROVA CINEMATIC II — THE ORIGIN OF EVERYTHING (175s).
 * Drives blockbuster camera techniques, solar-system reveal gating, and timeline sync at 60 FPS.
 */
export function Cinematic2Director({
  playing,
  elapsedRef,
  solarGroupRef,
  onFrameSync,
  onStateChange,
  onComplete,
}: Cinematic2DirectorProps) {
  const { sim } = useScene();
  const { camera, gl } = useThree();
  const poseRef = useRef<Cinematic2CameraPose>({
    position: new THREE.Vector3(),
    target: new THREE.Vector3(),
    fov: 45,
    exposure: 1.0,
    fadeBlack: 1,
    impactPulse: 0,
  });
  const lastActIdRef = useRef<string | null>(null);
  const lastCueIdRef = useRef<string | null>(null);
  const completedRef = useRef(false);

  useEffect(() => {
    const t = elapsedRef.current;
    completedRef.current = t >= CINEMATIC2_DURATION_SEC;
    syncSolarVisibility(solarGroupRef, t >= 134);
    const hours = syncClock2(sim, t);
    const pose = evaluateCinematic2Camera(t, hours, poseRef.current);
    applyPose2(camera, gl, pose);
    updateDom2(t, pose.fadeBlack);

    const act = getActAtTime(t);
    const cue = getCinematic2CueAtTime(t);
    lastActIdRef.current = act.id;
    lastCueIdRef.current = cue?.id ?? null;
    onFrameSync(t);
    onStateChange(act, cue);

    return () => {
      syncSolarVisibility(solarGroupRef, true);
    };
  }, [camera, gl, sim, elapsedRef, solarGroupRef, onFrameSync, onStateChange]);

  useFrame((_, dt) => {
    if (playing && elapsedRef.current < CINEMATIC2_DURATION_SEC) {
      elapsedRef.current = Math.min(CINEMATIC2_DURATION_SEC, elapsedRef.current + Math.min(dt, 0.1));
    }

    const t = elapsedRef.current;
    syncSolarVisibility(solarGroupRef, t >= 134);
    const hours = syncClock2(sim, t);
    const pose = evaluateCinematic2Camera(t, hours, poseRef.current);
    applyPose2(camera, gl, pose);
    updateDom2(t, pose.fadeBlack);

    onFrameSync(t);

    const act = getActAtTime(t);
    const cue = getCinematic2CueAtTime(t);
    if (act.id !== lastActIdRef.current || (cue?.id ?? null) !== lastCueIdRef.current) {
      lastActIdRef.current = act.id;
      lastCueIdRef.current = cue?.id ?? null;
      onStateChange(act, cue);
    }

    if (t >= CINEMATIC2_DURATION_SEC && !completedRef.current) {
      completedRef.current = true;
      onComplete();
    }
  });

  return null;
}
