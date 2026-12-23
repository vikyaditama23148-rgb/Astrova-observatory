import * as THREE from "three";
import { PLANETS, PLANET_BY_ID } from "@/data/planets";
import { SUN_VISUAL_RADIUS, visualOrbitRadius, visualRadius } from "@/lib/rendering/scale";
import { orbitAngle, orbitPosition } from "@/lib/simulation/clock";
import type { PlanetId } from "@/types/planet";
import { CINEMATIC2_ACTS, CINEMATIC2_DURATION_SEC, clampCinematic2Time } from "./timeline";

export interface Cinematic2CameraPose {
  position: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
  exposure: number;
  fadeBlack: number;
  /** Chromatic/shockwave pulse factor [0..1] during supernova & cosmic expansion peaks. */
  impactPulse: number;
}

const _p = new THREE.Vector3();
const _L = new THREE.Vector3();
const _T = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _posA = new THREE.Vector3();
const _tgtA = new THREE.Vector3();
const _posB = new THREE.Vector3();
const _tgtB = new THREE.Vector3();
const _bodyPos = new THREE.Vector3();
const _delta = new THREE.Vector3();
const _q0 = new THREE.Vector3();
const _q1 = new THREE.Vector3();
const _q2 = new THREE.Vector3();

function smootherstep(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function easeOutExpo(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

function easeInQuad(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return t * t;
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function quadBezierVec(out: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, t: number): void {
  const it = 1 - t;
  out.set(
    it * it * a.x + 2 * it * t * b.x + t * t * c.x,
    it * it * a.y + 2 * it * t * b.y + t * t * c.y,
    it * it * a.z + 2 * it * t * b.z + t * t * c.z,
  );
}

function getPlanetPos(id: PlanetId, simHours: number, out: THREE.Vector3): THREE.Vector3 {
  const data = PLANET_BY_ID[id];
  const [x, y, z] = orbitPosition(orbitAngle(simHours, data), visualOrbitRadius(data));
  return out.set(x, y, z);
}

function computePlanetFrame(planetPos: THREE.Vector3): { L: THREE.Vector3; T: THREE.Vector3 } {
  _L.copy(planetPos).multiplyScalar(-1);
  if (_L.lengthSq() < 1e-6) _L.set(0, 0, 1);
  _L.normalize();
  _T.crossVectors(_up, _L);
  if (_T.lengthSq() < 1e-6) _T.set(1, 0, 0);
  _T.normalize();
  return { L: _L, T: _T };
}

function evaluateActRaw(
  actIndex: number,
  elapsedSec: number,
  simHours: number,
  outPos: THREE.Vector3,
  outTarget: THREE.Vector3,
): { fov: number; exposure: number; impactPulse: number } {
  const act = CINEMATIC2_ACTS[actIndex];
  const dur = Math.max(0.001, act.endSec - act.startSec);
  const u = (elapsedSec - act.startSec) / dur;
  const uc = Math.max(0, Math.min(1, u));

  switch (act.id) {
    case "before-everything": {
      // ACT 01 (00..20s): Extreme Push-In with subtle acceleration toward the primordial light seed.
      const push = 0.7 * smootherstep(uc) + 0.3 * easeInQuad(uc);
      const dist = lerpNum(240, 18, push);
      const angle = lerpNum(0.32, 0.04, push);
      outPos.set(Math.sin(angle) * dist, lerpNum(18, 2.5, push), Math.cos(angle) * dist);
      outTarget.set(lerpNum(8, 0, push), lerpNum(4, 0, push), 0);
      return {
        fov: lerpNum(42, 50, push),
        exposure: lerpNum(0.75, 1.15, smootherstep(Math.max(0, (uc - 0.55) / 0.45))),
        impactPulse: 0,
      };
    }

    case "birth-of-universe": {
      // ACT 02 (20..45s): Monumental Pullback + Accelerated Spatial Expansion.
      const pull = easeOutExpo(uc);
      const dist = lerpNum(18, 175, pull);
      const angle = lerpNum(0.04, -0.55, smootherstep(uc));
      const elev = lerpNum(2.5, 58, smootherstep(uc));
      outPos.set(Math.sin(angle) * dist, elev, Math.cos(angle) * dist);
      outTarget.set(0, lerpNum(0, -6, uc), 0);
      return {
        fov: lerpNum(50, 56, smootherstep(uc)),
        exposure: lerpNum(1.22, 1.02, smootherstep(uc)),
        impactPulse: Math.max(0, 1 - uc * 2.4) * 0.65,
      };
    }

    case "the-first-light": {
      // ACT 03 (45..70s): Accelerated Fly-Through across luminous gas pillars, banking into Orbital Tracking of first stars.
      const s = smootherstep(uc);
      if (uc < 0.52) {
        const f = smootherstep(uc / 0.52);
        _q0.set(-90, 44, 145);
        _q1.set(-28, 16, 62);
        _q2.set(22, 9, 28);
        quadBezierVec(outPos, _q0, _q1, _q2, f);
        _q0.set(0, -4, 0);
        _q1.set(6, 3, -4);
        _q2.set(0, 4, 0);
        quadBezierVec(outTarget, _q0, _q1, _q2, f);
      } else {
        const o = (uc - 0.52) / 0.48;
        const theta = lerpNum(0.66, 2.15, smootherstep(o));
        const rad = lerpNum(35, 25, smootherstep(o));
        outPos.set(Math.sin(theta) * rad, lerpNum(9, 14, o), Math.cos(theta) * rad);
        outTarget.set(0, 4, 0);
      }
      return {
        fov: lerpNum(52, 43, s),
        exposure: lerpNum(1.02, 1.12, Math.sin(uc * Math.PI)),
        impactPulse: 0,
      };
    }

    case "the-galactic-era": {
      // ACT 04 (70..95s): High-Speed Spiral Galaxy Fly-Through -> Extreme Wide-Angle Hero Composition.
      const s = smootherstep(uc);
      const sweep = lerpNum(-0.85, 1.45, s);
      const dist = uc < 0.55
        ? lerpNum(28, 68, smootherstep(uc / 0.55))
        : lerpNum(68, 152, smootherstep((uc - 0.55) / 0.45));
      const height = lerpNum(14, 72, s);
      outPos.set(Math.sin(sweep) * dist, height, Math.cos(sweep) * dist);
      outTarget.set(lerpNum(0, -4, s), 0, lerpNum(0, -6, s));
      return {
        fov: lerpNum(44, 58, s),
        exposure: 1.06,
        impactPulse: 0,
      };
    }

    case "forge-of-stars": {
      // ACT 05 (95..120s): Dramatic Approach -> Close Orbit -> Crash Zoom & Shockwave Whip at Supernova (112-120s).
      if (uc < 0.68) {
        const a = smootherstep(uc / 0.68);
        const angle = lerpNum(1.45, 3.25, a);
        const dist = lerpNum(95, 15.5, a);
        outPos.set(Math.sin(angle) * dist, lerpNum(38, 4.5, a), Math.cos(angle) * dist);
        outTarget.set(0, 0, 0);
        return {
          fov: lerpNum(52, 38, a),
          exposure: lerpNum(1.04, 1.18, a),
          impactPulse: 0,
        };
      }
      // Supernova shockwave crash zoom & pullback whip (112..120s)
      const b = (uc - 0.68) / 0.32;
      const shock = easeOutExpo(b);
      const angle = lerpNum(3.25, 4.05, smootherstep(b));
      const dist = lerpNum(15.5, 62, shock);
      outPos.set(Math.sin(angle) * dist, lerpNum(4.5, 22, shock), Math.cos(angle) * dist);
      outTarget.set(0, 0, 0);
      return {
        fov: lerpNum(38, 54, shock),
        exposure: lerpNum(1.36, 1.06, smootherstep(b)),
        impactPulse: Math.sin(Math.min(1, b * 1.4) * Math.PI),
      };
    }

    case "architecture-of-worlds": {
      // ACT 06 (120..155s): Spiral Dive into protoplanetary disk (120-137s) -> Fast Planetary Flyby to Earth (137-155s).
      if (uc < 0.5) {
        const d = smootherstep(uc / 0.5);
        const angle = lerpNum(4.05, 5.95, d);
        const dist = lerpNum(62, 24, d);
        outPos.set(Math.sin(angle) * dist, lerpNum(24, 5.5, d), Math.cos(angle) * dist);
        outTarget.set(lerpNum(0, 6, d), 0, lerpNum(0, -4, d));
        return { fov: lerpNum(50, 42, d), exposure: 1.04, impactPulse: 0 };
      }

      // 137.5..155s: Sweep past outer/inner worlds smoothly toward Earth
      const f = smootherstep((uc - 0.5) / 0.5);
      getPlanetPos("jupiter", simHours, _q0);
      getPlanetPos("earth", simHours, _q2);
      const { L, T } = computePlanetFrame(_q2);
      const earthR = visualRadius(PLANET_BY_ID.earth);
      const earthEntryX = _q2.x + (L.x * 0.48 + T.x * 0.88) * earthR * 3.1;
      const earthEntryY = _q2.y + earthR * 0.95;
      const earthEntryZ = _q2.z + (L.z * 0.48 + T.z * 0.88) * earthR * 3.1;

      _q1.set(_q0.x * 0.55 + 14, 14, _q0.z * 0.55 + 18);
      quadBezierVec(outPos, _posA.set(-22, 6, 12), _q1, _posB.set(earthEntryX, earthEntryY, earthEntryZ), f);
      quadBezierVec(outTarget, _tgtA.set(4, 0, -2), _q0.clone().multiplyScalar(0.35), _q2, f);
      return { fov: lerpNum(42, 40, f), exposure: 1.06, impactPulse: 0 };
    }

    case "we-are-the-universe": {
      // ACT 07 (155..175s): Hero Shot on blue Earth -> Monumental Pullback showing Earth as a small speck in the cosmos.
      getPlanetPos("earth", simHours, _p);
      const r = visualRadius(PLANET_BY_ID.earth);
      const { L, T } = computePlanetFrame(_p);

      const startDist = r * 3.1;
      const endDist = 185;
      const pullback = uc < 0.28 ? 0 : easeInQuad((uc - 0.28) / 0.72);
      const dist = lerpNum(startDist, endDist, pullback);

      const theta = lerpNum(0.5, -0.35, smootherstep(uc));
      const dirX = L.x * Math.sin(theta) + T.x * Math.cos(theta);
      const dirZ = L.z * Math.sin(theta) + T.z * Math.cos(theta);
      const elev = lerpNum(0.3, 0.42, smootherstep(uc));

      outPos.set(_p.x + dirX * dist, _p.y + elev * dist, _p.z + dirZ * dist);
      // Gradually shift target from Earth center toward wider system horizon during final pullback
      const drift = smootherstep(Math.max(0, (uc - 0.45) / 0.55));
      outTarget.set(
        lerpNum(_p.x, _p.x * 0.2, drift),
        lerpNum(_p.y, 6, drift),
        lerpNum(_p.z, _p.z * 0.2, drift),
      );
      return {
        fov: lerpNum(40, 48, smootherstep(uc)),
        exposure: lerpNum(1.06, 0.72, smootherstep(Math.max(0, (uc - 0.78) / 0.22))),
        impactPulse: 0,
      };
    }
  }
}

function enforceClearance2(pos: THREE.Vector3, elapsedSec: number, simHours: number): void {
  // Solar System bodies are only visible during Acts 06-07 (t >= 134s)
  if (elapsedSec < 134) {
    const centerDist = pos.length();
    const minOrigin = elapsedSec < 25 ? 8 : 11;
    if (centerDist < minOrigin) {
      if (centerDist < 1e-4) pos.set(0, minOrigin, 0);
      else pos.multiplyScalar(minOrigin / centerDist);
    }
    return;
  }

  const sunMin = SUN_VISUAL_RADIUS * 1.65;
  const sunDist = pos.length();
  if (sunDist < sunMin) {
    if (sunDist < 1e-4) pos.set(0, sunMin, 0);
    else pos.multiplyScalar(sunMin / sunDist);
    if (Math.abs(pos.y) < 1.2) pos.y += 1.5;
  }

  for (let i = 0; i < PLANETS.length; i++) {
    const p = PLANETS[i];
    getPlanetPos(p.id, simHours, _bodyPos);
    const r = visualRadius(p);
    const minBodyDist = p.rings ? r * Math.max(1.75, p.rings.outerRatio * 1.12) : r * 1.55;
    _delta.subVectors(pos, _bodyPos);
    const d = _delta.length();
    if (d < minBodyDist) {
      if (d < 1e-4) _delta.set(0, 1, 0);
      else _delta.divideScalar(d);
      pos.copy(_bodyPos).addScaledVector(_delta, minBodyDist);
    }
  }
}

function findActIndex(t: number): number {
  for (let i = 0; i < CINEMATIC2_ACTS.length; i++) {
    if (t < CINEMATIC2_ACTS[i].endSec || i === CINEMATIC2_ACTS.length - 1) return i;
  }
  return CINEMATIC2_ACTS.length - 1;
}

const TRANSITION_HALF_SEC = 1.1;

/**
 * Evaluates a continuous, blockbuster-choreographed camera pose for ASTROVA CINEMATIC II (0..175s).
 */
export function evaluateCinematic2Camera(
  elapsedSec: number,
  simHours: number,
  out?: Cinematic2CameraPose,
): Cinematic2CameraPose {
  const t = clampCinematic2Time(elapsedSec);
  const res: Cinematic2CameraPose = out ?? {
    position: new THREE.Vector3(),
    target: new THREE.Vector3(),
    fov: 45,
    exposure: 1.0,
    fadeBlack: 0,
    impactPulse: 0,
  };

  const idx = findActIndex(t);
  const act = CINEMATIC2_ACTS[idx];
  const primary = evaluateActRaw(idx, t, simHours, res.position, res.target);
  res.fov = primary.fov;
  res.exposure = primary.exposure;
  res.impactPulse = primary.impactPulse;

  if (idx > 0 && t - act.startSec < TRANSITION_HALF_SEC) {
    const alpha = smootherstep(0.5 + (t - act.startSec) / (2 * TRANSITION_HALF_SEC));
    const prev = evaluateActRaw(idx - 1, t, simHours, _posA, _tgtA);
    res.position.lerpVectors(_posA, res.position, alpha);
    res.target.lerpVectors(_tgtA, res.target, alpha);
    res.fov = lerpNum(prev.fov, primary.fov, alpha);
    res.exposure = lerpNum(prev.exposure, primary.exposure, alpha);
    res.impactPulse = lerpNum(prev.impactPulse, primary.impactPulse, alpha);
  } else if (idx < CINEMATIC2_ACTS.length - 1 && act.endSec - t < TRANSITION_HALF_SEC) {
    const alpha = smootherstep(0.5 - (act.endSec - t) / (2 * TRANSITION_HALF_SEC));
    const next = evaluateActRaw(idx + 1, t, simHours, _posB, _tgtB);
    res.position.lerpVectors(res.position, _posB, alpha);
    res.target.lerpVectors(res.target, _tgtB, alpha);
    res.fov = lerpNum(primary.fov, next.fov, alpha);
    res.exposure = lerpNum(primary.exposure, next.exposure, alpha);
    res.impactPulse = lerpNum(primary.impactPulse, next.impactPulse, alpha);
  }

  enforceClearance2(res.position, t, simHours);

  let fade = 0;
  if (t < 2.8) fade = 1 - smootherstep(t / 2.8);
  else if (t > CINEMATIC2_DURATION_SEC - 3.2) fade = smootherstep((t - (CINEMATIC2_DURATION_SEC - 3.2)) / 3.2);
  res.fadeBlack = fade;

  return res;
}
