import React from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";

import { PLANET_BY_ID, SUN, isPlanetId } from "@/data/planets";
import type { CinematicTargetId } from "@/lib/cinematic/timeline";

export interface LowerThirdProps {
  target: CinematicTargetId;
  displayName?: string;
  factLabel?: string;
  educationalMessage?: string;
  accentColor?: string;
}

function formatPlanetMetrics(target: CinematicTargetId): {
  title: string;
  classification: string;
  stats: string;
  fact: string;
} | null {
  if (target === "sun") {
    return {
      title: `THE SUN · ${SUN.name.toUpperCase()}`,
      classification: "G2V MAIN-SEQUENCE STAR",
      stats: `RADIUS ${SUN.radiusKm.toLocaleString("en-US")} KM · 99.8% SOLAR MASS`,
      fact: SUN.facts[0],
    };
  }
  if (isPlanetId(target)) {
    const p = PLANET_BY_ID[target];
    return {
      title: `${target.toUpperCase()} · ${p.name.toUpperCase()}`,
      classification: p.kind.toUpperCase(),
      stats: `${p.semiMajorAxisAu} AU · R = ${p.radiusKm.toLocaleString("en-US")} KM · ${p.moonCount} MOONS`,
      fact: p.facts[0],
    };
  }
  return null;
}

export const LowerThird: React.FC<LowerThirdProps> = ({
  target,
  displayName,
  factLabel,
  educationalMessage,
  accentColor = "#e7c47a",
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const metrics = formatPlanetMetrics(target);
  if (!metrics && !displayName && !educationalMessage) {
    return null;
  }

  const entrance = spring({
    frame,
    fps,
    config: { damping: 22, stiffness: 95 },
    durationInFrames: 24,
  });

  const heading = displayName ?? metrics?.title ?? "";
  const subheading = factLabel ?? metrics?.classification ?? "ASTROVA SCIENTIFIC LOG";
  const detailLine = metrics?.stats ?? educationalMessage ?? "";
  const noteLine = educationalMessage ?? metrics?.fact ?? "";

  return (
    <div
      style={{
        position: "absolute",
        left: 72,
        bottom: 132,
        maxWidth: 640,
        opacity: entrance,
        transform: `translateY(${(1 - entrance) * 16}px)`,
        padding: "16px 22px",
        borderRadius: 12,
        border: "1px solid rgba(255, 255, 255, 0.14)",
        borderLeft: `3px solid ${accentColor}`,
        background: "linear-gradient(135deg, rgba(6, 10, 22, 0.78), rgba(10, 16, 34, 0.54))",
        backdropFilter: "blur(8px)",
        color: "#f4f7ff",
        fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif",
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          fontSize: 11,
          fontWeight: 600,
          letterSpacing: 3.8,
          textTransform: "uppercase",
          color: accentColor,
          marginBottom: 4,
        }}
      >
        {subheading}
      </div>

      <div
        style={{
          fontSize: 26,
          fontWeight: 500,
          letterSpacing: 3,
          textTransform: "uppercase",
          lineHeight: 1.15,
        }}
      >
        {heading}
      </div>

      {detailLine ? (
        <div
          style={{
            marginTop: 6,
            fontSize: 12,
            letterSpacing: 2.2,
            color: "rgba(214, 226, 250, 0.78)",
            textTransform: "uppercase",
          }}
        >
          {detailLine}
        </div>
      ) : null}

      {noteLine ? (
        <div
          style={{
            marginTop: 8,
            fontSize: 14,
            lineHeight: 1.45,
            color: "rgba(235, 241, 255, 0.88)",
          }}
        >
          {noteLine}
        </div>
      ) : null}
    </div>
  );
};
