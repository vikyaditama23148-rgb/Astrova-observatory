"use client";
import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

const SubtleVignetteShader = {
  uniforms: {
    tDiffuse: { value: null },
    uDarkness: { value: 0.22 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uDarkness;
    varying vec2 vUv;
    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec2 d = (vUv - 0.5) * 1.4142;
      float vig = smoothstep(0.45, 1.35, length(d));
      texel.rgb *= 1.0 - vig * uDarkness;
      gl_FragColor = texel;
    }
  `,
};

export interface PostProcessingProps {
  bloom: boolean;
  bloomResolutionScale: number;
  msaaSamples: number;
  vignette: boolean;
}

/**
 * HDR linear EffectComposer pipeline for SUPERIOR mode:
 * MSAA HalfFloat render target -> Selective UnrealBloomPass -> OutputPass (ACES Filmic + sRGB) -> Subtle Vignette.
 */
export function CinematicPostProcessing({ bloom, bloomResolutionScale, msaaSamples, vignette }: PostProcessingProps) {
  const { gl, scene, camera, size } = useThree();
  const dpr = gl.getPixelRatio();

  const pipeline = useMemo(() => {
    const maxSamples = gl.capabilities.isWebGL2 ? gl.capabilities.maxSamples : 0;
    const samples = Math.min(msaaSamples, maxSamples);
    const width = Math.max(1, Math.floor(size.width * dpr));
    const height = Math.max(1, Math.floor(size.height * dpr));

    const rt = new THREE.WebGLRenderTarget(width, height, {
      type: THREE.HalfFloatType,
      samples,
    });
    rt.texture.name = "SuperiorHDRTarget";

    const composer = new EffectComposer(gl, rt);
    composer.setPixelRatio(dpr);
    composer.setSize(size.width, size.height);

    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);

    let bloomPass: UnrealBloomPass | null = null;
    if (bloom) {
      const bloomFactor = Math.min(1, bloomResolutionScale * 2);
      const bw = Math.max(128, Math.floor(width * bloomFactor));
      const bh = Math.max(128, Math.floor(height * bloomFactor));
      bloomPass = new UnrealBloomPass(new THREE.Vector2(bw, bh), 0.46, 0.56, 1.04);
      composer.addPass(bloomPass);
    }

    let vignettePass: ShaderPass | null = null;
    if (vignette) {
      vignettePass = new ShaderPass(SubtleVignetteShader);
      composer.addPass(vignettePass);
    }

    const outputPass = new OutputPass();
    composer.addPass(outputPass);

    return { composer, renderPass, bloomPass, outputPass, vignettePass, rt };
    // Rebuild composer only when pass topology or MSAA sample count changes; resizes happen imperatively below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, scene, camera, bloom, bloomResolutionScale, msaaSamples, vignette]);

  useEffect(() => {
    pipeline.composer.setPixelRatio(dpr);
    pipeline.composer.setSize(size.width, size.height);
    if (pipeline.bloomPass) {
      const bloomFactor = Math.min(1, bloomResolutionScale * 2);
      const bw = Math.max(128, Math.floor(size.width * dpr * bloomFactor));
      const bh = Math.max(128, Math.floor(size.height * dpr * bloomFactor));
      pipeline.bloomPass.setSize(bw, bh);
    }
  }, [pipeline, size.width, size.height, dpr, bloomResolutionScale]);

  useEffect(() => {
    return () => {
      pipeline.renderPass.dispose();
      pipeline.bloomPass?.dispose();
      pipeline.outputPass.dispose();
      pipeline.vignettePass?.dispose();
      pipeline.rt.dispose();
      pipeline.composer.dispose();
    };
  }, [pipeline]);

  // Priority 1 tells R3F to let EffectComposer own the render pass without duplicate rendering.
  useFrame(() => {
    pipeline.composer.render();
  }, 1);

  return null;
}
