import type { DeviceHints } from "./quality";

export type AdaptiveTier = 0 | 1 | 2 | 3 | 4;

export interface SuperiorTierConfig {
  tier: AdaptiveTier;
  label: string;
  renderScale: number;
  bloom: boolean;
  bloomResolutionScale: number;
  msaaSamples: number;
  vignette: boolean;
  cinematicShaders: boolean;
  cloudShadows: boolean;
  volumetricCorona: boolean;
  nebulaDepth: boolean;
  anisotropyCap: number;
}

export const SUPERIOR_TIERS: readonly SuperiorTierConfig[] = [
  {
    tier: 0,
    label: "Maksimum Sinematik",
    renderScale: 1.0,
    bloom: true,
    bloomResolutionScale: 0.5,
    msaaSamples: 4,
    vignette: true,
    cinematicShaders: true,
    cloudShadows: true,
    volumetricCorona: true,
    nebulaDepth: true,
    anisotropyCap: 16,
  },
  {
    tier: 1,
    label: "Sinematik Adaptif",
    renderScale: 0.85,
    bloom: true,
    bloomResolutionScale: 0.5,
    msaaSamples: 4,
    vignette: true,
    cinematicShaders: true,
    cloudShadows: true,
    volumetricCorona: true,
    nebulaDepth: true,
    anisotropyCap: 8,
  },
  {
    tier: 2,
    label: "Sinematik Efisien",
    renderScale: 0.72,
    bloom: true,
    bloomResolutionScale: 0.35,
    msaaSamples: 2,
    vignette: true,
    cinematicShaders: true,
    cloudShadows: false,
    volumetricCorona: true,
    nebulaDepth: false,
    anisotropyCap: 8,
  },
  {
    tier: 3,
    label: "Adaptif Ringan",
    renderScale: 0.62,
    bloom: false,
    bloomResolutionScale: 0.25,
    msaaSamples: 0,
    vignette: false,
    cinematicShaders: true,
    cloudShadows: false,
    volumetricCorona: false,
    nebulaDepth: false,
    anisotropyCap: 4,
  },
  {
    tier: 4,
    label: "Cadangan Aman",
    renderScale: 0.52,
    bloom: false,
    bloomResolutionScale: 0.25,
    msaaSamples: 0,
    vignette: false,
    cinematicShaders: false,
    cloudShadows: false,
    volumetricCorona: false,
    nebulaDepth: false,
    anisotropyCap: 4,
  },
] as const;

export type AdaptationState = "optimal" | "adapting-down" | "recovering" | "stabilized";

export interface AdaptiveSnapshot {
  tier: AdaptiveTier;
  config: SuperiorTierConfig;
  fps: number;
  frameTimeMs: number;
  spikes: number;
  renderScale: number;
  effectiveDpr: number;
  state: AdaptationState;
  contextLost: boolean;
  drawCalls: number;
  textureMemoryMb: number;
}

export interface AdaptiveOptions {
  targetFps: number;
  initialTier: AdaptiveTier;
  minTier?: AdaptiveTier;
  maxTier?: AdaptiveTier;
  baseMaxDpr?: number;
}

export function pickSuperiorTargetFps(hints: DeviceHints): number {
  if (hints.isMobile) return 36;
  if (hints.cores <= 4 || (hints.memoryGb !== null && hints.memoryGb <= 4)) return 48;
  return 58;
}

export function pickInitialSuperiorTier(hints: DeviceHints): AdaptiveTier {
  if (hints.isMobile) return 2;
  if (hints.cores <= 4 || (hints.memoryGb !== null && hints.memoryGb <= 4) || hints.maxTextureSize < 8192) return 1;
  return 0;
}

/** Texture dimension cap for SUPERIOR based on device GPU capability and memory hints. */
export function pickSuperiorTextureCap(hints: DeviceHints, glMaxTextureSize: number): number {
  const hwCap = Math.max(1024, glMaxTextureSize);
  if (hints.isMobile || (hints.memoryGb !== null && hints.memoryGb <= 4)) return Math.min(4096, hwCap);
  return Math.min(8192, hwCap);
}

export function estimateTextureBytes(width: number, height: number, hasMipmaps = true): number {
  const base = width * height * 4;
  return hasMipmaps ? Math.round(base * 1.3333) : base;
}

const WINDOW_SIZE = 45;
const DOWNGRADE_DWELL_SEC = 2.5;
const UPGRADE_DWELL_SEC = 7.0;
const COOLDOWN_SEC = 3.0;
const SPIKE_THRESHOLD_SEC = 0.05;
const MAX_VALID_DT_SEC = 0.25;

/**
 * Hysteresis-guarded adaptive quality controller for SUPERIOR mode.
 * Pure TypeScript so it is deterministic and testable without WebGL.
 */
export class AdaptiveQualityController {
  private tier: AdaptiveTier;
  private readonly targetFps: number;
  private readonly minTier: AdaptiveTier;
  private readonly maxTier: AdaptiveTier;
  private readonly baseMaxDpr: number;
  private readonly samples: number[] = [];
  private belowTimer = 0;
  private aboveTimer = 0;
  private cooldown = 0;
  private spikes = 0;
  private state: AdaptationState = "optimal";
  private contextLost = false;
  private drawCalls = 0;
  private textureMemoryMb = 0;
  private devicePixelRatio = 1;

