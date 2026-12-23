import {
  getActiveCueAtTime,
  getOpeningPhaseAtTime,
  getSceneAtTime,
  getShotAtTime,
} from "./timeline";

function envelope(t: number, start: number, end: number, fadeIn = 0.8, fadeOut = 0.8): number {
  if (t < start || t > end) return 0;
  const a = fadeIn > 0 ? Math.min(1, (t - start) / fadeIn) : 1;
  const b = fadeOut > 0 ? Math.min(1, (end - t) / fadeOut) : 1;
  return Math.max(0, Math.min(1, Math.min(a, b)));
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawSpacedCenteredText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  y: number,
  trackingPx: number,
): void {
  if (trackingPx <= 0.5) {
    ctx.fillText(text, cx, y);
    return;
  }
  const chars = [...text];
  let total = 0;
  const widths = chars.map((ch) => {
    const w = ctx.measureText(ch).width;
    total += w;
    return w;
  });
  total += trackingPx * Math.max(0, chars.length - 1);
  let x = cx - total / 2;
  const prevAlign = ctx.textAlign;
  ctx.textAlign = "left";
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], x, y);
    x += widths[i] + trackingPx;
  }
  ctx.textAlign = prevAlign;
}

/**
 * Composites the live WebGL frame plus documentary typography, educational cards,
 * optional subtitles, black fades, and closing VIKY ADITAMA credits onto a 2D target canvas.
 */
