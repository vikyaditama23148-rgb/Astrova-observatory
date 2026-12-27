import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

export interface CinematicTitleLockupProps {
  kicker?: string;
  title: string;
  subtitle?: string;
  soundtrackCredit?: string;
  align?: "center" | "left";
  accentColor?: string;
}

export const CinematicTitleLockup: React.FC<CinematicTitleLockupProps> = ({
  kicker,
  title,
  subtitle,
  soundtrackCredit,
  align = "center",
  accentColor = "#e7c47a",
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const introProgress = spring({
    frame,
    fps,
    config: { damping: 24, stiffness: 80, mass: 1.1 },
    durationInFrames: Math.min(48, Math.max(12, Math.floor(durationInFrames * 0.45))),
  });

  const fadeOut =
    durationInFrames > 30
      ? interpolate(frame, [durationInFrames - 22, durationInFrames - 1], [1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 1;

  const opacity = introProgress * fadeOut;
  const translateY = interpolate(introProgress, [0, 1], [22, 0]);
  const letterSpacingPx = interpolate(frame, [0, durationInFrames], [18, 26], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const lineWidthPct = interpolate(introProgress, [0, 1], [0, 100]);

  const isCenter = align === "center";

  return (
    <AbsoluteFill
      style={{
        justifyContent: "center",
        alignItems: isCenter ? "center" : "flex-start",
        padding: isCenter ? "0 8%" : "0 10%",
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          opacity,
          transform: `translateY(${translateY}px)`,
          textAlign: isCenter ? "center" : "left",
          maxWidth: 1180,
          color: "#f6f8fc",
          fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif",
        }}
      >
        {kicker ? (
          <div
            style={{
              fontSize: 15,
              fontWeight: 600,
              letterSpacing: 7,
              textTransform: "uppercase",
              color: accentColor,
              marginBottom: 18,
              textShadow: "0 2px 16px rgba(0,0,0,0.8)",
            }}
          >
            {kicker}
          </div>
        ) : null}

        <div
          style={{
            fontSize: 88,
            fontWeight: 300,
            letterSpacing: letterSpacingPx,
            textTransform: "uppercase",
            lineHeight: 1.05,
            textShadow: "0 12px 42px rgba(0, 0, 0, 0.85)",
          }}
        >
          {title}
        </div>

        <div
          style={{
            height: 1.5,
            width: `${lineWidthPct * 0.42}%`,
            minWidth: 120,
            margin: isCenter ? "24px auto" : "24px 0",
            background: `linear-gradient(90deg, transparent, ${accentColor}, transparent)`,
            opacity: 0.85,
          }}
        />

        {subtitle ? (
          <div
            style={{
              fontSize: 22,
              fontWeight: 400,
              letterSpacing: 5,
              textTransform: "uppercase",
              color: "rgba(236, 242, 255, 0.84)",
              textShadow: "0 4px 24px rgba(0,0,0,0.9)",
            }}
          >
            {subtitle}
          </div>
        ) : null}

        {soundtrackCredit ? (
          <div
            style={{
              marginTop: 22,
              fontSize: 14,
              letterSpacing: 3.5,
              textTransform: "uppercase",
              color: "rgba(186, 206, 240, 0.68)",
            }}
          >
            {soundtrackCredit}
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

export interface ChapterBadgeProps {
  code: string;
  title: string;
  epochLabel?: string;
  timecode?: string;
}

export const ChapterBadge: React.FC<ChapterBadgeProps> = ({
  code,
  title,
  epochLabel,
  timecode,
}) => {
  return (
    <div
      style={{
        position: "absolute",
        top: 56,
        left: 72,
        right: 72,
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-start",
        pointerEvents: "none",
        fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif",
      }}
    >
      <div
        style={{
          borderLeft: "2px solid rgba(231, 196, 122, 0.82)",
          paddingLeft: 16,
          textShadow: "0 2px 14px rgba(0,0,0,0.95)",
        }}
      >
        <div
          style={{
            fontSize: 12,
            fontWeight: 600,
            letterSpacing: 4.5,
            color: "rgba(231, 196, 122, 0.92)",
            textTransform: "uppercase",
            marginBottom: 4,
          }}
        >
          {code}
          {epochLabel ? ` · ${epochLabel}` : ""}
        </div>
        <div
          style={{
            fontSize: 21,
            fontWeight: 500,
            letterSpacing: 4,
            color: "rgba(244, 247, 255, 0.92)",
            textTransform: "uppercase",
          }}
        >
          {title}
        </div>
      </div>

      {timecode ? (
        <div
          style={{
            fontSize: 13,
            fontVariantNumeric: "tabular-nums",
            letterSpacing: 3,
            color: "rgba(216, 228, 252, 0.65)",
            padding: "6px 12px",
            borderRadius: 999,
            border: "1px solid rgba(255, 255, 255, 0.12)",
            background: "rgba(5, 8, 18, 0.42)",
          }}
        >
          {timecode}
        </div>
      ) : null}
    </div>
  );
};
