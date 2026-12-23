import { ArrayBufferTarget, Muxer } from "mp4-muxer";
import { SOUNDTRACK_URL } from "./audio";
import { compositeCinematicFrame } from "./compositeOverlay";
import { CINEMATIC_DURATION_SEC } from "./timeline";

export type ExportResolution = "720p" | "1080p";

export interface ExportProgress {
  phase: "preparing" | "audio" | "rendering" | "finalizing";
  percent: number;
  message: string;
}

export interface ExportContext {
  webglCanvas: HTMLCanvasElement;
  renderSceneAtTime: (elapsedSec: number) => { fadeBlack: number };
  resolution: ExportResolution;
  includeSubtitles: boolean;
  signal: AbortSignal;
  onProgress: (p: ExportProgress) => void;
}

const FPS = 30;
const OPENING_FADE_IN_SEC = 1.8;
const CLOSING_FADE_START_SEC = 139.6;

export function isMp4ExportSupported(): boolean {
  if (typeof window === "undefined") return false;
  const hasWebCodecs =
    typeof VideoEncoder !== "undefined" &&
    typeof VideoFrame !== "undefined" &&
    typeof AudioEncoder !== "undefined" &&
    typeof AudioData !== "undefined";
  const hasMediaRecMp4 =
    typeof MediaRecorder !== "undefined" &&
    typeof MediaRecorder.isTypeSupported === "function" &&
    MediaRecorder.isTypeSupported("video/mp4");
  return hasWebCodecs || hasMediaRecMp4;
}

async function pickVideoConfig(width: number, height: number, bitrate: number): Promise<VideoEncoderConfig | null> {
  const candidates = ["avc1.4d002a", "avc1.42001f", "avc1.640028", "avc1.42e01f"];
  for (const codec of candidates) {
    try {
      const cfg: VideoEncoderConfig = {
        codec,
        width,
        height,
        bitrate,
        framerate: FPS,
        avc: { format: "avc" },
      };
      const sup = await VideoEncoder.isConfigSupported(cfg);
      if (sup.supported) return sup.config ?? cfg;
    } catch {
      /* try next profile */
    }
  }
  return null;
}

async function pickAudioConfig(
  srcSampleRate: number,
  channels: number,
): Promise<{ muxCodec: "aac" | "opus"; config: AudioEncoderConfig } | null> {
  const aacCandidates = [srcSampleRate, 44100, 48000];
  for (const sr of aacCandidates) {
    try {
      const cfg: AudioEncoderConfig = {
        codec: "mp4a.40.2",
        sampleRate: sr,
        numberOfChannels: channels,
        bitrate: 192_000,
      };
      const sup = await AudioEncoder.isConfigSupported(cfg);
      if (sup.supported) return { muxCodec: "aac", config: sup.config ?? cfg };
    } catch {
      /* ignore */
    }
  }

  try {
    const opusCfg: AudioEncoderConfig = {
      codec: "opus",
      sampleRate: 48_000,
      numberOfChannels: channels,
      bitrate: 160_000,
    };
    const sup = await AudioEncoder.isConfigSupported(opusCfg);
    if (sup.supported) return { muxCodec: "opus", config: sup.config ?? opusCfg };
  } catch {
    /* ignore */
  }
  return null;
}

async function decodeAndPrepareSoundtrack(targetSampleRate: number | null): Promise<AudioBuffer | null> {
  const res = await fetch(SOUNDTRACK_URL);
  if (!res.ok) return null;
  const raw = await res.arrayBuffer();

  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  const ctx = new AudioCtx();
  try {
    const decoded = await ctx.decodeAudioData(raw);
    const sr = targetSampleRate ?? decoded.sampleRate;
    const totalSamples = Math.ceil(CINEMATIC_DURATION_SEC * sr);
    const channels = Math.min(2, Math.max(1, decoded.numberOfChannels));

    const offline = new OfflineAudioContext(channels, totalSamples, sr);
    const src = offline.createBufferSource();
    src.buffer = decoded;
    src.connect(offline.destination);
    src.start(0);
    const rendered = await offline.startRendering();

    // Apply natural opening fade-in (1.8s) and gentle ending fade without truncating the final phrase
    const fadeInSamples = Math.floor(OPENING_FADE_IN_SEC * sr);
    const fadeStartSample = Math.floor(CLOSING_FADE_START_SEC * sr);
    const fadeEndSample = Math.min(rendered.length, Math.floor(decoded.duration * sr));
    for (let ch = 0; ch < rendered.numberOfChannels; ch++) {
      const data = rendered.getChannelData(ch);
      for (let i = 0; i < fadeInSamples && i < data.length; i++) {
        data[i] *= i / fadeInSamples;
      }
      if (fadeEndSample > fadeStartSample) {
        const span = fadeEndSample - fadeStartSample;
        for (let i = fadeStartSample; i < fadeEndSample && i < data.length; i++) {
          data[i] *= Math.max(0, 1 - (i - fadeStartSample) / span);
        }
      }
    }
    return rendered;
  } finally {
    await ctx.close().catch(() => {});
  }
}

