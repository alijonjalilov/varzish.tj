/**
 * Visitor IP for rate limits and lockouts.
 * Railway's edge sets X-Real-IP to the real client address; a visitor can't forge it.
 * X-Forwarded-For's FIRST entry is client-controlled, so we only fall back to its LAST entry (added by the proxy).
 */
export function ipFrom(h: Headers): string {
  const real = h.get("x-real-ip")?.trim();
  if (real) return real.slice(0, 64);
  const xff = h.get("x-forwarded-for");
  if (xff) { const parts = xff.split(",").map((s) => s.trim()).filter(Boolean); if (parts.length) return parts[parts.length - 1].slice(0, 64); }
  return "unknown";
}
