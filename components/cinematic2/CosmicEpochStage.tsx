"use client";
import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useScene } from "@/components/observatory/context";

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function smootherstep(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function setMatUniform(mat: THREE.ShaderMaterial, name: string, value: number): void {
  mat.uniforms[name].value = value;
}

/* ------------------------------------------------------------------ */
/* 1. Cosmic Backdrop Shader (Acts 01-03: Plasma -> Filaments -> Gas) */
/* ------------------------------------------------------------------ */

const COSMIC_DOME_VERTEX = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const COSMIC_DOME_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uPlasma;
uniform float uExpansion;
uniform float uNursery;
varying vec3 vDir;

float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float vnoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
    f.z);
}

float fbm3(vec3 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    s += a * vnoise(p);
    p = p * 2.05 + vec3(1.7, 5.3, 3.1);
    a *= 0.5;
  }
  return s;
}

void main() {
  if (uPlasma <= 0.002 && uNursery <= 0.002) discard;
  vec3 d = normalize(vDir);

  // Metric scale factor shifts spatial wavelength smoothly without looking like a point explosion
  float freq = mix(4.2, 1.9, uExpansion);
  vec3 warp = vec3(
    fbm3(d * freq + uTime * 0.025),
    fbm3(d * freq + vec3(4.2, -uTime * 0.02, 1.1)),
    fbm3(d * freq + vec3(8.7, 2.3, uTime * 0.02))
  );
  float f = fbm3(d * (freq * 1.35) + warp * 1.5);
  float ridges = 1.0 - abs(f * 2.0 - 1.0);
  float filament = pow(clamp(ridges, 0.0, 1.0), 2.4);

  vec3 hotPlasma = mix(vec3(0.95, 0.42, 0.12), vec3(1.0, 0.85, 0.55), smoothstep(0.45, 0.92, filament));
  vec3 coolWeb = mix(vec3(0.05, 0.14, 0.36), vec3(0.16, 0.44, 0.72), filament);
  vec3 plasmaCol = mix(hotPlasma, coolWeb, smoothstep(0.15, 0.88, uExpansion));

  vec3 nurseryCol = mix(vec3(0.03, 0.12, 0.28), vec3(0.18, 0.52, 0.78), smoothstep(0.32, 0.84, f))
                  + vec3(0.58, 0.30, 0.14) * pow(filament, 2.0) * 0.45;

  vec3 col = plasmaCol * uPlasma + nurseryCol * uNursery;
  float alpha = clamp(filament * (0.68 * uPlasma + 0.52 * uNursery), 0.0, 0.85);
  gl_FragColor = vec4(col * alpha, alpha);
  #include <colorspace_fragment>
}`;

/* ------------------------------------------------------------------ */
/* 2. GPU Point Shader (Cosmic Lattice / First Stars / Spiral Galaxy) */
/* ------------------------------------------------------------------ */

const POINT_FIELD_VERTEX = /* glsl */ `
attribute float aSize;
uniform float uPixelRatio;
uniform float uSpin;
uniform float uScale;
varying vec3 vColor;
varying float vSize;

void main() {
  vColor = color;
  vSize = aSize;
  float r = length(position.xz);
  float ang = uSpin / (1.0 + r * 0.025);
  float ca = cos(ang);
  float sa = sin(ang);
  vec3 p = vec3(position.x * ca - position.z * sa, position.y, position.x * sa + position.z * ca) * uScale;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = clamp(aSize * uPixelRatio * (110.0 / max(-mv.z, 12.0)), 1.5, 18.0);
  gl_Position = projectionMatrix * mv;
}`;

const POINT_FIELD_FRAGMENT = /* glsl */ `
uniform float uOpacity;
varying vec3 vColor;
varying float vSize;

void main() {
  vec2 c = gl_PointCoord - vec2(0.5);
  float r2 = dot(c, c) * 4.0;
  if (r2 > 1.0) discard;
  float core = exp(-r2 * 5.2);
  float halo = 0.38 * exp(-r2 * 1.9);
  float hdr = 0.95 + 0.45 * smoothstep(2.2, 4.5, vSize);
  gl_FragColor = vec4(vColor * hdr, (core + halo) * uOpacity);
  #include <colorspace_fragment>
}`;

/* ------------------------------------------------------------------ */
/* 3. Massive Star & Supernova Remnant Shaders (Act 05)               */
/* ------------------------------------------------------------------ */

const MASSIVE_STAR_VERTEX = /* glsl */ `
varying vec3 vPos;
varying vec3 vN;
varying vec3 vV;
void main() {
  vPos = position;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vN = normalize(mat3(modelMatrix) * normal);
  vV = cameraPosition - wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const MASSIVE_STAR_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uPhase; // 0 = blue supergiant, 1 = pre-supernova crimson swell, 2 = white-hot collapse flash
uniform float uOpacity;
varying vec3 vPos;
varying vec3 vN;
varying vec3 vV;

float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float vnoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
    f.z);
}

