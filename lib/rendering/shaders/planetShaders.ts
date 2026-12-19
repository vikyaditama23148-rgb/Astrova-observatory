/**
 * Physically-inspired GLSL shaders for SUPERIOR planetary rendering.
 * Sun sits at the world origin (0, 0, 0), so incoming light direction is normalize(-vWP).
 */

export const SUPERIOR_PLANET_VERTEX = /* glsl */ `
varying vec2 vUv;
varying vec3 vWN;
varying vec3 vWP;
varying vec3 vLocalPos;
varying vec3 vPlanetCenter;
varying vec3 vRingNormal;

void main() {
  vUv = uv;
  vLocalPos = position;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWP = wp.xyz;
  vWN = normalize(mat3(modelMatrix) * normal);
  vPlanetCenter = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vRingNormal = normalize(mat3(modelMatrix) * vec3(0.0, 1.0, 0.0));
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

export const SUPERIOR_SURFACE_FRAGMENT = /* glsl */ `
uniform sampler2D uMap;
uniform sampler2D uNight;
uniform sampler2D uCloudMap;
uniform sampler2D uRingMap;

uniform float uBump;
uniform float uAmbient;
uniform float uSpec;
uniform float uNightAmt;
uniform float uSurfaceMode; // 0=rocky, 1=venus, 2=earth, 3=mars, 4=gas, 5=ice
uniform float uCloudShadowAmt;
uniform float uCloudRotDelta;
uniform float uPlanetRadius;
uniform float uRingInner;
uniform float uRingOuter;
uniform vec3 uMoonWorldPos;
uniform float uMoonRadius;
uniform vec3 uAtmColor;
uniform float uAtmStrength;
uniform vec2 uTexelStep;

varying vec2 vUv;
varying vec3 vWN;
varying vec3 vWP;
varying vec3 vLocalPos;
varying vec3 vPlanetCenter;
varying vec3 vRingNormal;

const float PI = 3.14159265359;

float luma(vec3 c) {
  return dot(c, vec3(0.299, 0.587, 0.114));
}

// Smooth texel-space gradient bump (avoids 2x2 quad stair-stepping of dFdx/dFdy).
vec3 perturbNormalSmooth(vec3 N0, vec3 wp, vec2 uv, float strength, float oceanMask) {
  if (strength <= 0.0001) return N0;
  vec2 stepUv = max(uTexelStep, fwidth(uv) * 0.45);
  float hL = luma(texture2D(uMap, uv - vec2(stepUv.x, 0.0)).rgb);
  float hR = luma(texture2D(uMap, uv + vec2(stepUv.x, 0.0)).rgb);
  float hD = luma(texture2D(uMap, uv - vec2(0.0, stepUv.y)).rgb);
  float hU = luma(texture2D(uMap, uv + vec2(0.0, stepUv.y)).rgb);

  vec3 dpdx = dFdx(wp);
  vec3 dpdy = dFdy(wp);
  vec2 duvdx = dFdx(uv);
  vec2 duvdy = dFdy(uv);

  // Tangent basis from screen-space derivatives of position and UV.
  vec3 dp2perp = cross(dpdy, N0);
  vec3 dp1perp = cross(N0, dpdx);
  vec3 T = dp2perp * duvdx.x + dp1perp * duvdy.x;
  vec3 B = dp2perp * duvdx.y + dp1perp * duvdy.y;
  float invMax = inversesqrt(max(dot(T, T), dot(B, B)) + 1e-8);
  T *= invMax;
  B *= invMax;

  float dhdu = (hR - hL) * 0.5;
  float dhdv = (hU - hD) * 0.5;
  float s = strength * (1.0 - oceanMask);
  return normalize(N0 - s * (dhdu * T + dhdv * B));
}

// Oren-Nayar rough diffuse approximation for rocky / dusty regolith.
float orenNayar(vec3 N, vec3 L, vec3 V, float roughness) {
  float ndl = max(dot(N, L), 0.0);
  float ndv = max(dot(N, V), 0.0);
  float s2 = roughness * roughness;
  float A = 1.0 - 0.5 * (s2 / (s2 + 0.33));
  float B = 0.45 * (s2 / (s2 + 0.09));
  vec3 Lp = normalize(L - N * dot(N, L) + 1e-5);
  vec3 Vp = normalize(V - N * dot(N, V) + 1e-5);
  float cosPhi = max(0.0, dot(Lp, Vp));
  float alpha = max(acos(clamp(ndv, 0.0, 1.0)), acos(clamp(ndl, 0.0, 1.0)));
  float beta = min(acos(clamp(ndv, 0.0, 1.0)), acos(clamp(ndl, 0.0, 1.0)));
  return ndl * (A + B * cosPhi * sin(alpha) * tan(beta));
}

