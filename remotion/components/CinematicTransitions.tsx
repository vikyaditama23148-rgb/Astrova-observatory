import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";

export interface LetterboxFrameProps {
  barHeightPx?: number;
}

export const LetterboxFrame: React.FC<LetterboxFrameProps> = ({ barHeightPx = 38 }) => {
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: barHeightPx,
          background: "#000000",
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: barHeightPx,
          background: "#000000",
        }}
      />
    </AbsoluteFill>
  );
};

export interface BlackFadeVeilProps {
  opacity: number;
}

export const BlackFadeVeil: React.FC<BlackFadeVeilProps> = ({ opacity }) => {
  if (opacity <= 0.002) return null;
  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#000000",
        opacity: Math.min(1, Math.max(0, opacity)),
        pointerEvents: "none",
      }}
    />
  );
};

export interface CosmicLightSweepProps {
  accentColor?: string;
}

export const CosmicLightSweep: React.FC<CosmicLightSweepProps> = ({
  accentColor = "rgba(235, 198, 130, 0.35)",
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const progress = durationInFrames > 1 ? frame / (durationInFrames - 1) : 0;
  const xPercent = interpolate(progress, [0, 1], [-45, 145]);
  const alpha = interpolate(progress, [0, 0.35, 0.65, 1], [0, 1, 1, 0]);

  return (
    <AbsoluteFill style={{ pointerEvents: "none", overflow: "hidden" }}>
      <div
        style={{
          position: "absolute",
          top: "-20%",
          bottom: "-20%",
          left: `${xPercent}%`,
          width: "34%",
          transform: "skewX(-18deg)",
          background: `linear-gradient(90deg, transparent, ${accentColor}, transparent)`,
          opacity: alpha,
          filter: "blur(24px)",
        }}
      />
    </AbsoluteFill>
  );
};
