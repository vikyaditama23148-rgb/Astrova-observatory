import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { QUALITY, isQualityChoice } from "@/lib/performance/quality";
import {
  AdaptiveQualityController,
  SUPERIOR_TIERS,
  estimateTextureBytes,
  pickInitialSuperiorTier,
  pickSuperiorTargetFps,
  pickSuperiorTextureCap,
} from "@/lib/performance/superior";
import { requestCachedTexture } from "@/lib/rendering/textureCache";

describe("SUPERIOR preset & capabilities", () => {
  it("extends quality presets monotonically up to superior", () => {
    const order = ["performance", "balanced", "high", "ultra", "superior"] as const;
    for (let i = 1; i < order.length; i++) {
      expect(QUALITY[order[i]].textureSize).toBeGreaterThan(QUALITY[order[i - 1]].textureSize);
      expect(QUALITY[order[i]].starCount).toBeGreaterThan(QUALITY[order[i - 1]].starCount);
      expect(QUALITY[order[i]].sphereSegments).toBeGreaterThan(QUALITY[order[i - 1]].sphereSegments);
      expect(QUALITY[order[i]].maxDpr).toBeGreaterThanOrEqual(QUALITY[order[i - 1]].maxDpr);
    }
    expect(isQualityChoice("superior")).toBe(true);
  });

  it("picks conservative initial tier and texture cap on constrained/mobile devices", () => {
    const mobile = { isMobile: true, cores: 6, memoryGb: 4, maxTextureSize: 8192 };
    const desktop = { isMobile: false, cores: 12, memoryGb: 16, maxTextureSize: 16384 };
    expect(pickInitialSuperiorTier(mobile)).toBe(2);
    expect(pickInitialSuperiorTier(desktop)).toBe(0);
    expect(pickSuperiorTargetFps(mobile)).toBeLessThan(pickSuperiorTargetFps(desktop));
    expect(pickSuperiorTextureCap(mobile, 8192)).toBe(4096);
    expect(pickSuperiorTextureCap(desktop, 16384)).toBe(8192);
    expect(pickSuperiorTextureCap(desktop, 4096)).toBe(4096);
  });

  it("estimates mipmapped RGBA texture footprint accurately", () => {
    const mb = estimateTextureBytes(4096, 2048, true) / (1024 * 1024);
    expect(mb).toBeGreaterThan(40);
    expect(mb).toBeLessThan(45);
  });
});

describe("AdaptiveQualityController", () => {
  it("downgrades tier after sustained low FPS past dwell window", () => {
    const ctrl = new AdaptiveQualityController({ targetFps: 60, initialTier: 0, baseMaxDpr: 2.5 });
    ctrl.setRuntimeMetrics({ devicePixelRatio: 2 });
    // Feed 30 FPS frames (0.033s) for ~3 seconds (> 2.5s dwell)
    for (let i = 0; i < 95; i++) ctrl.recordFrame(0.033);
    expect(ctrl.getTier()).toBe(1);
    expect(ctrl.getConfig().renderScale).toBeLessThan(1);
  });

  it("does not oscillate on transient frame spikes or tab switches", () => {
    const ctrl = new AdaptiveQualityController({ targetFps: 60, initialTier: 0, baseMaxDpr: 2.0 });
    for (let i = 0; i < 30; i++) ctrl.recordFrame(1 / 60);
    // Simulate a 2-second tab-switch pause + two brief spikes
    ctrl.recordFrame(2.0);
    ctrl.recordFrame(0.08);
    ctrl.recordFrame(0.08);
    expect(ctrl.getTier()).toBe(0);
  });

  it("recovers gradually only after sustained stable FPS", () => {
    const ctrl = new AdaptiveQualityController({ targetFps: 60, initialTier: 2, baseMaxDpr: 2.0 });
    // Feed 60 FPS for 8 seconds (> 7s recovery dwell)
    for (let i = 0; i < 480; i++) ctrl.recordFrame(1 / 60);
    expect(ctrl.getTier()).toBe(1);
  });

  it("maintains monotonic renderScale across tiers and freezes adaptation on context loss", () => {
    for (let i = 1; i < SUPERIOR_TIERS.length; i++) {
      expect(SUPERIOR_TIERS[i].renderScale).toBeLessThan(SUPERIOR_TIERS[i - 1].renderScale);
    }
    const ctrl = new AdaptiveQualityController({ targetFps: 60, initialTier: 1 });
    ctrl.setRuntimeMetrics({ contextLost: true });
    for (let i = 0; i < 120; i++) ctrl.recordFrame(0.04);
    expect(ctrl.getTier()).toBe(1);
    expect(ctrl.getSnapshot().contextLost).toBe(true);
  });
});

describe("textureCache", () => {
  it("exposes live loading -> ready transitions on handle.current and notifies listeners", () => {
    let onLoadCb: ((img: HTMLImageElement) => void) | undefined;
    const spy = vi.spyOn(THREE.ImageLoader.prototype, "load").mockImplementation((_url, onLoad) => {
      onLoadCb = onLoad as (img: HTMLImageElement) => void;
      return {} as HTMLImageElement;
    });

    const updates: string[] = [];
    const handle = requestCachedTexture("/textures/test-earth.jpg", 4096, 8, THREE.RepeatWrapping, () => {
      updates.push(handle.current.status);
    });

    expect(handle.current.status).toBe("loading");
    expect(handle.current.texture).toBeNull();

    onLoadCb?.({ naturalWidth: 1024, naturalHeight: 512, width: 1024, height: 512 } as HTMLImageElement);

    expect(handle.current.status).toBe("ready");
    expect(handle.current.texture).not.toBeNull();
    expect(updates).toEqual(["ready"]);

    handle.release();
    spy.mockRestore();
  });
});
