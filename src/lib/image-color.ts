import "server-only";
import { promises as fs } from "fs";
import path from "path";
import sharp from "sharp";
import { LOCAL_ROOT } from "./storage";

export async function loadImage(url: string): Promise<Buffer | null> {
  try {
    if (url.startsWith("/media/")) return await fs.readFile(path.join(LOCAL_ROOT, url.slice(7)));
    if (url.startsWith("/")) return await fs.readFile(path.join(process.cwd(), "public", url));
    const r = await fetch(url); return r.ok ? Buffer.from(await r.arrayBuffer()) : null;
  } catch { return null; }
}

/** Representative colour of the product in a photo (transparent background is ignored). */
export async function dominantColor(url: string): Promise<string | null> {
  const buf = await loadImage(url);
  if (!buf) return null;
  const { data, info } = await sharp(buf).resize(64, 64, { fit: "inside" }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let r = 0, g = 0, b = 0, w = 0;
  for (let i = 0; i < data.length; i += info.channels) {
    const a = data[i + 3] / 255; if (a < 0.6) continue;
    const R = data[i], G = data[i + 1], B = data[i + 2];
    const max = Math.max(R, G, B), min = Math.min(R, G, B);
    if (max > 245 && min > 235) continue; // skip leftover white background
    const sat = max ? (max - min) / max : 0;
    const weight = a * (0.25 + sat); // colourful pixels describe the product better than grey ones
    r += R * weight; g += G * weight; b += B * weight; w += weight;
  }
  if (!w) return null;
  const hex = (v: number) => Math.round(v / w).toString(16).padStart(2, "0");
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}
