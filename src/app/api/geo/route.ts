import { NextResponse } from "next/server";
import { ipFrom } from "@/lib/ip";
import { hit } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";
type Found = { lat: number; lon: number; /** the house itself, not just the street */ exact: boolean } | null;
/** Nominatim (OpenStreetMap) is free and asks for no more than one request a second, so everybody waits in one line and answers are kept. */
const cache = new Map<string, Found>();
let line: Promise<unknown> = Promise.resolve(), waiting = 0;

/** flat, entrance and floor only confuse the search; «ул.» is not needed */
const clean = (a: string) => a.replace(/[,;\s]+(кв|квартира|подъезд|под|этаж|эт|домофон|ҳуҷра|хуҷра|apt|flat)\.?\s*№?\s*\d+[а-яa-z]?/gi, "").replace(/(^|[\s,])(ул|улица|кӯчаи|кӯч|дом|д|хонаи|хона|street|st)\.?\s+/gi, "$1").replace(/\s+/g, " ").trim();

async function ask(q: string): Promise<Found> {
  const u = new URL("https://nominatim.openstreetmap.org/search");
  for (const [k, v] of Object.entries({ format: "jsonv2", limit: "1", countrycodes: "tj", viewbox: "68.65,38.66,68.95,38.45", bounded: "1", "accept-language": "ru", q: `${q}, Душанбе` })) u.searchParams.set(k, v);
  const r = await fetch(u, { headers: { "User-Agent": "VARZISH.TJ shop (+https://varzish.up.railway.app)" }, signal: AbortSignal.timeout(6000), cache: "no-store" });
  if (!r.ok) throw new Error(`nominatim ${r.status}`);
  const [x] = (await r.json()) as { lat: string; lon: string; category: string }[];
  return x ? { lat: Number(x.lat), lon: Number(x.lon), exact: x.category !== "highway" && /\d/.test(q) } : null;
}
/** POST, so that an address never stays in a web address or a log. */
export async function POST(req: Request) {
  if (hit(`geo:${ipFrom(req.headers)}`, 30, 10 * 60_000)) return NextResponse.json({ error: "rate" }, { status: 429 });
  const body = (await req.json().catch(() => null)) as { address?: unknown } | null;
  const full = typeof body?.address === "string" ? clean(body.address.slice(0, 200)) : "";
  if (full.length < 2) return NextResponse.json({ found: null });
  // the whole address, then only its beginning: «Рудаки 10, рядом с аптекой» → «Рудаки 10»
  const tries = [...new Set([full, full.split(",").slice(0, 2).join(" ").trim(), full.split(",")[0].trim()])].filter((x) => x.length > 1);
  for (const q of tries) {
    const key = q.toLowerCase();
    if (!cache.has(key)) {
      if (waiting > 8) return NextResponse.json({ found: null });
      waiting++;
      const job = line.then(() => ask(q)); line = job.catch(() => {}).then(() => new Promise((r) => setTimeout(r, 1100)));
      try { const f = await job; if (cache.size > 2000) cache.clear(); cache.set(key, f); } catch (e) { console.error("geo", e instanceof Error ? e.message : "error"); return NextResponse.json({ found: null }); } finally { waiting--; }
    }
    const f = cache.get(key); if (f) return NextResponse.json({ found: f });
  }
  return NextResponse.json({ found: null });
}
