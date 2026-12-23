/**
 * Full-soundtrack audio manager for ASTROVA CINEMATIC.
 * Plays the complete original track `/audio/spacedock.mp3` (Spacedock by primalhousemusic, ~141.66s)
 * without looping or cutting off its ending, synchronized with timeline playback.
 */

export const SOUNDTRACK_URL = "/audio/spacedock.mp3";
export const SOUNDTRACK_META = {
  title: "Spacedock",
  artist: "primalhousemusic",
  encodedDurationSec: 141.662,
} as const;

export interface SoundtrackConfig {
  url: string;
  encodedDurationSec: number;
  fadeInSec?: number;
  fadeStartSec?: number;
}

const DEFAULT_FADE_IN_SEC = 1.8;
const DEFAULT_FADE_START_SEC = 139.6;

export class CinematicAudioManager {
  private readonly trackUrl: string;
  private readonly encodedDurationSec: number;
  private readonly fadeInSec: number;
  private readonly fadeStartSec: number;

  private audio: HTMLAudioElement | null = null;
  private musicVolume = 0.65;
  private muted = false;
  private active = false;
  private endedNaturally = false;
  private loadFailed = false;

  // Fallback Web Audio ambient synth (used only if audio file fails to load)
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneOsc: OscillatorNode | null = null;

  constructor(config?: SoundtrackConfig) {
    this.trackUrl = config?.url ?? SOUNDTRACK_URL;
    this.encodedDurationSec = config?.encodedDurationSec ?? SOUNDTRACK_META.encodedDurationSec;
    this.fadeInSec = config?.fadeInSec ?? DEFAULT_FADE_IN_SEC;
    this.fadeStartSec = config?.fadeStartSec ?? DEFAULT_FADE_START_SEC;
  }

  init(): boolean {
    if (typeof window === "undefined") return false;
    if (!this.audio && typeof Audio !== "undefined") {
      try {
        const el = new Audio(this.trackUrl);
        el.loop = false;
        el.preload = "auto";
        el.volume = 0;
        el.addEventListener("ended", () => {
          this.endedNaturally = true;
        });
        el.addEventListener("error", () => {
          this.loadFailed = true;
          if (this.active) this.startFallbackDrone();
        });
        this.audio = el;
      } catch {
        this.loadFailed = true;
      }
    }
    return true;
  }

  private computeGain(elapsedSec: number): number {
    if (this.muted || !this.active) return 0;
    const fadeIn = Math.min(1, Math.max(0, elapsedSec / this.fadeInSec));
    const dur = this.getTrackDuration();
    const fadeEnd = Math.max(this.fadeStartSec, dur - 0.15);
    let fadeOut = 1;
    if (elapsedSec > this.fadeStartSec && fadeEnd > this.fadeStartSec) {
      fadeOut = Math.max(0, 1 - (elapsedSec - this.fadeStartSec) / (fadeEnd - this.fadeStartSec));
    }
    return Math.max(0, Math.min(1, this.musicVolume * fadeIn * fadeOut));
  }

  getTrackDuration(): number {
    const d = this.audio?.duration;
    return typeof d === "number" && Number.isFinite(d) && d > 10 ? d : this.encodedDurationSec;
  }

  start(seekSec = 0): void {
    this.init();
    this.active = true;
    this.endedNaturally = false;

    if (this.audio && !this.loadFailed) {
      try {
        this.audio.currentTime = Math.max(0, seekSec);
        this.audio.volume = this.computeGain(seekSec);
        const p = this.audio.play();
        if (p) {
          void p.catch(() => {
            /* playback blocked or offline; keep timeline functional */
          });
        }
        return;
      } catch {
        this.loadFailed = true;
      }
    }

    this.startFallbackDrone();
  }

  seek(sec: number): void {
    this.endedNaturally = false;
    if (this.audio && !this.loadFailed) {
      try {
        const clamped = Math.max(0, Math.min(this.getTrackDuration(), sec));
        this.audio.currentTime = clamped;
        this.audio.volume = this.computeGain(clamped);
      } catch {
        /* ignore if metadata not loaded yet */
      }
    }
  }

  pause(): void {
    this.active = false;
    if (this.audio && !this.audio.paused) {
      try {
        this.audio.pause();
      } catch {
        /* ignore */
      }
    }
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.setTargetAtTime(0, now, 0.15);
    }
  }

  resume(elapsedSec = 0): void {
    this.active = true;
    if (this.audio && !this.loadFailed && !this.endedNaturally) {
      try {
        if (Math.abs(this.audio.currentTime - elapsedSec) > 0.35) {
          this.audio.currentTime = Math.max(0, elapsedSec);
        }
        this.audio.volume = this.computeGain(elapsedSec);
        void this.audio.play().catch(() => {});
        return;
      } catch {
        /* ignore */
      }
    }
    if (this.loadFailed) this.startFallbackDrone();
  }

  setMusicVolume(vol: number): void {
    this.musicVolume = Math.max(0, Math.min(1, vol));
    if (this.audio) {
      this.audio.volume = this.computeGain(this.audio.currentTime || 0);
    }
    if (this.ctx && this.masterGain && this.active) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.musicVolume * 0.35, this.ctx.currentTime, 0.1);
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.audio) {
      this.audio.muted = muted;
      this.audio.volume = this.computeGain(this.audio.currentTime || 0);
    }
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(muted || !this.active ? 0 : this.musicVolume * 0.35, this.ctx.currentTime, 0.1);
    }
  }

  syncTimeline(elapsedSec: number): void {
    if (!this.active) return;

    if (this.audio && !this.loadFailed) {
      this.audio.volume = this.computeGain(elapsedSec);
      if (!this.endedNaturally && !this.audio.paused && this.audio.readyState >= 2) {
        const trackDur = this.getTrackDuration();
        if (elapsedSec < trackDur - 0.5 && Math.abs(this.audio.currentTime - elapsedSec) > 0.45) {
          try {
            this.audio.currentTime = elapsedSec;
          } catch {
            /* ignore seek restriction */
          }
        }
      }
      return;
    }

    if (this.ctx && this.masterGain) {
      const g = this.computeGain(elapsedSec) * 0.35;
      this.masterGain.gain.setTargetAtTime(g, this.ctx.currentTime, 0.2);
    }
  }

  private startFallbackDrone(): void {
    if (typeof window === "undefined") return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      try {
        const ctx = new AudioCtx();
        const master = ctx.createGain();
        master.gain.value = 0;
        master.connect(ctx.destination);
        const drone = ctx.createOscillator();
        drone.type = "sine";
        drone.frequency.value = 55;
        drone.connect(master);
        drone.start();
        this.ctx = ctx;
        this.masterGain = master;
        this.droneOsc = drone;
      } catch {
        return;
      }
    }
    if (this.ctx.state === "suspended") void this.ctx.resume().catch(() => {});
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.musicVolume * 0.35, this.ctx.currentTime, 0.5);
    }
  }

  dispose(): void {
    this.active = false;
    if (this.audio) {
      try {
        this.audio.pause();
        this.audio.removeAttribute("src");
        this.audio.load();
      } catch {
        /* ignore */
      }
      this.audio = null;
    }
    try {
      this.droneOsc?.stop();
      void this.ctx?.close();
    } catch {
      /* ignore */
    }
    this.ctx = null;
    this.masterGain = null;
    this.droneOsc = null;
    this.endedNaturally = false;
  }
}