function yieldFrame(): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, 0);
  });
}

function waitEncoderQueue(encoder: VideoEncoder, maxQueue = 6): Promise<void> {
  if (encoder.encodeQueueSize <= maxQueue) return Promise.resolve();
  return new Promise((resolve) => {
    const check = () => {
      if (encoder.encodeQueueSize <= maxQueue || encoder.state === "closed") resolve();
      else window.setTimeout(check, 8);
    };
    window.setTimeout(check, 8);
  });
}

async function encodeWebCodecsMp4(ctx: ExportContext): Promise<Blob> {
  const { webglCanvas, renderSceneAtTime, resolution, includeSubtitles, signal, onProgress } = ctx;
  const width = resolution === "1080p" ? 1920 : 1280;
  const height = resolution === "1080p" ? 1080 : 720;
  const bitrate = resolution === "1080p" ? 9_500_000 : 5_500_000;

  onProgress({ phase: "preparing", percent: 1, message: "Memeriksa dukungan encoder MP4…" });
  const videoCfg = await pickVideoConfig(width, height, bitrate);
  if (!videoCfg) {
    throw new Error("Encoder video H.264 (WebCodecs) tidak didukung di peramban ini.");
  }

  onProgress({ phase: "audio", percent: 3, message: "Memproses soundtrack Spacedock…" });
  const rawAudio = await decodeAndPrepareSoundtrack(null).catch(() => null);
  let audioChoice: { muxCodec: "aac" | "opus"; config: AudioEncoderConfig } | null = null;
  let preparedAudio = rawAudio;

  if (rawAudio && typeof AudioEncoder !== "undefined") {
    audioChoice = await pickAudioConfig(rawAudio.sampleRate, rawAudio.numberOfChannels);
    if (audioChoice && audioChoice.config.sampleRate !== rawAudio.sampleRate) {
      preparedAudio = await decodeAndPrepareSoundtrack(audioChoice.config.sampleRate).catch(() => rawAudio);
    }
  }

  if (signal.aborted) throw new DOMException("Export dibatalkan.", "AbortError");

  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: { codec: "avc", width, height, frameRate: FPS },
    audio:
      audioChoice && preparedAudio
        ? {
            codec: audioChoice.muxCodec,
            numberOfChannels: audioChoice.config.numberOfChannels,
            sampleRate: audioChoice.config.sampleRate,
          }
        : undefined,
    fastStart: "in-memory",
    firstTimestampBehavior: "offset",
  });

  let encoderErr: Error | null = null;
  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (err) => {
      encoderErr = err instanceof Error ? err : new Error(String(err));
    },
  });
  videoEncoder.configure(videoCfg);

  try {
    if (audioChoice && preparedAudio) {
      const audioEncoder = new AudioEncoder({
        output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
        error: (err) => {
          encoderErr = err instanceof Error ? err : new Error(String(err));
        },
      });
      audioEncoder.configure(audioChoice.config);

      try {
        // Encode full soundtrack in 1024-sample chunks before frame loop
        const sr = preparedAudio.sampleRate;
        const nCh = preparedAudio.numberOfChannels;
        const len = preparedAudio.length;
        const chunkFrames = 1024;
        const planar = new Float32Array(chunkFrames * nCh);

        for (let offset = 0; offset < len; offset += chunkFrames) {
          if (signal.aborted) break;
          const count = Math.min(chunkFrames, len - offset);
          const buf = count === chunkFrames ? planar : new Float32Array(count * nCh);
          for (let ch = 0; ch < nCh; ch++) {
            buf.set(preparedAudio.getChannelData(ch).subarray(offset, offset + count), ch * count);
          }
          const ad = new AudioData({
            format: "f32-planar",
            sampleRate: sr,
            numberOfFrames: count,
            numberOfChannels: nCh,
            timestamp: Math.round((offset / sr) * 1_000_000),
            data: buf,
          });
          audioEncoder.encode(ad);
          ad.close();
          if (offset % (chunkFrames * 64) === 0) await yieldFrame();
        }
        await audioEncoder.flush();
      } finally {
        try {
          if (audioEncoder.state !== "closed") audioEncoder.close();
        } catch {
          /* ignore */
        }
      }
    }

    const compositeCanvas = document.createElement("canvas");
    compositeCanvas.width = width;
    compositeCanvas.height = height;
    const ctx2d = compositeCanvas.getContext("2d");
    if (!ctx2d) {
      throw new Error("Canvas 2D context tidak tersedia.");
    }

    const totalFrames = CINEMATIC_DURATION_SEC * FPS;
    const frameDurationUs = Math.round(1_000_000 / FPS);

    for (let frame = 0; frame < totalFrames; frame++) {
      if (signal.aborted) throw new DOMException("Export dibatalkan.", "AbortError");
      if (encoderErr) throw encoderErr;

      const t = frame / FPS;
      const { fadeBlack } = renderSceneAtTime(t);
      compositeCinematicFrame(ctx2d, webglCanvas, width, height, t, fadeBlack, includeSubtitles);

      const vf = new VideoFrame(compositeCanvas, {
        timestamp: Math.round((frame * 1_000_000) / FPS),
        duration: frameDurationUs,
      });
      videoEncoder.encode(vf, { keyFrame: frame % (FPS * 2) === 0 });
      vf.close();

      if (videoEncoder.encodeQueueSize > 6) {
        await waitEncoderQueue(videoEncoder, 4);
      }
      if (frame % 4 === 0) {
        const pct = 6 + Math.round((frame / totalFrames) * 90);
        onProgress({
          phase: "rendering",
          percent: pct,
          message: `Merender film ${frame.toLocaleString("id-ID")} / ${totalFrames.toLocaleString("id-ID")} frame (${Math.round(t)}s / ${CINEMATIC_DURATION_SEC}s)…`,
        });
        await yieldFrame();
      }
    }

    onProgress({ phase: "finalizing", percent: 97, message: "Menyusun berkas MP4…" });
    await videoEncoder.flush();
    if (encoderErr) throw encoderErr;
    muxer.finalize();
    return new Blob([target.buffer], { type: "video/mp4" });
  } finally {
    try {
      if (videoEncoder.state !== "closed") videoEncoder.close();
    } catch {
      /* ignore */
    }
  }
}