// Analytical ray-sphere eclipse shadow (e.g., Moon casting shadow onto Earth).
float sphereEclipseShadow(vec3 wp, vec3 L, vec3 occPos, float occRadius, float sunAngularR) {
  if (occRadius <= 0.0) return 1.0;
  vec3 w = occPos - wp;
  float t = dot(w, L);
  if (t <= 0.0) return 1.0;
  float d = length(w - t * L);
  float penumbra = max(occRadius * 0.35, t * sunAngularR);
  return smoothstep(occRadius - penumbra, occRadius + penumbra, d);
}

// Analytical ray-plane Saturn ring shadow onto Saturn's cloud surface.
float saturnRingShadow(vec3 wp, vec3 L, vec3 center, vec3 ringN, float rInner, float rOuter) {
  if (rOuter <= 0.0) return 1.0;
  float denom = dot(L, ringN);
  if (abs(denom) < 1e-4) return 1.0;
  float t = dot(center - wp, ringN) / denom;
  if (t <= 0.0) return 1.0;
  vec3 hit = wp + L * t - center;
  float r = length(hit);
  if (r < rInner || r > rOuter) return 1.0;
  float u = clamp((r - rInner) / (rOuter - rInner), 0.0, 1.0);
  // Multi-tap along radial u for soft solar penumbra across ring divisions.
  float du = 0.008;
  float a0 = texture2D(uRingMap, vec2(clamp(u - du, 0.0, 1.0), 0.5)).a;
  float a1 = texture2D(uRingMap, vec2(u, 0.5)).a;
  float a2 = texture2D(uRingMap, vec2(clamp(u + du, 0.0, 1.0), 0.5)).a;
  float ringAlpha = (a0 * 0.25 + a1 * 0.5 + a2 * 0.25);
  float edgeFade = smoothstep(0.0, 0.03, u) * (1.0 - smoothstep(0.97, 1.0, u));
  return 1.0 - clamp(ringAlpha * edgeFade * 0.88, 0.0, 0.88);
}

