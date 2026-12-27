import React from "react";
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

import { evaluateCinematic2Camera } from "@/lib/cinematic2/camera";
import {
  CINEMATIC2_ACTS,
  CINEMATIC2_SOUNDTRACK_META,
  formatCinematic2Timecode,
  getActAtTime,
  getCinematic2CueAtTime,
} from "@/lib/cinematic2/timeline";
import { AstrovaCinematic3DStage } from "../adapters/AstrovaAssetAdapter";
import { FILM_II_AUDIO, type CosmicJourneyProps } from "../config/filmConfig";
import { ClosingSequence } from "../sequences/ClosingSequence";
import { OpeningSequence } from "../sequences/OpeningSequence";
import { SpaceJourneySequence } from "../sequences/SpaceJourneySequence";
import { TransitionSequence } from "../sequences/TransitionSequence";

export function getCosmicJourneyTotalDurationSec(props: CosmicJourneyProps): number {
  return (
    props.act1DurationSec +
    props.act2DurationSec +
    props.act3DurationSec +
    props.act4DurationSec +
    props.act5DurationSec +
    props.act6DurationSec +
    props.act7DurationSec
  );
}

function mapFrameToCanonicalFilm2Time(frame: number, fps: number, durations: number[]): number {
  const sec = frame / fps;
  let acc = 0;
  for (let i = 0; i < CINEMATIC2_ACTS.length; i++) {
    const dur = Math.max(1, durations[i] ?? 1);
    const act = CINEMATIC2_ACTS[i];
    if (sec < acc + dur || i === CINEMATIC2_ACTS.length - 1) {
      const localProgress = Math.min(1, Math.max(0, (sec - acc) / dur));
      return act.startSec + localProgress * (act.endSec - act.startSec);
    }
    acc += dur;
  }
  return 0;
}

export const CosmicJourney: React.FC<CosmicJourneyProps> = (props) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const actDurations = [
    props.act1DurationSec,
    props.act2DurationSec,
    props.act3DurationSec,
    props.act4DurationSec,
    props.act5DurationSec,
    props.act6DurationSec,
    props.act7DurationSec,
  ];

  const canonicalElapsedSec = mapFrameToCanonicalFilm2Time(frame, fps, actDurations);
  const simHours = 640 + canonicalElapsedSec * 20;
  const cameraEval = evaluateCinematic2Camera(canonicalElapsedSec, simHours);
  const activeAct = getActAtTime(canonicalElapsedSec);
  const activeCue = getCinematic2CueAtTime(canonicalElapsedSec);

  const act1Frames = Math.max(1, Math.round(props.act1DurationSec * fps));
  const closingTailFrames = Math.max(1, Math.round(Math.min(props.act7DurationSec * 0.48, 12) * fps));
  const middleStart = act1Frames;
  const middleEnd = Math.max(middleStart + 1, durationInFrames - closingTailFrames);
  const middleFrames = Math.max(1, middleEnd - middleStart);

  const actBoundaryFrames: number[] = [];
  let accumSec = 0;
  for (let i = 0; i < actDurations.length - 1; i++) {
    accumSec += actDurations[i];
    actBoundaryFrames.push(Math.round(accumSec * fps));
  }

  return (
    <AbsoluteFill style={{ backgroundColor: "#02040a" }}>
      <AstrovaCinematic3DStage
        mode="film2"
        elapsedSec={canonicalElapsedSec}
        simHours={simHours}
      />

      {props.audioEnabled ? (
        <Audio
          src={staticFile(props.audioPublicPath)}
          volume={(f) => {
            const fadeInFrames = Math.max(1, Math.round(FILM_II_AUDIO.fadeInSec * fps));
            const fadeOutFrames = Math.max(1, Math.round(FILM_II_AUDIO.fadeOutSec * fps));
            const fadeInGain = interpolate(f, [0, fadeInFrames], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
            const fadeOutGain = interpolate(
              f,
              [Math.max(0, durationInFrames - fadeOutFrames), durationInFrames - 1],
              [1, 0],
              { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
            );
            return props.audioVolume * fadeInGain * fadeOutGain;
          }}
        />
      ) : null}

      {/* Act 01: Before Everything */}
      <Sequence from={0} durationInFrames={act1Frames}>
        <OpeningSequence
          kicker="ASTROVA CINEMATIC II · THE ORIGIN OF EVERYTHING"
          title="INFINITE SPACE"
          subtitle={CINEMATIC2_ACTS[0].epochLabel}
          soundtrackCredit={`Music: ${CINEMATIC2_SOUNDTRACK_META.title} — ${CINEMATIC2_SOUNDTRACK_META.artist}`}
          includeGrain={props.includeGrain}
          darknessFadeInFrames={Math.round(3.0 * fps)}
        />
      </Sequence>

      {/* Acts 02–07: Cosmic Evolution Narrative */}
      <Sequence from={middleStart} durationInFrames={middleFrames}>
        <SpaceJourneySequence
          chapterCode={activeAct.code}
          chapterTitle={activeAct.title}
          epochLabel={activeAct.epochLabel}
          timecode={formatCinematic2Timecode(canonicalElapsedSec)}
          target={canonicalElapsedSec > 130 ? "earth" : "wide-system"}
          displayName={activeAct.title}
          factLabel={activeAct.cameraTechnique}
          educationalMessage={activeAct.caption}
          subtitle={
            activeCue
              ? { subtitleEn: activeCue.subtitleEn, subtitleId: activeCue.subtitleId }
              : null
          }
          includeSubtitles={props.includeSubtitles}
          includeGrain={props.includeGrain}
          fadeBlack={cameraEval.fadeBlack}
          exposureBoost={Math.max(0, cameraEval.exposure - 1.0)}
          impactPulse={cameraEval.impactPulse}
        />
      </Sequence>

      {actBoundaryFrames.map((boundaryFrame, idx) => {
        const transDur = Math.max(14, Math.round(fps * 0.9));
        const fromFrame = Math.max(0, boundaryFrame - Math.floor(transDur / 2));
        return (
          <Sequence key={`act-trans-${idx}`} from={fromFrame} durationInFrames={transDur}>
            <TransitionSequence
              accentColor="rgba(162, 198, 255, 0.42)"
              maxVeilOpacity={0.45}
            />
          </Sequence>
        );
      })}

      {/* Closing Dedication */}
      <Sequence from={middleEnd} durationInFrames={closingTailFrames}>
        <ClosingSequence
          title="WE ARE THE UNIVERSE"
          subtitle="ASTROVA OBSERVATORY · THE ORIGIN OF EVERYTHING"
          soundtrackCredit={`Soundtrack: ${CINEMATIC2_SOUNDTRACK_META.title} — ${CINEMATIC2_SOUNDTRACK_META.artist}`}
          includeGrain={props.includeGrain}
        />
      </Sequence>
    </AbsoluteFill>
  );
};
