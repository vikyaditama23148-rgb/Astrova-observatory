import React from "react";
import { AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

import { AstrovaCinematic3DStage } from "../adapters/AstrovaAssetAdapter";
import type { PlanetDocumentaryProps } from "../config/filmConfig";
import { PlanetSequence } from "../sequences/PlanetSequence";

export const PlanetDocumentary: React.FC<PlanetDocumentaryProps> = ({
  planetId,
  includeGrain,
  audioEnabled,
  audioPublicPath,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const elapsedSec = frame / fps;
  const simHours = 360 + elapsedSec * 22;
  const progress = durationInFrames > 1 ? frame / (durationInFrames - 1) : 0;

  return (
    <AbsoluteFill style={{ backgroundColor: "#02040a" }}>
      <AstrovaCinematic3DStage
        mode="planet"
        elapsedSec={elapsedSec}
        simHours={simHours}
        focusPlanetId={planetId}
        sceneProgress={progress}
      />

      {audioEnabled ? (
        <Audio
          src={staticFile(audioPublicPath)}
          volume={(f) => {
            const fadeIn = interpolate(f, [0, Math.round(fps * 1.2)], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
            const fadeOut = interpolate(
              f,
              [Math.max(0, durationInFrames - Math.round(fps * 1.5)), durationInFrames - 1],
              [1, 0],
              { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
            );
            return 0.72 * fadeIn * fadeOut;
          }}
        />
      ) : null}

      <PlanetSequence
        planetId={planetId}
        includeGrain={includeGrain}
        includeSubtitles={true}
      />
    </AbsoluteFill>
  );
};
