import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { PLANETS } from "@/data/planets";
import { SUN_VISUAL_RADIUS, visualOrbitRadius, visualRadius } from "@/lib/rendering/scale";
import { orbitAngle, orbitPosition } from "@/lib/simulation/clock";
import { CinematicAudioManager, SOUNDTRACK_META } from "@/lib/cinematic/audio";
import { evaluateCinematic2Camera } from "@/lib/cinematic2/camera";
import {
  CINEMATIC2_ACTS,
  CINEMATIC2_CUES,
  CINEMATIC2_DURATION_SEC,
  CINEMATIC2_SOUNDTRACK_META,
  CINEMATIC2_SOUNDTRACK_URL,
  formatCinematic2Timecode,
  getActAtTime,
  getCinematic2CueAtTime,
} from "@/lib/cinematic2/timeline";

describe("ASTROVA CINEMATIC II — 175s timeline & soundtrack", () => {
  it("spans 175 seconds across all 7 contiguous acts aligned with Infinite Space", () => {
    expect(CINEMATIC2_SOUNDTRACK_URL).toBe("/audio/infinite-space.mp3");
    expect(CINEMATIC2_SOUNDTRACK_META.encodedDurationSec).toBeCloseTo(175.229, 2);
    expect(CINEMATIC2_DURATION_SEC).toBe(175);

    expect(CINEMATIC2_ACTS).toHaveLength(7);
    expect(CINEMATIC2_ACTS[0].startSec).toBe(0);
    expect(CINEMATIC2_ACTS[CINEMATIC2_ACTS.length - 1].endSec).toBe(175);

    for (let i = 0; i < CINEMATIC2_ACTS.length; i++) {
      const a = CINEMATIC2_ACTS[i];
      expect(a.index).toBe(i);
      expect(a.endSec).toBeGreaterThan(a.startSec);
      if (i > 0) expect(a.startSec).toBe(CINEMATIC2_ACTS[i - 1].endSec);
    }

    for (const cue of CINEMATIC2_CUES) {
      expect(cue.startSec).toBeGreaterThanOrEqual(0);
      expect(cue.endSec).toBeLessThanOrEqual(175);
      expect(cue.endSec).toBeGreaterThan(cue.startSec);
    }

    expect(getActAtTime(0).id).toBe("before-everything");
    expect(getActAtTime(20).id).toBe("birth-of-universe");
    expect(getActAtTime(45).id).toBe("the-first-light");
    expect(getActAtTime(70).id).toBe("the-galactic-era");
    expect(getActAtTime(95).id).toBe("forge-of-stars");
    expect(getActAtTime(120).id).toBe("architecture-of-worlds");
    expect(getActAtTime(155).id).toBe("we-are-the-universe");
    expect(getActAtTime(175).id).toBe("we-are-the-universe");
    expect(getCinematic2CueAtTime(25)?.id).toBe("c2-act2");
    expect(formatCinematic2Timecode(0)).toBe("00:00");
    expect(formatCinematic2Timecode(175)).toBe("02:55");
  });

  it("keeps CinematicAudioManager isolated per film instance", () => {
    const a1 = new CinematicAudioManager();
    const a2 = new CinematicAudioManager({
      url: CINEMATIC2_SOUNDTRACK_URL,
      encodedDurationSec: CINEMATIC2_SOUNDTRACK_META.encodedDurationSec,
      fadeInSec: CINEMATIC2_SOUNDTRACK_META.fadeInSec,
      fadeStartSec: CINEMATIC2_SOUNDTRACK_META.fadeStartSec,
    });
    expect(a1.getTrackDuration()).toBeCloseTo(SOUNDTRACK_META.encodedDurationSec, 2);
    expect(a2.getTrackDuration()).toBeCloseTo(CINEMATIC2_SOUNDTRACK_META.encodedDurationSec, 2);
    a1.dispose();
    a2.dispose();
  });
});

describe("ASTROVA CINEMATIC II — blockbuster camera choreography", () => {
  it("produces continuous, finite, collision-safe camera trajectories across 0..175s", () => {
    const step = 0.25;
    let prev = evaluateCinematic2Camera(0, 0);
    expect(prev.fadeBlack).toBeCloseTo(1, 3);

    let maxStep = 0;
    for (let t = step; t <= CINEMATIC2_DURATION_SEC; t += step) {
      const simHours = Math.max(0, t - 134) * 1.1;
      const cur = evaluateCinematic2Camera(t, simHours);

      expect(Number.isFinite(cur.position.x)).toBe(true);
      expect(Number.isFinite(cur.position.y)).toBe(true);
      expect(Number.isFinite(cur.position.z)).toBe(true);
      expect(Number.isFinite(cur.fov)).toBe(true);

      const move = cur.position.distanceTo(prev.position);
      maxStep = Math.max(maxStep, move);
      expect(move).toBeLessThan(32);

      if (t >= 134) {
        expect(cur.position.length()).toBeGreaterThanOrEqual(SUN_VISUAL_RADIUS * 1.64);
        const bodyVec = new THREE.Vector3();
        for (const p of PLANETS) {
          const [bx, by, bz] = orbitPosition(orbitAngle(simHours, p), visualOrbitRadius(p));
          bodyVec.set(bx, by, bz);
          const r = visualRadius(p);
          const minClear = p.rings ? r * Math.max(1.74, p.rings.outerRatio * 1.1) : r * 1.54;
          expect(cur.position.distanceTo(bodyVec)).toBeGreaterThanOrEqual(minClear);
        }
      }

      prev = cur;
    }

    expect(maxStep).toBeGreaterThan(0);
    expect(prev.fadeBlack).toBeCloseTo(1, 3);
  });
});
