import { copyFileSync } from "node:fs";
for (const name of [
  "ort.wasm.min.js",
  "ort-wasm-simd-threaded.mjs",
  "ort-wasm-simd-threaded.wasm",
])
  copyFileSync(
    "node_modules/onnxruntime-web/dist/" + name,
    "public/reader/" + name,
  );
