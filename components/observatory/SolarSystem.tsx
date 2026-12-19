"use client";
import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { PLANETS } from "@/data/planets";
import type { DeviceHints } from "@/lib/performance/quality";
import type { AdaptiveSnapshot, AdaptiveTier } from "@/lib/performance/superior";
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

function applyToneMapping(gl: THREE.WebGLRenderer, exposure: number) {
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  gl.toneMappingExposure = exposure;
}

function RendererProfileSync({ isSuperior }: { isSuperior: boolean }) {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    applyToneMapping(gl, isSuperior ? 1.04 : 1.0);
  }, [gl, isSuperior]);
  return null;
}

export function SolarSystem({
  hints,
  onTierChange,
  onSnapshot,
}: {
  hints: DeviceHints;
  onTierChange: (tier: AdaptiveTier) => void;
  onSnapshot: (snap: AdaptiveSnapshot) => void;
}) {
  const { quality, qualityLevel, superiorConfig, view, layers } = useScene();
  const isSuperior = qualityLevel === "superior";

  return (
    <>
      <color attach="background" args={["#02030a"]} />
      <RendererProfileSync isSuperior={isSuperior} />
      <SimDriver />
      <ambientLight intensity={isSuperior ? 0.16 : 0.25} />
      <Starfield count={quality.starCount} />
      <Sun />
      {layers.orbits && <OrbitSystem planets={PLANETS} selectedId={view.planetId} />}
      {layers.asteroids && <AsteroidBelt />}
      {layers.dust && <InterplanetaryDust />}
      {layers.kuiper && <KuiperBelt />}
      {layers.oort && <OortCloud />}
      {layers.comets && <Comets />}
      {layers.meteoroids && <Meteoroids />}
      {layers.wind && <SolarWind />}
      {PLANETS.map((p, i) => <Planet key={p.id} data={p} index={i} />)}
      <CameraController />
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