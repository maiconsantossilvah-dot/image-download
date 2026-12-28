import { fileURLToPath } from "node:url";
import { build } from "vite";

const entry = fileURLToPath(new URL("../browser-extension/collect.js", import.meta.url));
const publicDir = fileURLToPath(new URL("../browser-extension/static/", import.meta.url));
const defaultOutDir = fileURLToPath(new URL("../dist/captura-aba/", import.meta.url));

await build({
  configFile: false,
  publicDir,
  build: {
    outDir: process.argv[2] || defaultOutDir,
    emptyOutDir: false,
    minify: false,
    lib: { entry, name: "CapturaAba", formats: ["iife"], fileName: () => "collect.js" },
  },
});
