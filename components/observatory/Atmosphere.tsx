"use client";
import { useMemo, useEffect } from "react";
import * as THREE from "three";
import type { PlanetData } from "@/types/planet";
import { SUPERIOR_ATMOSPHERE_FRAGMENT, SUPERIOR_ATMOSPHERE_VERTEX } from "@/lib/rendering/shaders/atmosphereShaders";

const vertex = /* glsl */ `
varying vec3 vNormal; varying vec3 vView;
void main(){
  vec4 mv = modelViewMatrix * vec4(position,1.0);
  vNormal = normalize(normalMatrix * normal);
  vView = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const fragment = /* glsl */ `
uniform vec3 uColor; uniform float uIntensity;
varying vec3 vNormal; varying vec3 vView;
void main(){
  float f = pow(1.0 - abs(dot(vNormal, vView)), 3.0);
  gl_FragColor = vec4(uColor, f * uIntensity);
}`;

function atmosphereProfile(surface?: PlanetData["surface"]) {
  switch (surface) {
    case "earth": return { scale: 1.085, sunset: "#ff7a38", sunsetMix: 0.85 };
    case "venus": return { scale: 1.12, sunset: "#ffae5c", sunsetMix: 0.6 };
    case "mars": return { scale: 1.065, sunset: "#ffb07a", sunsetMix: 0.45 };
    case "jupiter":
    case "saturn": return { scale: 1.055, sunset: "#ffcb88", sunsetMix: 0.3 };
    case "ice-cyan":
    case "ice-blue": return { scale: 1.075, sunset: "#76b8ff", sunsetMix: 0.25 };
    default: return { scale: 1.08, sunset: "#ff9a5a", sunsetMix: 0.5 };
  }
}

/** Fresnel rim glow (standard presets) or analytic Rayleigh/Mie BackSide scattering (SUPERIOR). */
export function Atmosphere({
  radius,
  color,
  intensity,
  segments,
  surface,
  superior = false,
}: {
  radius: number;
  color: string;
  intensity: number;
  segments: number;
  surface?: PlanetData["surface"];
  superior?: boolean;
}) {
  const profile = atmosphereProfile(surface);
  const scale = superior ? profile.scale : 1.12;

  const material = useMemo(() => {
    if (superior) {
      return new THREE.ShaderMaterial({
        vertexShader: SUPERIOR_ATMOSPHERE_VERTEX,
        fragmentShader: SUPERIOR_ATMOSPHERE_FRAGMENT,
        uniforms: {
          uColor: { value: new THREE.Color(color) },
          uSunsetColor: { value: new THREE.Color(profile.sunset) },
          uIntensity: { value: intensity },
          uPlanetRadius: { value: radius },
          uAtmRadius: { value: radius * profile.scale },
          uSunsetMix: { value: profile.sunsetMix },
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        side: THREE.BackSide,
        depthWrite: false,
      });
    }
    return new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      uniforms: { uColor: { value: new THREE.Color(color) }, uIntensity: { value: intensity } },
      transparent: true,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
      depthWrite: false,
    });
  }, [superior, color, intensity, radius, profile.scale, profile.sunset, profile.sunsetMix]);

  useEffect(() => () => material.dispose(), [material]);

  return (
    <mesh scale={scale} raycast={() => null} renderOrder={3}>
      <sphereGeometry args={[radius, Math.max(24, Math.floor(segments / 2)), Math.max(16, Math.floor(segments / 3))]} />
      <primitive object={material} attach="material" />
    </mesh>
  );
}
