import { getActiveCueAtTime, type NarrationCue } from "./timeline";

/**
 * Timeline-synchronized educational narration controller.
 * Supports optional pre-recorded audio assets per cue ID and falls back cleanly
 * to the browser's Indonesian Web Speech API (`id-ID`) when enabled by the user.
 */
export class CinematicNarrationManager {
  private enabled = false;
  private muted = false;
  private volume = 0.85;
  private activeCueId: string | null = null;
  private spokenCueIds = new Set<string>();
  private customTrackUrls = new Map<string, string>();
  private activeAudio: HTMLAudioElement | null = null;

  registerTrack(cueId: string, url: string): void {
    this.customTrackUrls.set(cueId, url);
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.stopSpeech();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) this.stopSpeech();
    if (this.activeAudio) this.activeAudio.muted = muted;
  }

  setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.activeAudio) this.activeAudio.volume = this.volume;
  }

  pause(): void {
    if (this.activeAudio && !this.activeAudio.paused) {
      this.activeAudio.pause();
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.pause();
      } catch {
        /* ignore */
      }
    }
  }

  resume(): void {
    if (this.activeAudio && this.activeAudio.paused && this.enabled && !this.muted) {
      void this.activeAudio.play().catch(() => {});
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.resume();
      } catch {
        /* ignore */
      }
    }
  }

  resetHistory(): void {
    this.spokenCueIds.clear();
    this.activeCueId = null;
    this.stopSpeech();
  }

  syncTimeline(elapsedSec: number, isPlaying: boolean): NarrationCue | null {
    const cue = getActiveCueAtTime(elapsedSec);
    if (!isPlaying || !cue) {
      if (!cue) this.activeCueId = null;
      return cue;
    }

    if (cue.id !== this.activeCueId) {
      this.activeCueId = cue.id;
      if (this.enabled && !this.muted && !this.spokenCueIds.has(cue.id)) {
        this.spokenCueIds.add(cue.id);
        this.speakCue(cue);
      }
    }
    return cue;
  }

  private speakCue(cue: NarrationCue): void {
    this.stopSpeech();
    const assetUrl = this.customTrackUrls.get(cue.id);
    if (assetUrl && typeof Audio !== "undefined") {
      try {
        const audio = new Audio(assetUrl);
        audio.volume = this.volume;
        audio.muted = this.muted;
        this.activeAudio = audio;
        void audio.play().catch(() => {
          this.speakViaSynthesis(cue.narrationId);
        });
        return;
      } catch {
        /* fallback to speech synthesis */
      }
    }
    this.speakViaSynthesis(cue.narrationId);
  }

  private speakViaSynthesis(text: string): void {
    if (typeof window === "undefined" || !("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") return;
    try {
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = "id-ID";
      utter.rate = 0.94;
      utter.pitch = 0.96;
      utter.volume = this.muted ? 0 : this.volume;
      window.speechSynthesis.speak(utter);
    } catch {
      /* speechSynthesis may be unavailable in restricted contexts */
    }
  }

  private stopSpeech(): void {
    if (this.activeAudio) {
      try {
        this.activeAudio.pause();
        this.activeAudio.currentTime = 0;
      } catch {
        /* ignore */
      }
      this.activeAudio = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        /* ignore */
      }
    }
  }

  dispose(): void {
    this.resetHistory();
  }
}
