import { asc, eq, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { requirePage } from "@/lib/auth";
import { PageHead } from "@/components/admin/ui";
import { BrandManager } from "@/components/admin/editors";

export const metadata = { title: "Бренды" };
export default async function Brands() {
  const u = await requirePage("categories.manage");
  const rows = await db.select({ id: s.brands.id, name: s.brands.name, count: sql<number>`(select count(*)::int from ${s.products} p where p.brand_id = ${s.brands.id})` }).from(s.brands).orderBy(asc(s.brands.name));
  void eq;
  return (<><PageHead title="Бренды" subtitle="Добавляйте только реальные бренды товаров, которые вы продаёте." /><BrandManager rows={rows} isOwner={u.isOwner} /></>);
}
