/** Small in-memory sliding-window limiter (per server process). Login lockouts are stored in the DB separately. */
const buckets = new Map<string, number[]>();
let sweep = 0;
export function hit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  if (now - sweep > 10 * 60_000) { // drop stale keys so memory doesn't grow forever
    sweep = now;
    for (const [k, v] of buckets) if (!v.length || now - v[v.length - 1] > 3600_000) buckets.delete(k);
  }
  const arr = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (arr.length >= max) { buckets.set(key, arr); return true; }
  arr.push(now); buckets.set(key, arr);
  return false;
}
