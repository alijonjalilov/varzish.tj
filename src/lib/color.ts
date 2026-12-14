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
/** Derive a premium two-tone backdrop from a product color (like the reference video). */
export function stageColors(hex?: string | null, from?: string | null, to?: string | null): [string, string] {
  if (from && to) return [from, to];
  if (!hex) return ["#FF5A1F", "#A82300"];
  const L = luminance(hex);
  if (L < 0.03) return ["#4A382D", "#1B1411"];           // black → dark brown/graphite
  if (L > 0.75) return ["#C9C7C4", "#7E7B78"];           // white → cool grey
  return [mix(hex, "#ffffff", 0.08), mix(hex, "#000000", 0.55)];
}
export function textOn(from: string) {
  return luminance(from) > 0.6 ? "dark" : "light";
}

function toHsl(hex: string) {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l] as const;
  const d = mx - mn, sat = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, sat, l] as const;
}
function hsl(h: number, sat: number, l: number) {
  const k = (n: number) => (n + h / 30) % 12, a = sat * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return toHex(f(0) * 255, f(8) * 255, f(4) * 255);
}
/** Designer-friendly backdrop from a photo's dominant colour: keeps the hue, normalises saturation & lightness. */
export function autoStage(hex: string): [string, string] {
  const [h, sat] = toHsl(hex);
  if (sat < 0.12) return ["#4A382D", "#1B1411"]; // greys & metals → warm graphite
  const s2 = Math.min(0.55, Math.max(0.3, sat * 1.15));
  return [hsl(h, s2, 0.46), hsl(h, Math.min(0.65, s2 + 0.08), 0.16)];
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

/**
 * Background for the product presentation, in priority order:
 * per-colour manual → product preset → colour of the selected variant → dominant colour of the photo → brand.
 */
export function resolveStage(opts: { colorHex?: string | null; colorFrom?: string | null; colorTo?: string | null; preset?: string | null; auto?: string | null }): [string, string] {
  if (opts.colorFrom && opts.colorTo) return [opts.colorFrom, opts.colorTo];
  if (opts.preset && BG_PRESETS[opts.preset]) return [BG_PRESETS[opts.preset].from, BG_PRESETS[opts.preset].to];
  if (opts.colorHex) return stageColors(opts.colorHex);
  if (opts.auto) return autoStage(opts.auto);
  return [BG_PRESETS.brand.from, BG_PRESETS.brand.to];
}
