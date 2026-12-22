import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { requirePage } from "@/lib/auth";
import { PageHead } from "@/components/admin/ui";
import { BannerList, type BannerT } from "@/components/admin/editors";

export const metadata = { title: "Рекламные баннеры" };
export default async function Banners() {
  await requirePage("homepage.manage");
  const rows = await db.query.homepageBanners.findMany({ orderBy: [asc(s.homepageBanners.sortOrder), asc(s.homepageBanners.id)], with: { translations: true } });
  const pids = rows.map((r) => r.productId).filter(Boolean) as number[];
  const prods = pids.length ? await db.select({ id: s.products.id, name: s.productTranslations.name, price: s.products.price, image: sql<string | null>`(select url from ${s.productImages} i where i.product_id = ${s.products.id} order by i.sort_order limit 1)` })
    .from(s.products).innerJoin(s.productTranslations, and(eq(s.productTranslations.productId, s.products.id), eq(s.productTranslations.locale, "ru"))).where(inArray(s.products.id, pids)) : [];
  const data: BannerT[] = rows.map((b) => {
    const t = (l: "tg" | "ru" | "en") => { const r = b.translations.find((x) => x.locale === l); return { title: r?.title ?? "", subtitle: r?.subtitle ?? "", buttonText: r?.buttonText ?? "" }; };
    return { id: b.id, imageUrl: b.imageUrl, link: b.link, product: prods.find((p) => p.id === b.productId) ?? null, bgFrom: b.bgFrom, bgTo: b.bgTo, isPhoto: b.isPhoto, isActive: b.isActive, t: { tg: t("tg"), ru: t("ru"), en: t("en") } };
  });
  return (<><PageHead title="Рекламные баннеры" subtitle="Слайды главного экрана. Порядок — стрелками. Каждый баннер на трёх языках." /><BannerList rows={data} /></>);
}
