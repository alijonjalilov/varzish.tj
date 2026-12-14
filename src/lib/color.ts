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
