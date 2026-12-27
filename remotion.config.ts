import path from "node:path";
import { Config } from "@remotion/cli/config";

Config.setEntryPoint("./remotion/index.ts");
Config.setPublicDir("./public");
Config.setOutputLocation("out/astrova-cinematic.mp4");
Config.setOverwriteOutput(true);

// Cinematic H.264 / AAC production defaults
Config.setCodec("h264");
Config.setPixelFormat("yuv420p");
Config.setCrf(18);
Config.setAudioBitrate("256k");
Config.setVideoImageFormat("jpeg");
Config.setJpegQuality(94);

// Ensure WebGL2 / Three.js renders reliably in headless Chromium across desktop GPUs
Config.setChromiumOpenGlRenderer("angle");
Config.setDelayRenderTimeoutInMilliseconds(60_000);

// Mirror tsconfig.json `@/*` alias so Remotion bundles existing Astrova modules directly without duplicating assets
Config.overrideWebpackConfig((currentConfiguration) => {
  return {
    ...currentConfiguration,
    resolve: {
      ...currentConfiguration.resolve,
      alias: {
        ...(currentConfiguration.resolve?.alias ?? {}),
        "@": path.resolve(process.cwd()),
      },
    },
  };
});
