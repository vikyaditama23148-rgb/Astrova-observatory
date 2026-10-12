import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { beginTransition, createTransition, stepCamera, userTookControl } from "@/lib/camera/transition";

/** Minimal DOM stand-in so the REAL OrbitControls can run (and receive wheel events) under node. */
function fakeElement() {
  const listeners: Record<string, ((e: unknown) => void)[]> = {};
  return {
    style: {} as Record<string, string>,
    clientHeight: 800, clientWidth: 1200,
    addEventListener(type: string, fn: (e: unknown) => void) { (listeners[type] ||= []).push(fn); },
    removeEventListener() {},
    getRootNode() { return { addEventListener() {}, removeEventListener() {} }; },
    ownerDocument: { addEventListener() {}, removeEventListener() {} },
    setPointerCapture() {}, releasePointerCapture() {}, hasPointerCapture() { return false; },
    getBoundingClientRect() { return { left: 0, top: 0, width: 1200, height: 800 }; },
    fire(type: string, e: Record<string, unknown>) { (listeners[type] || []).forEach((f) => f({ preventDefault() {}, stopPropagation() {}, ...e })); },
  };
}

const TAU = Math.PI * 2;
const EARTH = { orbit: 15.9, radius: 0.5, days: 365.256, phase: 4.0 };

function simulate(opts: { speedHoursPerSec: number; wheelAt: number | null }) {
  const camera = new THREE.PerspectiveCamera(45, 1.5, 0.05, 2000);
  camera.position.set(0, 62, 108);
  const el = fakeElement();
  const controls = new OrbitControls(camera, el as unknown as HTMLElement);
  controls.enableDamping = true; controls.dampingFactor = 0.08; controls.enablePan = false;
  controls.minDistance = 12; controls.maxDistance = 800; controls.update();
  controls.addEventListener("start", () => userTookControl(t, controls, camera));

  const t = createTransition();
  let hours = 0;
  const body = new THREE.Vector3();
  const place = () => { const a = EARTH.phase + (hours / (EARTH.days * 24)) * TAU; return body.set(Math.cos(a) * EARTH.orbit, 0, -Math.sin(a) * EARTH.orbit); };
  const dir = camera.position.clone().sub(controls.target).normalize();
  const D = EARTH.radius * 6;
  beginTransition(t, controls, { dir, distance: D, minD: EARTH.radius * 1.6, maxD: EARTH.radius * 14 });

  const last = place().clone();
  const follow = new THREE.Vector3();
  const dt = 1 / 60;
  const dists: number[] = [camera.position.distanceTo(place())];
  for (let f = 0; f < 60 * 8; f++) {
    const time = f * dt;
    hours += dt * opts.speedHoursPerSec;
    if (opts.wheelAt !== null && time >= opts.wheelAt && time < opts.wheelAt + 1.2 && f % 3 === 0) {
      el.fire("wheel", { deltaY: -100, deltaMode: 0, clientX: 600, clientY: 400 });
    }
    const focus = place();
    follow.copy(focus).sub(last); last.copy(focus);
    stepCamera(t, controls, camera, focus, follow, dt, false);
    controls.update();
    dists.push(camera.position.distanceTo(focus));
  }
  return { dists, controls, D };
}

describe("camera fly-to with the real OrbitControls", () => {
  it("does not teleport when a planet is selected", () => {
    const { dists } = simulate({ speedHoursPerSec: 10, wheelAt: null });
    const start = dists[0];
    let maxJump = 0;
    for (let i = 1; i < dists.length; i++) maxJump = Math.max(maxJump, Math.abs(dists[i] - dists[i - 1]));
    expect(maxJump).toBeLessThan(start * 0.15); // the old version jumped ~90% of the start distance in one frame
  });

  it("arrives at the preset distance when the user does not touch the controls", () => {
    const { dists, D } = simulate({ speedHoursPerSec: 10, wheelAt: null });
    expect(dists[dists.length - 1]).toBeCloseTo(D, 0);
  });

  it("never pulls the camera back after the user zooms in (no bounce)", () => {
    for (const speed of [0, 1, 100]) {
      const { dists } = simulate({ speedHoursPerSec: speed, wheelAt: 1.0 });
      const afterZoom = dists.slice(Math.round(60 * 2.4));
      let lowest = Infinity, maxRebound = 0;
      for (const d of afterZoom) { lowest = Math.min(lowest, d); maxRebound = Math.max(maxRebound, d - lowest); }
      expect(maxRebound).toBeLessThan(0.05);
    }
  });

  it("keeps the camera locked on a fast-moving planet", () => {
    const { dists, D } = simulate({ speedHoursPerSec: 1000, wheelAt: null });
    expect(dists[dists.length - 1]).toBeCloseTo(D, 0);
  });

  it("applies the planet's zoom limits once the flight is over", () => {
    const { controls } = simulate({ speedHoursPerSec: 10, wheelAt: null });
    expect(controls.minDistance).toBeCloseTo(EARTH.radius * 1.6, 5);
    expect(controls.maxDistance).toBeCloseTo(EARTH.radius * 14, 5);
  });
});