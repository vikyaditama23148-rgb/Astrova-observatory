/**
 * Independent 175-second timeline for ASTROVA CINEMATIC II — THE ORIGIN OF EVERYTHING.
 * Synchronized directly with the full encoded Infinite Space soundtrack (175.229s).
 */

export const CINEMATIC2_SOUNDTRACK_URL = "/audio/infinite-space.mp3";
export const CINEMATIC2_SOUNDTRACK_META = {
  title: "Infinite Space",
  artist: "Clavier-Music",
  source: "Pixabay",
  encodedDurationSec: 175.229,
  fadeInSec: 1.5,
  fadeStartSec: 172.0,
} as const;

export const CINEMATIC2_DURATION_SEC = 175;

export type Cinematic2ActId =
  | "before-everything"
  | "birth-of-universe"
  | "the-first-light"
  | "the-galactic-era"
  | "forge-of-stars"
  | "architecture-of-worlds"
  | "we-are-the-universe";

export interface Cinematic2ActDef {
  index: number;
  id: Cinematic2ActId;
  code: string;
  title: string;
  epochLabel: string;
  startSec: number;
  endSec: number;
  cameraTechnique: string;
  caption: string;
}

export interface Cinematic2Cue {
  id: string;
  actId: Cinematic2ActId;
  startSec: number;
  endSec: number;
  subtitleId: string;
  subtitleEn: string;
}

export const CINEMATIC2_ACTS: readonly Cinematic2ActDef[] = [
  {
    index: 0,
    id: "before-everything",
    code: "ACT 01",
    title: "BEFORE EVERYTHING",
    epochLabel: "COSMIC DAWN · t = 0",
    startSec: 0,
    endSec: 20,
    cameraTechnique: "Extreme Push-In",
    caption: "Before stars and galaxies existed, potential energy waited inside deep primordial stillness.",
  },
  {
    index: 1,
    id: "birth-of-universe",
    code: "ACT 02",
    title: "THE BIRTH OF THE UNIVERSE",
    epochLabel: "SPACE EXPANSION · 380,000 YEARS",
    startSec: 20,
    endSec: 45,
    cameraTechnique: "Monumental Pullback",
    caption: "Space itself stretches outward — carrying primordial plasma and seeding large-scale cosmic structure.",
  },
  {
    index: 2,
    id: "the-first-light",
    code: "ACT 03",
    title: "THE FIRST LIGHT",
    epochLabel: "COSMIC DAWN · ~200 MILLION YEARS",
    startSec: 45,
    endSec: 70,
    cameraTechnique: "Accelerated Fly-Through & Orbit",
    caption: "Gravity gathers hydrogen into dense clouds, igniting the first generation of luminous stars.",
  },
  {
    index: 3,
    id: "the-galactic-era",
    code: "ACT 04",
    title: "THE GALACTIC ERA",
    epochLabel: "GALACTIC EVOLUTION · 1–9 BILLION YEARS",
    startSec: 70,
    endSec: 95,
    cameraTechnique: "High-Speed Galaxy Fly-Through",
    caption: "Billions of stars assemble into rotating spiral galaxies — vast islands in the cosmic web.",
  },
  {
    index: 4,
    id: "forge-of-stars",
    code: "ACT 05",
    title: "THE FORGE OF STARS",
    epochLabel: "STELLAR NUCLEOSYNTHESIS",
    startSec: 95,
    endSec: 120,
    cameraTechnique: "Close Orbit, Crash Zoom & Shockwave Whip",
    caption: "Inside massive stars and violent supernovae, heavy elements are forged and dispersed across interstellar space.",
  },
  {
    index: 5,
    id: "architecture-of-worlds",
    code: "ACT 06",
    title: "THE ARCHITECTURE OF WORLDS",
    epochLabel: "SOLAR NEBULA · 4.6 BILLION YEARS AGO",
    startSec: 120,
    endSec: 155,
    cameraTechnique: "Spiral Dive & Planetary Flyby",
    caption: "Enriched dust flattens into a spinning protoplanetary disk — sculpting planets around a newborn Sun.",
  },
  {
    index: 6,
    id: "we-are-the-universe",
    code: "ACT 07",
    title: "WE ARE THE UNIVERSE",
    epochLabel: "PRESENT EPOCH · EARTH",
    startSec: 155,
    endSec: 175,
    cameraTechnique: "Hero Shot & Monumental Pullback",
    caption: "A fragile blue world made of ancient starlight — one living observatory gazing back at cosmic time.",
  },
] as const;

