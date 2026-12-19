/**
 * Analytic Rayleigh + Mie atmospheric limb scattering shader for SUPERIOR mode.
 * Rendered on a BackSide sphere around the planet; depth test naturally masks the solid disc
 * while producing a smooth, Sun-direction-aware atmospheric halo with zero hard outer edge.
 */

export const SUPERIOR_ATMOSPHERE_VERTEX = /* glsl */ `
varying vec3 vWP;
varying vec3 vCenter;

void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWP = wp.xyz;
  vCenter = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

export const SUPERIOR_ATMOSPHERE_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uSunsetColor;
uniform float uIntensity;
uniform float uPlanetRadius;
uniform float uAtmRadius;
uniform float uSunsetMix;

varying vec3 vWP;
varying vec3 vCenter;

float hgPhase(float cosTheta, float g) {
  float g2 = g * g;
  return (1.0 - g2) / pow(max(1.0 + g2 - 2.0 * g * cosTheta, 0.05), 1.5);
}

void main() {
  vec3 O = cameraPosition - vCenter;
  vec3 D = normalize(vWP - cameraPosition);

  float b = dot(O, D);
  vec3 closest = O - D * b;
  float r = length(closest);

  float thickness = max(uAtmRadius - uPlanetRadius, 1e-4);
  float h = clamp((r - uPlanetRadius) / thickness, 0.0, 1.0);

  // Exponential scale-height decay reaching exact zero at outer boundary (no halo ring artifact).
  float density = exp(-h * 4.4) * (1.0 - smoothstep(0.55, 1.0, h));
  if (density <= 0.001) discard;

  vec3 limbDir = normalize(closest + 1e-5);
  vec3 L = normalize(-vCenter);
  float sunDot = dot(limbDir, L);
  float cosTheta = dot(D, L);

  // Rayleigh (symmetric) + Mie (forward-scattering halo when planet is backlit).
  float rayleigh = 0.65 + 0.35 * cosTheta * cosTheta;
  float mie = clamp(hgPhase(cosTheta, 0.68) * 0.14, 0.0, 1.6);

  float dayMask = smoothstep(-0.32, 0.30, sunDot);
  float twilight = exp(-pow((sunDot + 0.03) * 5.2, 2.0));
  float backlitCrescent = pow(max(cosTheta, 0.0), 5.0) * smoothstep(-0.48, 0.15, sunDot) * 0.55;

  vec3 scatterColor = mix(uColor, uSunsetColor, clamp(twilight * uSunsetMix, 0.0, 0.85));
  float lightFactor = dayMask * (rayleigh + mie * 0.45) + backlitCrescent + 0.018;

  float alpha = clamp(density * lightFactor * uIntensity * 0.82, 0.0, 0.92);
  gl_FragColor = vec4(scatterColor * alpha, alpha);
  #include <colorspace_fragment>
}`;
