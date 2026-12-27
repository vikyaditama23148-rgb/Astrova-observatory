import { CINEMATIC_DURATION_SEC, CINEMATIC_SCENES } from "@/lib/cinematic/timeline";
import {
  CINEMATIC2_ACTS,
  CINEMATIC2_DURATION_SEC,
  CINEMATIC2_SOUNDTRACK_META,
} from "@/lib/cinematic2/timeline";
import type { PlanetId } from "@/types/planet";

export const REMOTION_DEFAULT_FPS = 24;
export const REMOTION_OPTIONAL_FPS = 30;

export type VideoResolutionKey = "1080p" | "4k";

export interface VideoOutputPreset {
  key: VideoResolutionKey;
  label: string;
  width: number;
  height: number;
  codec: "h264";
  pixelFormat: "yuv420p";
  crf: number;
  videoBitrate: string;
  audioBitrate: string;
}

export const VIDEO_PRESETS: Record<VideoResolutionKey, VideoOutputPreset> = {
  "1080p": {
    key: "1080p",
    label: "1920 × 1080 Full HD",
    width: 1920,
    height: 1080,
    codec: "h264",
    pixelFormat: "yuv420p",
    crf: 18,
    videoBitrate: "12M",
    audioBitrate: "256k",
  },
  "4k": {
    key: "4k",
    label: "3840 × 2160 4K UHD",
    width: 3840,
    height: 2160,
    codec: "h264",
    pixelFormat: "yuv420p",
    crf: 16,
    videoBitrate: "28M",
    audioBitrate: "320k",
  },
};

export interface AudioTrackConfig {
  /** Path relative to `public/` passed to Remotion `staticFile()`. */
  publicPath: string;
  title: string;
  artist: string;
  source?: string;
  durationSec: number;
  fadeInSec: number;
  fadeOutSec: number;
  volume: number;
}

export const FILM_I_AUDIO: AudioTrackConfig = {
  publicPath: "audio/spacedock.mp3",
  title: "Spacedock",
  artist: "primalhousemusic",
  durationSec: 141.662,
  fadeInSec: 1.8,
  fadeOutSec: 2.0,
  volume: 0.85,
};

export const FILM_II_AUDIO: AudioTrackConfig = {
  publicPath: "audio/infinite-space.mp3",
  title: CINEMATIC2_SOUNDTRACK_META.title,
  artist: CINEMATIC2_SOUNDTRACK_META.artist,
  source: CINEMATIC2_SOUNDTRACK_META.source,
  durationSec: CINEMATIC2_SOUNDTRACK_META.encodedDurationSec,
  fadeInSec: CINEMATIC2_SOUNDTRACK_META.fadeInSec,
  fadeOutSec: 3.2,
  volume: 0.88,
};

export type FilmTimelineProps = {
  fps: number;
  includeSubtitles: boolean;
  includeGrain: boolean;
  audioEnabled: boolean;
  audioPublicPath: string;
  audioVolume: number;
};

export type SolarSystemJourneyProps = FilmTimelineProps & {
  openingDurationSec: number;
  sunDurationSec: number;
  earthDurationSec: number;
  innerDurationSec: number;
  giantsDurationSec: number;
  beyondDurationSec: number;
  closingDurationSec: number;
};

export const DEFAULT_SOLAR_SYSTEM_JOURNEY_PROPS: SolarSystemJourneyProps = {
  fps: REMOTION_DEFAULT_FPS,
  includeSubtitles: true,
  includeGrain: true,
  audioEnabled: true,
  audioPublicPath: FILM_I_AUDIO.publicPath,
  audioVolume: FILM_I_AUDIO.volume,
  openingDurationSec: CINEMATIC_SCENES[0].endSec - CINEMATIC_SCENES[0].startSec,
  sunDurationSec: CINEMATIC_SCENES[1].endSec - CINEMATIC_SCENES[1].startSec,
  earthDurationSec: CINEMATIC_SCENES[2].endSec - CINEMATIC_SCENES[2].startSec,
  innerDurationSec: CINEMATIC_SCENES[3].endSec - CINEMATIC_SCENES[3].startSec,
  giantsDurationSec: CINEMATIC_SCENES[4].endSec - CINEMATIC_SCENES[4].startSec,
  beyondDurationSec: CINEMATIC_SCENES[5].endSec - CINEMATIC_SCENES[5].startSec,
  closingDurationSec: CINEMATIC_SCENES[6].endSec - CINEMATIC_SCENES[6].startSec,
};

export type CosmicJourneyProps = FilmTimelineProps & {
  act1DurationSec: number;
  act2DurationSec: number;
  act3DurationSec: number;
  act4DurationSec: number;
  act5DurationSec: number;
  act6DurationSec: number;
  act7DurationSec: number;
};

export const DEFAULT_COSMIC_JOURNEY_PROPS: CosmicJourneyProps = {
  fps: REMOTION_DEFAULT_FPS,
  includeSubtitles: true,
  includeGrain: true,
  audioEnabled: true,
  audioPublicPath: FILM_II_AUDIO.publicPath,
  audioVolume: FILM_II_AUDIO.volume,
  act1DurationSec: CINEMATIC2_ACTS[0].endSec - CINEMATIC2_ACTS[0].startSec,
  act2DurationSec: CINEMATIC2_ACTS[1].endSec - CINEMATIC2_ACTS[1].startSec,
  act3DurationSec: CINEMATIC2_ACTS[2].endSec - CINEMATIC2_ACTS[2].startSec,
  act4DurationSec: CINEMATIC2_ACTS[3].endSec - CINEMATIC2_ACTS[3].startSec,
  act5DurationSec: CINEMATIC2_ACTS[4].endSec - CINEMATIC2_ACTS[4].startSec,
  act6DurationSec: CINEMATIC2_ACTS[5].endSec - CINEMATIC2_ACTS[5].startSec,
  act7DurationSec: CINEMATIC2_ACTS[6].endSec - CINEMATIC2_ACTS[6].startSec,
};

export type PlanetDocumentaryProps = {
  planetId: PlanetId;
  durationSec: number;
  includeGrain: boolean;
  audioEnabled: boolean;
  audioPublicPath: string;
};

export const DEFAULT_PLANET_DOCUMENTARY_PROPS: PlanetDocumentaryProps = {
  planetId: "saturn",
  durationSec: 24,
  includeGrain: true,
  audioEnabled: true,
  audioPublicPath: FILM_I_AUDIO.publicPath,
};

export type IntroOutroProps = {
  durationSec: number;
  title: string;
  subtitle: string;
  kicker: string;
  soundtrackCredit?: string;
  includeGrain: boolean;
};

export const DEFAULT_INTRO_PROPS: IntroOutroProps = {
  durationSec: 25,
  kicker: "SCIENTIFIC CINEMATIC DOCUMENTARY",
  title: "ASTROVA",
  subtitle: "A JOURNEY THROUGH THE SOLAR SYSTEM",
  includeGrain: true,
};

export const DEFAULT_OUTRO_PROPS: IntroOutroProps = {
  durationSec: 11,
  kicker: "ASTROVA OBSERVATORY",
  title: "ASTROVA",
  subtitle: "A JOURNEY THROUGH THE SOLAR SYSTEM",
  soundtrackCredit: "Soundtrack: Spacedock — primalhousemusic",
  includeGrain: true,
};

export const FILM_DURATIONS_SEC = {
  filmI: CINEMATIC_DURATION_SEC,
  filmII: CINEMATIC2_DURATION_SEC,
} as const;
