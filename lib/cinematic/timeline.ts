import { PLANET_BY_ID } from "@/data/planets";
import type { PlanetId } from "@/types/planet";

/** Matches the full encoded duration of Spacedock by primalhousemusic (141.662s), rounded cleanly to 142s so the final chord decays naturally. */
export const CINEMATIC_DURATION_SEC = 142;

export type CinematicSceneId =
  | "grand-opening"
  | "the-sun"
  | "our-home-earth"
  | "inner-solar-system"
  | "giant-worlds"
  | "beyond-solar-system"
  | "final-signature";

export type OpeningPhaseId =
  | "into-darkness"
  | "cosmic-awakening"
  | "astrova-identity"
  | "journey-to-sun";

export type CinematicTargetId = "deep-space" | "sun" | PlanetId | "wide-system" | "credits";

export interface NarrationCue {
  id: string;
  startSec: number;
  endSec: number;
  subtitleEn: string;
  subtitleId: string;
  narrationId: string;
}

export interface CinematicSceneDef {
  index: number;
  id: CinematicSceneId;
  code: string;
  title: string;
  startSec: number;
  endSec: number;
  headline?: string;
  educationalMessage?: string;
}

export interface CinematicShotDef {
  id: string;
  sceneId: CinematicSceneId;
  target: CinematicTargetId;
  startSec: number;
  endSec: number;
  displayName?: string;
  factLabel?: string;
}

export const CINEMATIC_SCENES: readonly CinematicSceneDef[] = [
  {
    index: 0,
    id: "grand-opening",
    code: "SCENE 01",
    title: "GRAND OPENING",
    startSec: 0,
    endSec: 40,
    headline: "ASTROVA",
  },
  {
    index: 1,
    id: "the-sun",
    code: "SCENE 02",
    title: "THE SUN",
    startSec: 40,
    endSec: 56,
    educationalMessage: "The Sun is the star at the center of our Solar System.",
  },
  {
    index: 2,
    id: "our-home-earth",
    code: "SCENE 03",
    title: "OUR HOME, EARTH",
    startSec: 56,
    endSec: 74,
    educationalMessage: "Earth is our home, a unique world in the Solar System.",
  },
  {
    index: 3,
    id: "inner-solar-system",
    code: "SCENE 04",
    title: "THE INNER SOLAR SYSTEM",
    startSec: 74,
    endSec: 94,
  },
  {
    index: 4,
    id: "giant-worlds",
    code: "SCENE 05",
    title: "THE GIANT WORLDS",
    startSec: 94,
    endSec: 118,
  },
  {
    index: 5,
    id: "beyond-solar-system",
    code: "SCENE 06",
    title: "BEYOND OUR SOLAR SYSTEM",
    startSec: 118,
    endSec: 131,
    educationalMessage: "The Solar System is only a small part of the vast universe.",
  },
  {
    index: 6,
    id: "final-signature",
    code: "SCENE 07",
    title: "THE FINAL SIGNATURE",
    startSec: 131,
    endSec: 142,
  },
] as const;

