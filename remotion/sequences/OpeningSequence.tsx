import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";

import { CinematicTitleLockup } from "../components/CinematicTypography";
import { BlackFadeVeil, LetterboxFrame } from "../components/CinematicTransitions";
import { FilmGrain } from "../components/FilmGrain";

export interface OpeningSequenceProps {
  kicker?: string;
  title?: string;
  subtitle?: string;
  soundtrackCredit?: string;
  includeGrain?: boolean;
  darknessFadeInFrames?: number;
}

export const OpeningSequence: React.FC<OpeningSequenceProps> = ({
  kicker = "ASTROVA OBSERVATORY PRESENTS",
  title = "ASTROVA",
  subtitle = "A JOURNEY THROUGH THE SOLAR SYSTEM",
  soundtrackCredit,
  includeGrain = true,
  darknessFadeInFrames = 36,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const fadeFromBlack = interpolate(frame, [0, darknessFadeInFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const fadeToNext =
    durationInFrames > 40
      ? interpolate(frame, [durationInFrames - 20, durationInFrames - 1], [0, 0.35], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 0;

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <FilmGrain enabled={includeGrain} grainOpacity={0.04} vignetteOpacity={0.68} />
      <CinematicTitleLockup
        kicker={kicker}
        title={title}
        subtitle={subtitle}
        soundtrackCredit={soundtrackCredit}
      />
      <BlackFadeVeil opacity={Math.max(fadeFromBlack, fadeToNext)} />
      <LetterboxFrame barHeightPx={36} />
    </AbsoluteFill>
  );
};