export const CINEMATIC2_CUES: readonly Cinematic2Cue[] = [
  {
    id: "c2-act1",
    actId: "before-everything",
    startSec: 2.5,
    endSec: 18.0,
    subtitleId: "Sebelum ada bintang maupun galaksi, energi kosmik terdiam di balik kehampaan awal semesta.",
    subtitleEn: "Before stars or galaxies existed, primordial energy rested within the cosmic dawn.",
  },
  {
    id: "c2-act2",
    actId: "birth-of-universe",
    startSec: 21.5,
    endSec: 43.0,
    subtitleId: "Bukan ledakan di dalam ruang kosong — ruang itu sendiri mengembang, membawa plasma purba ke segala arah.",
    subtitleEn: "Not an explosion into empty space — space itself expands, carrying primordial plasma outward.",
  },
  {
    id: "c2-act3",
    actId: "the-first-light",
    startSec: 46.5,
    endSec: 68.5,
    subtitleId: "Gravitasi memadatkan awan hidrogen hingga fusi nuklir menyala — melahirkan cahaya bintang pertama.",
    subtitleEn: "Gravity compresses hydrogen clouds until fusion ignites — giving birth to the first starlight.",
  },
  {
    id: "c2-act4",
    actId: "the-galactic-era",
    startSec: 71.5,
    endSec: 93.5,
    subtitleId: "Miliaran bintang berhimpun menjadi galaksi spiral raksasa; satu tata surya hanyalah titik kecil di dalamnya.",
    subtitleEn: "Billions of stars gather into spiral galaxies; a single planetary system is but a speck within.",
  },
  {
    id: "c2-act5a",
    actId: "forge-of-stars",
    startSec: 96.5,
    endSec: 111.5,
    subtitleId: "Di jantung bintang masif, unsur karbon, oksigen, dan besi ditempa melalui reaksi nuklir.",
    subtitleEn: "Deep inside massive stars, carbon, oxygen, and iron are forged by nuclear fusion.",
  },
  {
    id: "c2-act5b",
    actId: "forge-of-stars",
    startSec: 112.0,
    endSec: 119.0,
    subtitleId: "Saat bintang runtuh dan meledak sebagai supernova, benih unsur kehidupan tersebar ke seluruh nebula.",
    subtitleEn: "When a star collapses in a supernova, those elements scatter across interstellar space.",
  },
  {
    id: "c2-act6a",
    actId: "architecture-of-worlds",
    startSec: 121.5,
    endSec: 138.0,
    subtitleId: "Debu dan gas sisa bintang membentuk cakram protoplanet yang berputar — tempat planet-planet berakresi.",
    subtitleEn: "Enriched dust flattens into a rotating protoplanetary disk where new worlds accrete.",
  },
  {
    id: "c2-act6b",
    actId: "architecture-of-worlds",
    startSec: 139.0,
    endSec: 153.5,
    subtitleId: "Dari cakram itulah Matahari dan delapan planet Tata Surya terbentuk dalam tarian gravitasi.",
    subtitleEn: "From that disk, our Sun and eight planets emerge in gravitational harmony.",
  },
  {
    id: "c2-act7",
    actId: "we-are-the-universe",
    startSec: 156.5,
    endSec: 168.0,
    subtitleId: "Setiap atom di Bumi berasal dari bintang-bintang terdahulu — kita adalah bagian dari alam semesta yang menyadari dirinya sendiri.",
    subtitleEn: "Every atom on Earth was forged in ancient stars — we are the universe observing itself.",
  },
] as const;

export function clampCinematic2Time(t: number): number {
  if (!Number.isFinite(t)) return 0;
  return Math.max(0, Math.min(CINEMATIC2_DURATION_SEC, t));
}

export function getActAtTime(t: number): Cinematic2ActDef {
  const c = clampCinematic2Time(t);
  for (let i = 0; i < CINEMATIC2_ACTS.length; i++) {
    const a = CINEMATIC2_ACTS[i];
    if (c < a.endSec || i === CINEMATIC2_ACTS.length - 1) return a;
  }
  return CINEMATIC2_ACTS[CINEMATIC2_ACTS.length - 1];
}

export function getCinematic2CueAtTime(t: number): Cinematic2Cue | null {
  const c = clampCinematic2Time(t);
  for (let i = 0; i < CINEMATIC2_CUES.length; i++) {
    const cue = CINEMATIC2_CUES[i];
    if (c >= cue.startSec && c <= cue.endSec) return cue;
  }
  return null;
}

export function formatCinematic2Timecode(seconds: number): string {
  const s = Math.max(0, Math.floor(clampCinematic2Time(seconds)));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}
