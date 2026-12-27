import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { useDelayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";

import { PLANETS, PLANET_BY_ID } from "@/data/planets";
import { evaluateCinematicCamera } from "@/lib/cinematic/camera";
import { evaluateCinematic2Camera } from "@/lib/cinematic2/camera";
import { SUN_VISUAL_RADIUS, visualOrbitRadius, visualRadius } from "@/lib/rendering/scale";
import {
  SUPERIOR_ATMOSPHERE_FRAGMENT,
  SUPERIOR_ATMOSPHERE_VERTEX,
} from "@/lib/rendering/shaders/atmosphereShaders";
import {
  SUPERIOR_CLOUD_FRAGMENT,
  SUPERIOR_PLANET_VERTEX,
  SUPERIOR_SURFACE_FRAGMENT,
} from "@/lib/rendering/shaders/planetShaders";
import { orbitAngle, orbitPosition, rotationAngle } from "@/lib/simulation/clock";
import type { PlanetData, PlanetId } from "@/types/planet";

export type AstrovaStageMode = "film1" | "film2" | "planet" | "intro" | "outro";

export interface AstrovaCinematic3DStageProps {
  mode: AstrovaStageMode;
  elapsedSec: number;
  simHours: number;
  focusPlanetId?: PlanetId;
  sceneProgress?: number;
  backdropFade?: number;
}

const TEXTURE_PATHS = {
  sun: "textures/sun.jpg",
  stars: "textures/stars_milky_way.jpg",
  mercury: "textures/mercury.jpg",
  venus: "textures/venus.jpg",
  earth: "textures/earth.jpg",
  earthNight: "textures/earth_night.jpg",
  earthClouds: "textures/earth_clouds.jpg",
  moon: "textures/moon.jpg",
  mars: "textures/mars.jpg",
  jupiter: "textures/jupiter.jpg",
  saturn: "textures/saturn.jpg",
  saturnRing: "textures/saturn_ring.png",
  uranus: "textures/uranus.jpg",
  neptune: "textures/neptune.jpg",
} as const;

type TextureKey = keyof typeof TEXTURE_PATHS;
type LoadedTextures = Record<TextureKey, THREE.Texture>;

const SURFACE_MODE_MAP: Record<PlanetData["surface"], number> = {
  "rocky-grey": 0,
  venus: 1,
  earth: 2,
  mars: 3,
  jupiter: 4,
  saturn: 4,
  "ice-cyan": 5,
  "ice-blue": 5,
};

const SPECULAR_MAP: Record<PlanetData["id"], number> = {
  mercury: 0.08,
  venus: 0.14,
  earth: 0.45,
  mars: 0.1,
  jupiter: 0.16,
  saturn: 0.16,
  uranus: 0.22,
  neptune: 0.24,
};

function makeFallbackTexture(r: number, g: number, b: number, a = 255): THREE.DataTexture {
  const tex = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeCoronaTexture(): THREE.CanvasTexture | THREE.DataTexture {
  if (typeof document === "undefined") {
    return makeFallbackTexture(255, 200, 120, 160);
  }
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return makeFallbackTexture(255, 200, 120, 160);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0.0, "rgba(255, 248, 220, 0.95)");
  grad.addColorStop(0.24, "rgba(255, 198, 108, 0.65)");
  grad.addColorStop(0.55, "rgba(255, 132, 48, 0.22)");
  grad.addColorStop(1.0, "rgba(255, 90, 20, 0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeUranusRingTexture(): THREE.CanvasTexture | THREE.DataTexture {
  if (typeof document === "undefined") {
    return makeFallbackTexture(145, 220, 232, 110);
  }
  const w = 256;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = 8;
  const ctx = canvas.getContext("2d");
  if (!ctx) return makeFallbackTexture(145, 220, 232, 110);
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0.0, "rgba(120, 205, 225, 0.0)");
  grad.addColorStop(0.28, "rgba(155, 225, 242, 0.42)");
  grad.addColorStop(0.52, "rgba(130, 195, 215, 0.14)");
  grad.addColorStop(0.75, "rgba(175, 238, 248, 0.48)");
  grad.addColorStop(1.0, "rgba(120, 205, 225, 0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, 8);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function pseudoRandom(seed: number): number {
  const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

function buildStarfieldPositions(count: number): {
  positions: Float32Array;
  colors: Float32Array;
} {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const u = pseudoRandom(i * 3 + 1);
    const v = pseudoRandom(i * 3 + 2);
    const r = 420 + pseudoRandom(i * 3 + 3) * 460;
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    positions[i * 3 + 2] = r * Math.cos(phi);

    const tint = pseudoRandom(i * 5 + 7);
    if (tint < 0.25) {
      colors[i * 3] = 0.78;
      colors[i * 3 + 1] = 0.87;
      colors[i * 3 + 2] = 1.0;
    } else if (tint > 0.82) {
      colors[i * 3] = 1.0;
      colors[i * 3 + 1] = 0.88;
      colors[i * 3 + 2] = 0.74;
    } else {
      colors[i * 3] = 0.96;
      colors[i * 3 + 1] = 0.97;
      colors[i * 3 + 2] = 1.0;
    }
  }
  return { positions, colors };
}

function applyCameraAndToneMapping(
  camera: THREE.Camera,
  gl: THREE.WebGLRenderer,
  pose: {
    position: [number, number, number];
    target: [number, number, number];
    fov: number;
    exposure: number;
  },
): void {
  camera.position.set(pose.position[0], pose.position[1], pose.position[2]);
  camera.lookAt(pose.target[0], pose.target[1], pose.target[2]);
  if (camera instanceof THREE.PerspectiveCamera) {
    if (Math.abs(camera.fov - pose.fov) > 0.01) {
      camera.fov = pose.fov;
      camera.updateProjectionMatrix();
    }
  }
  gl.toneMappingExposure = pose.exposure;
}

function applyPositionAndYRotation(
  obj: THREE.Object3D | null,
  x: number,
  y: number,
  z: number,
  rotY: number,
): void {
  if (!obj) return;
  obj.position.set(x, y, z);
  obj.rotation.y = rotY;
}

function applyYRotation(obj: THREE.Object3D | null, rotY: number): void {
  if (!obj) return;
  obj.rotation.y = rotY;
}

function applyShaderTimeUniform(mat: THREE.ShaderMaterial | null, uTime: number, uMode: number, uStrength: number): void {
  if (!mat) return;
  mat.uniforms.uTime.value = uTime;
  mat.uniforms.uMode.value = uMode;
  mat.uniforms.uStrength.value = uStrength;
}

function applyPlanetSurfaceUniforms(
  mat: THREE.ShaderMaterial | null,
  texMap: THREE.Texture,
  cloudTex: THREE.Texture,
  nightTex: THREE.Texture,
  ringTex: THREE.Texture,
  cloudRotDelta: number,
  moonPos: [number, number, number],
): void {
  if (!mat) return;
  mat.uniforms.uMap.value = texMap;
  mat.uniforms.uCloudMap.value = cloudTex;
  mat.uniforms.uNight.value = nightTex;
  mat.uniforms.uRingMap.value = ringTex;
  mat.uniforms.uCloudRotDelta.value = cloudRotDelta;
  (mat.uniforms.uMoonWorldPos.value as THREE.Vector3).set(moonPos[0], moonPos[1], moonPos[2]);
}

function applyCloudUniforms(mat: THREE.ShaderMaterial | null, cloudTex: THREE.Texture): void {
  if (!mat) return;
  mat.uniforms.uMap.value = cloudTex;
}

const COSMIC_EPOCH_VERTEX = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const COSMIC_EPOCH_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uMode;     // 0=off, 1=film1-nebula, 2=film2-epochs
uniform float uStrength;
varying vec3 vDir;

float hash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.23));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
        mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
        mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}

