import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

import { AstrovaCinematic3DStage } from "../adapters/AstrovaAssetAdapter";
import { FILM_I_AUDIO } from "../config/filmConfig";
import { PlanetSequence } from "../sequences/PlanetSequence";

export type CinematicSmokeTestProps = {
  includeAudio: boolean;
};

export const DEFAULT_SMOKE_TEST_PROPS: CinematicSmokeTestProps = {
  includeAudio: true,
};

export const CinematicSmokeTest: React.FC<CinematicSmokeTestProps> = ({ includeAudio }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const elapsedSec = frame / fps;
  const simHours = 512 + elapsedSec * 18;
  const progress = durationInFrames > 1 ? frame / (durationInFrames - 1) : 0;

  return (
    <AbsoluteFill style={{ backgroundColor: "#02040a" }}>
      <AstrovaCinematic3DStage
        mode="planet"
        elapsedSec={elapsedSec}
        simHours={simHours}
        focusPlanetId="saturn"
        sceneProgress={progress}
      />
      {includeAudio ? (
        <Audio
          src={staticFile(FILM_I_AUDIO.publicPath)}
          trimBefore={Math.round(42 * fps)}
          volume={0.75}
        />
      ) : null}
      <PlanetSequence
        planetId="saturn"
        chapterCode="ASTROVA REMOTION QA"
        includeGrain={true}
        includeSubtitles={true}
      />
    </AbsoluteFill>
  );
};
