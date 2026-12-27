import React from "react";
import { Composition, Folder } from "remotion";

import {
  DEFAULT_COSMIC_JOURNEY_PROPS,
  DEFAULT_INTRO_PROPS,
  DEFAULT_OUTRO_PROPS,
  DEFAULT_PLANET_DOCUMENTARY_PROPS,
  DEFAULT_SOLAR_SYSTEM_JOURNEY_PROPS,
  REMOTION_DEFAULT_FPS,
  VIDEO_PRESETS,
} from "./config/filmConfig";
import { CinematicIntro } from "./compositions/CinematicIntro";
import { CinematicOutro } from "./compositions/CinematicOutro";
import {
  CinematicSmokeTest,
  DEFAULT_SMOKE_TEST_PROPS,
  type CinematicSmokeTestProps,
} from "./compositions/CinematicSmokeTest";
import { CosmicJourney, getCosmicJourneyTotalDurationSec } from "./compositions/CosmicJourney";
import { PlanetDocumentary } from "./compositions/PlanetDocumentary";
import {
  SolarSystemJourney,
  getSolarSystemTotalDurationSec,
} from "./compositions/SolarSystemJourney";

const FULL_HD = VIDEO_PRESETS["1080p"];
const ULTRA_HD = VIDEO_PRESETS["4k"];

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Folder name="Documentary-Films">
        <Composition
          id="SolarSystemJourney"
          component={SolarSystemJourney}
          durationInFrames={Math.round(
            getSolarSystemTotalDurationSec(DEFAULT_SOLAR_SYSTEM_JOURNEY_PROPS) *
              REMOTION_DEFAULT_FPS,
          )}
          fps={REMOTION_DEFAULT_FPS}
          width={FULL_HD.width}
          height={FULL_HD.height}
          defaultProps={DEFAULT_SOLAR_SYSTEM_JOURNEY_PROPS}
          calculateMetadata={({ props }) => {
            const fps = props.fps || REMOTION_DEFAULT_FPS;
            const totalSec = getSolarSystemTotalDurationSec(props);
            return {
              fps,
              durationInFrames: Math.max(1, Math.round(totalSec * fps)),
            };
          }}
        />

        <Composition
          id="CosmicJourney"
          component={CosmicJourney}
          durationInFrames={Math.round(
            getCosmicJourneyTotalDurationSec(DEFAULT_COSMIC_JOURNEY_PROPS) *
              REMOTION_DEFAULT_FPS,
          )}
          fps={REMOTION_DEFAULT_FPS}
          width={FULL_HD.width}
          height={FULL_HD.height}
          defaultProps={DEFAULT_COSMIC_JOURNEY_PROPS}
          calculateMetadata={({ props }) => {
            const fps = props.fps || REMOTION_DEFAULT_FPS;
            const totalSec = getCosmicJourneyTotalDurationSec(props);
            return {
              fps,
              durationInFrames: Math.max(1, Math.round(totalSec * fps)),
            };
          }}
        />

        <Composition
          id="SolarSystemJourney-4K"
          component={SolarSystemJourney}
          durationInFrames={Math.round(
            getSolarSystemTotalDurationSec(DEFAULT_SOLAR_SYSTEM_JOURNEY_PROPS) *
              REMOTION_DEFAULT_FPS,
          )}
          fps={REMOTION_DEFAULT_FPS}
          width={ULTRA_HD.width}
          height={ULTRA_HD.height}
          defaultProps={DEFAULT_SOLAR_SYSTEM_JOURNEY_PROPS}
          calculateMetadata={({ props }) => {
            const fps = props.fps || REMOTION_DEFAULT_FPS;
            const totalSec = getSolarSystemTotalDurationSec(props);
            return {
              fps,
              durationInFrames: Math.max(1, Math.round(totalSec * fps)),
            };
          }}
        />

        <Composition
          id="CosmicJourney-4K"
          component={CosmicJourney}
          durationInFrames={Math.round(
            getCosmicJourneyTotalDurationSec(DEFAULT_COSMIC_JOURNEY_PROPS) *
              REMOTION_DEFAULT_FPS,
          )}
          fps={REMOTION_DEFAULT_FPS}
          width={ULTRA_HD.width}
          height={ULTRA_HD.height}
          defaultProps={DEFAULT_COSMIC_JOURNEY_PROPS}
          calculateMetadata={({ props }) => {
            const fps = props.fps || REMOTION_DEFAULT_FPS;
            const totalSec = getCosmicJourneyTotalDurationSec(props);
            return {
              fps,
              durationInFrames: Math.max(1, Math.round(totalSec * fps)),
            };
          }}
        />
      </Folder>

      <Folder name="Modular-Compositions">
        <Composition
          id="CinematicIntro"
          component={CinematicIntro}
          durationInFrames={Math.round(DEFAULT_INTRO_PROPS.durationSec * REMOTION_DEFAULT_FPS)}
          fps={REMOTION_DEFAULT_FPS}
          width={FULL_HD.width}
          height={FULL_HD.height}
          defaultProps={DEFAULT_INTRO_PROPS}
          calculateMetadata={({ props }) => ({
            durationInFrames: Math.max(1, Math.round(props.durationSec * REMOTION_DEFAULT_FPS)),
          })}
        />

        <Composition
          id="PlanetDocumentary"
          component={PlanetDocumentary}
          durationInFrames={Math.round(
            DEFAULT_PLANET_DOCUMENTARY_PROPS.durationSec * REMOTION_DEFAULT_FPS,
          )}
          fps={REMOTION_DEFAULT_FPS}
          width={FULL_HD.width}
          height={FULL_HD.height}
          defaultProps={DEFAULT_PLANET_DOCUMENTARY_PROPS}
          calculateMetadata={({ props }) => ({
            durationInFrames: Math.max(1, Math.round(props.durationSec * REMOTION_DEFAULT_FPS)),
          })}
        />

        <Composition
          id="CinematicOutro"
          component={CinematicOutro}
          durationInFrames={Math.round(DEFAULT_OUTRO_PROPS.durationSec * REMOTION_DEFAULT_FPS)}
          fps={REMOTION_DEFAULT_FPS}
          width={FULL_HD.width}
          height={FULL_HD.height}
          defaultProps={DEFAULT_OUTRO_PROPS}
          calculateMetadata={({ props }) => ({
            durationInFrames: Math.max(1, Math.round(props.durationSec * REMOTION_DEFAULT_FPS)),
          })}
        />
      </Folder>

      <Folder name="QA">
        <Composition
          id="CinematicSmokeTest"
          component={CinematicSmokeTest}
          durationInFrames={72}
          fps={REMOTION_DEFAULT_FPS}
          width={1280}
          height={720}
          defaultProps={DEFAULT_SMOKE_TEST_PROPS satisfies CinematicSmokeTestProps}
        />
      </Folder>
    </>
  );
};
