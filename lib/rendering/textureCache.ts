import * as THREE from "three";
import { estimateTextureBytes } from "@/lib/performance/superior";

interface CacheEntry {
  key: string;
  url: string;
  maxWidth: number;
  width: number;
  height: number;
  texture: THREE.Texture | null;
  status: "loading" | "ready" | "failed";
  bytes: number;
  listeners: Set<() => void>;
}

const CACHE = new Map<string, CacheEntry>();
const loader = new THREE.ImageLoader();

function cacheKey(url: string, maxWidth: number): string {
  return `${url}@${maxWidth}`;
}

function buildTextureFromImage(img: HTMLImageElement, maxWidth: number, anisotropy: number, wrapS: THREE.Wrapping): {
  texture: THREE.Texture;
  width: number;
  height: number;
} {
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;

  let source: HTMLImageElement | HTMLCanvasElement = img;
  let w = srcW;
  let h = srcH;

  if (maxWidth > 0 && srcW > maxWidth && typeof document !== "undefined") {
    const scale = maxWidth / srcW;
    w = Math.max(1, Math.round(srcW * scale));
    h = Math.max(1, Math.round(srcH * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, w, h);
      source = canvas;
    } else {
      w = srcW;
      h = srcH;
    }
  }

  const tex = new THREE.Texture(source);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.wrapS = wrapS;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return { texture: tex, width: w, height: h };
}

export interface TextureRequestResult {
  texture: THREE.Texture | null;
  status: "loading" | "ready" | "failed";
}

/**
 * Acquires a shared, GPU-capability-capped texture from `/public/textures` without reloading
 * on preset changes that share the same effective dimension cap.
 */
export function requestCachedTexture(
  url: string,
  maxWidth: number,
  anisotropy: number,
  wrapS: THREE.Wrapping,
  onUpdate: () => void,
): { current: TextureRequestResult; release: () => void } {
  const key = cacheKey(url, maxWidth);
  let entry = CACHE.get(key);

  if (!entry) {
    entry = {
      key,
      url,
      maxWidth,
      width: 0,
      height: 0,
      texture: null,
      status: "loading",
      bytes: 0,
      listeners: new Set(),
    };
    CACHE.set(key, entry);

    loader.load(
      url,
      (img) => {
        const current = CACHE.get(key);
        if (!current) return;
        const built = buildTextureFromImage(img, maxWidth, anisotropy, wrapS);
        current.texture = built.texture;
        current.width = built.width;
        current.height = built.height;
        current.bytes = estimateTextureBytes(built.width, built.height, true);
        current.status = "ready";
        // Evict superseded resolutions for the same URL that have no remaining active consumers.
        for (const [otherKey, other] of CACHE.entries()) {
          if (other.url === url && otherKey !== key && other.listeners.size === 0 && other.texture) {
            other.texture.dispose();
            CACHE.delete(otherKey);
          }
        }
        for (const fn of current.listeners) fn();
      },
      undefined,
      () => {
        const current = CACHE.get(key);
        if (!current) return;
        current.status = "failed";
        for (const fn of current.listeners) fn();
      },
    );
  } else if (entry.texture && entry.texture.anisotropy !== anisotropy) {
    entry.texture.anisotropy = anisotropy;
    entry.texture.needsUpdate = true;
  }

  entry.listeners.add(onUpdate);

  return {
    get current(): TextureRequestResult {
      return { texture: entry.texture, status: entry.status };
    },
    release: () => {
      entry?.listeners.delete(onUpdate);
    },
  };
}

export function getCachedTextureMemoryMb(): number {
  let total = 0;
  for (const entry of CACHE.values()) {
    if (entry.status === "ready") total += entry.bytes;
  }
  return total / (1024 * 1024);
}

export function disposeUnusedCachedTextures(): void {
  for (const [key, entry] of CACHE.entries()) {
    if (entry.listeners.size === 0 && entry.texture) {
      entry.texture.dispose();
      CACHE.delete(key);
    }
  }
}
