import { fileURLToPath } from "node:url";
import { build } from "vite";

const entry = fileURLToPath(new URL("../browser-extension/collect.js", import.meta.url));
const popup = fileURLToPath(new URL("../browser-extension/popup.js", import.meta.url));
const publicDir = fileURLToPath(new URL("../browser-extension/static/", import.meta.url));
const defaultOutDir = fileURLToPath(new URL("../dist/captura-aba/", import.meta.url));
const outDir = process.argv[2] || defaultOutDir;

await build({
  configFile: false,
  publicDir,
  build: {
    outDir,
    emptyOutDir: false,
    minify: false,
    lib: { entry, name: "CapturaAba", formats: ["iife"], fileName: () => "collect.js" },
  },
});

await build({
  configFile: false,
  publicDir: false,
  build: {
    outDir,
    emptyOutDir: false,
    minify: false,
    lib: { entry: popup, formats: ["es"], fileName: () => "popup.js" },
  },
});
