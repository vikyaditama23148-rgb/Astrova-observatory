import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";

import { CinematicTitleLockup } from "../components/CinematicTypography";
import { BlackFadeVeil, LetterboxFrame } from "../components/CinematicTransitions";
import { FilmGrain } from "../components/FilmGrain";

export interface ClosingSequenceProps {
  title?: string;
  subtitle?: string;
  soundtrackCredit?: string;
  includeGrain?: boolean;
}

export const ClosingSequence: React.FC<ClosingSequenceProps> = ({
  title = "ASTROVA",
  subtitle = "A JOURNEY THROUGH THE SOLAR SYSTEM",
  soundtrackCredit = "Soundtrack: Spacedock — primalhousemusic",
  includeGrain = true,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const fadeToBlack =
    durationInFrames > 30
      ? interpolate(frame, [durationInFrames - 28, durationInFrames - 1], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 0;

  return (
    <AbsoluteFill
      style={{
        pointerEvents: "none",
        background: "radial-gradient(circle at center, rgba(6,10,24,0.46), rgba(2,4,10,0.82))",
      }}
    >
      <FilmGrain enabled={includeGrain} grainOpacity={0.038} vignetteOpacity={0.7} />
      <CinematicTitleLockup
        kicker="VIKY ADITAMA · PROYEK SKRIPSI S1 · PROGRAM STUDI PENDIDIKAN GURU SEKOLAH DASAR"
        title={title}
        subtitle={subtitle}
        soundtrackCredit={soundtrackCredit}
      />
      <BlackFadeVeil opacity={fadeToBlack} />
      <LetterboxFrame barHeightPx={36} />
    </AbsoluteFill>
  );
};
