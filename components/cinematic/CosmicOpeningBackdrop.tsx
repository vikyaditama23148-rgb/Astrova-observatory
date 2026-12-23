"use client";
import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useScene } from "@/components/observatory/context";

const NEBULA_VERTEX = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const NEBULA_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uNebula;
uniform float uDust;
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
    p = p * 2.04 + vec3(1.9, 7.3, 4.1);
    a *= 0.5;
  }
  return s;
}

void main() {
  if (uNebula <= 0.002 && uDust <= 0.002) discard;

  vec3 d = normalize(vDir);
  float t = uTime * 0.02;

  // Domain-warped cosmic filaments with restrained scientific documentary palette
  vec3 q = vec3(
    fbm3(d * 2.2 + vec3(t, 0.0, 0.0)),
    fbm3(d * 2.2 + vec3(3.1, -t * 0.7, 1.4)),
    fbm3(d * 2.2 + vec3(7.4, 2.2, t * 0.5))
  );
  float n1 = fbm3(d * 3.1 + q * 1.4);
  float n2 = fbm3(d * 6.0 - q * 0.9);
  float filament = smoothstep(0.36, 0.80, n1 * 0.7 + n2 * 0.3);

  // Subtle volumetric light rift concentrated along an oblique cosmic plane
  float plane = exp(-pow((d.y * 0.85 - d.x * 0.32 + 0.08) * 2.8, 2.0));
  float coreGlow = pow(max(0.0, dot(d, normalize(vec3(0.42, 0.22, 0.88)))), 5.0);

  vec3 deepBlue = vec3(0.04, 0.11, 0.28);
  vec3 teal = vec3(0.09, 0.28, 0.42);
  vec3 warmDust = vec3(0.64, 0.42, 0.22);

  vec3 nebCol = mix(deepBlue, teal, smoothstep(0.35, 0.78, n2));
  nebCol = mix(nebCol, warmDust, coreGlow * 0.55 * filament);

  float alpha = filament * (0.24 + 0.52 * plane) * uNebula + coreGlow * 0.16 * uDust;
  gl_FragColor = vec4(nebCol * alpha, clamp(alpha, 0.0, 0.75));
  #include <colorspace_fragment>
}`;

function smootherstep(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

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

function updateBackdropUniforms(
  mat: THREE.ShaderMaterial,
  dustMat: THREE.PointsMaterial,
  t: number,
  nebulaAmt: number,
  dustAmt: number,
): void {
  mat.uniforms.uTime.value = t;
  mat.uniforms.uNebula.value = nebulaAmt;
  mat.uniforms.uDust.value = dustAmt;
  dustMat.opacity = dustAmt * 0.55;
}

/**
 * Procedural cosmic nebula & suspended dust layer for the 00-40s Grand Opening.
 * Centered on the camera and fades completely to zero before Scene 02 (40s).
 */
export function CosmicOpeningBackdrop({ elapsedRef }: { elapsedRef: MutableRefObject<number> }) {
  const { quality } = useScene();
  const groupRef = useRef<THREE.Group>(null);
  const domeRef = useRef<THREE.Mesh>(null);
  const dustRef = useRef<THREE.Points>(null);

  const dustCount = quality.starCount <= 1500 ? 180 : quality.starCount <= 4000 ? 340 : 520;

  const nebulaMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: NEBULA_VERTEX,
        fragmentShader: NEBULA_FRAGMENT,
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uNebula: { value: 0 },
          uDust: { value: 0 },
        },
      }),
    [],
  );
  useEffect(() => () => nebulaMaterial.dispose(), [nebulaMaterial]);

  const dustTex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const ctx = c.getContext("2d")!;
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.35, "rgba(190,225,255,0.45)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }, []);
  useEffect(() => () => dustTex.dispose(), [dustTex]);

  const dustGeo = useMemo(() => {
    const rnd = mulberry32(202612);
    const pos = new Float32Array(dustCount * 3);
    const col = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      const r = 24 + rnd() * 145;
      const u = rnd() * 2 - 1;
      const th = rnd() * Math.PI * 2;
      const k = Math.sqrt(1 - u * u);
      pos.set([r * k * Math.cos(th), r * u * 0.65, r * k * Math.sin(th)], i * 3);
      const warm = rnd();
      col.set([0.65 + warm * 0.35, 0.78 + warm * 0.12, 1.0 - warm * 0.25], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return g;
  }, [dustCount]);
  useEffect(() => () => dustGeo.dispose(), [dustGeo]);

  const dustMat = useMemo(
    () =>
      new THREE.PointsMaterial({
        map: dustTex,
        size: 2.4,
        sizeAttenuation: false,
        vertexColors: true,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [dustTex],
  );
  useEffect(() => () => dustMat.dispose(), [dustMat]);

  useFrame(({ camera }) => {
    const g = groupRef.current;
    if (!g) return;
    const t = elapsedRef.current;
    if (t > 42) {
      g.visible = false;
      return;
    }
    g.visible = true;
    g.position.copy(camera.position);

    // 0-8s: subtle cosmic particles emerge; 8-18s: nebula blooms; 25-40s: dissolves into Solar System
    const dustAmt = smootherstep((t - 2.0) / 6.0) * (1 - smootherstep((t - 28.0) / 11.0));
    const nebulaAmt = smootherstep((t - 7.5) / 8.5) * (1 - smootherstep((t - 26.5) / 12.5));

    updateBackdropUniforms(nebulaMaterial, dustMat, t, nebulaAmt, dustAmt);

    if (domeRef.current) domeRef.current.rotation.y = t * 0.004;
    if (dustRef.current) dustRef.current.rotation.y = t * 0.007;
  });

  return (
    <group ref={groupRef}>
      <mesh ref={domeRef} material={nebulaMaterial} renderOrder={-6} frustumCulled={false} raycast={() => null}>
        <sphereGeometry args={[760, 48, 24]} />
      </mesh>
      <points ref={dustRef} geometry={dustGeo} material={dustMat} renderOrder={-5} frustumCulled={false} raycast={() => null} />
    </group>
  );
}
