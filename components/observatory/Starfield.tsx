"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { requestCachedTexture } from "@/lib/rendering/textureCache";
import { useScene } from "./context";

const SKY_URL = "/textures/stars_milky_way.jpg";
const SKY_RADIUS = 900;

const STAR_VERTEX = /* glsl */ `
attribute float aSize;
attribute float aPhase;
uniform float uPixelRatio;
uniform float uTime;
varying vec3 vColor;
varying float vTwinkle;
varying float vBright;

void main() {
  vColor = color;
  vTwinkle = 0.90 + 0.10 * sin(uTime * 1.6 + aPhase);
  vBright = aSize;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = clamp(aSize * uPixelRatio, 1.2, 7.5);
  gl_Position = projectionMatrix * mv;
}`;

const STAR_FRAGMENT = /* glsl */ `
uniform float uOpacity;
varying vec3 vColor;
varying float vTwinkle;
varying float vBright;

void main() {
  vec2 c = gl_PointCoord - vec2(0.5);
  float r2 = dot(c, c) * 4.0;
  if (r2 > 1.0) discard;
  float core = exp(-r2 * 6.5);
  float halo = 0.28 * exp(-r2 * 2.4);
  float psf = core + halo;
  // Brightest stars get slight HDR headroom (> 1.0) for subtle selective bloom.
  float hdr = 0.85 + 0.42 * smoothstep(3.0, 5.5, vBright);
  gl_FragColor = vec4(vColor * vTwinkle * hdr, psf * uOpacity);
  #include <colorspace_fragment>
}`;

const SKY_VERTEX = /* glsl */ `
varying vec2 vUv;
varying vec3 vDir;
void main() {
  vUv = uv;
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const SKY_FRAGMENT = /* glsl */ `
uniform sampler2D uMap;
uniform float uNebula;
varying vec2 vUv;
varying vec3 vDir;

void main() {
  vec3 tex = texture2D(uMap, vUv).rgb;
  // Gentle S-curve contrast boost for deep space void vs Milky Way band.
  vec3 graded = pow(max(tex, 0.0), vec3(1.18)) * 1.15;
  if (uNebula > 0.5) {
    // Very subtle deep-space dust veil concentrated near the galactic plane, never overpowering stars.
    float band = exp(-pow(vDir.y * 3.2, 2.0));
    float luma = dot(tex, vec3(0.299, 0.587, 0.114));
    vec3 nebulaTint = mix(vec3(0.015, 0.028, 0.065), vec3(0.06, 0.04, 0.09), luma);
    graded += nebulaTint * band * (0.28 + 0.45 * luma);
  }
  gl_FragColor = vec4(graded, 1.0);
  #include <colorspace_fragment>
}`;

/** Loads public/textures/stars_milky_way.jpg via shared cache. Missing file -> null. */
function useSkyTexture(maxWidth: number): THREE.Texture | null {
  const glMaxTex = useThree((s) => s.gl.capabilities.maxTextureSize);
  const effectiveCap = Math.min(maxWidth, glMaxTex);
  const [tex, setTex] = useState<THREE.Texture | null>(null);
  useEffect(() => {
    let cancelled = false;
    let handle: ReturnType<typeof requestCachedTexture> | null = null;
    const sync = () => {
      if (cancelled || !handle) return;
      setTex(handle.current.texture);
    };
    handle = requestCachedTexture(SKY_URL, effectiveCap, 2, THREE.ClampToEdgeWrapping, sync);
    const raf = window.requestAnimationFrame(sync);
    return () => { cancelled = true; window.cancelAnimationFrame(raf); handle?.release(); };
  }, [effectiveCap]);
  return tex;
}

function updateStarUniforms(material: THREE.ShaderMaterial, dt: number, pixelRatio: number) {
  material.uniforms.uTime.value += Math.min(dt, 0.05);
  material.uniforms.uPixelRatio.value = pixelRatio;
}

const STAR_PALETTE: [number, number, number][] = [
  [0.64, 0.78, 1.0],  // O/B blue-white
  [0.82, 0.88, 1.0],  // A white-blue
  [0.98, 0.97, 1.0],  // F white
  [1.0, 0.95, 0.86],  // G yellow-white
  [1.0, 0.82, 0.62],  // K orange
  [1.0, 0.68, 0.46],  // M warm red-orange
];

export function Starfield({ count }: { count: number }) {
  const { qualityLevel, superiorConfig, maxTextureSize } = useScene();
  const gl = useThree((s) => s.gl);
  const isSuperior = qualityLevel === "superior";
  const sky = useSkyTexture(isSuperior ? maxTextureSize : Math.min(4096, maxTextureSize));
  const skyRef = useRef<THREE.Mesh>(null);

  const geometry = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    let s = 12345;
    const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < count; i++) {
      const u = rnd() * 2 - 1, th = rnd() * Math.PI * 2, r = 560 + rnd() * 260;
      const k = Math.sqrt(1 - u * u);
      pos.set([r * k * Math.cos(th), r * u, r * k * Math.sin(th)], i * 3);
      const pal = STAR_PALETTE[Math.floor(rnd() * STAR_PALETTE.length)];
      const mag = rnd();
      const b = 0.42 + Math.pow(mag, 2.2) * 0.68;
      col.set([pal[0] * b, pal[1] * b, pal[2] * b], i * 3);
      sizes[i] = 1.4 + Math.pow(mag, 3.4) * 4.2;
      phases[i] = rnd() * Math.PI * 2;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    g.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
    return g;
  }, [count]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  const starMaterial = useMemo(() => {
    if (!isSuperior) return null;
    return new THREE.ShaderMaterial({
      vertexShader: STAR_VERTEX,
      fragmentShader: STAR_FRAGMENT,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uPixelRatio: { value: gl.getPixelRatio() },
        uTime: { value: 0 },
        uOpacity: { value: sky ? 0.72 : 0.95 },
      },
    });
  }, [isSuperior, gl, sky]);
  useEffect(() => () => starMaterial?.dispose(), [starMaterial]);

  const skyMaterial = useMemo(() => {
    if (!isSuperior || !sky) return null;
    return new THREE.ShaderMaterial({
      vertexShader: SKY_VERTEX,
      fragmentShader: SKY_FRAGMENT,
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uMap: { value: sky },
        uNebula: { value: superiorConfig.nebulaDepth ? 1 : 0 },
      },
    });
  }, [isSuperior, sky, superiorConfig.nebulaDepth]);
  useEffect(() => () => skyMaterial?.dispose(), [skyMaterial]);

  // Keep the sky dome centred on the camera so it never shows parallax or an edge.
  useFrame(({ camera }, delta) => {
    skyRef.current?.position.copy(camera.position);
    if (starMaterial) {
      updateStarUniforms(starMaterial, delta, gl.getPixelRatio());
    }
  });

  return (
    <>
      {sky && (
        <mesh ref={skyRef} scale={[-1, 1, 1]} renderOrder={-10} frustumCulled={false} raycast={() => null}>
          <sphereGeometry args={[SKY_RADIUS, 64, 32]} />
          {skyMaterial ? (
            <primitive object={skyMaterial} attach="material" />
          ) : (
            <meshBasicMaterial map={sky} side={THREE.BackSide} depthWrite={false} toneMapped={false} />
          )}
        </mesh>
      )}
      <points geometry={geometry} frustumCulled={false}>
        {starMaterial ? (
          <primitive object={starMaterial} attach="material" />
        ) : (
          <pointsMaterial size={1.6} sizeAttenuation={false} vertexColors transparent opacity={sky ? 0.45 : 0.85} depthWrite={false} />
        )}
      </points>
    </>
  );
}