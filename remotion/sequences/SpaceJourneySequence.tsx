import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";

import { CinematicOverlay, type SubtitlePayload } from "../components/CinematicOverlay";
import type { CinematicTargetId } from "@/lib/cinematic/timeline";

export interface SpaceJourneySequenceProps {
  chapterCode: string;
  chapterTitle: string;
  epochLabel?: string;
  timecode?: string;
  target?: CinematicTargetId;
  displayName?: string;
  factLabel?: string;
  educationalMessage?: string;
  subtitle?: SubtitlePayload | null;
  includeSubtitles?: boolean;
  includeGrain?: boolean;
  fadeBlack?: number;
  exposureBoost?: number;
  impactPulse?: number;
}

export const SpaceJourneySequence: React.FC<SpaceJourneySequenceProps> = (props) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const resolvedTimecode =
    props.timecode ??
    (() => {
      const totalSec = Math.floor(frame / fps);
      const mins = Math.floor(totalSec / 60);
      const secs = totalSec % 60;
      return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    })();

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <CinematicOverlay
        chapterCode={props.chapterCode}
        chapterTitle={props.chapterTitle}
        epochLabel={props.epochLabel}
        timecode={resolvedTimecode}
        target={props.target}
        displayName={props.displayName}
        factLabel={props.factLabel}
        educationalMessage={props.educationalMessage}
        subtitle={props.subtitle}
        includeSubtitles={props.includeSubtitles}
        includeGrain={props.includeGrain}
        fadeBlack={props.fadeBlack}
        exposureBoost={props.exposureBoost}
        impactPulse={props.impactPulse}
      />
    </AbsoluteFill>
  );
};
