import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

import {
  DEFAULT_COSMIC_JOURNEY_PROPS,
  DEFAULT_SOLAR_SYSTEM_JOURNEY_PROPS,
  FILM_DURATIONS_SEC,
  FILM_I_AUDIO,
  FILM_II_AUDIO,
  REMOTION_DEFAULT_FPS,
  REMOTION_OPTIONAL_FPS,
  VIDEO_PRESETS,
} from "../remotion/config/filmConfig";
import { getSolarSystemTotalDurationSec } from "../remotion/compositions/SolarSystemJourney";
import { getCosmicJourneyTotalDurationSec } from "../remotion/compositions/CosmicJourney";

describe("Remotion Film Configuration", () => {
  it("provides standard 1080p and 4K H.264 presets at 24fps/30fps", () => {
    expect(REMOTION_DEFAULT_FPS).toBe(24);
    expect(REMOTION_OPTIONAL_FPS).toBe(30);
    expect(VIDEO_PRESETS["1080p"].width).toBe(1920);
    expect(VIDEO_PRESETS["1080p"].height).toBe(1080);
    expect(VIDEO_PRESETS["1080p"].codec).toBe("h264");
    expect(VIDEO_PRESETS["4k"].width).toBe(3840);
    expect(VIDEO_PRESETS["4k"].height).toBe(2160);
    expect(VIDEO_PRESETS["4k"].codec).toBe("h264");
  });

  it("matches canonical Film I (142s) and Film II (175s) durations", () => {
    expect(getSolarSystemTotalDurationSec(DEFAULT_SOLAR_SYSTEM_JOURNEY_PROPS)).toBe(
      FILM_DURATIONS_SEC.filmI,
    );
    expect(FILM_DURATIONS_SEC.filmI).toBe(142);

    expect(getCosmicJourneyTotalDurationSec(DEFAULT_COSMIC_JOURNEY_PROPS)).toBe(
      FILM_DURATIONS_SEC.filmII,
    );
    expect(FILM_DURATIONS_SEC.filmII).toBe(175);
  });

  it("points Film I and Film II audio configs to existing public audio files", () => {
    const publicDir = path.resolve(process.cwd(), "public");
    expect(fs.existsSync(path.join(publicDir, FILM_I_AUDIO.publicPath))).toBe(true);
    expect(fs.existsSync(path.join(publicDir, FILM_II_AUDIO.publicPath))).toBe(true);
    expect(FILM_II_AUDIO.title).toBe("Infinite Space");
    expect(FILM_II_AUDIO.artist).toBe("Clavier-Music");
  });
});