void main() {
  vec3 col = texture2D(uMap, vUv).rgb;
  vec3 N0 = normalize(vWN);
  vec3 L = normalize(-vWP);
  vec3 V = normalize(cameraPosition - vWP);
  float ndv0 = max(dot(N0, V), 0.0);

  // Detect Earth ocean (blue-dominant, excluding bright polar snow/ice).
  float h = luma(col);
  float isEarth = step(1.5, uSurfaceMode) * step(uSurfaceMode, 2.5);
  float ocean = isEarth * smoothstep(0.015, 0.12, col.b - max(col.r, col.g) * 0.78) * (1.0 - smoothstep(0.55, 0.82, h));

  // Attenuate bump near grazing angles so silhouettes remain razor clean.
  float bumpFade = smoothstep(0.05, 0.32, ndv0);
  vec3 N = perturbNormalSmooth(N0, vWP, vUv, uBump * bumpFade, ocean);

  float sunDist = length(vWP);
  float sunAngR = atan(5.0, max(sunDist, 5.1));
  float ndl0 = dot(N0, L);
  float ndl = dot(N, L);

  // Terminator width scales gently with solar angular diameter + atmospheric refraction.
  float termWidth = mix(0.08, 0.26, clamp(uAtmStrength, 0.0, 1.0)) + sunAngR * 0.35;
  float shadowMask = smoothstep(-termWidth * 0.45, termWidth, ndl0);

  // External shadows: Saturn rings -> Saturn; Earth's Moon -> Earth.
  float extShadow = 1.0;
  if (uRingOuter > 0.0) {
    extShadow *= saturnRingShadow(vWP, L, vPlanetCenter, vRingNormal, uRingInner, uRingOuter);
  }
  if (uMoonRadius > 0.0) {
    extShadow *= sphereEclipseShadow(vWP, L, uMoonWorldPos, uMoonRadius, sunAngR);
  }

  // Earth cloud shadow approximation (offset cloud sample slightly toward Sun).
  float cloudOcc = 0.0;
  if (isEarth > 0.5 && uCloudShadowAmt > 0.0 && shadowMask > 0.01) {
    vec3 rightAxis = normalize(cross(vec3(0.0, 1.0, 0.0), N0) + vec3(1e-5, 0.0, 0.0));
    float shiftU = dot(L, rightAxis) * 0.0045;
    float shiftV = L.y * 0.0045;
    vec2 cloudUv = vec2(fract(vUv.x - uCloudRotDelta / (2.0 * PI) + shiftU), clamp(vUv.y + shiftV, 0.01, 0.99));
    cloudOcc = texture2D(uCloudMap, cloudUv).r * uCloudShadowAmt;
  }
  float directShadow = shadowMask * extShadow * (1.0 - cloudOcc * 0.35);

  // Per-planet diffuse BRDF response.
  float diffuse = 0.0;
  if (uSurfaceMode < 0.5) {
    // Mercury / Moon: rough regolith Oren-Nayar
    diffuse = orenNayar(N, L, V, 0.55) * 1.15;
  } else if (uSurfaceMode < 1.5) {
    // Venus: dense cloudy atmosphere wrap + soft limb darkening
    float wrap = max(0.0, (ndl0 + 0.16) / 1.16);
    diffuse = pow(wrap, 0.82) * (0.72 + 0.28 * pow(ndv0, 0.25)) * 1.12;
  } else if (uSurfaceMode < 2.5) {
    // Earth: crisp diffuse on land, slightly deeper albedo absorption on ocean
    float lambert = max(ndl, 0.0);
    diffuse = mix(lambert * 1.12, lambert * 0.96, ocean);
  } else if (uSurfaceMode < 3.5) {
    // Mars: dusty Oren-Nayar
    diffuse = orenNayar(N, L, V, 0.38) * 1.14;
  } else if (uSurfaceMode < 4.5) {
    // Gas giants (Jupiter / Saturn): Minnaert gaseous limb darkening
    float gLit = max(ndl0, 0.0);
    diffuse = pow(gLit, 0.85) * pow(max(ndv0, 0.05), 0.18) * 1.18;
  } else {
    // Ice giants (Uranus / Neptune): deep methane atmosphere scattering
    float iLit = max(ndl0, 0.0);
    diffuse = pow(iLit, 0.82) * pow(max(ndv0, 0.05), 0.15) * 1.15;
  }

  vec3 litColor = col * (uAmbient + diffuse * extShadow * (1.0 - cloudOcc * 0.35) * smoothstep(-0.08, 0.08, ndl0));

  // Ocean specular reflection (Cook-Torrance / GGX-inspired glint + Schlick Fresnel).
  if (ocean > 0.01 && uSpec > 0.0) {
    vec3 H = normalize(L + V);
    float ndh = max(dot(N, H), 0.0);
    float fresnel = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
    float gloss = mix(56.0, 140.0, 1.0 - fresnel * 0.5);
    float spec = pow(ndh, gloss) * (0.35 + 1.35 * fresnel) * uSpec * ocean * directShadow * smoothstep(0.0, 0.25, ndl);
    litColor += vec3(1.0, 0.96, 0.88) * spec;
  }

  // Atmospheric surface Rayleigh rim & warm twilight terminator scattering.
  if (uAtmStrength > 0.01) {
    float fresnelRim = pow(1.0 - ndv0, 3.2);
    float dayTerm = smoothstep(-0.22, 0.35, ndl0);
    float twilight = exp(-pow((ndl0 + 0.02) * 7.5, 2.0));
    vec3 sunsetTint = mix(uAtmColor, vec3(1.0, 0.42, 0.14), isEarth > 0.5 ? 0.72 : 0.45);
    litColor += uAtmColor * fresnelRim * dayTerm * uAtmStrength * 0.42 * extShadow;
    litColor += sunsetTint * twilight * (0.04 + 0.12 * fresnelRim) * uAtmStrength * extShadow;
  }

  // Night city lights on Earth: visible only on true dark side, softly dimmed under clouds.
  if (uNightAmt > 0.0) {
    float nightMask = 1.0 - smoothstep(-0.14, 0.10, ndl0);
    vec3 nightGlow = texture2D(uNight, vUv).rgb * nightMask * uNightAmt;
    nightGlow *= (1.0 - cloudOcc * 0.55);
    litColor += nightGlow * 1.25;
  }

  gl_FragColor = vec4(litColor, 1.0);
  #include <colorspace_fragment>
}`;

export const SUPERIOR_CLOUD_FRAGMENT = /* glsl */ `
uniform sampler2D uMap;
uniform float uAmbient;
uniform float uLuma;

varying vec2 vUv;
varying vec3 vWN;
varying vec3 vWP;

void main() {
  vec4 t = texture2D(uMap, vUv);
  float a = mix(t.a, t.r, uLuma);
  if (a < 0.02) discard;

  vec3 N = normalize(vWN);
  vec3 L = normalize(-vWP);
  vec3 V = normalize(cameraPosition - vWP);
  float ndl = dot(N, L);
  float ndv = max(dot(N, V), 0.0);

  float day = smoothstep(-0.12, 0.35, ndl);
  float twilight = exp(-pow((ndl + 0.02) * 8.0, 2.0));
  // Subtle forward-scattering silver lining near backlit limb.
  float forward = pow(max(dot(-L, V), 0.0), 4.0) * pow(1.0 - ndv, 2.0) * smoothstep(-0.25, 0.2, ndl);

  vec3 cloudCol = vec3(0.98, 0.99, 1.0) * (uAmbient + day * 1.06);
  cloudCol = mix(cloudCol, vec3(1.0, 0.55, 0.32) * (0.3 + 0.5 * a), twilight * 0.55);
  cloudCol += vec3(1.0, 0.94, 0.85) * forward * 0.55;

  gl_FragColor = vec4(cloudCol, clamp(a * 0.86, 0.0, 0.92));
  #include <colorspace_fragment>
}`;