  constructor(opts: AdaptiveOptions) {
    this.targetFps = opts.targetFps;
    this.minTier = opts.minTier ?? 0;
    this.maxTier = opts.maxTier ?? 4;
    this.tier = Math.max(this.minTier, Math.min(this.maxTier, opts.initialTier)) as AdaptiveTier;
    this.baseMaxDpr = opts.baseMaxDpr ?? 2.5;
    this.state = this.tier === 0 ? "optimal" : "stabilized";
  }

  setRuntimeMetrics(metrics: { drawCalls?: number; textureMemoryMb?: number; devicePixelRatio?: number; contextLost?: boolean }): void {
    if (metrics.drawCalls !== undefined) this.drawCalls = metrics.drawCalls;
    if (metrics.textureMemoryMb !== undefined) this.textureMemoryMb = metrics.textureMemoryMb;
    if (metrics.devicePixelRatio !== undefined) this.devicePixelRatio = Math.max(1, metrics.devicePixelRatio);
    if (metrics.contextLost !== undefined) this.contextLost = metrics.contextLost;
  }

  getTier(): AdaptiveTier {
    return this.tier;
  }

  getConfig(): SuperiorTierConfig {
    return SUPERIOR_TIERS[this.tier];
  }

  recordFrame(rawDtSeconds: number): AdaptiveSnapshot {
    if (this.contextLost) {
      return this.getSnapshot();
    }

    // Ignore tab-switch / huge pauses so they do not falsely trigger downgrades.
    if (rawDtSeconds <= 0 || rawDtSeconds > MAX_VALID_DT_SEC) {
      return this.getSnapshot();
    }

    if (rawDtSeconds > SPIKE_THRESHOLD_SEC) {
      this.spikes++;
    }

    this.samples.push(rawDtSeconds);
    if (this.samples.length > WINDOW_SIZE) {
      this.samples.shift();
    }

    if (this.cooldown > 0) {
      this.cooldown = Math.max(0, this.cooldown - rawDtSeconds);
    }

    if (this.samples.length >= 12 && this.cooldown <= 0) {
      const avgDt = this.averageDt();
      const fps = avgDt > 0 ? 1 / avgDt : this.targetFps;
      const downgradeAt = this.targetFps * 0.76;
      const upgradeAt = this.targetFps * 0.94;

      if (fps < downgradeAt && this.tier < this.maxTier) {
        this.belowTimer += rawDtSeconds;
        this.aboveTimer = 0;
        this.state = "adapting-down";
        if (this.belowTimer >= DOWNGRADE_DWELL_SEC) {
          this.tier = (this.tier + 1) as AdaptiveTier;
          this.belowTimer = 0;
          this.aboveTimer = 0;
          this.cooldown = COOLDOWN_SEC;
          this.samples.length = 0;
          this.state = "stabilized";
        }
      } else if (fps >= upgradeAt && this.tier > this.minTier) {
        this.aboveTimer += rawDtSeconds;
        this.belowTimer = 0;
        this.state = "recovering";
        if (this.aboveTimer >= UPGRADE_DWELL_SEC) {
          this.tier = (this.tier - 1) as AdaptiveTier;
          this.belowTimer = 0;
          this.aboveTimer = 0;
          this.cooldown = COOLDOWN_SEC;
          this.samples.length = 0;
          this.state = this.tier === 0 ? "optimal" : "stabilized";
        }
      } else {
        this.belowTimer = Math.max(0, this.belowTimer - rawDtSeconds * 0.5);
        this.aboveTimer = Math.max(0, this.aboveTimer - rawDtSeconds * 0.5);
        this.state = this.tier === 0 ? "optimal" : "stabilized";
      }
    }

    return this.getSnapshot();
  }

  private averageDt(): number {
    if (this.samples.length === 0) return 1 / this.targetFps;
    let sum = 0;
    for (let i = 0; i < this.samples.length; i++) sum += this.samples[i];
    return sum / this.samples.length;
  }

  getSnapshot(): AdaptiveSnapshot {
    const avgDt = this.averageDt();
    const fps = this.samples.length > 0 && avgDt > 0 ? Math.round(1 / avgDt) : this.targetFps;
    const cfg = SUPERIOR_TIERS[this.tier];
    const effectiveDpr = Math.max(0.75, Math.min(this.baseMaxDpr, this.devicePixelRatio) * cfg.renderScale);
    return {
      tier: this.tier,
      config: cfg,
      fps,
      frameTimeMs: Math.round(avgDt * 10000) / 10,
      spikes: this.spikes,
      renderScale: cfg.renderScale,
      effectiveDpr: Math.round(effectiveDpr * 100) / 100,
      state: this.state,
      contextLost: this.contextLost,
      drawCalls: this.drawCalls,
      textureMemoryMb: Math.round(this.textureMemoryMb),
    };
  }
}