export function compositeCinematicFrame(
  ctx: CanvasRenderingContext2D,
  webglCanvas: HTMLCanvasElement,
  width: number,
  height: number,
  elapsedSec: number,
  fadeBlack: number,
  includeSubtitles: boolean,
): void {
  ctx.save();
  ctx.fillStyle = "#02030a";
  ctx.fillRect(0, 0, width, height);

  // Cover-fit the WebGL canvas into the 16:9 export frame
  const sw = webglCanvas.width || width;
  const sh = webglCanvas.height || height;
  const srcAspect = sw / sh;
  const dstAspect = width / height;
  let sx = 0, sy = 0, sWidth = sw, sHeight = sh;
  if (srcAspect > dstAspect) {
    sWidth = sh * dstAspect;
    sx = (sw - sWidth) / 2;
  } else if (srcAspect < dstAspect) {
    sHeight = sw / dstAspect;
    sy = (sh - sHeight) / 2;
  }
  ctx.drawImage(webglCanvas, sx, sy, sWidth, sHeight, 0, 0, width, height);

  // Black veil fade
  if (fadeBlack > 0.002) {
    ctx.fillStyle = `rgba(2, 3, 10, ${Math.min(1, Math.max(0, fadeBlack))})`;
    ctx.fillRect(0, 0, width, height);
  }

  const scale = height / 720;
  const scene = getSceneAtTime(elapsedSec);
  const shot = getShotAtTime(elapsedSec);
  const openingPhase = getOpeningPhaseAtTime(elapsedSec);
  const cue = includeSubtitles ? getActiveCueAtTime(elapsedSec) : null;

  ctx.textBaseline = "middle";
  ctx.textAlign = "center";

  // 1. Grand Opening typography (00-40s)
  if (scene.id === "grand-opening") {
    if (openingPhase === "cosmic-awakening") {
      const a = envelope(elapsedSec, 8, 18, 2.2, 1.8) * 0.85;
      if (a > 0.01) {
        ctx.save();
        ctx.globalAlpha = a;
        ctx.font = `300 ${Math.round(16 * scale)}px system-ui, -apple-system, sans-serif`;
        ctx.fillStyle = "#dae8ff";
        ctx.shadowColor = "rgba(0,0,0,0.9)";
        ctx.shadowBlur = 16 * scale;
        drawSpacedCenteredText(ctx, "A SCIENTIFIC DOCUMENTARY", width / 2, height * 0.5, 6 * scale);
        ctx.restore();
      }
    } else if (openingPhase === "astrova-identity") {
      const a = envelope(elapsedSec, 18, 25, 1.4, 1.1);
      if (a > 0.01) {
        ctx.save();
        ctx.globalAlpha = a;
        ctx.shadowColor = "rgba(0,0,0,0.92)";
        ctx.shadowBlur = 24 * scale;

        ctx.font = `300 ${Math.round(54 * scale)}px system-ui, -apple-system, sans-serif`;
        ctx.fillStyle = "#f6f9ff";
        drawSpacedCenteredText(ctx, "ASTROVA", width / 2, height * 0.45, 22 * scale);

        const ruleProg = Math.min(1, Math.max(0, (elapsedSec - 18.35) / 1.5));
        const ruleW = 240 * scale * ruleProg;
        const grad = ctx.createLinearGradient(width / 2 - ruleW / 2, 0, width / 2 + ruleW / 2, 0);
        grad.addColorStop(0, "rgba(127,208,255,0)");
        grad.addColorStop(0.5, "rgba(127,208,255,0.95)");
        grad.addColorStop(1, "rgba(127,208,255,0)");
        ctx.fillStyle = grad;
        ctx.fillRect(width / 2 - ruleW / 2, height * 0.515, ruleW, Math.max(1, 1.5 * scale));

        ctx.font = `400 ${Math.round(15 * scale)}px system-ui, -apple-system, sans-serif`;
        ctx.fillStyle = "#7fd0ff";
        drawSpacedCenteredText(ctx, "A JOURNEY THROUGH THE SOLAR SYSTEM", width / 2, height * 0.56, 5 * scale);
        ctx.restore();
      }
    }
  }

  // 2. Final Signature Credits (131-142s)
  if (scene.id === "final-signature") {
    const a = envelope(elapsedSec, 131, 142, 1.4, 2.0);
    if (a > 0.01) {
      ctx.save();
      ctx.globalAlpha = a;
      ctx.shadowColor = "rgba(0,0,0,0.92)";
      ctx.shadowBlur = 20 * scale;

      ctx.font = `300 ${Math.round(44 * scale)}px system-ui, -apple-system, sans-serif`;
      ctx.fillStyle = "#f6f9ff";
      drawSpacedCenteredText(ctx, "ASTROVA", width / 2, height * 0.29, 16 * scale);

      ctx.font = `400 ${Math.round(14 * scale)}px system-ui, -apple-system, sans-serif`;
      ctx.fillStyle = "#7fd0ff";
      drawSpacedCenteredText(ctx, "A JOURNEY THROUGH THE SOLAR SYSTEM", width / 2, height * 0.36, 4.5 * scale);

      const ruleW = 240 * scale;
      const grad = ctx.createLinearGradient(width / 2 - ruleW / 2, 0, width / 2 + ruleW / 2, 0);
      grad.addColorStop(0, "rgba(127,208,255,0)");
      grad.addColorStop(0.5, "rgba(127,208,255,0.9)");
      grad.addColorStop(1, "rgba(127,208,255,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(width / 2 - ruleW / 2, height * 0.425, ruleW, Math.max(1, 1.5 * scale));

      ctx.font = `400 ${Math.round(12 * scale)}px system-ui, -apple-system, sans-serif`;
      ctx.fillStyle = "#9fb0c8";
      drawSpacedCenteredText(ctx, "CREATED BY", width / 2, height * 0.49, 4 * scale);

      ctx.font = `500 ${Math.round(34 * scale)}px system-ui, -apple-system, sans-serif`;
      ctx.fillStyle = "#ffffff";
      drawSpacedCenteredText(ctx, "VIKY ADITAMA", width / 2, height * 0.565, 6 * scale);

      ctx.font = `400 ${Math.round(13 * scale)}px system-ui, -apple-system, sans-serif`;
      ctx.fillStyle = "#cddaf0";
      drawSpacedCenteredText(ctx, "PROYEK SKRIPSI S1", width / 2, height * 0.65, 2.5 * scale);
      drawSpacedCenteredText(ctx, "PROGRAM STUDI PENDIDIKAN GURU SEKOLAH DASAR", width / 2, height * 0.695, 2.5 * scale);

      ctx.font = `400 ${Math.round(11 * scale)}px system-ui, -apple-system, sans-serif`;
      ctx.fillStyle = "#9fb0c8";
      drawSpacedCenteredText(ctx, "SOUNDTRACK: SPACEDOCK — PRIMALHOUSEMUSIC", width / 2, height * 0.76, 2 * scale);

      ctx.restore();
    }
  }

  // 3. Educational Card + Optional Subtitles (Scenes 02-06 & Opening Journey cue)
  const showCredits = scene.id === "final-signature";
  const eduTitle = shot.displayName ?? scene.title;
  const eduBody = scene.educationalMessage ?? shot.factLabel ?? null;

  let bottomCursor = height - 28 * scale;

  if (cue && !showCredits) {
    ctx.save();
    ctx.font = `400 ${Math.round(15 * scale)}px system-ui, -apple-system, sans-serif`;
    const lines = wrapText(ctx, cue.subtitleId, width * 0.62);
    const lh = 21 * scale;
    const boxH = lines.length * lh + 14 * scale;
    const boxW = Math.min(width * 0.7, Math.max(...lines.map((l) => ctx.measureText(l).width)) + 34 * scale);
    const bx = (width - boxW) / 2;
    const by = bottomCursor - boxH;

    ctx.fillStyle = "rgba(2, 3, 10, 0.78)";
    drawRoundedRect(ctx, bx, by, boxW, boxH, 8 * scale);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
    ctx.lineWidth = Math.max(1, scale);
    ctx.stroke();

    ctx.fillStyle = "#f4f7ff";
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], width / 2, by + 7 * scale + (i + 0.5) * lh);
    }
    bottomCursor = by - 10 * scale;
    ctx.restore();
  }

  if (!showCredits && eduBody) {
    const a = envelope(elapsedSec, shot.startSec, shot.endSec, 0.7, 0.6);
    if (a > 0.01) {
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `400 ${Math.round(15 * scale)}px system-ui, -apple-system, sans-serif`;
      const lines = wrapText(ctx, eduBody, width * 0.56);
      const lh = 20 * scale;
      const titleH = 20 * scale;
      const boxH = titleH + lines.length * lh + 18 * scale;
      const boxW = Math.min(width * 0.64, Math.max(260 * scale, ...lines.map((l) => ctx.measureText(l).width)) + 42 * scale);
      const bx = (width - boxW) / 2;
      const by = bottomCursor - boxH;

      ctx.fillStyle = "rgba(6, 10, 20, 0.66)";
      drawRoundedRect(ctx, bx, by, boxW, boxH, 10 * scale);
      ctx.fill();
      ctx.strokeStyle = "rgba(127, 208, 255, 0.25)";
      ctx.lineWidth = Math.max(1, scale);
      ctx.stroke();

      ctx.font = `600 ${Math.round(12.5 * scale)}px system-ui, -apple-system, sans-serif`;
      ctx.fillStyle = "#7fd0ff";
      drawSpacedCenteredText(ctx, eduTitle.toUpperCase(), width / 2, by + 16 * scale, 3 * scale);

      ctx.font = `400 ${Math.round(14.5 * scale)}px system-ui, -apple-system, sans-serif`;
      ctx.fillStyle = "#eef4ff";
      for (let i = 0; i < lines.length; i++) {
        ctx.fillText(lines[i], width / 2, by + 32 * scale + (i + 0.5) * lh);
      }
      ctx.restore();
    }
  }

  ctx.restore();
}
