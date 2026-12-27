import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";

import { PLANET_BY_ID } from "@/data/planets";
import type { PlanetId } from "@/types/planet";
import { CinematicOverlay } from "../components/CinematicOverlay";

export interface PlanetSequenceProps {
  planetId: PlanetId;
  chapterCode?: string;
  includeGrain?: boolean;
  includeSubtitles?: boolean;
}

export const PlanetSequence: React.FC<PlanetSequenceProps> = ({
  planetId,
  chapterCode = "PLANETARY STUDY",
  includeGrain = true,
  includeSubtitles = true,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const planet = PLANET_BY_ID[planetId] ?? PLANET_BY_ID.saturn;
  const elapsedSec = frame / fps;
  const factIndex = Math.min(
    planet.facts.length - 1,
    Math.floor((frame / Math.max(1, durationInFrames)) * planet.facts.length),
  );
  const currentFact = planet.facts[factIndex] ?? planet.facts[0];

  const fadeIn = interpolate(frame, [0, 18], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const fadeOut =
    durationInFrames > 24
      ? interpolate(frame, [durationInFrames - 20, durationInFrames - 1], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 0;

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <CinematicOverlay
        chapterCode={chapterCode}
        chapterTitle={`${planetId.toUpperCase()} · ${planet.name.toUpperCase()}`}
        epochLabel={`${planet.semiMajorAxisAu} AU · ${planet.kind.toUpperCase()}`}
        timecode={`${String(Math.floor(elapsedSec / 60)).padStart(2, "0")}:${String(
          Math.floor(elapsedSec) % 60,
        ).padStart(2, "0")}`}
        target={planetId}
        educationalMessage={currentFact}
        subtitle={
          includeSubtitles
            ? {
                subtitleId: currentFact,
                subtitleEn: `${planet.name} orbits at ${planet.semiMajorAxisAu} AU with ${planet.moonCount} known moons.`,
              }
            : null
        }
        includeSubtitles={includeSubtitles}
        includeGrain={includeGrain}
        fadeBlack={Math.max(fadeIn, fadeOut)}
      />
    </AbsoluteFill>
  );
};
