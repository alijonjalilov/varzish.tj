import { asc, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { requirePage } from "@/lib/auth";
import { PageHead } from "@/components/admin/ui";
import { CategoryList, type CatRow } from "@/components/admin/editors";

export const metadata = { title: "Категории" };
export default async function Categories() {
  const u = await requirePage("categories.manage");
  const rows = await db.query.categories.findMany({ orderBy: [asc(s.categories.sortOrder), asc(s.categories.id)], with: { translations: true } });
  const counts = await db.select({ id: s.productCategories.categoryId, n: sql<number>`count(*)::int` }).from(s.productCategories).groupBy(s.productCategories.categoryId);
  const data: CatRow[] = rows.map((c) => {
    const t = (l: string) => c.translations.find((x) => x.locale === l);
    return { id: c.id, slug: c.slug, icon: c.icon, color: c.color, imageUrl: c.imageUrl, isActive: c.isActive, count: counts.find((x) => x.id === c.id)?.n ?? 0,
      name: { tg: t("tg")?.name ?? "", ru: t("ru")?.name ?? "", en: t("en")?.name ?? "" }, description: { tg: t("tg")?.description ?? "", ru: t("ru")?.description ?? "", en: t("en")?.description ?? "" } };
  });
  return (<><PageHead title="Категории" subtitle="Одноуровневые категории. Товар может входить в несколько категорий одновременно." /><CategoryList rows={data} isOwner={u.isOwner} /></>);
}