async function encodeMediaRecorderMp4(ctx: ExportContext): Promise<Blob> {
  const { webglCanvas, renderSceneAtTime, resolution, includeSubtitles, signal, onProgress } = ctx;
  const width = resolution === "1080p" ? 1920 : 1280;
  const height = resolution === "1080p" ? 1080 : 720;

  const compositeCanvas = document.createElement("canvas");
  compositeCanvas.width = width;
  compositeCanvas.height = height;
  const ctx2d = compositeCanvas.getContext("2d");
  if (!ctx2d) throw new Error("Canvas 2D tidak tersedia.");

  const stream = compositeCanvas.captureStream(FPS);
  const audioEl = new Audio(SOUNDTRACK_URL);
  audioEl.loop = false;

  let audioCtx: AudioContext | null = null;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      audioCtx = new AudioCtx();
      const src = audioCtx.createMediaElementSource(audioEl);
      const dest = audioCtx.createMediaStreamDestination();
      src.connect(dest);
      for (const track of dest.stream.getAudioTracks()) stream.addTrack(track);
    }
  } catch {
    /* proceed with video stream if audio capture fails */
  }

  const mime = ["video/mp4;codecs=avc1,mp4a.40.2", "video/mp4"].find((m) => MediaRecorder.isTypeSupported(m));
  if (!mime) throw new Error("Peramban tidak mendukung perekaman video/mp4.");

  const recorder = new MediaRecorder(stream, {
    mimeType: mime,
    videoBitsPerSecond: resolution === "1080p" ? 9_000_000 : 5_500_000,
  });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const done = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: "video/mp4" }));
    recorder.onerror = () => reject(new Error("Perekaman MP4 gagal."));
  });

  recorder.start(1000);
  await audioEl.play().catch(() => {});

  const startMs = performance.now();
  try {
    while (true) {
      if (signal.aborted) throw new DOMException("Export dibatalkan.", "AbortError");
      const elapsed = Math.min(CINEMATIC_DURATION_SEC, (performance.now() - startMs) / 1000);
      const { fadeBlack } = renderSceneAtTime(elapsed);
      compositeCinematicFrame(ctx2d, webglCanvas, width, height, elapsed, fadeBlack, includeSubtitles);
      onProgress({
        phase: "rendering",
        percent: Math.min(96, Math.round((elapsed / CINEMATIC_DURATION_SEC) * 96)),
        message: `Merekam MP4 (${Math.round(elapsed)}s / ${CINEMATIC_DURATION_SEC}s)…`,
      });
      if (elapsed >= CINEMATIC_DURATION_SEC) break;
      await new Promise((r) => window.setTimeout(r, 1000 / FPS));
    }
  } finally {
    audioEl.pause();
    if (recorder.state !== "inactive") recorder.stop();
    await audioCtx?.close().catch(() => {});
  }

  onProgress({ phase: "finalizing", percent: 98, message: "Menyusun berkas MP4…" });
  return done;
}

/** Exports the full 142-second Astrova Cinematic film as a playable MP4 Blob. */
export async function exportCinematicMp4(ctx: ExportContext): Promise<Blob> {
  const hasWebCodecs =
    typeof VideoEncoder !== "undefined" &&
    typeof VideoFrame !== "undefined" &&
    typeof AudioEncoder !== "undefined" &&
    typeof AudioData !== "undefined";

  if (hasWebCodecs) {
    try {
      return await encodeWebCodecsMp4(ctx);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") throw err;
      if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported("video/mp4")) {
        return encodeMediaRecorderMp4(ctx);
      }
      throw err;
    }
  }

  if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported("video/mp4")) {
    return encodeMediaRecorderMp4(ctx);
  }

  throw new Error("Peramban ini belum mendukung ekspor MP4. Gunakan Google Chrome, Microsoft Edge, atau Safari versi terbaru.");
}
