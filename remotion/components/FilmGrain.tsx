import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";

export interface FilmGrainProps {
  enabled?: boolean;
  grainOpacity?: number;
  vignetteOpacity?: number;
  exposureBoost?: number;
  impactPulse?: number;
}

export const FilmGrain: React.FC<FilmGrainProps> = ({
  enabled = true,
  grainOpacity = 0.045,
  vignetteOpacity = 0.62,
  exposureBoost = 0,
  impactPulse = 0,
}) => {
  const frame = useCurrentFrame();

  // Deterministic per-frame seed shift for film grain without random Math.random() flicker.
  const seed = (frame % 24) + 1;
  const shiftX = ((frame * 17) % 19) - 9;
  const shiftY = ((frame * 29) % 19) - 9;

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {/* Radial cinematic vignette */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse at center, rgba(0,0,0,0) 48%, rgba(2,4,10,${vignetteOpacity}) 100%)`,
        }}
      />

      {/* Subtle warm/cool atmospheric grading */}
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(180deg, rgba(8,14,32,0.18) 0%, rgba(0,0,0,0) 28%, rgba(0,0,0,0) 74%, rgba(3,6,16,0.34) 100%)",
        }}
      />

      {/* Controlled highlight exposure & cosmic impact flash */}
      {exposureBoost > 0 || impactPulse > 0 ? (
        <AbsoluteFill
          style={{
            background: `radial-gradient(circle at 50% 50%, rgba(255,244,218,${Math.min(
              0.38,
              exposureBoost * 0.16 + impactPulse * 0.28,
            )}) 0%, rgba(255,220,170,0) 68%)`,
            mixBlendMode: "screen",
          }}
        />
      ) : null}

      {/* Deterministic organic film grain */}
      {enabled ? (
        <svg
          width="100%"
          height="100%"
          style={{
            position: "absolute",
            inset: -16,
            width: "calc(100% + 32px)",
            height: "calc(100% + 32px)",
            opacity: grainOpacity,
            transform: `translate(${shiftX}px, ${shiftY}px)`,
            mixBlendMode: "overlay",
          }}
        >
          <filter id={`astrova-film-grain-${seed}`}>
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.82"
              numOctaves={2}
              seed={seed}
              stitchTiles="stitch"
            />
            <feColorMatrix type="saturate" values="0" />
          </filter>
          <rect width="100%" height="100%" filter={`url(#astrova-film-grain-${seed})`} />
        </svg>
      ) : null}
    </AbsoluteFill>
  );
};
