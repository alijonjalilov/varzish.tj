import { and, asc, eq, sql } from "drizzle-orm";
import Link from "next/link";
import { db, schema as s } from "@/db";
import { requirePage } from "@/lib/auth";
import { PageHead, BtnLink } from "@/components/admin/ui";
import { SectionsManager } from "@/components/admin/editors";

export const metadata = { title: "Главная страница" };
export default async function HomepageAdmin() {
  await requirePage("homepage.manage");
  const secs = await db.query.homepageSections.findMany({ orderBy: [asc(s.homepageSections.sortOrder), asc(s.homepageSections.id)], with: { translations: true } });
  const prods = await db.select({ sectionId: s.sectionProducts.sectionId, id: s.products.id, name: s.productTranslations.name, price: s.products.price,
    image: sql<string | null>`(select url from ${s.productImages} i where i.product_id = ${s.products.id} order by i.sort_order limit 1)` })
    .from(s.sectionProducts).innerJoin(s.products, eq(s.products.id, s.sectionProducts.productId))
    .innerJoin(s.productTranslations, and(eq(s.productTranslations.productId, s.products.id), eq(s.productTranslations.locale, "ru"))).orderBy(asc(s.sectionProducts.sortOrder));
  const cats = await db.select({ id: s.categories.id, name: s.categoryTranslations.name }).from(s.categories).innerJoin(s.categoryTranslations, and(eq(s.categoryTranslations.categoryId, s.categories.id), eq(s.categoryTranslations.locale, "ru"))).orderBy(asc(s.categories.sortOrder));
  const data = secs.map((x) => {
    const t = (l: "tg" | "ru" | "en") => { const r = x.translations.find((y) => y.locale === l); return { title: r?.title ?? "", subtitle: r?.subtitle ?? "", items: (r?.items as { icon: string; title: string; text: string }[] | null) ?? undefined }; };
    return { id: x.id, type: x.type, isVisible: x.isVisible, categoryId: x.categoryId, t: { tg: t("tg"), ru: t("ru"), en: t("en") }, products: prods.filter((p) => p.sectionId === x.id).map(({ sectionId: _s, ...p }) => p) };
  });
  return (
    <>
      <PageHead title="Главная страница" subtitle="Порядок блоков, видимость, заголовки на трёх языках и товары подборок. Изменения сразу появляются на сайте." actions={<><BtnLink href="/admin/banners" variant="ghost">Рекламные баннеры</BtnLink><Link href="/ru" target="_blank" className="inline-flex h-10 items-center rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white">Открыть сайт</Link></>} />
      <SectionsManager sections={data} categories={cats} />
    </>
  );
}
