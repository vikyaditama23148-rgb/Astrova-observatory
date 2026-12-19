"use client";
import { useEffect, useMemo, useState } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { createRingTexture } from "@/lib/rendering/textures";
import { requestCachedTexture } from "@/lib/rendering/textureCache";

const REAL_SATURN_RING_URL = "/textures/saturn_ring.png";

const VERTEX = /* glsl */ `
varying vec2 vUv;
varying vec3 vWP;
varying vec3 vCenter;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWP = wp.xyz;
  vCenter = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; // ring is centred on the planet
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

/** Sun is at the world origin. A fragment is in shadow if the ray toward the Sun passes through the planet sphere. */
const FRAGMENT = /* glsl */ `
uniform sampler2D uMap;
uniform float uPlanetRadius;
uniform float uOpacity;
varying vec2 vUv;
varying vec3 vWP;
varying vec3 vCenter;
void main() {
  vec4 tex = texture2D(uMap, vUv);
  vec3 L = normalize(-vWP);
  vec3 w = vCenter - vWP;
  float t = dot(w, L);
  float d = length(w - t * L);
  float shadow = t > 0.0 ? 1.0 - smoothstep(uPlanetRadius * 0.9, uPlanetRadius * 1.05, d) : 1.0;
  float light = 0.12 + 0.95 * shadow;
  gl_FragColor = vec4(tex.rgb * light, tex.a * uOpacity);
  #include <colorspace_fragment>
}`;

const SUPERIOR_FRAGMENT = /* glsl */ `
uniform sampler2D uMap;
uniform float uPlanetRadius;
uniform float uOpacity;
varying vec2 vUv;
varying vec3 vWP;
varying vec3 vCenter;

float hgPhase(float cosTheta, float g) {
  float g2 = g * g;
  return (1.0 - g2) / pow(max(1.0 + g2 - 2.0 * g * cosTheta, 0.08), 1.5);
}

void main() {
  vec4 tex = texture2D(uMap, vUv);
  if (tex.a < 0.004) discard;

  vec3 L = normalize(-vWP);
  vec3 V = normalize(cameraPosition - vWP);
  vec3 w = vCenter - vWP;
  float t = dot(w, L);
  float d = length(w - t * L);

  // Physical solar angular penumbra at Saturn's orbital distance (Sun radius = 5.0).
  float sunAngR = atan(5.0, max(length(vWP), 5.1));
  float penumbra = max(uPlanetRadius * 0.035, max(t, 0.0) * sunAngR * 0.85);
  float shadow = t > 0.0 ? smoothstep(uPlanetRadius - penumbra, uPlanetRadius + penumbra, d) : 1.0;

  // Ice particle phase scattering: forward scattering (backlit ring glow) + opposition surge.
  float cosSunView = dot(-V, L); // +1 when looking toward Sun through rings
  float forward = clamp(hgPhase(cosSunView, 0.55) * 0.25, 0.0, 0.9);
  float backscatter = pow(max(dot(V, L), 0.0), 4.0) * 0.22;

  float directLight = (0.98 + forward + backscatter) * shadow;
  // Subtle planetary night-side bounce light near inner ring.
  float planetBounce = 0.045 * (1.0 - smoothstep(0.0, 0.45, vUv.x));
  vec3 col = tex.rgb * (planetBounce + directLight);

  // Slightly boost optical opacity at grazing view angles (longer path through ring plane).
  vec3 ringN = normalize(cross(dFdx(vWP), dFdy(vWP)) + vec3(0.0, 1e-5, 0.0));
  float grazing = 1.0 - abs(dot(ringN, V));
  float alpha = clamp(tex.a * uOpacity * (0.92 + 0.22 * grazing), 0.0, 0.98);

  gl_FragColor = vec4(col, alpha);
  #include <colorspace_fragment>
}`;

function setUniform(material: THREE.ShaderMaterial, name: string, value: unknown) {
  material.uniforms[name].value = value;
}

/** Loads the real Saturn ring strip via shared texture cache. Missing file -> null. */
function useRealRingTexture(enabled: boolean, anisotropyCap: number): THREE.Texture | null {
  const maxAniso = useThree((s) => s.gl.capabilities.getMaxAnisotropy());
  const aniso = Math.min(anisotropyCap, maxAniso);
  const [tex, setTex] = useState<THREE.Texture | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let handle: ReturnType<typeof requestCachedTexture> | null = null;
    const sync = () => {
      if (cancelled || !handle) return;
      setTex(handle.current.texture);
    };
    handle = requestCachedTexture(REAL_SATURN_RING_URL, 8192, aniso, THREE.ClampToEdgeWrapping, sync);
    if (handle.current.texture) {
      const t = handle.current.texture;
      const raf = window.requestAnimationFrame(() => { if (!cancelled) setTex(t); });
      return () => { cancelled = true; window.cancelAnimationFrame(raf); handle?.release(); };
    }
    return () => { cancelled = true; handle?.release(); };
  }, [enabled, aniso]);

  return enabled ? tex : null;
}

/** Flat ring with radial UVs so a 1-D strip texture maps from inner to outer edge. */
export function PlanetRings({ planetRadius, innerRatio, outerRatio, color, seed, superior = false, anisotropyCap = 8 }: {
  planetRadius: number; innerRatio: number; outerRatio: number; color: string; seed: number; superior?: boolean; anisotropyCap?: number;
}) {
  const inner = planetRadius * innerRatio;
  const outer = planetRadius * outerRatio;
  // Saturn is identified by its ring proportions (see data/planets.ts); only Saturn has a real texture.
  const isSaturn = Math.abs(innerRatio - 1.25) < 0.01 && Math.abs(outerRatio - 2.3) < 0.01;
  const thetaSegs = superior ? 256 : 160;

  const geometry = useMemo(() => {
    const g = new THREE.RingGeometry(inner, outer, thetaSegs, 1);
    const pos = g.attributes.position;
    const uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const r = Math.hypot(pos.getX(i), pos.getY(i));
      uv.setXY(i, (r - inner) / (outer - inner), 0.5);
    }
    return g;
  }, [inner, outer, thetaSegs]);

  const fallback = useMemo(() => createRingTexture(color, seed), [color, seed]);
  const real = useRealRingTexture(isSaturn, anisotropyCap);

  const material = useMemo(
    () => new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: superior ? SUPERIOR_FRAGMENT : FRAGMENT,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      uniforms: {
        uMap: { value: fallback },
        uPlanetRadius: { value: planetRadius },
        uOpacity: { value: 0.92 },
      },
    }),
    // The map is swapped through the uniform below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [planetRadius, superior],
  );
  useEffect(() => { setUniform(material, "uMap", real ?? fallback); }, [material, real, fallback]);

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => fallback.dispose(), [fallback]);
  useEffect(() => () => material.dispose(), [material]);

  return <mesh geometry={geometry} material={material} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null} renderOrder={2} />;
}