import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";

import { AstrovaCinematic3DStage } from "../adapters/AstrovaAssetAdapter";
import type { IntroOutroProps } from "../config/filmConfig";
import { ClosingSequence } from "../sequences/ClosingSequence";

export const CinematicOutro: React.FC<IntroOutroProps> = ({
  title,
  subtitle,
  soundtrackCredit,
  includeGrain,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const elapsedSec = frame / fps;
  const simHours = 860 + elapsedSec * 12;
  const progress = durationInFrames > 1 ? frame / (durationInFrames - 1) : 0;

  return (
    <AbsoluteFill style={{ backgroundColor: "#02040a" }}>
      <AstrovaCinematic3DStage
        mode="outro"
        elapsedSec={elapsedSec}
        simHours={simHours}
        sceneProgress={progress}
      />
      <ClosingSequence
        title={title}
        subtitle={subtitle}
        soundtrackCredit={soundtrackCredit}
        includeGrain={includeGrain}
      />
    </AbsoluteFill>
  );
};
