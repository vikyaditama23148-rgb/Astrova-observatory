import React from "react";
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

import { evaluateCinematicCamera } from "@/lib/cinematic/camera";
import {
  CINEMATIC_SCENES,
  formatTimecode,
  getActiveCueAtTime,
  getOpeningPhaseAtTime,
  getShotAtTime,
} from "@/lib/cinematic/timeline";
import { AstrovaCinematic3DStage } from "../adapters/AstrovaAssetAdapter";
import { FILM_I_AUDIO, type SolarSystemJourneyProps } from "../config/filmConfig";
import { ClosingSequence } from "../sequences/ClosingSequence";
import { OpeningSequence } from "../sequences/OpeningSequence";
import { SpaceJourneySequence } from "../sequences/SpaceJourneySequence";
import { TransitionSequence } from "../sequences/TransitionSequence";

export function getSolarSystemTotalDurationSec(props: SolarSystemJourneyProps): number {
  return (
    props.openingDurationSec +
    props.sunDurationSec +
    props.earthDurationSec +
    props.innerDurationSec +
    props.giantsDurationSec +
    props.beyondDurationSec +
    props.closingDurationSec
  );
}

function mapFrameToCanonicalFilm1Time(frame: number, fps: number, durations: number[]): number {
  const sec = frame / fps;
  let acc = 0;
  for (let i = 0; i < CINEMATIC_SCENES.length; i++) {
    const dur = Math.max(1, durations[i] ?? 1);
    const scene = CINEMATIC_SCENES[i];
    if (sec < acc + dur || i === CINEMATIC_SCENES.length - 1) {
      const localProgress = Math.min(1, Math.max(0, (sec - acc) / dur));
      return scene.startSec + localProgress * (scene.endSec - scene.startSec);
    }
    acc += dur;
  }
  return 0;
}

export const SolarSystemJourney: React.FC<SolarSystemJourneyProps> = (props) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const sceneDurations = [
    props.openingDurationSec,
    props.sunDurationSec,
    props.earthDurationSec,
    props.innerDurationSec,
    props.giantsDurationSec,
    props.beyondDurationSec,
    props.closingDurationSec,
  ];

  const canonicalElapsedSec = mapFrameToCanonicalFilm1Time(frame, fps, sceneDurations);
  const simHours = 420 + canonicalElapsedSec * 18;
  const cameraEval = evaluateCinematicCamera(canonicalElapsedSec, simHours);
  const activeShot = getShotAtTime(canonicalElapsedSec);
  const activeCue = getActiveCueAtTime(canonicalElapsedSec);
  const openingPhase = getOpeningPhaseAtTime(canonicalElapsedSec);

  const openingFrames = Math.max(1, Math.round(props.openingDurationSec * fps));
  const closingFrames = Math.max(1, Math.round(props.closingDurationSec * fps));
  const middleStart = openingFrames;
  const middleEnd = Math.max(middleStart + 1, durationInFrames - closingFrames);
  const middleFrames = Math.max(1, middleEnd - middleStart);

  // Compute scene boundary frame positions for subtle optical transitions
  const boundaryFrames: number[] = [];
  let accumSec = 0;
  for (let i = 0; i < sceneDurations.length - 1; i++) {
    accumSec += sceneDurations[i];
    boundaryFrames.push(Math.round(accumSec * fps));
  }

  return (
    <AbsoluteFill style={{ backgroundColor: "#02040a" }}>
      <AstrovaCinematic3DStage
        mode="film1"
        elapsedSec={canonicalElapsedSec}
        simHours={simHours}
      />

      {props.audioEnabled ? (
        <Audio
          src={staticFile(props.audioPublicPath)}
          volume={(f) => {
            const fadeInFrames = Math.max(1, Math.round(FILM_I_AUDIO.fadeInSec * fps));
            const fadeOutFrames = Math.max(1, Math.round(FILM_I_AUDIO.fadeOutSec * fps));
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

      {/* Scene 01: Grand Opening */}
      <Sequence from={0} durationInFrames={openingFrames}>
        <OpeningSequence
          kicker={
            openingPhase === "into-darkness"
              ? "DEEP SPACE OBSERVATORY"
              : openingPhase === "cosmic-awakening"
                ? "COSMIC AWAKENING"
                : "SCIENTIFIC CINEMATIC DOCUMENTARY"
          }
          title="ASTROVA"
          subtitle="A JOURNEY THROUGH THE SOLAR SYSTEM"
          includeGrain={props.includeGrain}
          darknessFadeInFrames={Math.round(3.5 * fps)}
        />
      </Sequence>

      {/* Scenes 02–06: Solar System Exploration */}
      <Sequence from={middleStart} durationInFrames={middleFrames}>
        <SpaceJourneySequence
          chapterCode={
            activeShot.sceneId === "the-sun"
              ? "SCENE 02 · THE SUN"
              : activeShot.sceneId === "our-home-earth"
                ? "SCENE 03 · OUR HOME, EARTH"
                : activeShot.sceneId === "inner-solar-system"
                  ? "SCENE 04 · INNER SOLAR SYSTEM"
                  : activeShot.sceneId === "giant-worlds"
                    ? "SCENE 05 · GIANT WORLDS"
                    : "SCENE 06 · BEYOND SOLAR SYSTEM"
          }
          chapterTitle={activeShot.displayName ?? "SOLAR SYSTEM"}
          timecode={formatTimecode(canonicalElapsedSec)}
          target={activeShot.target}
          displayName={activeShot.displayName}
          factLabel={activeShot.factLabel}
          subtitle={
            activeCue
              ? { subtitleEn: activeCue.subtitleEn, subtitleId: activeCue.subtitleId }
              : null
          }
          includeSubtitles={props.includeSubtitles}
          includeGrain={props.includeGrain}
          fadeBlack={cameraEval.fadeBlack}
          exposureBoost={Math.max(0, cameraEval.exposure - 1.0)}
        />
      </Sequence>

      {/* Optical Transitions at Scene Boundaries */}
      {boundaryFrames.map((boundaryFrame, idx) => {
        const transDur = Math.max(12, Math.round(fps * 0.85));
        const fromFrame = Math.max(0, boundaryFrame - Math.floor(transDur / 2));
        return (
          <Sequence key={`trans-${idx}`} from={fromFrame} durationInFrames={transDur}>
            <TransitionSequence maxVeilOpacity={0.42} />
          </Sequence>
        );
      })}

      {/* Scene 07: Final Signature */}
      <Sequence from={middleEnd} durationInFrames={closingFrames}>
        <ClosingSequence
          title="ASTROVA"
          subtitle="A JOURNEY THROUGH THE SOLAR SYSTEM"
          soundtrackCredit={`Soundtrack: ${FILM_I_AUDIO.title} — ${FILM_I_AUDIO.artist}`}
          includeGrain={props.includeGrain}
        />
      </Sequence>
    </AbsoluteFill>
  );
};
