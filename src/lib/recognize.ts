import "server-only";
import fs from "fs/promises";
import path from "path";
import { runModel } from "@/lib/model-worker";
import { PRODUCT_NAMES, SEEN } from "@/data/product-names";

const DIM = 512;
let names: Promise<Float32Array> | null = null;
const load = () => (names ??= fs.readFile(path.join(process.cwd(), "models", "product-names.bin")).then((b) => new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), (e) => { names = null; throw e; }));

/** What is probably on the photo: up to 4 product names from our list, best first; empty when nothing looks close enough. */
export async function recognizeProduct(image: Buffer): Promise<string[]> {
  const [bank, raw] = await Promise.all([load(), runModel("recognize-worker.mjs", [], image)]);
  const v = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
  if (v.length !== DIM || bank.length !== DIM * SEEN) throw new Error("recognize: wrong model size");
  const sim = Array.from({ length: SEEN }, (_, i) => { let s = 0; for (let k = 0; k < DIM; k++) s += bank[i * DIM + k] * v[k]; return s; });
  const top = Math.max(...sim);
  if (top < 0.2) return [];
  const w = sim.map((s) => Math.exp(100 * (s - top))), sum = w.reduce((a, b) => a + b, 0);
  return w.map((x, i) => ({ i, p: x / sum })).sort((a, b) => b.p - a.p).slice(0, 4).filter((x, k) => k === 0 || x.p > 0.04).map((x) => PRODUCT_NAMES[x.i].ru);
}