float fbm(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p *= 2.02;
    a *= 0.5;
  }
  return v;
}

void main() {
  if (uStrength <= 0.001 || uMode < 0.5) discard;
  vec3 d = normalize(vDir);
  float band = exp(-abs(d.y) * 3.4);
  float n1 = fbm(d * 3.6 + vec3(uTime * 0.018, -uTime * 0.01, uTime * 0.014));
  float n2 = fbm(d * 7.2 - vec3(uTime * 0.024, 0.0, uTime * 0.019));

  vec3 colA = vec3(0.05, 0.14, 0.34);
  vec3 colB = vec3(0.45, 0.22, 0.62);
  vec3 colC = vec3(0.95, 0.66, 0.34);
  if (uMode > 1.5) {
    // Film II shifts smoothly through gold cosmic dawn -> blue first stars -> violet galactic dust -> warm supernova.
    float cycle = clamp(uTime / 145.0, 0.0, 1.0);
    colA = mix(vec3(0.18, 0.12, 0.06), vec3(0.06, 0.18, 0.42), smoothstep(0.12, 0.45, cycle));
    colB = mix(vec3(0.75, 0.45, 0.18), vec3(0.42, 0.24, 0.68), smoothstep(0.25, 0.72, cycle));
    colC = mix(vec3(1.0, 0.85, 0.55), vec3(0.92, 0.42, 0.24), smoothstep(0.58, 0.88, cycle));
  }

  vec3 neb = mix(colA, colB, n1) * (0.45 + 0.55 * band);
  neb += colC * smoothstep(0.55, 0.88, n2) * 0.42 * band;
  float alpha = clamp((n1 * 0.55 + band * 0.35) * uStrength, 0.0, 0.72);
  gl_FragColor = vec4(neb, alpha);
  #include <colorspace_fragment>
}`;

function computeCameraPose(
  mode: AstrovaStageMode,
  elapsedSec: number,
  simHours: number,
  focusPlanetId: PlanetId,
  sceneProgress: number,
): {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  exposure: number;
} {
  if (mode === "film1") {
    const cam = evaluateCinematicCamera(elapsedSec, simHours);
    return {
      position: [cam.position.x, cam.position.y, cam.position.z],
      target: [cam.target.x, cam.target.y, cam.target.z],
      fov: cam.fov,
      exposure: cam.exposure,
    };
  }
  if (mode === "film2") {
    const cam = evaluateCinematic2Camera(elapsedSec, simHours);
    return {
      position: [cam.position.x, cam.position.y, cam.position.z],
      target: [cam.target.x, cam.target.y, cam.target.z],
      fov: cam.fov,
      exposure: cam.exposure,
    };
  }
  if (mode === "planet") {
    const planet = PLANET_BY_ID[focusPlanetId] ?? PLANET_BY_ID.saturn;
    const rad = visualRadius(planet);
    const orbitR = visualOrbitRadius(planet);
    const angle = orbitAngle(simHours, planet);
    const [px, pz] = orbitPosition(angle, orbitR);
    const sweep = -0.55 + sceneProgress * 1.15;
    const dist = rad * (planet.rings ? 5.1 : 4.2) - sceneProgress * rad * 0.85;
    const elev = rad * (0.95 - sceneProgress * 0.35);
    return {
      position: [
        px + Math.cos(angle + sweep) * dist,
        elev,
        pz + Math.sin(angle + sweep) * dist,
      ],
      target: [px, 0, pz],
      fov: 38,
      exposure: 1.05,
    };
  }
  if (mode === "intro") {
    const t = Math.min(1, Math.max(0, sceneProgress));
    return {
      position: [
        -12 + t * 22,
        42 - t * 26,
        190 - t * 142,
      ],
      target: [0, 0, 0],
      fov: 44 - t * 5,
      exposure: 1.0,
    };
  }
  // outro
  const t = Math.min(1, Math.max(0, sceneProgress));
  return {
    position: [12 + t * 18, 9 + t * 54, 28 + t * 116],
    target: [0, 0, 0],
    fov: 42 + t * 4,
    exposure: 1.02 - t * 0.14,
  };
}

interface PlanetMeshProps {
  planet: PlanetData;
  textures: LoadedTextures;
  fallbackWhite: THREE.Texture;
  fallbackTransparent: THREE.Texture;
  uranusRingTex: THREE.Texture;
  simHours: number;
}

const DeterministicPlanet: React.FC<PlanetMeshProps> = ({
  planet,
  textures,
  fallbackWhite,
  fallbackTransparent,
  uranusRingTex,
  simHours,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const planetMeshRef = useRef<THREE.Mesh>(null);
  const cloudMeshRef = useRef<THREE.Mesh>(null);
  const moonGroupRef = useRef<THREE.Group>(null);

  const surfaceMatRef = useRef<THREE.ShaderMaterial>(null);
  const cloudMatRef = useRef<THREE.ShaderMaterial>(null);

  const rad = visualRadius(planet);
  const orbitR = visualOrbitRadius(planet);
  const tiltRad = THREE.MathUtils.degToRad(planet.axialTiltDeg);

  const planetTexKey: TextureKey = planet.id;
  const surfaceTex = textures[planetTexKey];
  const cloudTex = planet.id === "earth" ? textures.earthClouds : fallbackTransparent;
  const nightTex = planet.id === "earth" ? textures.earthNight : fallbackTransparent;
  const ringTex =
    planet.id === "saturn"
      ? textures.saturnRing
      : planet.id === "uranus"
        ? uranusRingTex
        : fallbackTransparent;

  const surfaceUniforms = useMemo(
    () => ({
      uMap: { value: fallbackWhite },
      uNight: { value: fallbackTransparent },
      uCloudMap: { value: fallbackTransparent },
      uRingMap: { value: fallbackTransparent },
      uBump: { value: planet.id === "mercury" || planet.id === "mars" ? 0.045 : 0.02 },
      uAmbient: { value: 0.11 },
      uSpec: { value: SPECULAR_MAP[planet.id] },
      uNightAmt: { value: planet.id === "earth" ? 0.92 : 0.0 },
      uSurfaceMode: { value: SURFACE_MODE_MAP[planet.surface] },
      uCloudShadowAmt: { value: planet.id === "earth" ? 0.32 : 0.0 },
      uCloudRotDelta: { value: 0.0 },
      uPlanetRadius: { value: rad },
      uRingInner: { value: planet.rings ? rad * planet.rings.innerRatio : 0 },
      uRingOuter: { value: planet.rings ? rad * planet.rings.outerRatio : 0 },
      uMoonWorldPos: { value: new THREE.Vector3(0, -1000, 0) },
      uMoonRadius: { value: planet.id === "earth" ? rad * 0.27 : 0 },
      uAtmColor: {
        value: new THREE.Color(planet.atmosphere?.color ?? "#5aa8ff"),
      },
      uAtmStrength: { value: planet.atmosphere?.intensity ?? 0 },
      uTexelStep: { value: new THREE.Vector2(1 / 1024, 1 / 512) },
    }),
    [fallbackTransparent, fallbackWhite, planet.atmosphere, planet.id, planet.rings, planet.surface, rad],
  );

  const cloudUniforms = useMemo(
    () => ({
      uMap: { value: fallbackTransparent },
      uAmbient: { value: 0.14 },
      uLuma: { value: 1.0 },
    }),
    [fallbackTransparent],
  );

  const atmosphereUniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color(planet.atmosphere?.color ?? "#5aa8ff") },
      uSunsetColor: { value: new THREE.Color("#ff8b52") },
      uIntensity: { value: (planet.atmosphere?.intensity ?? 0.5) * 0.72 },
      uPlanetRadius: { value: rad },
      uAtmRadius: { value: rad * 1.055 },
      uSunsetMix: { value: planet.id === "earth" ? 0.65 : 0.25 },
    }),
    [planet.atmosphere, planet.id, rad],
  );

  useLayoutEffect(() => {
    const angle = orbitAngle(simHours, planet);
    const [px, pz] = orbitPosition(angle, orbitR);
    const rotY = rotationAngle(simHours, planet);
    const cloudDelta = rotY * 0.12;

    applyPositionAndYRotation(groupRef.current, px, 0, pz, 0);
    applyYRotation(planetMeshRef.current, rotY);
    applyYRotation(cloudMeshRef.current, rotY + cloudDelta);

    let moonWorld: [number, number, number] = [0, -1000, 0];
    if (planet.id === "earth") {
      const mAngle = (simHours / (27.32 * 24)) * Math.PI * 2 + 0.8;
      const mDist = rad * 2.75;
      const mx = Math.cos(mAngle) * mDist;
      const mz = Math.sin(mAngle) * mDist;
      applyPositionAndYRotation(moonGroupRef.current, mx, Math.sin(mAngle * 0.7) * rad * 0.18, mz, -mAngle);
      moonWorld = [px + mx, Math.sin(mAngle * 0.7) * rad * 0.18, pz + mz];
    }

    applyPlanetSurfaceUniforms(
      surfaceMatRef.current,
      surfaceTex,
      cloudTex,
      nightTex,
      ringTex,
      cloudDelta,
      moonWorld,
    );
    applyCloudUniforms(cloudMatRef.current, cloudTex);
  }, [cloudTex, nightTex, orbitR, planet, rad, ringTex, simHours, surfaceTex]);

  return (
    <group>
      {/* Subtle orbital hairline */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[orbitR - 0.035, orbitR + 0.035, 160]} />
        <meshBasicMaterial color="#4e6a9a" transparent opacity={0.14} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>

      <group ref={groupRef}>
        <group rotation={[0, 0, tiltRad]}>
          <mesh ref={planetMeshRef}>
            <sphereGeometry args={[rad, 64, 48]} />
            <shaderMaterial
              ref={surfaceMatRef}
              vertexShader={SUPERIOR_PLANET_VERTEX}
              fragmentShader={SUPERIOR_SURFACE_FRAGMENT}
              uniforms={surfaceUniforms}
            />
          </mesh>

          {planet.id === "earth" ? (
            <mesh ref={cloudMeshRef}>
              <sphereGeometry args={[rad * 1.016, 56, 42]} />
              <shaderMaterial
                ref={cloudMatRef}
                vertexShader={SUPERIOR_PLANET_VERTEX}
                fragmentShader={SUPERIOR_CLOUD_FRAGMENT}
                uniforms={cloudUniforms}
                transparent
                depthWrite={false}
              />
            </mesh>
          ) : null}

          {planet.atmosphere ? (
            <mesh>
              <sphereGeometry args={[rad * 1.055, 48, 36]} />
              <shaderMaterial
                vertexShader={SUPERIOR_ATMOSPHERE_VERTEX}
                fragmentShader={SUPERIOR_ATMOSPHERE_FRAGMENT}
                uniforms={atmosphereUniforms}
                transparent
                blending={THREE.AdditiveBlending}
                side={THREE.BackSide}
                depthWrite={false}
              />
            </mesh>
          ) : null}

          {planet.rings ? (
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[rad * planet.rings.innerRatio, rad * planet.rings.outerRatio, 128, 1]} />
              <meshStandardMaterial
                map={ringTex}
                transparent
                alphaTest={0.02}
                opacity={planet.id === "saturn" ? 0.94 : 0.65}
                roughness={0.85}
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            </mesh>
          ) : null}
        </group>

        {planet.id === "earth" ? (
          <group ref={moonGroupRef}>
            <mesh>
              <sphereGeometry args={[rad * 0.27, 32, 24]} />
              <meshStandardMaterial map={textures.moon} roughness={0.92} metalness={0.02} />
            </mesh>
          </group>
        ) : null}
      </group>
    </group>
  );
};

interface InnerSceneProps {
  mode: AstrovaStageMode;
  elapsedSec: number;
  simHours: number;
  focusPlanetId: PlanetId;
  sceneProgress: number;
  textures: LoadedTextures;
  fallbackWhite: THREE.Texture;
  fallbackTransparent: THREE.Texture;
  coronaTex: THREE.Texture;
  uranusRingTex: THREE.Texture;
}

const AstrovaDeterministicScene: React.FC<InnerSceneProps> = ({
  mode,
  elapsedSec,
  simHours,
  focusPlanetId,
  sceneProgress,
  textures,
  fallbackWhite,
  fallbackTransparent,
  coronaTex,
  uranusRingTex,
}) => {
  const { camera, gl } = useThree();
  const sunRef = useRef<THREE.Mesh>(null);
  const epochMatRef = useRef<THREE.ShaderMaterial>(null);

  const starsData = useMemo(() => buildStarfieldPositions(2200), []);
  const epochUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uMode: { value: 0 },
      uStrength: { value: 0 },
    }),
    [],
  );

  useLayoutEffect(() => {
    const pose = computeCameraPose(mode, elapsedSec, simHours, focusPlanetId, sceneProgress);
    applyCameraAndToneMapping(camera, gl, pose);
    applyYRotation(sunRef.current, elapsedSec * 0.04);

    let epochMode = 0;
    let epochStrength = 0;
    if (mode === "film1" && elapsedSec < 42) {
      epochMode = 1;
      epochStrength = 1 - Math.max(0, (elapsedSec - 32) / 10);
    } else if (mode === "film2") {
      epochMode = 2;
      epochStrength = elapsedSec < 120 ? 0.82 : Math.max(0.18, 0.82 - (elapsedSec - 120) * 0.012);
    } else if (mode === "intro") {
      epochMode = 1;
      epochStrength = 0.65;
    }
    applyShaderTimeUniform(epochMatRef.current, elapsedSec, epochMode, epochStrength);
  }, [camera, elapsedSec, focusPlanetId, gl, mode, sceneProgress, simHours]);

  return (
    <>
      <color attach="background" args={["#02040a"]} />
      <ambientLight intensity={0.14} color="#8ba6d9" />
      <pointLight position={[0, 0, 0]} intensity={3.2} distance={0} decay={0} color="#fff5de" />

      {/* Milky Way Dome */}
      <mesh>
        <sphereGeometry args={[920, 48, 32]} />
        <meshBasicMaterial map={textures.stars} side={THREE.BackSide} depthWrite={false} transparent opacity={0.58} />
      </mesh>

      {/* Cosmic Epoch / Nebula Volumetric Backdrop */}
      <mesh>
        <sphereGeometry args={[760, 48, 32]} />
        <shaderMaterial
          ref={epochMatRef}
          vertexShader={COSMIC_EPOCH_VERTEX}
          fragmentShader={COSMIC_EPOCH_FRAGMENT}
          uniforms={epochUniforms}
          transparent
          side={THREE.BackSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Procedural Starfield */}
      <points>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[starsData.positions, 3]} />
          <bufferAttribute attach="attributes-color" args={[starsData.colors, 3]} />
        </bufferGeometry>
        <pointsMaterial size={1.15} sizeAttenuation vertexColors transparent opacity={0.85} depthWrite={false} />
      </points>

      {/* Sun + Corona */}
      <mesh ref={sunRef}>
        <sphereGeometry args={[SUN_VISUAL_RADIUS, 64, 48]} />
        <meshBasicMaterial map={textures.sun} color="#ffd99a" />
      </mesh>
      <sprite scale={[SUN_VISUAL_RADIUS * 4.4, SUN_VISUAL_RADIUS * 4.4, 1]}>
        <spriteMaterial
          map={coronaTex}
          transparent
          opacity={0.78}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>

      {/* Planets */}
      {PLANETS.map((planet) => (
        <DeterministicPlanet
          key={planet.id}
          planet={planet}
          textures={textures}
          fallbackWhite={fallbackWhite}
          fallbackTransparent={fallbackTransparent}
          uranusRingTex={uranusRingTex}
          simHours={simHours}
        />
      ))}
    </>
  );
};

let sharedTexturesPromise: Promise<LoadedTextures> | null = null;
let sharedTexturesResolved: LoadedTextures | null = null;

function loadSharedAstrovaTextures(): Promise<LoadedTextures> {
  if (sharedTexturesResolved) {
    return Promise.resolve(sharedTexturesResolved);
  }
  if (!sharedTexturesPromise) {
    const loader = new THREE.TextureLoader();
    const entries = Object.entries(TEXTURE_PATHS) as Array<[TextureKey, string]>;
    sharedTexturesPromise = Promise.all(
      entries.map(
        ([key, relPath]) =>
          new Promise<[TextureKey, THREE.Texture]>((resolve) => {
            loader.load(
              staticFile(relPath),
              (tex) => {
                tex.colorSpace = THREE.SRGBColorSpace;
                tex.needsUpdate = true;
                resolve([key, tex]);
              },
              undefined,
              () => {
                resolve([key, makeFallbackTexture(120, 140, 180, 255)]);
              },
            );
          }),
      ),
    ).then((loaded) => {
      const record = Object.fromEntries(loaded) as LoadedTextures;
      sharedTexturesResolved = record;
      return record;
    });
  }
  return sharedTexturesPromise;
}

export const AstrovaCinematic3DStage: React.FC<AstrovaCinematic3DStageProps> = ({
  mode,
  elapsedSec,
  simHours,
  focusPlanetId = "saturn",
  sceneProgress,
}) => {
  const frame = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const { delayRender, continueRender } = useDelayRender();

  const [textures, setTextures] = useState<LoadedTextures | null>(() => sharedTexturesResolved);

  const fallbackWhite = useMemo(() => makeFallbackTexture(220, 220, 230, 255), []);
  const fallbackTransparent = useMemo(() => makeFallbackTexture(0, 0, 0, 0), []);
  const coronaTex = useMemo(() => makeCoronaTexture(), []);
  const uranusRingTex = useMemo(() => makeUranusRingTexture(), []);

  useEffect(() => {
    if (textures) return;
    let cancelled = false;
    const handle = delayRender("Loading Astrova planetary textures");

    loadSharedAstrovaTextures()
      .then((record) => {
        if (!cancelled) {
          setTextures(record);
        }
        continueRender(handle);
      })
      .catch(() => {
        if (!cancelled) {
          const entries = Object.keys(TEXTURE_PATHS) as TextureKey[];
          const fallbackRecord = Object.fromEntries(
            entries.map((key) => [key, fallbackWhite]),
          ) as unknown as LoadedTextures;
          setTextures(fallbackRecord);
        }
        continueRender(handle);
      });

    return () => {
      cancelled = true;
      continueRender(handle);
    };
  }, [continueRender, delayRender, fallbackWhite, textures]);

  const computedProgress =
    sceneProgress ?? (durationInFrames > 1 ? frame / (durationInFrames - 1) : 0);

  if (!textures) {
    return null;
  }

  return (
    <ThreeCanvas
      width={width}
      height={height}
      camera={{ fov: 42, near: 0.1, far: 1800, position: [0, 32, 95] }}
      gl={{
        antialias: true,
        powerPreference: "high-performance",
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.0,
      }}
    >
      <AstrovaDeterministicScene
        mode={mode}
        elapsedSec={elapsedSec}
        simHours={simHours}
        focusPlanetId={focusPlanetId}
        sceneProgress={computedProgress}
        textures={textures}
        fallbackWhite={fallbackWhite}
        fallbackTransparent={fallbackTransparent}
        coronaTex={coronaTex}
        uranusRingTex={uranusRingTex}
      />
    </ThreeCanvas>
  );
};
