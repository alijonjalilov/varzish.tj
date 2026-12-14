import type { MetadataRoute } from "next";
import { eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { locales } from "@/lib/i18n/config";

export const dynamic = "force-dynamic";
const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, categories] = await Promise.all([
    db.select({ slug: s.products.slug, updatedAt: s.products.updatedAt }).from(s.products).where(eq(s.products.status, "PUBLISHED")),
    db.select({ slug: s.categories.slug }).from(s.categories).where(eq(s.categories.isActive, true)),
  ]);
  const entry = (path: string, opts: Partial<MetadataRoute.Sitemap[number]> = {}) => locales.map((l) => ({
    url: `${site}/${l}${path}`, ...opts,
    alternates: { languages: Object.fromEntries(locales.map((x) => [x, `${site}/${x}${path}`])) },
  }));
  return [
    ...entry("", { changeFrequency: "daily", priority: 1 }),
    ...entry("/catalog", { changeFrequency: "daily", priority: 0.9 }),
    ...categories.flatMap((c) => entry(`/c/${c.slug}`, { changeFrequency: "weekly", priority: 0.8 })),
    ...products.flatMap((p) => entry(`/p/${p.slug}`, { lastModified: p.updatedAt, changeFrequency: "weekly", priority: 0.7 })),
    ...["delivery", "about", "privacy", "terms", "contacts"].flatMap((p) => entry(`/info/${p}`, { priority: 0.3 })),
  ];
}