void main() {
  if (uOpacity <= 0.01) discard;
  vec3 n = normalize(vPos);
  float t = uTime * 0.6;
  float turb = vnoise(n * 6.0 + t) * 0.6 + vnoise(n * 14.0 - t * 1.3) * 0.4;
  float mu = clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0);
  float limb = 0.4 + 0.6 * pow(mu, 0.5);

  vec3 blueCol = mix(vec3(0.32, 0.65, 1.0), vec3(0.92, 0.97, 1.0), smoothstep(0.25, 0.85, turb));
  vec3 redCol = mix(vec3(0.88, 0.20, 0.04), vec3(1.0, 0.72, 0.26), smoothstep(0.25, 0.85, turb));
  vec3 col = mix(blueCol, redCol, clamp(uPhase, 0.0, 1.0));
  col = mix(col, vec3(1.0, 0.98, 0.95) * 1.8, clamp(uPhase - 1.0, 0.0, 1.0));

  gl_FragColor = vec4(col * (1.1 + 0.45 * turb) * limb, uOpacity);
  #include <colorspace_fragment>
}`;

const SHOCKWAVE_VERTEX = /* glsl */ `
varying vec3 vPos;
varying vec3 vN;
varying vec3 vV;
void main() {
  vPos = position;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vN = normalize(mat3(modelMatrix) * normal);
  vV = cameraPosition - wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const SHOCKWAVE_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uOpacity;
varying vec3 vPos;
varying vec3 vN;
varying vec3 vV;

float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float vnoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
    f.z);
}