export const CINEMATIC_SHOTS: readonly CinematicShotDef[] = [
  { id: "shot-opening", sceneId: "grand-opening", target: "deep-space", startSec: 0, endSec: 40 },
  { id: "shot-sun", sceneId: "the-sun", target: "sun", startSec: 40, endSec: 56, displayName: "THE SUN", factLabel: "Bintang di pusat Tata Surya yang menyumbang sekitar 99,8% massa seluruhnya." },
  { id: "shot-earth", sceneId: "our-home-earth", target: "earth", startSec: 56, endSec: 74, displayName: "EARTH", factLabel: PLANET_BY_ID.earth.facts[0] },
  { id: "shot-mercury", sceneId: "inner-solar-system", target: "mercury", startSec: 74, endSec: 80.5, displayName: "MERCURY", factLabel: PLANET_BY_ID.mercury.facts[0] },
  { id: "shot-venus", sceneId: "inner-solar-system", target: "venus", startSec: 80.5, endSec: 87, displayName: "VENUS", factLabel: PLANET_BY_ID.venus.facts[1] },
  { id: "shot-mars", sceneId: "inner-solar-system", target: "mars", startSec: 87, endSec: 94, displayName: "MARS", factLabel: PLANET_BY_ID.mars.facts[0] },
  { id: "shot-jupiter", sceneId: "giant-worlds", target: "jupiter", startSec: 94, endSec: 100.5, displayName: "JUPITER", factLabel: PLANET_BY_ID.jupiter.facts[0] },
  { id: "shot-saturn", sceneId: "giant-worlds", target: "saturn", startSec: 100.5, endSec: 108, displayName: "SATURN", factLabel: PLANET_BY_ID.saturn.facts[0] },
  { id: "shot-uranus", sceneId: "giant-worlds", target: "uranus", startSec: 108, endSec: 113, displayName: "URANUS", factLabel: PLANET_BY_ID.uranus.facts[1] },
  { id: "shot-neptune", sceneId: "giant-worlds", target: "neptune", startSec: 113, endSec: 118, displayName: "NEPTUNE", factLabel: PLANET_BY_ID.neptune.facts[0] },
  { id: "shot-beyond", sceneId: "beyond-solar-system", target: "wide-system", startSec: 118, endSec: 131 },
  { id: "shot-credits", sceneId: "final-signature", target: "credits", startSec: 131, endSec: 142 },
] as const;

export const NARRATION_CUES: readonly NarrationCue[] = [
  {
    id: "cue-01-darkness",
    startSec: 2.0,
    endSec: 15.0,
    subtitleEn: "In the quiet depths of space, starlight awakens across the cosmic void.",
    subtitleId: "Di kedalaman ruang angkasa yang sunyi, cahaya bintang mulai menyala di tengah kehampaan kosmik.",
    narrationId: "Di kedalaman ruang angkasa yang sunyi, cahaya bintang dan awan nebula mulai menyala.",
  },
  {
    id: "cue-01-journey",
    startSec: 26.5,
    endSec: 38.5,
    subtitleEn: "From cosmic dust and gravity, a planetary system takes shape around one star.",
    subtitleId: "Dari debu kosmik dan gravitasi, sebuah sistem planet terbentuk mengelilingi satu bintang.",
    narrationId: "Dari debu kosmik dan gravitasi, sebuah sistem planet berputar mengelilingi satu bintang.",
  },
  {
    id: "cue-02",
    startSec: 41.0,
    endSec: 54.5,
    subtitleEn: "The Sun is the star at the center of our Solar System.",
    subtitleId: "Matahari adalah bintang di pusat Tata Surya kita.",
    narrationId: "Matahari adalah bintang di pusat Tata Surya kita, sumber cahaya dan energi bagi seluruh planet.",
  },
  {
    id: "cue-03",
    startSec: 57.5,
    endSec: 72.5,
    subtitleEn: "Earth is our home, a unique world in the Solar System.",
    subtitleId: "Bumi adalah rumah kita, dunia yang unik di Tata Surya.",
    narrationId: "Bumi adalah rumah kita, satu-satunya dunia di Tata Surya yang diketahui memiliki kehidupan dan lautan air cair.",
  },
  {
    id: "cue-04-mercury",
    startSec: 74.5,
    endSec: 80.0,
    subtitleEn: "Mercury — the smallest planet and closest to the Sun.",
    subtitleId: "Merkurius — planet terkecil dan terdekat dengan Matahari.",
    narrationId: "Merkurius, planet terkecil dan terdekat dengan Matahari.",
  },
  {
    id: "cue-04-venus",
    startSec: 81.0,
    endSec: 86.5,
    subtitleEn: "Venus — wrapped in a dense carbon dioxide atmosphere.",
    subtitleId: "Venus — diselimuti atmosfer karbon dioksida yang sangat tebal.",
    narrationId: "Venus, diselimuti atmosfer karbon dioksida tebal yang menciptakan efek rumah kaca ekstrem.",
  },
  {
    id: "cue-04-mars",
    startSec: 87.5,
    endSec: 93.5,
    subtitleEn: "Mars — the Red Planet, sculpted by iron-rich dust and ancient volcanoes.",
    subtitleId: "Mars — Planet Merah dengan debu kaya oksida besi.",
    narrationId: "Mars, Planet Merah dengan debu kaya oksida besi dan gunung berapi raksasa Olympus Mons.",
  },
  {
    id: "cue-05-jupiter",
    startSec: 94.6,
    endSec: 100.0,
    subtitleEn: "Jupiter — the largest planet, banded by towering atmospheric storms.",
    subtitleId: "Jupiter — planet terbesar dengan pita badai atmosfer raksasa.",
    narrationId: "Jupiter, planet terbesar di Tata Surya dengan pita awan yang berputar sangat cepat.",
  },
  {
    id: "cue-05-saturn",
    startSec: 101.0,
    endSec: 107.4,
    subtitleEn: "Saturn — crowned with vast rings of ice and rock.",
    subtitleId: "Saturnus — dikelilingi sistem cincin es dan batuan yang megah.",
    narrationId: "Saturnus, memancarkan sistem cincin paling mencolok yang tersusun dari partikel es dan batuan.",
  },
  {
    id: "cue-05-uranus",
    startSec: 108.4,
    endSec: 112.5,
    subtitleEn: "Uranus — an ice giant rotating almost on its side.",
    subtitleId: "Uranus — raksasa es biru kehijauan yang berotasi hampir berbaring.",
    narrationId: "Uranus, raksasa es berwarna biru kehijauan yang berotasi dengan kemiringan sumbu ekstrem.",
  },
  {
    id: "cue-05-neptune",
    startSec: 113.4,
    endSec: 117.5,
    subtitleEn: "Neptune — the farthest giant world in deep blue.",
    subtitleId: "Neptunus — planet raksasa terjauh berwarna biru pekat.",
    narrationId: "Neptunus, planet terjauh dari Matahari dengan atmosfer biru pekat dan angin supersonik.",
  },
  {
    id: "cue-06",
    startSec: 119.0,
    endSec: 130.0,
    subtitleEn: "The Solar System is only a small part of the vast universe.",
    subtitleId: "Tata Surya hanyalah bagian kecil dari alam semesta yang mahaluas.",
    narrationId: "Tata Surya hanyalah satu bagian kecil di tengah luasnya alam semesta.",
  },
] as const;

