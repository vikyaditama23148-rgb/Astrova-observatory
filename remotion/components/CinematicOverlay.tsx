import React from "react";
import { AbsoluteFill } from "remotion";

import type { CinematicTargetId } from "@/lib/cinematic/timeline";
import { ChapterBadge, CinematicTitleLockup } from "./CinematicTypography";
import { BlackFadeVeil, LetterboxFrame } from "./CinematicTransitions";
import { FilmGrain } from "./FilmGrain";
import { LowerThird } from "./LowerThird";

export interface SubtitlePayload {
  subtitleEn: string;
  subtitleId: string;
}

export interface CinematicOverlayProps {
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
  showCredits?: boolean;
  creditsPrimaryTitle?: string;
  creditsSubtitle?: string;
  creditsSoundtrack?: string;
}

export const CinematicOverlay: React.FC<CinematicOverlayProps> = ({
  chapterCode,
  chapterTitle,
  epochLabel,
  timecode,
  target,
  displayName,
  factLabel,
  educationalMessage,
  subtitle,
  includeSubtitles = true,
  includeGrain = true,
  fadeBlack = 0,
  exposureBoost = 0,
  impactPulse = 0,
  showCredits = false,
  creditsPrimaryTitle = "ASTROVA",
  creditsSubtitle = "A JOURNEY THROUGH THE SOLAR SYSTEM",
  creditsSoundtrack,
}) => {
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <FilmGrain
        enabled={includeGrain}
        exposureBoost={exposureBoost}
        impactPulse={impactPulse}
      />

      <ChapterBadge
        code={chapterCode}
        title={chapterTitle}
        epochLabel={epochLabel}
        timecode={timecode}
      />

      {target && target !== "deep-space" && target !== "credits" ? (
        <LowerThird
          target={target}
          displayName={displayName}
          factLabel={factLabel}
          educationalMessage={educationalMessage}
        />
      ) : null}

      {includeSubtitles && subtitle ? (
        <div
          style={{
            position: "absolute",
            left: "12%",
            right: "12%",
            bottom: 58,
            textAlign: "center",
            fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif",
            textShadow: "0 2px 14px rgba(0, 0, 0, 0.96)",
          }}
        >
          <div
            style={{
              display: "inline-block",
              padding: "10px 22px",
              borderRadius: 10,
              background: "rgba(4, 7, 15, 0.62)",
              border: "1px solid rgba(255, 255, 255, 0.1)",
            }}
          >
            <div style={{ fontSize: 22, fontWeight: 500, color: "#ffffff", lineHeight: 1.35 }}>
              {subtitle.subtitleId}
            </div>
            <div
              style={{
                marginTop: 4,
                fontSize: 15,
                fontWeight: 400,
                color: "rgba(212, 224, 248, 0.78)",
              }}
            >
              {subtitle.subtitleEn}
            </div>
          </div>
        </div>
      ) : null}

      {showCredits ? (
        <AbsoluteFill
          style={{
            justifyContent: "center",
            alignItems: "center",
            background: "radial-gradient(circle at center, rgba(6,10,24,0.52), rgba(2,4,10,0.82))",
          }}
        >
          <CinematicTitleLockup
            kicker="CREATED BY VIKY ADITAMA · PROYEK SKRIPSI S1"
            title={creditsPrimaryTitle}
            subtitle={`${creditsSubtitle} · PROGRAM STUDI PENDIDIKAN GURU SEKOLAH DASAR`}
            soundtrackCredit={creditsSoundtrack}
          />
        </AbsoluteFill>
      ) : null}

      <BlackFadeVeil opacity={fadeBlack} />
      <LetterboxFrame barHeightPx={36} />
    </AbsoluteFill>
  );
};
