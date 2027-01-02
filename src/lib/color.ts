/** Small color helpers used for the product presentation background. */
function hexToRgb(hex: string) {
  const h = hex.replace("#", "").slice(0, 6);
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const;
}
const toHex = (r: number, g: number, b: number) => "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
export function mix(a: string, b: string, t: number) {
  const A = hexToRgb(a); const B = hexToRgb(b);
  return toHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
}
export function luminance(hex: string) {
  const [r, g, b] = hexToRgb(hex).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function textOn(from: string) {
  return luminance(from) > 0.6 ? "dark" : "light";
}

/** Curated presentation backgrounds the admin can pick instead of the automatic one. */
export const BG_PRESETS: Record<string, { label: string; from: string; to: string }> = {
  brand: { label: "Фирменный оранжевый", from: "#FF5A1F", to: "#A82300" },
  graphite: { label: "Графит", from: "#4A382D", to: "#1B1411" },
  sand: { label: "Песочный", from: "#D8C6AE", to: "#8A7154" },
  steel: { label: "Светло-серый", from: "#C9C7C4", to: "#7E7B78" },
  sky: { label: "Небесный", from: "#5AA9E6", to: "#1B4F8A" },
  forest: { label: "Лесной", from: "#4C9A66", to: "#163D26" },
  plum: { label: "Сливовый", from: "#9A68B5", to: "#3A1F4D" },
  night: { label: "Ночной синий", from: "#34406B", to: "#0F1428" },
};

/** Unless the owner picked a colour, the panel is white: a photo on a white background must not look like a picture in a picture. */
export const WHITE = "#FFFFFF";
export function resolveStage(opts: { colorFrom?: string | null; colorTo?: string | null; preset?: string | null }): [string, string] {
  if (opts.colorFrom && opts.colorTo) return [opts.colorFrom, opts.colorTo];
  const p = opts.preset ? BG_PRESETS[opts.preset] : null;
  return p ? [p.from, p.to] : [WHITE, WHITE];
}
/** On a coloured panel the white studio background is taken off the photo (src/app/cut); photos that aren't on white stay as they are. */
export const stagePhoto = (url: string, from: string) => (from !== WHITE && url.startsWith("/media/products/") ? `/cut/${url.slice(7)}` : url);
