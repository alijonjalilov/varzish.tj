import "server-only";
import { promises as fs } from "fs";
import path from "path";
import sharp from "sharp";
import { LOCAL_ROOT } from "./storage";

/**
 * Takes the white away: everything white that is joined to the edges, and white holes inside (between the bars of a bike).
 * Returns null when the photo isn't on a white background.
 */
export async function cutWhite(input: Buffer): Promise<Buffer | null> {
  const { data: d, info: { width: w, height: h } } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const n = w * h, low = (i: number) => Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]), white = (i: number) => d[i * 4 + 3] > 250 && low(i) >= 244;
  let edge = 0, whites = 0;
  const count = (i: number) => { edge++; if (white(i)) whites++; };
  for (let x = 0; x < w; x++) { count(x); count(n - 1 - x); }
  for (let y = 0; y < h; y++) { count(y * w); count(y * w + w - 1); }
  if (whites / edge < 0.9) return null;

  const gone = new Uint8Array(n), stack = new Int32Array(n);
  /** every white pixel joined to the given one; returns how many there are and how many of them are purely white */
  const fill = (start: number, mark: number) => {
    let top = 0, size = 0, pure = 0;
    stack[top++] = start; gone[start] = mark;
    while (top) {
      const i = stack[--top], x = i % w; size++; if (low(i) >= 253) pure++;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && !gone[j] && white(j)) { gone[j] = mark; stack[top++] = j; }
    }
    return { size, pure };
  };
  for (let x = 0; x < w; x++) for (const i of [x, n - 1 - x]) if (!gone[i] && white(i)) fill(i, 1);
  for (let y = 0; y < h; y++) for (const i of [y * w, y * w + w - 1]) if (!gone[i] && white(i)) fill(i, 1);
  // holes: only large and purely white ones; white parts of the product itself have shades
  for (let i = 0; i < n; i++) if (!gone[i] && low(i) >= 253 && white(i)) { const { size, pure } = fill(i, 2); if (size > n * 0.0008 && pure / size > 0.7) fillAs(i, 2, 1); }
  function fillAs(start: number, from: number, to: number) {
    let top = 0; stack[top++] = start; gone[start] = to;
    while (top) { const i = stack[--top], x = i % w; for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && gone[j] === from) { gone[j] = to; stack[top++] = j; } }
  }
  let left = 0; for (let i = 0; i < n; i++) if (gone[i] !== 1) left++;
  if (left < n * 0.02) return null; // a white product on white: nothing would be left

  // the two pixels next to the removed white are half white: take that white out of them, or a pale rim stays
  const near = new Uint8Array(n);
  for (let r = 1; r <= 2; r++) for (let i = 0; i < n; i++) if (gone[i] !== 1 && !near[i]) {
    const x = i % w; if ([x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w].some((j) => j >= 0 && j < n && (r === 1 ? gone[j] === 1 : near[j] === 1))) near[i] = r;
  }
  for (let i = 0; i < n; i++) {
    if (gone[i] === 1) { d[i * 4 + 3] = 0; continue; }
    if (!near[i]) continue;
    const a = Math.max(0.05, Math.min(1, (255 - low(i)) / (near[i] === 1 ? 130 : 70)));
    if (a < 1) { for (let c = 0; c < 3; c++) d[i * 4 + c] = Math.max(0, Math.min(255, (d[i * 4 + c] - 255 * (1 - a)) / a)); d[i * 4 + 3] = Math.round(a * 255); }
  }
  return sharp(Buffer.from(d.buffer, d.byteOffset, d.length), { raw: { width: w, height: h, channels: 4 } }).webp({ quality: 86 }).toBuffer();
}

const busy = new Map<string, Promise<Buffer | null>>();
/** Reads a product photo and gives its cut copy; the copy is made once and kept on the disk. */
export async function cutCopy(key: string): Promise<Buffer | null> {
  const file = path.join(LOCAL_ROOT, key), copy = path.join(LOCAL_ROOT, "cut", key);
  const ready = await fs.readFile(copy).catch(() => null); if (ready) return ready;
  let job = busy.get(key);
  if (!job) {
    job = (async () => {
      const src = await fs.readFile(file).catch(() => null); if (!src) return null;
      const out = (await cutWhite(src).catch((e) => { console.error("[cut]", e); return null; })) ?? src;
      await fs.mkdir(path.dirname(copy), { recursive: true }); await fs.writeFile(copy, out).catch(() => {});
      return out;
    })().finally(() => busy.delete(key));
    busy.set(key, job);
  }
  return job;
}
