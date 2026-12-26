// Lazy local inference. Only model files leave the browser cache, never pixel buffers.
type Ort = typeof import("onnxruntime-web");
type Session = import("onnxruntime-web").InferenceSession;
type Box = { x: number; y: number; r: number; b: number };
const path = "/reader/";
let pending: ReturnType<typeof setup> | undefined;
async function setup() {
  const global = window as any;
  if (!global.ort)
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = path + "ort.wasm.min.js";
      script.onload = () => resolve();
      script.onerror = () => reject(Error("인식 도구를 내려받지 못했습니다."));
      document.head.appendChild(script);
    });
  const ort: Ort = global.ort;
  ort.env.logLevel = "error";
  ort.env.wasm.wasmPaths = path;
  ort.env.wasm.numThreads = 1;
  const load = (name: string) =>
    ort.InferenceSession.create(path + name + ".onnx", {
      executionProviders: ["wasm"],
      graphOptimizationLevel: "all",
    });
  const labels: string[] = await (await fetch(path + "labels.json")).json();
  const det = await load("det"),
    rec = await load("rec");
  return { det, rec, ort, labels };
}
function segment(data: Float32Array, width: number, height: number) {
  const n = width * height,
    seen = new Uint8Array(n),
    queue = new Int32Array(n),
    boxes: Box[] = [];
  for (let i = 0; i < n; i++) {
    if (seen[i] || data[i] < 0.28) continue;
    let head = 0,
      tail = 1,
      x = width,
      y = height,
      r = 0,
      b = 0,
      sum = 0;
    queue[0] = i;
    seen[i] = 1;
    while (head < tail) {
      const j = queue[head++],
        left = j % width,
        top = Math.floor(j / width);
      sum += data[j];
      x = Math.min(x, left);
      r = Math.max(r, left + 1);
      y = Math.min(y, top);
      b = Math.max(b, top + 1);
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const k = j + dy * width + dx;
          if (
            left + dx >= 0 &&
            left + dx < width &&
            k >= 0 &&
            k < n &&
            !seen[k] &&
            data[k] >= 0.28
          ) {
            seen[k] = 1;
            queue[tail++] = k;
          }
        }
    }
    if (tail < 14 || r - x < 4 || b - y < 3 || sum / tail < 0.43) continue;
    boxes.push({ x, y, r, b });
  }
  const lines: Box[] = [];
  for (const a of boxes.sort((a, b) => a.x - b.x).slice(0, 1000)) {
    const hit = lines.find(
      (v) =>
        Math.min(a.b, v.b) - Math.max(a.y, v.y) >
          0.54 * Math.min(a.b - a.y, v.b - v.y) &&
        a.x - v.r < 3 * Math.max(a.b - a.y, v.b - v.y),
    );
    if (hit) {
      hit.r = Math.max(hit.r, a.r);
      hit.y = Math.min(hit.y, a.y);
      hit.b = Math.max(hit.b, a.b);
    } else lines.push(a);
  }
  return lines
    .sort((a, b) => a.y - b.y)
    .map((a) => {
      const h = a.b - a.y;
      return {
        x: Math.max(0, a.x - h * 0.58),
        y: Math.max(0, a.y - h * 0.42),
        r: Math.min(width, a.r + h * 0.58),
        b: Math.min(height, a.b + h * 0.42),
      };
    });
}
export async function recognize(url: string, progress: (s: string) => void) {
  progress("인식 도구 준비 중 · 첫 사용 시 약 30MB");
  const { ort, det, rec, labels } = await (pending ??= setup()).catch((e) => {
    pending = undefined;
    throw e;
  });
  const img = new Image();
  img.src = url;
  await img.decode();
  const W = img.naturalWidth,
    H = img.naturalHeight,
    scale = Math.min(960 / Math.max(W, H), 1.5);
  const round = (v: number) => Math.max(32, Math.round((v * scale) / 32) * 32),
    w = round(W),
    h = round(H);
  const canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  async function run(
    session: Session,
    width: number,
    height: number,
    crop?: Box,
  ) {
    canvas.width = width;
    canvas.height = height;
    let l = width;
    if (crop) {
      const x = (crop.x * W) / w,
        y = (crop.y * H) / h,
        sw = ((crop.r - crop.x) * W) / w,
        sh = ((crop.b - crop.y) * H) / h;
      l = Math.min(width, Math.ceil((sw * height) / sh));
      ctx.drawImage(img, x, y, sw, sh, 0, 0, l, height);
    } else ctx.drawImage(img, 0, 0, width, height);
    const bytes = ctx.getImageData(0, 0, l, height).data,
      n = width * height,
      buffer = new Float32Array(n * 3);
    for (let c = 0; c < 3; c++)
      for (let y = 0; y < height; y++)
        for (let x = 0; x < l; x++) {
          const value = bytes[(y * l + x) * 4 + 2 - c] / 255;
          buffer[c * n + y * width + x] = crop
            ? value * 2 - 1
            : (value - [0.485, 0.456, 0.406][c]) / [0.229, 0.224, 0.225][c];
        }
    const input = new ort.Tensor("float32", buffer, [1, 3, height, width]);
    const output = (await session.run({ [session.inputNames[0]]: input }))[
      session.outputNames[0]
    ];
    return { data: output.data as Float32Array, dims: output.dims };
  }
  progress("글줄을 찾고 있어요.");
  const out = await run(det, w, h);
  if (out.data.length !== w * h) throw Error("인식 크기 오류");
  const lines = segment(out.data, w, h);
  if (!lines.length) lines.push({ x: 0, y: 0, r: w, b: h });
  if (lines.length > 85)
    throw Error("한 장에 글줄이 많아요. 나누어 찍어 주세요.");
  const result: { text: string; confidence: number }[] = [];
  for (const [i, line] of lines.entries()) {
    progress(i + 1 + " / " + lines.length + "줄 읽는 중");
    await new Promise((res) => setTimeout(res, 0));
    const width = Math.max(
      320,
      Math.min(
        3200,
        32 *
          Math.ceil(
            (1.5 * (((line.r - line.x) * W) / w)) /
              (((line.b - line.y) * H) / h),
          ),
      ),
    );
    const { data, dims } = await run(rec, width, 48, line);
    const C = dims[2];
    if (C !== labels.length) throw Error("인식 사전 버전을 확인하세요. " + C);
    let prev = 0,
      text = "",
      sum = 0,
      count = 0;
    for (let k = 0; k < data.length; k += C) {
      let best = 0;
      for (let j = 1; j < C; j++) if (data[k + j] > data[k + best]) best = j;
      if (best && prev !== best) {
        text += labels[best];
        sum += data[k + best];
        count++;
      }
      prev = best;
    }
    result.push({
      text: text.normalize().trim(),
      confidence: sum / Math.max(1, count),
    });
  }
  return result;
}
