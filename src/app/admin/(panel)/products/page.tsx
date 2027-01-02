import Link from "next/link";
import { after } from "next/server";
import Image from "next/image";
import { and, asc, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { CircleCheck, Plus, Search } from "lucide-react";
import { db, schema as s } from "@/db";
import { requirePage, can } from "@/lib/auth";
import { translateLeftovers } from "@/lib/translate-leftovers";
import { PageHead, BtnLink, Badge, PRODUCT_STATUS, inputCls } from "@/components/admin/ui";
import ProductRowActions from "@/components/admin/ProductRowActions";

export const metadata = { title: "Товары" };
const FLAGS: Record<string, { title: string; where: SQL; hint?: string }> = {
  bestseller: { title: "Хиты продаж", where: eq(s.products.isBestseller, true) },
  new: { title: "Новинки", where: eq(s.products.isNew, true) },
  popular: { title: "Хиты продаж", where: eq(s.products.isBestseller, true) },
  discount: { title: "Скидки", where: sql`(${s.products.isDiscount} or ${s.products.oldPrice} > ${s.products.price})` },
  home: { title: "На главной", where: eq(s.products.showOnHome, true) },
  variants: { title: "Варианты товаров", where: sql`exists (select 1 from ${s.productVariants} v where v.product_id = ${s.products.id})`, hint: "Товары с цветами и размерами. Откройте товар, чтобы изменить варианты и их наличие." },
  nophoto: { title: "Фото и видео", where: sql`true`, hint: "Сортировка: сначала товары без фотографий. Фото и видео загружаются в карточке товара." },
};

export default async function Products({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const u = await requirePage("products.view");
  const sp = await searchParams;
  after(translateLeftovers);
  const flag = sp.flag && FLAGS[sp.flag] ? sp.flag : undefined;
  const where: SQL[] = [];
  if (flag) where.push(FLAGS[flag].where);
  if (sp.status && ["DRAFT", "PUBLISHED", "HIDDEN", "ARCHIVED"].includes(sp.status)) where.push(eq(s.products.status, sp.status as "DRAFT"));
  else if (!flag) where.push(sql`${s.products.status} <> 'ARCHIVED'`);
  if (sp.category) where.push(sql`exists (select 1 from ${s.productCategories} pc where pc.product_id = ${s.products.id} and pc.category_id = ${Number(sp.category) || 0})`);
  if (sp.brand) where.push(eq(s.products.brandId, Number(sp.brand) || 0));
  if (sp.stock === "0") where.push(eq(s.products.inStock, false));
  if (sp.q) {
    const like = `%${sp.q.slice(0, 80)}%`;
    where.push(or(ilike(s.products.sku, like), ilike(s.products.slug, like), sql`exists (select 1 from ${s.productTranslations} t where t.product_id = ${s.products.id} and t.name ilike ${like})`)!);
  }
  const imgCount = sql<number>`(select count(*)::int from ${s.productImages} i where i.product_id = ${s.products.id})`;
  const order = { price_asc: asc(s.products.price), price_desc: desc(s.products.price), name: asc(s.productTranslations.name), views: desc(s.products.viewCount) }[sp.sort ?? ""] ?? desc(s.products.updatedAt);
  const rows = await db.select({
    p: s.products, name: s.productTranslations.name, brand: s.brands.name, imgCount,
    image: sql<string | null>`(select url from ${s.productImages} i where i.product_id = ${s.products.id} order by i.sort_order, i.id limit 1)`,
    cats: sql<string>`(select string_agg(ct.name, ', ') from ${s.productCategories} pc join ${s.categoryTranslations} ct on ct.category_id = pc.category_id and ct.locale = 'ru' where pc.product_id = ${s.products.id})`,
    variants: sql<number>`(select count(*)::int from ${s.productVariants} v where v.product_id = ${s.products.id})`,
  }).from(s.products)
    .leftJoin(s.productTranslations, and(eq(s.productTranslations.productId, s.products.id), eq(s.productTranslations.locale, "ru")))
    .leftJoin(s.brands, eq(s.brands.id, s.products.brandId))
    .where(where.length ? and(...where) : undefined).orderBy(flag === "nophoto" ? asc(imgCount) : order).limit(300);
  const [cats, brands] = await Promise.all([
    db.select({ id: s.categories.id, name: s.categoryTranslations.name }).from(s.categories).innerJoin(s.categoryTranslations, and(eq(s.categoryTranslations.categoryId, s.categories.id), eq(s.categoryTranslations.locale, "ru"))).orderBy(asc(s.categories.sortOrder)),
    db.select().from(s.brands).orderBy(asc(s.brands.name)),
  ]);
  const canEdit = can(u, "products.edit");
  return (
    <>
      <PageHead title={flag ? FLAGS[flag].title : "Товары"} subtitle={flag && FLAGS[flag].hint ? FLAGS[flag].hint : `${rows.length} товаров`} actions={can(u, "products.create") && <BtnLink href="/admin/products/new"><Plus className="size-4" />Добавить товар</BtnLink>} />
      {sp.done && (() => {
        const r = rows.find((x) => x.p.id === Number(sp.id));
        return (
          <div role="status" data-testid="done" className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            <span className="flex items-center gap-2 font-semibold"><CircleCheck className="size-5 text-emerald-600" />{sp.done === "published" ? "Опубликовано на сайте" : "Сохранено"}{r?.name ? `: ${r.name}` : ""}</span>
            {sp.done === "published" && r && <a href={`/ru/p/${r.p.slug}`} target="_blank" rel="noreferrer" className="font-semibold underline">Посмотреть на сайте</a>}
            {sp.warn && <span className="w-full text-xs text-emerald-800">Часть текста пока не переведена. Сайт попробует перевести ещё раз сам.</span>}
          </div>
        );
      })()}
      <form className="mb-4 grid gap-2 rounded-2xl border border-zinc-200 bg-white p-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr_auto]">
        {flag && <input type="hidden" name="flag" value={flag} />}
        <label className="relative"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" /><input name="q" defaultValue={sp.q} placeholder="Название, артикул…" className={inputCls + " pl-9"} /></label>
        <select name="category" defaultValue={sp.category ?? ""} className={inputCls}><option value="">Все категории</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select name="brand" defaultValue={sp.brand ?? ""} className={inputCls}><option value="">Все бренды</option>{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
        <select name="status" defaultValue={sp.status ?? ""} className={inputCls}><option value="">Все (кроме архива)</option>{Object.entries(PRODUCT_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
        <select name="sort" defaultValue={sp.sort ?? ""} className={inputCls}><option value="">Недавно изменённые</option><option value="name">По названию</option><option value="price_asc">Цена ↑</option><option value="price_desc">Цена ↓</option><option value="views">Просмотры</option></select>
        <button className="h-10 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white">Найти</button>
      </form>
      <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
        <table className="w-full min-w-[980px] text-sm">
          <thead className="bg-zinc-50 text-left text-xs uppercase tracking-wide text-zinc-500">
            <tr><th className="px-4 py-3">Товар</th><th>Категории</th><th>Цена</th><th>Статус</th><th className="text-center">Хит</th><th className="text-center">Новинка</th><th className="text-center">Скидка</th><th className="text-center">Главная</th><th className="pr-4" /></tr>
          </thead>
          <tbody>
            {rows.map(({ p, name, brand, image, cats, imgCount, variants }) => (
              <tr key={p.id} className="border-t border-zinc-100 hover:bg-zinc-50/60">
                <td className="px-4 py-2.5">
                  <Link href={`/admin/products/${p.id}`} className="flex items-center gap-3">
                    <span className="relative size-12 shrink-0 overflow-hidden rounded-xl bg-zinc-100">{image ? <Image src={image} alt="" fill sizes="48px" className="object-contain p-1" /> : <span className="grid size-full place-items-center text-[10px] font-bold text-red-500">нет фото</span>}</span>
                    <span className="min-w-0"><span className="block max-w-[260px] truncate font-semibold hover:text-brand">{name ?? "—"}</span><span className="text-xs text-zinc-500">{[brand, p.sku, `${imgCount} фото`, variants ? `${variants} вар.` : null].filter(Boolean).join(" · ")}</span></span>
                  </Link>
                </td>
                <td className="max-w-[180px] truncate text-xs text-zinc-500">{cats}</td>
                <td><ProductRowActions mode="price" id={p.id} price={p.price} oldPrice={p.oldPrice} disabled={!canEdit} /></td>
                <td><ProductRowActions mode="status" id={p.id} status={p.status} disabled={!canEdit} /><span className="sr-only">{PRODUCT_STATUS[p.status].label}</span></td>
                {(["isBestseller", "isNew", "isDiscount", "showOnHome"] as const).map((k) => <td key={k} className="text-center"><ProductRowActions mode="flag" id={p.id} flag={k} value={p[k]} disabled={!canEdit} /></td>)}
                <td className="pr-4 text-right"><Link href={`/admin/products/${p.id}`} className="text-sm font-semibold text-brand">Открыть</Link></td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={9} className="py-16 text-center text-zinc-400">Товары не найдены</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-zinc-400">Метки и цены можно менять прямо в таблице. <Badge tone="zinc">Архив</Badge> скрывает товар без удаления.</p>
    </>
  );
}