void main() {
  if (uOpacity <= 0.005) discard;
  vec3 n = normalize(vPos);
  float f1 = vnoise(n * 5.0 + uTime * 0.18);
  float f2 = vnoise(n * 11.0 - uTime * 0.25);
  float filaments = smoothstep(0.25, 0.85, f1 * 0.65 + f2 * 0.35);
  float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.45);
  vec3 col = mix(vec3(0.24, 0.68, 1.0), vec3(1.0, 0.56, 0.24), f2);
  float alpha = (0.28 + 0.72 * rim) * filaments * uOpacity;
  gl_FragColor = vec4(col * 1.45 * alpha, clamp(alpha, 0.0, 0.92));
  #include <colorspace_fragment>
}`;

/* ------------------------------------------------------------------ */
/* 4. Protoplanetary Accretion Disk Shader (Act 06)                   */
/* ------------------------------------------------------------------ */

const DISK_VERTEX = /* glsl */ `
varying vec2 vLocal;
void main() {
  vLocal = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const DISK_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uOpacity;
varying vec2 vLocal;

void main() {
  if (uOpacity <= 0.005) discard;
  float r = length(vLocal);
  float u = clamp((r - 3.6) / 30.0, 0.0, 1.0);
  if (u <= 0.001 || u >= 0.999) discard;

  float ang = atan(vLocal.y, vLocal.x);
  // Differential Keplerian shear: inner dust orbits faster than outer dust
  float swirl1 = sin(ang * 3.0 + 18.0 * log(max(r, 1.0)) - uTime * 0.75);
  float swirl2 = sin(ang * 5.0 - 24.0 * u + uTime * 0.45);
  float rings = 0.55 + 0.28 * sin(u * 48.0) + 0.17 * swirl1 * swirl2;

  // Accretion clearing gaps where protoplanets sweep their orbits
  float gap1 = 1.0 - 0.78 * exp(-pow((u - 0.28) * 26.0, 2.0));
  float gap2 = 1.0 - 0.82 * exp(-pow((u - 0.56) * 22.0, 2.0));
  float density = clamp(rings * gap1 * gap2, 0.05, 1.0);

  float edge = smoothstep(0.0, 0.08, u) * (1.0 - smoothstep(0.68, 1.0, u));
  vec3 hotInner = vec3(1.0, 0.78, 0.42);
  vec3 warmMid = vec3(0.72, 0.46, 0.26);
  vec3 coolOuter = vec3(0.28, 0.36, 0.52);
  vec3 col = mix(hotInner, warmMid, smoothstep(0.0, 0.42, u));
  col = mix(col, coolOuter, smoothstep(0.38, 0.95, u));

  float alpha = density * edge * uOpacity * 0.88;
  gl_FragColor = vec4(col * (1.25 - 0.55 * u), alpha);
  #include <colorspace_fragment>
}`;

function makeGlowSpriteTexture(): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement("canvas");
  c.width = c.height = s;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.28, "rgba(180,225,255,0.55)");
  g.addColorStop(0.65, "rgba(100,170,255,0.14)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  return new THREE.CanvasTexture(c);
}

/**
 * Dedicated real-time CGI cosmic environment for ASTROVA CINEMATIC II (Acts 01-06).
 * Renders expanding primordial space, first star clusters, a rotating spiral galaxy,
 * a massive star supernova remnant, and a Keplerian protoplanetary accretion disk.
 */
export function CosmicEpochStage({ elapsedRef }: { elapsedRef: MutableRefObject<number> }) {
  const { quality } = useScene();

  const domeRef = useRef<THREE.Mesh>(null);
  const latticeRef = useRef<THREE.Points>(null);
  const galaxyRef = useRef<THREE.Points>(null);
  const galaxyCoreRef = useRef<THREE.Sprite>(null);
  const starGroupRef = useRef<THREE.Group>(null);
  const massiveStarRef = useRef<THREE.Mesh>(null);
  const shockwaveRef = useRef<THREE.Mesh>(null);
  const snFlashRef = useRef<THREE.Sprite>(null);
  const diskGroupRef = useRef<THREE.Group>(null);
  const protostarRef = useRef<THREE.Sprite>(null);

  const countScale = quality.starCount <= 1500 ? 0.35 : quality.starCount <= 4000 ? 0.65 : 1.0;
  const latticeCount = Math.round(2800 * countScale);
  const galaxyCount = Math.round(8500 * countScale);

  const glowTex = useMemo(() => makeGlowSpriteTexture(), []);
  useEffect(() => () => glowTex.dispose(), [glowTex]);

  // 1. Cosmic Backdrop Dome (Acts 01-03)
  const domeMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: COSMIC_DOME_VERTEX,
        fragmentShader: COSMIC_DOME_FRAGMENT,
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uPlasma: { value: 0 }, uExpansion: { value: 0 }, uNursery: { value: 0 } },
      }),
    [],
  );
  useEffect(() => () => domeMat.dispose(), [domeMat]);

  // 2. Expanding Metric Space Lattice (Acts 01-03)
  const latticeGeo = useMemo(() => {
    const rnd = mulberry32(1337);
    const pos = new Float32Array(latticeCount * 3);
    const col = new Float32Array(latticeCount * 3);
    const sizes = new Float32Array(latticeCount);
    for (let i = 0; i < latticeCount; i++) {
      const u = rnd() * 2 - 1;
      const th = rnd() * Math.PI * 2;
      // Clustered shells evoking filamentary structure across space
      const shell = 8 + Math.pow(rnd(), 0.72) * 115;
      const k = Math.sqrt(1 - u * u);
      pos.set([shell * k * Math.cos(th), shell * u * 0.78, shell * k * Math.sin(th)], i * 3);
      const hot = rnd();
      col.set([0.65 + hot * 0.35, 0.76 + hot * 0.16, 1.0 - hot * 0.25], i * 3);
      sizes[i] = 1.6 + Math.pow(rnd(), 2.4) * 3.8;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    return g;
  }, [latticeCount]);
  useEffect(() => () => latticeGeo.dispose(), [latticeGeo]);

  const latticeMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: POINT_FIELD_VERTEX,
        fragmentShader: POINT_FIELD_FRAGMENT,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uPixelRatio: { value: 1 }, uSpin: { value: 0 }, uScale: { value: 1 }, uOpacity: { value: 0 } },
      }),
    [],
  );
  useEffect(() => () => latticeMat.dispose(), [latticeMat]);

  // 3. Spiral Galaxy (Act 04)
  const galaxyGeo = useMemo(() => {
    const rnd = mulberry32(42077);
    const pos = new Float32Array(galaxyCount * 3);
    const col = new Float32Array(galaxyCount * 3);
    const sizes = new Float32Array(galaxyCount);
    const arms = 4;
    for (let i = 0; i < galaxyCount; i++) {
      const rNorm = Math.pow(rnd(), 1.35);
      const r = 1.5 + rNorm * 78;
      const arm = i % arms;
      const armAngle = (arm / arms) * Math.PI * 2;
      const twist = r * 0.115;
      const spread = (rnd() + rnd() + rnd() - 1.5) * (0.34 + 0.25 * (1 - rNorm));
      const ang = armAngle + twist + spread;
      const y = (rnd() + rnd() - 1) * (3.2 * (1 - rNorm * 0.72) + 0.5);

      pos.set([Math.cos(ang) * r, y, Math.sin(ang) * r], i * 3);
      // Warm core -> blue-white spiral arms -> occasional rose H-II regions
      const h2 = rNorm > 0.25 && rnd() < 0.08;
      if (h2) {
        col.set([1.0, 0.45, 0.62], i * 3);
        sizes[i] = 3.2 + rnd() * 2.0;
      } else {
        const coreMix = Math.exp(-rNorm * 4.0);
        col.set([
          0.62 + coreMix * 0.38,
          0.76 + coreMix * 0.14,
          1.0 - coreMix * 0.28,
        ], i * 3);
        sizes[i] = 1.5 + Math.pow(rnd(), 2.6) * 3.1;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    return g;
  }, [galaxyCount]);
  useEffect(() => () => galaxyGeo.dispose(), [galaxyGeo]);

  const galaxyMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: POINT_FIELD_VERTEX,
        fragmentShader: POINT_FIELD_FRAGMENT,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uPixelRatio: { value: 1 }, uSpin: { value: 0 }, uScale: { value: 1 }, uOpacity: { value: 0 } },
      }),
    [],
  );
  useEffect(() => () => galaxyMat.dispose(), [galaxyMat]);

  // 4. Massive Star & Supernova (Act 05)
  const massiveStarMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: MASSIVE_STAR_VERTEX,
        fragmentShader: MASSIVE_STAR_FRAGMENT,
        transparent: true,
        uniforms: { uTime: { value: 0 }, uPhase: { value: 0 }, uOpacity: { value: 0 } },
      }),
    [],
  );
  useEffect(() => () => massiveStarMat.dispose(), [massiveStarMat]);

  const shockwaveMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SHOCKWAVE_VERTEX,
        fragmentShader: SHOCKWAVE_FRAGMENT,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 } },
      }),
    [],
  );
  useEffect(() => () => shockwaveMat.dispose(), [shockwaveMat]);

  // 5. Protoplanetary Disk (Act 06)
  const diskMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: DISK_VERTEX,
        fragmentShader: DISK_FRAGMENT,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 } },
      }),
    [],
  );
  useEffect(() => () => diskMat.dispose(), [diskMat]);

  useFrame(({ camera, gl }) => {
    const t = elapsedRef.current;
    const pr = gl.getPixelRatio();

    // Cosmic dome (Acts 01-03, t in [0..73])
    if (domeRef.current) {
      const visible = t <= 74;
      domeRef.current.visible = visible;
      if (visible) {
        domeRef.current.position.copy(camera.position);
        const plasma = smootherstep((t - 6) / 14) * (1 - smootherstep((t - 42) / 10));
        const expansion = smootherstep((t - 18) / 24);
        const nursery = smootherstep((t - 42) / 10) * (1 - smootherstep((t - 64) / 10));
        setMatUniform(domeMat, "uTime", t);
        setMatUniform(domeMat, "uPlasma", plasma);
        setMatUniform(domeMat, "uExpansion", expansion);
        setMatUniform(domeMat, "uNursery", nursery);
      }
    }

    // Expanding Metric Lattice (Acts 01-03, t in [2..74])
    if (latticeRef.current) {
      const visible = t >= 1 && t <= 74;
      latticeRef.current.visible = visible;
      if (visible) {
        const fade = smootherstep((t - 3) / 10) * (1 - smootherstep((t - 64) / 9));
        // Metric scale expansion during Act 02 (20..45s): space stretches outward uniformly
        const metricScale = 0.22 + 1.25 * smootherstep((t - 18) / 28);
        setMatUniform(latticeMat, "uPixelRatio", pr);
        setMatUniform(latticeMat, "uScale", metricScale);
        setMatUniform(latticeMat, "uSpin", t * 0.015);
        setMatUniform(latticeMat, "uOpacity", fade * 0.92);
      }
    }

    // Spiral Galaxy (Act 04, t in [67..98])
    if (galaxyRef.current && galaxyCoreRef.current) {
      const visible = t >= 66 && t <= 99;
      galaxyRef.current.visible = visible;
      galaxyCoreRef.current.visible = visible;
      if (visible) {
        const alpha = smootherstep((t - 67) / 4.5) * (1 - smootherstep((t - 92) / 5.5));
        setMatUniform(galaxyMat, "uPixelRatio", pr);
        setMatUniform(galaxyMat, "uSpin", (t - 70) * 0.06);
        setMatUniform(galaxyMat, "uOpacity", alpha);
        galaxyCoreRef.current.material.opacity = alpha * 0.78;
      }
    }

    // Massive Star & Supernova (Act 05, t in [93..123])
    if (starGroupRef.current && massiveStarRef.current && shockwaveRef.current && snFlashRef.current) {
      const visible = t >= 92 && t <= 124;
      starGroupRef.current.visible = visible;
      if (visible) {
        const enter = smootherstep((t - 93) / 3.5);
        const exit = 1 - smootherstep((t - 118.5) / 4.5);
        const preSn = smootherstep((t - 103) / 7.5);
        const collapse = smootherstep((t - 111) / 1.5);
        const starShrink = 1 - smootherstep((t - 113.5) / 2.5);

        massiveStarRef.current.visible = starShrink > 0.01;
        massiveStarRef.current.scale.setScalar(1 + 0.35 * preSn - 0.55 * collapse);
        setMatUniform(massiveStarMat, "uTime", t);
        setMatUniform(massiveStarMat, "uPhase", preSn + collapse);
        setMatUniform(massiveStarMat, "uOpacity", enter * starShrink);

        const snProg = Math.max(0, Math.min(1, (t - 112.0) / 8.5));
        shockwaveRef.current.visible = t >= 112.0;
        shockwaveRef.current.scale.setScalar(1.5 + Math.pow(snProg, 0.72) * 34);
        setMatUniform(shockwaveMat, "uTime", t);
        setMatUniform(shockwaveMat, "uOpacity", smootherstep(snProg / 0.16) * (1 - smootherstep((snProg - 0.5) / 0.5)) * exit);

        const flash = Math.exp(-Math.pow((t - 112.6) * 1.1, 2.0));
        snFlashRef.current.scale.setScalar(16 + flash * 42);
        snFlashRef.current.material.opacity = (0.35 * starShrink + 0.9 * flash) * enter * exit;
      }
    }

    // Protoplanetary Accretion Disk (Act 06, t in [118..143])
    if (diskGroupRef.current && protostarRef.current) {
      const visible = t >= 117 && t <= 144;
      diskGroupRef.current.visible = visible;
      if (visible) {
        const alpha = smootherstep((t - 118) / 3.5) * (1 - smootherstep((t - 135) / 6.5));
        setMatUniform(diskMat, "uTime", t);
        setMatUniform(diskMat, "uOpacity", alpha);
        protostarRef.current.material.opacity = alpha * 0.9;
      }
    }
  });

  return (
    <group>
      {/* Acts 01-03 Cosmic Dome */}
      <mesh ref={domeRef} material={domeMat} renderOrder={-8} frustumCulled={false} raycast={() => null}>
        <sphereGeometry args={[720, 48, 24]} />
      </mesh>

      {/* Acts 01-03 Expanding Space Metric Lattice */}
      <points ref={latticeRef} geometry={latticeGeo} material={latticeMat} renderOrder={-4} frustumCulled={false} raycast={() => null} />

      {/* Act 04 Spiral Galaxy */}
      <group rotation={[0.32, 0, -0.18]}>
        <points ref={galaxyRef} geometry={galaxyGeo} material={galaxyMat} renderOrder={1} frustumCulled={false} raycast={() => null} />
        <sprite ref={galaxyCoreRef} scale={[34, 34, 1]} raycast={() => null} renderOrder={2}>
          <spriteMaterial map={glowTex} color="#ffdfa8" transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </sprite>
      </group>

      {/* Act 05 Massive Star & Supernova Remnant */}
      <group ref={starGroupRef}>
        <mesh ref={massiveStarRef} material={massiveStarMat} raycast={() => null}>
          <sphereGeometry args={[5.2, 64, 32]} />
        </mesh>
        <mesh ref={shockwaveRef} material={shockwaveMat} raycast={() => null} renderOrder={2}>
          <sphereGeometry args={[1, 64, 32]} />
        </mesh>
        <sprite ref={snFlashRef} raycast={() => null} renderOrder={3}>
          <spriteMaterial map={glowTex} color="#bfe4ff" transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </sprite>
      </group>

      {/* Act 06 Protoplanetary Accretion Disk */}
      <group ref={diskGroupRef} rotation={[0.18, 0, -0.12]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} material={diskMat} raycast={() => null} renderOrder={1}>
          <ringGeometry args={[3.5, 34, 128, 2]} />
        </mesh>
        <sprite ref={protostarRef} scale={[16, 16, 1]} raycast={() => null} renderOrder={2}>
          <spriteMaterial map={glowTex} color="#ffd088" transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </sprite>
      </group>
    </group>
  );
}
