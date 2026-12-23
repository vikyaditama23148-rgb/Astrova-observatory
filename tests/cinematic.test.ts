import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { PLANETS } from "@/data/planets";
import { SUN_VISUAL_RADIUS, visualOrbitRadius, visualRadius } from "@/lib/rendering/scale";
import { orbitAngle, orbitPosition } from "@/lib/simulation/clock";
import { SOUNDTRACK_META, SOUNDTRACK_URL } from "@/lib/cinematic/audio";
import { evaluateCinematicCamera } from "@/lib/cinematic/camera";
import { sha256Hex, verifyDownloadKeyword } from "@/lib/cinematic/exportGate";
import {
  CINEMATIC_DURATION_SEC,
  CINEMATIC_SCENES,
  CINEMATIC_SHOTS,
  NARRATION_CUES,
  formatTimecode,
  getActiveCueAtTime,
  getOpeningPhaseAtTime,
  getSceneAtTime,
  getShotAtTime,
} from "@/lib/cinematic/timeline";

describe("Cinematic 142-second soundtrack-synced timeline", () => {
  it("spans 142 seconds (>= full Spacedock 141.662s track) across all 7 scenes in strict order", () => {
    expect(SOUNDTRACK_URL).toBe("/audio/spacedock.mp3");
    expect(SOUNDTRACK_META.encodedDurationSec).toBeCloseTo(141.662, 2);
    expect(CINEMATIC_DURATION_SEC).toBe(142);
    expect(CINEMATIC_DURATION_SEC).toBeGreaterThanOrEqual(SOUNDTRACK_META.encodedDurationSec);

    expect(CINEMATIC_SCENES).toHaveLength(7);
    expect(CINEMATIC_SCENES[0].startSec).toBe(0);
    expect(CINEMATIC_SCENES[CINEMATIC_SCENES.length - 1].endSec).toBe(142);

    for (let i = 0; i < CINEMATIC_SCENES.length; i++) {
      const s = CINEMATIC_SCENES[i];
      expect(s.index).toBe(i);
      expect(s.endSec).toBeGreaterThan(s.startSec);
      if (i > 0) {
        expect(s.startSec).toBe(CINEMATIC_SCENES[i - 1].endSec);
      }
    }
  });

  it("maps the 4 Grand Opening phases (0-40s) and all 12 shots contiguously", () => {
    expect(getOpeningPhaseAtTime(0)).toBe("into-darkness");
    expect(getOpeningPhaseAtTime(8)).toBe("cosmic-awakening");
    expect(getOpeningPhaseAtTime(18)).toBe("astrova-identity");
    expect(getOpeningPhaseAtTime(25)).toBe("journey-to-sun");
    expect(getOpeningPhaseAtTime(40)).toBeNull();

    expect(CINEMATIC_SHOTS[0].startSec).toBe(0);
    expect(CINEMATIC_SHOTS[CINEMATIC_SHOTS.length - 1].endSec).toBe(142);
    for (let i = 1; i < CINEMATIC_SHOTS.length; i++) {
      expect(CINEMATIC_SHOTS[i].startSec).toBe(CINEMATIC_SHOTS[i - 1].endSec);
    }

    for (const cue of NARRATION_CUES) {
      expect(cue.startSec).toBeGreaterThanOrEqual(0);
      expect(cue.endSec).toBeLessThanOrEqual(142);
      expect(cue.endSec).toBeGreaterThan(cue.startSec);
    }

    expect(getSceneAtTime(0).id).toBe("grand-opening");
    expect(getSceneAtTime(40).id).toBe("the-sun");
    expect(getSceneAtTime(56).id).toBe("our-home-earth");
    expect(getSceneAtTime(74).id).toBe("inner-solar-system");
    expect(getSceneAtTime(94).id).toBe("giant-worlds");
    expect(getSceneAtTime(118).id).toBe("beyond-solar-system");
    expect(getSceneAtTime(131).id).toBe("final-signature");
    expect(getSceneAtTime(142).id).toBe("final-signature");
    expect(getShotAtTime(104).target).toBe("saturn");
    expect(getActiveCueAtTime(60)?.id).toBe("cue-03");
    expect(formatTimecode(0)).toBe("00:00");
    expect(formatTimecode(142)).toBe("02:22");
  });
});

describe("Cinematic camera continuity & collision safety (0..142s)", () => {
  it("produces continuous, finite camera positions with no abrupt teleports across 0..142s", () => {
    const step = 0.25;
    let prev = evaluateCinematicCamera(0, 0);
    expect(prev.fadeBlack).toBeCloseTo(1, 3);

    let maxStepDist = 0;
    for (let t = step; t <= CINEMATIC_DURATION_SEC; t += step) {
      const simHours = t * 0.8;
      const cur = evaluateCinematicCamera(t, simHours);
      expect(Number.isFinite(cur.position.x)).toBe(true);
      expect(Number.isFinite(cur.position.y)).toBe(true);
      expect(Number.isFinite(cur.position.z)).toBe(true);
      expect(Number.isFinite(cur.fov)).toBe(true);

      const move = cur.position.distanceTo(prev.position);
      maxStepDist = Math.max(maxStepDist, move);
      expect(move).toBeLessThan(35);

      expect(cur.position.length()).toBeGreaterThanOrEqual(SUN_VISUAL_RADIUS * 1.64);
      const bodyVec = new THREE.Vector3();
      for (const p of PLANETS) {
        const [bx, by, bz] = orbitPosition(orbitAngle(simHours, p), visualOrbitRadius(p));
        bodyVec.set(bx, by, bz);
        const r = visualRadius(p);
        const minClear = p.rings ? r * Math.max(1.74, p.rings.outerRatio * 1.1) : r * 1.54;
        expect(cur.position.distanceTo(bodyVec)).toBeGreaterThanOrEqual(minClear);
      }

      prev = cur;
    }

    expect(maxStepDist).toBeGreaterThan(0);
    expect(prev.fadeBlack).toBeCloseTo(1, 3);
  });
});

describe("MP4 download keyword gate", () => {
  it("accepts the exact authorized keyword and trims surrounding whitespace", () => {
    expect(sha256Hex("Viky Aditama")).toBe("21a28a2238881cdb898a9be857a736ebcaac7d3500fd10110d6705528e4685e0");
    expect(verifyDownloadKeyword("Viky Aditama")).toBe(true);
    expect(verifyDownloadKeyword("  Viky Aditama  ")).toBe(true);
  });

  it("rejects empty, wrong-case, or incorrect keywords", () => {
    expect(verifyDownloadKeyword("")).toBe(false);
    expect(verifyDownloadKeyword("   ")).toBe(false);
    expect(verifyDownloadKeyword("viky aditama")).toBe(false);
    expect(verifyDownloadKeyword("Viky Aditama 123")).toBe(false);
    expect(verifyDownloadKeyword("astrova")).toBe(false);
  });
});