export function clampCinematicTime(t: number): number {
  if (!Number.isFinite(t)) return 0;
  return Math.max(0, Math.min(CINEMATIC_DURATION_SEC, t));
}

export function getOpeningPhaseAtTime(t: number): OpeningPhaseId | null {
  const clamped = clampCinematicTime(t);
  if (clamped >= 40) return null;
  if (clamped < 8) return "into-darkness";
  if (clamped < 18) return "cosmic-awakening";
  if (clamped < 25) return "astrova-identity";
  return "journey-to-sun";
}

export function getSceneAtTime(t: number): CinematicSceneDef {
  const clamped = clampCinematicTime(t);
  for (let i = 0; i < CINEMATIC_SCENES.length; i++) {
    const s = CINEMATIC_SCENES[i];
    if (clamped < s.endSec || i === CINEMATIC_SCENES.length - 1) return s;
  }
  return CINEMATIC_SCENES[CINEMATIC_SCENES.length - 1];
}

export function getShotAtTime(t: number): CinematicShotDef {
  const clamped = clampCinematicTime(t);
  for (let i = 0; i < CINEMATIC_SHOTS.length; i++) {
    const shot = CINEMATIC_SHOTS[i];
    if (clamped < shot.endSec || i === CINEMATIC_SHOTS.length - 1) return shot;
  }
  return CINEMATIC_SHOTS[CINEMATIC_SHOTS.length - 1];
}

export function getActiveCueAtTime(t: number): NarrationCue | null {
  const clamped = clampCinematicTime(t);
  for (let i = 0; i < NARRATION_CUES.length; i++) {
    const cue = NARRATION_CUES[i];
    if (clamped >= cue.startSec && clamped <= cue.endSec) return cue;
  }
  return null;
}

export function formatTimecode(seconds: number): string {
  const s = Math.max(0, Math.floor(clampCinematicTime(seconds)));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}
