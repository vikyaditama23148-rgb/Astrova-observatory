import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";

import { AstrovaCinematic3DStage } from "../adapters/AstrovaAssetAdapter";
import type { IntroOutroProps } from "../config/filmConfig";
import { OpeningSequence } from "../sequences/OpeningSequence";

export const CinematicIntro: React.FC<IntroOutroProps> = ({
  kicker,
  title,
  subtitle,
  soundtrackCredit,
  includeGrain,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const elapsedSec = frame / fps;
  const simHours = 120 + elapsedSec * 14;
  const progress = durationInFrames > 1 ? frame / (durationInFrames - 1) : 0;

  return (
    <AbsoluteFill style={{ backgroundColor: "#02040a" }}>
      <AstrovaCinematic3DStage
        mode="intro"
        elapsedSec={elapsedSec}
        simHours={simHours}
        sceneProgress={progress}
      />
      <OpeningSequence
        kicker={kicker}
        title={title}
        subtitle={subtitle}
        soundtrackCredit={soundtrackCredit}
        includeGrain={includeGrain}
      />
    </AbsoluteFill>
  );
};
