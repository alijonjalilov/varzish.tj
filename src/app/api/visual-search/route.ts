import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { getCategories, searchCatalog } from "@/lib/queries";
import { isLocale, type Locale } from "@/lib/i18n";
import { identifyProduct, visualSearchEnabled } from "@/lib/vision";

export const dynamic = "force-dynamic";

const buckets = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now(); const arr = (buckets.get(ip) ?? []).filter((t) => now - t < 3600_000);
  if (arr.length >= 30) return true;
  arr.push(now); buckets.set(ip, arr); return false;
}

/** Photo → "what is it" → the closest catalog page (same product type / category), even if the exact item isn't sold. */
export async function POST(req: Request) {
  if (!visualSearchEnabled()) return NextResponse.json({ error: "disabled" }, { status: 404 });
  const ip = (req.headers.get("x-forwarded-for")?.split(",")[0] ?? "local").trim();
  if (limited(ip)) return NextResponse.json({ error: "rate" }, { status: 429 });
  const url = new URL(req.url);
  const l = url.searchParams.get("l") ?? "ru";
  const locale: Locale = isLocale(l) ? l : "ru";
  const fd = await req.formData().catch(() => null);
  const file = fd?.get("file");
  if (!(file instanceof File) || !file.type.startsWith("image/") || file.size > 15 * 1024 * 1024) return NextResponse.json({ error: "bad image" }, { status: 400 });

  const cats = (await getCategories("ru")).map((c) => ({ slug: c.slug, name: c.name }));
  const names = (await db.select({ name: s.productTranslations.name }).from(s.productTranslations)
    .innerJoin(s.products, eq(s.products.id, s.productTranslations.productId))
    .where(and(eq(s.productTranslations.locale, "ru"), eq(s.products.status, "PUBLISHED"))).limit(200)).map((r) => r.name);
  let g;
  try { g = await identifyProduct(Buffer.from(await file.arrayBuffer()), cats, names); } catch (e) {
    console.error("visual-search", e); return NextResponse.json({ error: "failed" }, { status: 502 });
  }
  if (!g || (!g.query && !g.category)) return NextResponse.json({ url: null });

  const vs = encodeURIComponent(g.label[locale] || g.query);
  const count = async (q?: string, category?: string) => (await searchCatalog({ q, category, page: 1, attrs: {} } as Parameters<typeof searchCatalog>[0], "ru")).total;
  // 1) same product type inside its category, 2) same type anywhere, 3) the whole category, 4) plain text search
  if (g.query && g.category && (await count(g.query, g.category)) > 0) return NextResponse.json({ url: `/${locale}/c/${g.category}?q=${encodeURIComponent(g.query)}&vs=${vs}` });
  if (g.query && (await count(g.query)) > 0) return NextResponse.json({ url: `/${locale}/catalog?q=${encodeURIComponent(g.query)}&vs=${vs}` });
  if (g.category) return NextResponse.json({ url: `/${locale}/c/${g.category}?vs=${vs}` });
  return NextResponse.json({ url: `/${locale}/catalog?q=${encodeURIComponent(g.query)}&vs=${vs}` });
}
