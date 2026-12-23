"use client";
import { memo, useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import type { DeviceHints } from "@/lib/performance/quality";
import type { AdaptiveSnapshot, AdaptiveTier } from "@/lib/performance/superior";
import { SolarSystem, type CinematicRunnerProps, type Cinematic2RunnerProps } from "./SolarSystem";
import { DebugStats } from "./DebugStats";
import { SceneProvider, type ObservatoryScene } from "./context";

export interface CanvasProps {
  scene: ObservatoryScene;
  hints: DeviceHints;
  qualityLabel: string;
  debug: boolean;
  cinematic: CinematicRunnerProps | null;
  cinematic2: Cinematic2RunnerProps | null;
  onReady: () => void;
  onTierChange: (tier: AdaptiveTier) => void;
  onSnapshot: (snap: AdaptiveSnapshot) => void;
}

const ObservatoryCanvas = memo(function ObservatoryCanvas({ scene, hints, qualityLabel, debug, cinematic, cinematic2, onReady, onTierChange, onSnapshot }: CanvasProps) {
  const q = scene.quality;
  const dpr = useMemo<[number, number]>(() => [1, q.maxDpr], [q.maxDpr]);
  const camera = useMemo(() => ({ position: [0, 62, 108] as [number, number, number], fov: 45, near: 0.05, far: 2000 }), []);
  const glConfig = useMemo(
    () => ({ antialias: q.antialias, powerPreference: "high-performance" as const, preserveDrawingBuffer: true }),
    [q.antialias],
  );

  return (
    <Canvas
      key={q.antialias ? "aa" : "noaa"}
      dpr={scene.qualityLevel === "superior" ? undefined : dpr}
      camera={camera}
      gl={glConfig}
      onCreated={onReady}
      aria-label="Tampilan 3D Tata Surya. Gunakan daftar planet di layar untuk memilih tanpa mouse."
    >
      <SceneProvider value={scene}>
        <SolarSystem hints={hints} cinematic={cinematic} cinematic2={cinematic2} onTierChange={onTierChange} onSnapshot={onSnapshot} />
        {debug && <DebugStats outputId="obs-debug" quality={qualityLabel} />}
      </SceneProvider>
    </Canvas>
  );
});

export default ObservatoryCanvas;
