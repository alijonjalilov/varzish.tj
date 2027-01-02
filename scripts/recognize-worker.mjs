/** Photo on stdin → 512 floats (image embedding) on stdout. Short-lived child process, see src/lib/model-worker.ts. */
import path from "node:path";
import * as ort from "onnxruntime-node";
import sharp from "sharp";

const S = 224, mean = [0.48145466, 0.4578275, 0.40821073], std = [0.26862954, 0.26130258, 0.27577711];
const chunks = []; for await (const c of process.stdin) chunks.push(c);
const px = await sharp(Buffer.concat(chunks), { limitInputPixels: 50_000_000 }).rotate().flatten({ background: "#ffffff" }).toColourspace("srgb")
  .resize(S, S, { fit: "contain", background: "#ffffff", kernel: "cubic" }).removeAlpha().raw().toBuffer();
const n = S * S, x = new Float32Array(3 * n);
for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) x[c * n + i] = (px[i * 3 + c] / 255 - mean[c]) / std[c];
const ses = await ort.InferenceSession.create(path.join(process.cwd(), "models", "clip-b32-vision-int8.onnx"), { intraOpNumThreads: 2, enableCpuMemArena: false, enableMemPattern: false });
const f = (await ses.run({ x: new ort.Tensor("float32", x, [1, 3, S, S]) })).f.data;
process.stdout.write(Buffer.from(f.buffer, f.byteOffset, f.byteLength));
