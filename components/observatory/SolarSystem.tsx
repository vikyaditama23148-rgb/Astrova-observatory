"use client";
import { useEffect, type MutableRefObject } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { PLANETS } from "@/data/planets";
import type { DeviceHints } from "@/lib/performance/quality";
import type { AdaptiveSnapshot, AdaptiveTier } from "@/lib/performance/superior";
import type { CinematicSceneDef, CinematicShotDef, NarrationCue, OpeningPhaseId } from "@/lib/cinematic/timeline";
import { CinematicDirector, type CinematicExportBridge } from "@/components/cinematic/CinematicDirector";
import { CosmicOpeningBackdrop } from "@/components/cinematic/CosmicOpeningBackdrop";
import { OrbitSystem } from "./OrbitSystem";
import { Planet } from "./Planet";
import { Starfield } from "./Starfield";
import { Sun } from "./Sun";
import { AsteroidBelt } from "./AsteroidBelt";
import { Comets, InterplanetaryDust, KuiperBelt, Meteoroids, OortCloud, SolarWind } from "./SmallBodies";
import { CameraController } from "./CameraController";
import { SimDriver } from "./SimDriver";
import { CinematicPostProcessing } from "./CinematicPostProcessing";
import { AdaptiveQualityManager } from "./AdaptiveQualityManager";
import { useScene } from "./context";

export interface CinematicRunnerProps {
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

function applyToneMapping(gl: THREE.WebGLRenderer, exposure: number) {
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  gl.toneMappingExposure = exposure;
}

function RendererProfileSync({ isSuperior, cinematicActive }: { isSuperior: boolean; cinematicActive: boolean }) {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    if (cinematicActive) return;
    applyToneMapping(gl, isSuperior ? 1.04 : 1.0);
  }, [gl, isSuperior, cinematicActive]);
  return null;
}

export function SolarSystem({
  hints,
  cinematic,
  onTierChange,
  onSnapshot,
}: {
  hints: DeviceHints;
  cinematic: CinematicRunnerProps | null;
  onTierChange: (tier: AdaptiveTier) => void;
  onSnapshot: (snap: AdaptiveSnapshot) => void;
}) {
  const { quality, qualityLevel, superiorConfig, view, layers, cinematicActive } = useScene();
  const isSuperior = qualityLevel === "superior";

  return (
    <>
      <color attach="background" args={["#02030a"]} />
      <RendererProfileSync isSuperior={isSuperior} cinematicActive={cinematicActive} />
      <SimDriver />
      <ambientLight intensity={cinematicActive ? 0.14 : isSuperior ? 0.16 : 0.25} />
      <Starfield count={quality.starCount} />
      <Sun />
      {layers.orbits && !cinematicActive && <OrbitSystem planets={PLANETS} selectedId={view.planetId} />}
      {layers.asteroids && <AsteroidBelt />}
      {layers.dust && <InterplanetaryDust />}
      {layers.kuiper && <KuiperBelt />}
      {layers.oort && <OortCloud />}
      {layers.comets && <Comets />}
      {layers.meteoroids && <Meteoroids />}
      {layers.wind && <SolarWind />}
      {PLANETS.map((p, i) => <Planet key={p.id} data={p} index={i} />)}
      <CameraController disabled={cinematicActive} />
      {cinematic && (
        <>
          <CinematicDirector
            playing={cinematic.playing}
            elapsedRef={cinematic.elapsedRef}
            onFrameSync={cinematic.onFrameSync}
            onStateChange={cinematic.onStateChange}
            onComplete={cinematic.onComplete}
            onRegisterExportBridge={cinematic.onRegisterExportBridge}
          />
          <CosmicOpeningBackdrop elapsedRef={cinematic.elapsedRef} />
        </>
      )}
      {isSuperior && (
        <>
          <AdaptiveQualityManager
            hints={hints}
            baseMaxDpr={quality.maxDpr}
            onTierChange={onTierChange}
            onSnapshot={onSnapshot}
          />
          <CinematicPostProcessing
            bloom={superiorConfig.bloom}
            bloomResolutionScale={superiorConfig.bloomResolutionScale}
            msaaSamples={superiorConfig.msaaSamples}
            vignette={superiorConfig.vignette}
          />
        </>
      )}
    </>
  );
}