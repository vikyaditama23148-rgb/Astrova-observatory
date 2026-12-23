import * as THREE from "three";
import { PLANETS, PLANET_BY_ID } from "@/data/planets";
import { SUN_VISUAL_RADIUS, visualOrbitRadius, visualRadius } from "@/lib/rendering/scale";
import { orbitAngle, orbitPosition } from "@/lib/simulation/clock";
import type { PlanetId } from "@/types/planet";
import { CINEMATIC_DURATION_SEC, CINEMATIC_SHOTS, clampCinematicTime, type CinematicShotDef } from "./timeline";

export interface CinematicCameraPose {
  position: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
  exposure: number;
  /** 0 = fully visible, 1 = black veil (used for smooth opening & closing fade). */
  fadeBlack: number;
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

/** Sun-anchored orbital basis at planet position P: L points toward Sun, T along orbital motion. */
function computePlanetFrame(planetPos: THREE.Vector3): { L: THREE.Vector3; T: THREE.Vector3 } {
  _L.copy(planetPos).multiplyScalar(-1);
  if (_L.lengthSq() < 1e-6) _L.set(0, 0, 1);
  _L.normalize();
  _T.crossVectors(_up, _L);
  if (_T.lengthSq() < 1e-6) _T.set(1, 0, 0);
  _T.normalize();
  return { L: _L, T: _T };
}

function evaluateShotRaw(
  shot: CinematicShotDef,
  elapsedSec: number,
  simHours: number,
  outPos: THREE.Vector3,
  outTarget: THREE.Vector3,
): { fov: number; exposure: number } {
  const dur = Math.max(0.001, shot.endSec - shot.startSec);
  const u = (elapsedSec - shot.startSec) / dur;
  const uClamped = Math.max(0, Math.min(1, u));

  switch (shot.target) {
    case "deep-space": {
      // Scene 01 Grand Opening (00..40s):
      // 00-08s Into the Darkness -> 08-18s Cosmic Awakening -> 18-25s ASTROVA Identity -> 25-40s Journey to the Sun
      const R = SUN_VISUAL_RADIUS;
      const sunEntryAngle = -0.15;
      const sunEntryDist = R * 6.4;
      const sunEntryX = Math.sin(sunEntryAngle) * sunEntryDist;
      const sunEntryY = R * 1.4;
      const sunEntryZ = Math.cos(sunEntryAngle) * sunEntryDist;

      if (elapsedSec < 25) {
        // Phase 1-3 (0..25s): Glide gently through deep outer cosmic space looking out into the emerging stars & nebula.
        const g = smootherstep(Math.max(0, Math.min(1, elapsedSec / 25)));
        _q0.set(78, 34, 152);
        _q1.set(62, 27, 118);
        _q2.set(42, 18, 86);
        quadBezierVec(outPos, _q0, _q1, _q2, g);

        _q0.set(96, 40, 188);
        _q1.set(74, 30, 134);
        _q2.set(28, 12, 46);
        quadBezierVec(outTarget, _q0, _q1, _q2, g);

        return {
          fov: lerpNum(49, 45, g),
          exposure: lerpNum(0.82, 1.02, smootherstep(Math.min(1, elapsedSec / 18))),
        };
      }

      // Phase 4 (25..40s): Journey to the Sun — sweep naturally from cosmic nebula into the Sun's corona.
      const j = smootherstep(Math.max(0, Math.min(1, (elapsedSec - 25) / 15)));
      _q0.set(42, 18, 86);
      _q1.set(16, 13, 56);
      _q2.set(sunEntryX, sunEntryY, sunEntryZ);
      quadBezierVec(outPos, _q0, _q1, _q2, j);

      _q0.set(28, 12, 46);
      _q1.set(8, 4, 14);
      _q2.set(Math.sin(sunEntryAngle + 0.2) * R * 0.18, 0, Math.cos(sunEntryAngle + 0.2) * R * 0.18);
      quadBezierVec(outTarget, _q0, _q1, _q2, j);

      return {
        fov: lerpNum(45, 44, j),
        exposure: lerpNum(1.02, 0.98, j),
      };
    }

    case "sun": {
      // Scene 02 (40..56s): orbital approach -> close-up of granulation & flares -> pullback bridge toward Earth.
      const R = SUN_VISUAL_RADIUS;
      const angle = lerpNum(-0.15, 1.25, u);
      let radius: number;
      if (uClamped < 0.35) {
        radius = lerpNum(R * 6.4, R * 2.25, smootherstep(uClamped / 0.35));
      } else if (uClamped < 0.72) {
        radius = lerpNum(R * 2.25, R * 2.08, smootherstep((uClamped - 0.35) / 0.37));
      } else {
        radius = lerpNum(R * 2.08, R * 3.45, smootherstep((uClamped - 0.72) / 0.28));
      }
      const elev = lerpNum(R * 1.4, R * 0.45, Math.sin(uClamped * Math.PI));
      outPos.set(Math.sin(angle) * radius, elev, Math.cos(angle) * radius);
      outTarget.set(Math.sin(angle + 0.2) * R * 0.18, 0, Math.cos(angle + 0.2) * R * 0.18);
      return { fov: lerpNum(44, 41, Math.sin(uClamped * Math.PI)), exposure: 0.98 };
    }

    case "earth": {
      // Scene 03 (56..74s): distant view -> approach -> orbital sweep across day/night terminator -> wide departure.
      getPlanetPos("earth", simHours, _p);
      const r = visualRadius(PLANET_BY_ID.earth);
      const { L, T } = computePlanetFrame(_p);

      let dist: number;
      if (uClamped < 0.25) {
        dist = lerpNum(r * 8.2, r * 3.2, smootherstep(uClamped / 0.25));
      } else if (uClamped < 0.78) {
        dist = lerpNum(r * 3.2, r * 2.55, smootherstep((uClamped - 0.25) / 0.53));
      } else {
        dist = lerpNum(r * 2.55, r * 5.6, smootherstep((uClamped - 0.78) / 0.22));
      }

      const theta = lerpNum(0.55, -0.52, u);
      const dirX = L.x * Math.sin(theta) + T.x * Math.cos(theta);
      const dirZ = L.z * Math.sin(theta) + T.z * Math.cos(theta);
      const yOff = lerpNum(0.32, 0.14, uClamped);

      outPos.set(_p.x + dirX * dist, _p.y + yOff * dist, _p.z + dirZ * dist);
      outTarget.copy(_p).addScaledVector(T, r * 0.12 * (1 - uClamped));
      return { fov: 40, exposure: 1.06 };
    }

    case "mercury":
    case "venus":
    case "mars": {
      getPlanetPos(shot.target, simHours, _p);
      const r = visualRadius(PLANET_BY_ID[shot.target]);
      const { L, T } = computePlanetFrame(_p);
      const isVenus = shot.target === "venus";
      const minD = isVenus ? r * 2.75 : r * 2.55;
      const maxD = r * 4.0;
      const dist = lerpNum(maxD, minD, Math.sin(uClamped * Math.PI));
      const theta = lerpNum(0.82, 0.08, u);
      const dirX = L.x * Math.sin(theta) + T.x * Math.cos(theta);
      const dirZ = L.z * Math.sin(theta) + T.z * Math.cos(theta);
      outPos.set(_p.x + dirX * dist, _p.y + r * (0.55 - 0.2 * uClamped), _p.z + dirZ * dist);
      outTarget.copy(_p);
      return { fov: 39, exposure: isVenus ? 1.0 : 1.06 };
    }

    case "jupiter": {
      getPlanetPos("jupiter", simHours, _p);
      const r = visualRadius(PLANET_BY_ID.jupiter);
      const { L, T } = computePlanetFrame(_p);
      const dist = lerpNum(r * 4.1, r * 2.7, Math.sin(uClamped * Math.PI * 0.9));
      const theta = lerpNum(0.75, 0.18, u);
      outPos.set(
        _p.x + (L.x * Math.sin(theta) + T.x * Math.cos(theta)) * dist,
        _p.y + r * 0.35,
        _p.z + (L.z * Math.sin(theta) + T.z * Math.cos(theta)) * dist,
      );
      outTarget.copy(_p);
      return { fov: 40, exposure: 1.04 };
    }

    case "saturn": {
      getPlanetPos("saturn", simHours, _p);
      const r = visualRadius(PLANET_BY_ID.saturn);
      const { L, T } = computePlanetFrame(_p);
      const dist = lerpNum(r * 5.1, r * 3.85, Math.sin(uClamped * Math.PI));
      const theta = lerpNum(0.95, -0.22, u);
      const elev = lerpNum(r * 2.0, r * 1.15, uClamped);
      outPos.set(
        _p.x + (L.x * Math.sin(theta) + T.x * Math.cos(theta)) * dist,
        _p.y + elev,
        _p.z + (L.z * Math.sin(theta) + T.z * Math.cos(theta)) * dist,
      );
      outTarget.copy(_p);
      return { fov: 41, exposure: 1.06 };
    }

    case "uranus": {
      getPlanetPos("uranus", simHours, _p);
      const r = visualRadius(PLANET_BY_ID.uranus);
      const { L, T } = computePlanetFrame(_p);
      const dist = lerpNum(r * 4.1, r * 3.0, Math.sin(uClamped * Math.PI));
      const theta = lerpNum(0.65, 0.1, u);
      outPos.set(
        _p.x + (L.x * Math.sin(theta) + T.x * Math.cos(theta)) * dist,
        _p.y + r * 0.85,
        _p.z + (L.z * Math.sin(theta) + T.z * Math.cos(theta)) * dist,
      );
      outTarget.copy(_p);
      return { fov: 40, exposure: 1.08 };
    }

    case "neptune": {
      getPlanetPos("neptune", simHours, _p);
      const r = visualRadius(PLANET_BY_ID.neptune);
      const { L, T } = computePlanetFrame(_p);
      const dist = lerpNum(r * 3.9, r * 2.85, Math.sin(uClamped * Math.PI));
      const theta = lerpNum(0.55, -0.15, u);
      outPos.set(
        _p.x + (L.x * Math.sin(theta) + T.x * Math.cos(theta)) * dist,
        _p.y + r * 0.48,
        _p.z + (L.z * Math.sin(theta) + T.z * Math.cos(theta)) * dist,
      );
      outTarget.copy(_p);
      return { fov: 40, exposure: 1.1 };
    }

    case "wide-system": {
      // Scene 06 (118..131s): pull back smoothly from outer Neptune orbit to a grand wide view of the Solar System.
      const ease = smootherstep(uClamped);
      getPlanetPos("neptune", simHours, _p);
      const r = visualRadius(PLANET_BY_ID.neptune);
      const { L, T } = computePlanetFrame(_p);
      const startPos = _bodyPos.set(
        _p.x + (L.x * -0.15 + T.x * 0.98) * r * 4.2,
        _p.y + r * 1.4,
        _p.z + (L.z * -0.15 + T.z * 0.98) * r * 4.2,
      );
      const endAngle = 0.65;
      const endDist = 165;
      const endPosX = Math.sin(endAngle) * endDist;
      const endPosY = 66;
      const endPosZ = Math.cos(endAngle) * endDist;

      outPos.set(
        lerpNum(startPos.x, endPosX, ease),
        lerpNum(startPos.y, endPosY, ease),
        lerpNum(startPos.z, endPosZ, ease),
      );
      outTarget.set(
        lerpNum(_p.x * 0.35, 0, ease),
        lerpNum(_p.y * 0.35, 0, ease),
        lerpNum(_p.z * 0.35, 0, ease),
      );
      return { fov: lerpNum(40, 46, ease), exposure: 1.04 };
    }

    case "credits": {
      // Scene 07 (131..142s): slow serene deep-space drift over the distant system through final music chord.
      const ease = smootherstep(uClamped);
      const angle = lerpNum(0.65, 0.92, ease);
      const dist = lerpNum(165, 195, ease);
      outPos.set(Math.sin(angle) * dist, lerpNum(66, 80, ease), Math.cos(angle) * dist);
      outTarget.set(lerpNum(0, -16, ease), lerpNum(0, 14, ease), lerpNum(0, -20, ease));
      return { fov: 46, exposure: lerpNum(1.04, 0.68, ease) };
    }
  }
}

/** Prevents the camera from ever clipping through the Sun or any planet/ring sphere during flybys or transitions. */
function enforceClearance(pos: THREE.Vector3, simHours: number): void {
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

function findShotIndex(t: number): number {
  for (let i = 0; i < CINEMATIC_SHOTS.length; i++) {
    if (t < CINEMATIC_SHOTS[i].endSec || i === CINEMATIC_SHOTS.length - 1) return i;
  }
  return CINEMATIC_SHOTS.length - 1;
}

const TRANSITION_HALF_SEC = 0.95;

/**
 * Evaluates a C1-continuous, collision-safe camera pose for any timestamp in [0, 142].
 * Pure function suitable for both real-time R3F playback and Vitest verification.
 */
export function evaluateCinematicCamera(elapsedSec: number, simHours: number, out?: CinematicCameraPose): CinematicCameraPose {
  const t = clampCinematicTime(elapsedSec);
  const res: CinematicCameraPose = out ?? {
    position: new THREE.Vector3(),
    target: new THREE.Vector3(),
    fov: 45,
    exposure: 1.0,
    fadeBlack: 0,
  };

  const idx = findShotIndex(t);
  const shot = CINEMATIC_SHOTS[idx];
  const primary = evaluateShotRaw(shot, t, simHours, res.position, res.target);
  res.fov = primary.fov;
  res.exposure = primary.exposure;

  // Cross-fade into current shot from previous shot during [shot.startSec, shot.startSec + TRANSITION_HALF_SEC].
  if (idx > 0 && t - shot.startSec < TRANSITION_HALF_SEC) {
    const prev = CINEMATIC_SHOTS[idx - 1];
    const alpha = smootherstep(0.5 + (t - shot.startSec) / (2 * TRANSITION_HALF_SEC));
    const prevMetrics = evaluateShotRaw(prev, t, simHours, _posA, _tgtA);
    res.position.lerpVectors(_posA, res.position, alpha);
    res.target.lerpVectors(_tgtA, res.target, alpha);
    res.fov = lerpNum(prevMetrics.fov, primary.fov, alpha);
    res.exposure = lerpNum(prevMetrics.exposure, primary.exposure, alpha);
  } else if (idx < CINEMATIC_SHOTS.length - 1 && shot.endSec - t < TRANSITION_HALF_SEC) {
    // Cross-fade out of current shot toward next shot during [shot.endSec - TRANSITION_HALF_SEC, shot.endSec].
    const next = CINEMATIC_SHOTS[idx + 1];
    const alpha = smootherstep(0.5 - (shot.endSec - t) / (2 * TRANSITION_HALF_SEC));
    const nextMetrics = evaluateShotRaw(next, t, simHours, _posB, _tgtB);
    res.position.lerpVectors(res.position, _posB, alpha);
    res.target.lerpVectors(res.target, _tgtB, alpha);
    res.fov = lerpNum(primary.fov, nextMetrics.fov, alpha);
    res.exposure = lerpNum(primary.exposure, nextMetrics.exposure, alpha);
  }

  enforceClearance(res.position, simHours);

  // Opening fade-in from near-black (0..3.5s) and closing natural fade-out (139.2..142s).
  let fade = 0;
  if (t < 3.5) fade = 1 - smootherstep(t / 3.5);
  else if (t > CINEMATIC_DURATION_SEC - 2.8) fade = smootherstep((t - (CINEMATIC_DURATION_SEC - 2.8)) / 2.8);
  res.fadeBlack = fade;

  return res;
}
