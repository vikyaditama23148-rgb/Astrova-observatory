import * as THREE from "three";

/**
 * Camera fly-to logic, kept free of React so it can be tested against the real OrbitControls.
 *
 * Fixes two real problems found by measuring the previous version:
 *  1. Selecting a planet used to set the planet's min/max zoom limits immediately. OrbitControls clamped the
 *     camera to those limits in the same frame, teleporting it (~100 units) before the fly-to even started.
 *     Limits are now wide while flying and applied only when the flight ends.
 *  2. The fly-to kept pulling the camera back to a preset distance for up to 6 seconds, overriding the user's
 *     zoom ("bouncing"). User input now ends the flight; the camera keeps drifting toward the planet's centre
 *     without changing the zoom distance the user chose.
 * The camera also moves together with the planet at all times, so a fast-moving planet cannot outrun it.
 */

export interface CameraTransition {
  active: boolean;
  centering: boolean;
  dir: THREE.Vector3;
  distance: number;
  elapsed: number;
  minD: number;
  maxD: number;
}

export interface ControlsLike {
  target: THREE.Vector3;
  minDistance: number;
  maxDistance: number;
}

export function createTransition(): CameraTransition {
  return { active: false, centering: false, dir: new THREE.Vector3(0, 0.5, 0.86).normalize(), distance: 125, elapsed: 0, minD: 12, maxD: 800 };
}

const WIDE_MIN = 0.05;
const WIDE_MAX = 900;
const MAX_FLIGHT_SECONDS = 6;
const _desired = new THREE.Vector3();
const _err = new THREE.Vector3();

export function beginTransition(
  t: CameraTransition,
  c: ControlsLike,
  p: { dir: THREE.Vector3; distance: number; minD: number; maxD: number },
): void {
  t.dir.copy(p.dir);
  t.distance = p.distance;
  t.minD = p.minD;
  t.maxD = p.maxD;
  t.elapsed = 0;
  t.active = true;
  t.centering = false;
  c.minDistance = WIDE_MIN; // wide while flying, so OrbitControls cannot snap the camera
  c.maxDistance = WIDE_MAX;
}

export function finishTransition(t: CameraTransition, c: ControlsLike): void {
  t.active = false;
  c.minDistance = t.minD;
  c.maxDistance = t.maxD;
}

/** Call when the user starts dragging, zooming or touching. Ends the flight and keeps their zoom distance. */
export function userTookControl(t: CameraTransition, c: ControlsLike, camera: THREE.Camera): void {
  if (!t.active) return;
  const d = camera.position.distanceTo(c.target);
  t.active = false;
  t.centering = true;
  c.minDistance = Math.min(t.minD, d);
  c.maxDistance = Math.max(t.maxD, d);
}

/**
 * One frame. `focus` is the point to look at (planet position), `follow` is how far that planet moved since the
 * previous frame (null when nothing is followed).
 */
export function stepCamera(
  t: CameraTransition,
  c: ControlsLike,
  camera: THREE.Camera,
  focus: THREE.Vector3,
  follow: THREE.Vector3 | null,
  dt: number,
  reducedMotion: boolean,
): void {
  if (follow) {
    c.target.add(follow);
    camera.position.add(follow);
  }
  const k = reducedMotion ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 3.2);

  if (t.active) {
    t.elapsed += dt;
    c.target.lerp(focus, k);
    _desired.copy(c.target).addScaledVector(t.dir, t.distance);
    camera.position.lerp(_desired, k);
    const arrived = camera.position.distanceTo(_desired) < t.distance * 0.015 && c.target.distanceTo(focus) < 0.05;
    if (arrived || t.elapsed > MAX_FLIGHT_SECONDS) finishTransition(t, c); // safety: never fight the user indefinitely
  } else if (t.centering) {
    _err.copy(focus).sub(c.target);
    if (_err.length() < 0.01) {
      t.centering = false;
    } else {
      _err.multiplyScalar(k); // shift target and camera together: the user's zoom distance is preserved exactly
      c.target.add(_err);
      camera.position.add(_err);
    }
  }
}