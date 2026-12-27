import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";

import { BlackFadeVeil, CosmicLightSweep } from "../components/CinematicTransitions";

export interface TransitionSequenceProps {
  label?: string;
  accentColor?: string;
  maxVeilOpacity?: number;
}

export const TransitionSequence: React.FC<TransitionSequenceProps> = ({
  label,
  accentColor = "rgba(235, 198, 130, 0.42)",
  maxVeilOpacity = 0.72,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const mid = Math.max(1, Math.floor(durationInFrames / 2));
  const veilOpacity = interpolate(frame, [0, mid, Math.max(mid + 1, durationInFrames - 1)], [0, maxVeilOpacity, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <BlackFadeVeil opacity={veilOpacity} />
      <CosmicLightSweep accentColor={accentColor} />
      {label ? (
        <AbsoluteFill
          style={{
            justifyContent: "center",
            alignItems: "center",
            opacity: interpolate(veilOpacity, [0, maxVeilOpacity], [0, 1]),
            fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif",
            fontSize: 16,
            letterSpacing: 8,
            textTransform: "uppercase",
            color: "rgba(238, 244, 255, 0.88)",
            textShadow: "0 2px 18px rgba(0, 0, 0, 0.9)",
          }}
        >
          {label}
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};
