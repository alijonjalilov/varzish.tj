/**
 * Background removal, run as a short-lived child process (see src/lib/cutout.ts): the model's memory is
 * freed when it exits, and a crash here can't take the shop down.
 *   stdin: image file · argv[2]: variant 0|1|2 · stdout: PNG, white with the cut-out mask in its alpha channel
 */
import path from "node:path";
import * as ort from "onnxruntime-node";
import sharp from "sharp";

const S = 320, MAX = 1400;
const variant = process.argv[2] ?? "0";
const dir = path.join(process.cwd(), "models");
const options = { intraOpNumThreads: 2, enableCpuMemArena: false, enableMemPattern: false };

if (variant === "check") { await ort.InferenceSession.create(path.join(dir, "u2netp.onnx"), options); process.stdout.write("ok"); process.exit(0); }

const chunks = []; for await (const c of process.stdin) chunks.push(c);
const { data: rgb, info } = await sharp(Buffer.concat(chunks), { limitInputPixels: 50_000_000 }).rotate().flatten({ background: "#ffffff" })
  .toColourspace("srgb").resize(MAX, MAX, { fit: "inside", withoutEnlargement: true }).raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height, N = W * H;

async function predict(model) {
  const px = await sharp(rgb, { raw: info }).resize(S, S, { fit: "fill" }).raw().toBuffer();
  const n = S * S, x = new Float32Array(3 * n), mean = [0.485, 0.456, 0.406], std = [0.229, 0.224, 0.225];
  let top = 1; for (const v of px) if (v > top) top = v;
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) x[c * n + i] = (px[i * 3 + c] / top - mean[c]) / std[c];
  const ses = await ort.InferenceSession.create(path.join(dir, model), options);
  const out = (await ses.run({ [ses.inputNames[0]]: new ort.Tensor("float32", x, [1, 3, S, S]) }, [ses.outputNames[0]]))[ses.outputNames[0]].data;
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < n; i++) { if (out[i] < lo) lo = out[i]; if (out[i] > hi) hi = out[i]; }
  const a = Buffer.alloc(n); for (let i = 0; i < n; i++) a[i] = Math.round(((out[i] - lo) / (hi - lo || 1)) * 255);
  await ses.release();
  return sharp(a, { raw: { width: S, height: S, channels: 1 } }).resize(W, H, { fit: "fill", kernel: "cubic" }).extractChannel(0).raw().toBuffer();
}

/** box mean with radius r, O(N) */
function box(src, r) {
  const t = new Float32Array(N), d = new Float32Array(N);
  for (let y = 0; y < H; y++) {
    let s = 0, c = 0; const o = y * W;
    for (let x = 0; x < Math.min(r, W); x++) { s += src[o + x]; c++; }
    for (let x = 0; x < W; x++) { if (x + r < W) { s += src[o + x + r]; c++; } if (x - r - 1 >= 0) { s -= src[o + x - r - 1]; c--; } t[o + x] = s / c; }
  }
  for (let x = 0; x < W; x++) {
    let s = 0, c = 0;
    for (let y = 0; y < Math.min(r, H); y++) { s += t[y * W + x]; c++; }
    for (let y = 0; y < H; y++) { if (y + r < H) { s += t[(y + r) * W + x]; c++; } if (y - r - 1 >= 0) { s -= t[(y - r - 1) * W + x]; c--; } d[y * W + x] = s / c; }
  }
  return d;
}

/** The model's mask is coarse (320 px): pull its edge onto the real edge in the photo (guided filter). */
function refine(mask) {
  const r = Math.max(3, Math.round(Math.max(W, H) / 200)), eps = 4e-4;
  const g = new Float32Array(N), p = new Float32Array(N), gp = new Float32Array(N), gg = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    g[i] = (rgb[i * 3] * 0.299 + rgb[i * 3 + 1] * 0.587 + rgb[i * 3 + 2] * 0.114) / 255;
    p[i] = mask[i] / 255; gp[i] = g[i] * p[i]; gg[i] = g[i] * g[i];
  }
  const mg = box(g, r), mp = box(p, r), mgp = box(gp, r), mgg = box(gg, r);
  const A = new Float32Array(N), B = new Float32Array(N);
  for (let i = 0; i < N; i++) { A[i] = (mgp[i] - mg[i] * mp[i]) / (mgg[i] - mg[i] * mg[i] + eps); B[i] = mp[i] - A[i] * mg[i]; }
  const ma = box(A, r), mb = box(B, r), out = Buffer.alloc(N, 0);
  for (let i = 0; i < N; i++) {
    // far inside / outside trust the model, near the edge trust the photo; then firm the edge up
    const v = mp[i] > 0.97 ? 1 : mp[i] < 0.03 ? 0 : ma[i] * g[i] + mb[i];
    const k = Math.min(1, Math.max(0, (v - 0.3) / 0.5));
    out[i] = Math.round(k * k * (3 - 2 * k) * 255);
  }
  return out;
}

let mask;
if (variant === "1") mask = await predict("silueta.onnx");
else if (variant === "2") { // keeps everything either model considers part of the product
  const a = await predict("silueta.onnx"), b = await predict("u2netp.onnx");
  mask = Buffer.alloc(N); for (let i = 0; i < N; i++) mask[i] = Math.max(a[i], b[i]);
} else mask = await predict("u2netp.onnx");

const png = await sharp({ create: { width: W, height: H, channels: 3, background: "#ffffff" } })
  .joinChannel(refine(mask), { raw: { width: W, height: H, channels: 1 } }).png({ compressionLevel: 6 }).toBuffer();
process.stdout.write(png, () => process.exit(0));
