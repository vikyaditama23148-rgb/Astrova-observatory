"use client";
import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { DeviceHints } from "@/lib/performance/quality";
import {
  AdaptiveQualityController,
  pickInitialSuperiorTier,
  pickSuperiorTargetFps,
  type AdaptiveSnapshot,
  type AdaptiveTier,
} from "@/lib/performance/superior";
import { getCachedTextureMemoryMb } from "@/lib/rendering/textureCache";

export interface AdaptiveQualityManagerProps {
  hints: DeviceHints;
  baseMaxDpr: number;
  onTierChange: (tier: AdaptiveTier) => void;
  onSnapshot: (snapshot: AdaptiveSnapshot) => void;
}

/**
 * Monitors frame time, GPU workload proxies, and WebGL context health in SUPERIOR mode.
 * Adjusts render scale (DPR) and adaptive quality tier with hysteresis and zero scene remounts.
 */
export function AdaptiveQualityManager({ hints, baseMaxDpr, onTierChange, onSnapshot }: AdaptiveQualityManagerProps) {
  const gl = useThree((s) => s.gl);
  const setDpr = useThree((s) => s.setDpr);

  const controllerRef = useRef<AdaptiveQualityController | null>(null);
  const lastTierRef = useRef<AdaptiveTier | null>(null);
  const lastDprRef = useRef<number>(0);
  const reportTimerRef = useRef<number>(0);

  useEffect(() => {
    const initialTier = pickInitialSuperiorTier(hints);
    const ctrl = new AdaptiveQualityController({
      targetFps: pickSuperiorTargetFps(hints),
      initialTier,
      baseMaxDpr,
    });
    const nativeDpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    ctrl.setRuntimeMetrics({
      devicePixelRatio: nativeDpr,
      textureMemoryMb: getCachedTextureMemoryMb(),
    });
    controllerRef.current = ctrl;

    const snap = ctrl.getSnapshot();
    lastTierRef.current = snap.tier;
    lastDprRef.current = snap.effectiveDpr;
    setDpr(snap.effectiveDpr);
    onTierChange(snap.tier);
    onSnapshot(snap);

    const canvas = gl.domElement;
    const onLost = (e: Event) => {
      e.preventDefault();
      ctrl.setRuntimeMetrics({ contextLost: true });
      onSnapshot(ctrl.getSnapshot());
    };
    const onRestored = () => {
      ctrl.setRuntimeMetrics({ contextLost: false });
      onSnapshot(ctrl.getSnapshot());
    };
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);

    return () => {
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      controllerRef.current = null;
      const restoreDpr = Math.min(typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1, baseMaxDpr);
      setDpr(restoreDpr);
    };
  }, [gl, setDpr, hints, baseMaxDpr, onTierChange, onSnapshot]);

  useFrame((_, dt) => {
    const ctrl = controllerRef.current;
    if (!ctrl) return;

    const nativeDpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    ctrl.setRuntimeMetrics({
      drawCalls: gl.info.render.calls,
      textureMemoryMb: getCachedTextureMemoryMb(),
      devicePixelRatio: nativeDpr,
    });

    const snap = ctrl.recordFrame(dt);
    if (Math.abs(snap.effectiveDpr - lastDprRef.current) >= 0.03) {
      lastDprRef.current = snap.effectiveDpr;
      setDpr(snap.effectiveDpr);
    }

    if (snap.tier !== lastTierRef.current) {
      lastTierRef.current = snap.tier;
      onTierChange(snap.tier);
      onSnapshot(snap);
      reportTimerRef.current = 0;
      return;
    }

    reportTimerRef.current += Math.min(dt, 0.25);
    if (reportTimerRef.current >= 1.0) {
      reportTimerRef.current = 0;
      onSnapshot(snap);
    }
  });

  return null;
}
