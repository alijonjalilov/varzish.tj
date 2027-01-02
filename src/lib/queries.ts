import { resolveStage } from "@/lib/color";
import "server-only";
import { cache } from "react";
import { and, asc, desc, eq, inArray, sql, SQL } from "drizzle-orm";
import { db, schema as s } from "@/db";
import type { Locale, L10n } from "./i18n/config";
import { sortSizes } from "./sizes";
import type { ClosedMsg } from "@/lib/closed-texts";
import { searchTerms, startTerms } from "./search-terms";
export { searchTerms };

/* ------------------------------------------------------------------ */
/* Settings                                                            */
/* ------------------------------------------------------------------ */
export type StoreSettings = {
  storeName: string; phone: string; phone2: string; email: string;
  workingHours: L10n; address: L10n; about: L10n; deliveryInfo: L10n; privacy: L10n; terms: L10n;
  /** return/exchange policy and seller legal details — shown only when filled in */
  returns: L10n; seller: L10n;
  /** storefront design: "energy" (bright orange, default) or "court" (light olive) */
  theme: "energy" | "court" | "sport" | "shop";
  /** phone numbers are shown on the site only when the owner turns this on */
  showPhones: boolean;
  /** the owner closed the shop for a while */
  closed: boolean;
  /** what customers read meanwhile (src/lib/closed-texts.ts); null — the first ready-made text */
  closedMsg: ClosedMsg | null;
  /** the moving picture of the closed page, see src/lib/closed-scenes.ts */
  closedScene: string;
  /** the pictures take turns every 30 seconds, starting from closedScene */
  closedRotate: boolean;
  /** "lat,lon" of the shop, empty — no map on the contacts page */
  mapPoint: string;
  socials: Record<string, string>; seoTitle: L10n; seoDescription: L10n;
};
export const getSettings = cache(async (): Promise<StoreSettings> => {
  const rows = await db.select().from(s.storeSettings);
  const blank = { tg: "", ru: "", en: "" };
  const o: Record<string, unknown> = { returns: blank, seller: blank, theme: "energy", showPhones: false, closed: false, closedMsg: null, closedScene: "basketball", closedRotate: false, mapPoint: "" };
  for (const r of rows) o[r.key] = r.value;
  return o as StoreSettings;
});
export const getDelivery = cache(async () => {
  const d = await db.query.deliverySettings.findFirst();
  return d!;
});

/* ------------------------------------------------------------------ */
/* Categories                                                          */
/* ------------------------------------------------------------------ */
export type CategoryDTO = { id: number; slug: string; icon: string; color: string; imageUrl: string | null; name: string; description: string | null; count: number };

export const getCategories = cache(async (locale: Locale, withCounts = false): Promise<CategoryDTO[]> => {
  const rows = await db.select({
    id: s.categories.id, slug: s.categories.slug, icon: s.categories.icon, color: s.categories.color, imageUrl: s.categories.imageUrl,
    name: s.categoryTranslations.name, description: s.categoryTranslations.description,
    count: withCounts
      ? sql<number>`(select count(*)::int from ${s.productCategories} pc join ${s.products} p on p.id = pc.product_id where pc.category_id = ${s.categories.id} and p.status = 'PUBLISHED')`
      : sql<number>`0`,
  })
    .from(s.categories)
    .innerJoin(s.categoryTranslations, and(eq(s.categoryTranslations.categoryId, s.categories.id), eq(s.categoryTranslations.locale, locale)))
    .where(eq(s.categories.isActive, true))
    .orderBy(asc(s.categories.sortOrder));
  return rows;
});

export async function getCategoryBySlug(slug: string, locale: Locale) {
  const all = await getCategories(locale);
  return all.find((c) => c.slug === slug) ?? null;
}

/* ------------------------------------------------------------------ */
/* Product cards                                                       */
/* ------------------------------------------------------------------ */
export type ProductCardDTO = {
  id: number; slug: string; name: string; brand: string | null;
  price: number; oldPrice: number | null; inStock: boolean;
  isBestseller: boolean; isNew: boolean; isPopular: boolean; isDiscount: boolean;
  image: string | null; image2: string | null; colors: string[]; rating: number | null; reviewsCount: number;
  description?: string | null;
  /** colours of the product page panel: the card "grows" into it when opened */
  stage: [string, string];
};

const cardFields = (locale: Locale) => ({
  id: s.products.id, slug: s.products.slug, price: s.products.price, oldPrice: s.products.oldPrice,
  inStock: s.products.inStock, isBestseller: s.products.isBestseller, isNew: s.products.isNew,
  isPopular: s.products.isPopular, isDiscount: s.products.isDiscount,
  name: sql<string>`coalesce(${s.productTranslations.name}, '')`,
  description: s.productTranslations.description,
  brand: s.brands.name,
  bgPreset: s.products.bgPreset, bgAuto: s.products.bgAuto,
  color0: sql<{ hex: string; from: string | null; to: string | null } | null>`(select json_build_object('hex', c0.hex, 'from', c0.bg_from, 'to', c0.bg_to) from product_colors c0 where c0.product_id = ${s.products.id} order by c0.sort_order, c0.id limit 1)`,
  images: sql<string[]>`coalesce((select array_agg(pi.url order by coalesce(pc.sort_order, -1), pi.sort_order, pi.id)
      from ${s.productImages} pi left join ${s.productColors} pc on pc.id = pi.color_id where pi.product_id = ${s.products.id}), '{}')`,
  colors: sql<string[]>`coalesce((select array_agg(c.hex order by c.sort_order, c.id) from ${s.productColors} c where c.product_id = ${s.products.id}), '{}')`,
  rating: sql<number | null>`(select round(avg(r.rating)::numeric, 1)::float from ${s.reviews} r where r.product_id = ${s.products.id} and r.status = 'PUBLISHED')`,
  reviewsCount: sql<number>`(select count(*)::int from ${s.reviews} r where r.product_id = ${s.products.id} and r.status = 'PUBLISHED')`,
});

function toCard(r: Awaited<ReturnType<typeof baseCardQuery>>[number]): ProductCardDTO {
  // first image of first color, and a second image (prefer same color) for hover
  return {
    id: r.id, slug: r.slug, name: r.name, brand: r.brand, price: r.price, oldPrice: r.oldPrice, inStock: r.inStock,
    isBestseller: r.isBestseller, isNew: r.isNew, isPopular: r.isPopular, isDiscount: r.isDiscount,
    image: r.images?.[0] ?? null, image2: r.images?.[1] ?? null, colors: r.colors ?? [],
    rating: r.rating, reviewsCount: r.reviewsCount, description: r.description,
    stage: resolveStage({ colorFrom: r.color0?.from, colorTo: r.color0?.to, preset: r.bgPreset }),
  };
}

function baseCardQuery(locale: Locale) {
  return db.select(cardFields(locale))
    .from(s.products)
    .leftJoin(s.productTranslations, and(eq(s.productTranslations.productId, s.products.id), eq(s.productTranslations.locale, locale)))
    .leftJoin(s.brands, eq(s.brands.id, s.products.brandId))
    .$dynamic();
}

const published = eq(s.products.status, "PUBLISHED");

export async function getCardsByIds(ids: number[], locale: Locale) {
  if (!ids.length) return [];
  const rows = await baseCardQuery(locale).where(and(published, inArray(s.products.id, ids)));
  const map = new Map(rows.map((r) => [r.id, toCard(r)]));
  return ids.map((id) => map.get(id)).filter(Boolean) as ProductCardDTO[];
}

/** a discount is an old price and a lower new one, nothing else */
const onSale = sql`${s.products.oldPrice} > ${s.products.price}`;
export async function getFlagged(flag: "isBestseller" | "isNew" | "sale" | "showOnHome", locale: Locale, limit = 12) {
  const rows = await baseCardQuery(locale).where(and(published, flag === "sale" ? onSale : eq(s.products[flag], true)))
    .orderBy(desc(s.products.inStock), desc(s.products.updatedAt)).limit(limit);
  return rows.map(toCard);
}

/** Rows for the home page on phones: biggest discounts first, new, bestsellers, then categories. A product is shown once. */
export async function getPhoneRows(locale: Locale, categories: { id: number; slug: string; name: string }[]) {
  const pct = sql`case when ${s.products.oldPrice} > ${s.products.price} then 1 - ${s.products.price}::float / ${s.products.oldPrice} else 0 end`;
  const [sale, fresh, hits, used] = await Promise.all([
    baseCardQuery(locale).where(and(published, onSale)).orderBy(desc(pct), desc(s.products.updatedAt)).limit(6).then((r) => r.map(toCard)),
    getFlagged("isNew", locale, 12), getFlagged("isBestseller", locale, 16),
    db.selectDistinct({ id: s.productCategories.categoryId }).from(s.productCategories).innerJoin(s.products, eq(s.products.id, s.productCategories.productId)).where(published),
  ]);
  const has = new Set(used.map((u) => u.id)), seen = new Set<number>();
  const take = (items: ProductCardDTO[], n: number) => { const r = items.filter((p) => !seen.has(p.id)).slice(0, n); r.forEach((p) => seen.add(p.id)); return r; };
  const top = { sale: take(sale, 6), fresh: take(fresh, 4), hits: take(hits, 4) };
  const cats = categories.filter((c) => has.has(c.id)).slice(0, 10);
  const lists = await Promise.all(cats.map((c) => getByCategory(c.id, locale, 18)));
  return { ...top, categories: cats.map((c, i) => ({ ...c, items: take(lists[i], 4) })).filter((c) => c.items.length) };
}

export async function getByCategory(categoryId: number, locale: Locale, limit = 12) {
  const rows = await baseCardQuery(locale)
    .where(and(published, sql`exists (select 1 from ${s.productCategories} pc where pc.product_id = ${s.products.id} and pc.category_id = ${categoryId})`))
    .orderBy(desc(s.products.inStock), desc(s.products.isBestseller), desc(s.products.createdAt)).limit(limit);
  return rows.map(toCard);
}

export async function getSectionProducts(sectionId: number, locale: Locale) {
  const ids = await db.select({ id: s.sectionProducts.productId }).from(s.sectionProducts)
    .where(eq(s.sectionProducts.sectionId, sectionId)).orderBy(asc(s.sectionProducts.sortOrder));
  return getCardsByIds(ids.map((x) => x.id), locale);
}

/* ------------------------------------------------------------------ */
/* Search & catalog                                                    */
/* ------------------------------------------------------------------ */
function matchWord(variants: string[]): SQL {
  const ors = variants.map((v) => {
    const like = `%${v.replace(/[%_\\]/g, (m) => "\\" + m)}%`;
    return sql`(
      exists (select 1 from ${s.productTranslations} t where t.product_id = ${s.products.id} and (t.name ilike ${like} or t.description ilike ${like}))
      or exists (select 1 from ${s.brands} b where b.id = ${s.products.brandId} and b.name ilike ${like})
      or ${s.products.sku} ilike ${like}
      or exists (select 1 from ${s.productCategories} pc join ${s.categoryTranslations} ct on ct.category_id = pc.category_id where pc.product_id = ${s.products.id} and ct.name ilike ${like})
      or exists (select 1 from ${s.productAttributes} a where a.product_id = ${s.products.id} and (a.value_ru ilike ${like} or a.value_tg ilike ${like} or a.value_en ilike ${like}))
      or exists (select 1 from ${s.productColors} c where c.product_id = ${s.products.id} and (c.name_ru ilike ${like} or c.name_tg ilike ${like} or c.name_en ilike ${like}))
      or exists (select 1 from ${s.productVariants} v where v.product_id = ${s.products.id} and v.size ilike ${like})
    )`;
  });
  return sql`(${sql.join(ors, sql` or `)})`;
}

export type CatalogParams = {
  q?: string; category?: string; brands?: number[]; min?: number; max?: number; sizes?: string[]; colors?: string[];
  inStock?: boolean; flag?: "bestseller" | "new" | "popular" | "sale"; sort?: string; page?: number;
  attrs?: Record<string, string[]>;
};
export const PAGE_SIZE = 24;

export async function searchCatalog(p: CatalogParams, locale: Locale) {
  const where: SQL[] = [published];
  let categoryId: number | null = null;
  if (p.category) {
    const c = await db.query.categories.findFirst({ where: eq(s.categories.slug, p.category) });
    categoryId = c?.id ?? -1;
    where.push(sql`exists (select 1 from ${s.productCategories} pc where pc.product_id = ${s.products.id} and pc.category_id = ${categoryId})`);
  }
  const baseWhere = [...where]; // for facet computation (category + query only)
  const terms = p.q ? searchTerms(p.q) : [];
  for (const variants of terms) { where.push(matchWord(variants)); baseWhere.push(matchWord(variants)); }
  if (p.brands?.length) where.push(inArray(s.products.brandId, p.brands));
  if (p.min != null) where.push(sql`${s.products.price} >= ${p.min}`);
  if (p.max != null) where.push(sql`${s.products.price} <= ${p.max}`);
  if (p.inStock) where.push(eq(s.products.inStock, true));
  if (p.flag === "bestseller") where.push(eq(s.products.isBestseller, true));
  if (p.flag === "new") where.push(eq(s.products.isNew, true));
  if (p.flag === "popular") where.push(eq(s.products.isBestseller, true));
  if (p.flag === "sale") where.push(onSale);
  if (p.sizes?.length) where.push(sql`exists (select 1 from ${s.productVariants} v where v.product_id = ${s.products.id} and v.in_stock and v.size in ${p.sizes})`);
  if (p.colors?.length) where.push(sql`exists (select 1 from ${s.productColors} c where c.product_id = ${s.products.id} and lower(c.name_en) in ${p.colors.map((c) => c.toLowerCase())})`);
  const valueCol = locale === "tg" ? sql`a.value_tg` : locale === "en" ? sql`a.value_en` : sql`a.value_ru`;
  for (const [key, vals] of Object.entries(p.attrs ?? {})) {
    if (vals.length) where.push(sql`exists (select 1 from ${s.productAttributes} a where a.product_id = ${s.products.id} and a.key = ${key} and ${valueCol} in ${vals})`);
  }

  // relevance: matches in the product name weigh most
  const relevance: SQL = terms.length
    ? sql`(${sql.join(terms.map((v) => sql`(case when exists (select 1 from ${s.productTranslations} t where t.product_id = ${s.products.id} and (${sql.join(v.map((x) => sql`t.name ilike ${"%" + x + "%"}`), sql` or `)})) then 3 else 1 end)`), sql` + `)})`
    : sql`1`;
  const order = {
    price_asc: [asc(s.products.price)],
    price_desc: [desc(s.products.price)],
    new: [desc(s.products.createdAt)],
    popular: [desc(s.products.isPopular), desc(s.products.isBestseller), desc(s.products.viewCount)],
  }[p.sort ?? ""] ?? [...(terms.length ? [desc(relevance)] : []), desc(s.products.inStock), desc(s.products.isBestseller), desc(s.products.createdAt)];

  const page = Math.max(1, p.page ?? 1);
  const [rows, [{ total }]] = await Promise.all([
    baseCardQuery(locale).where(and(...where)).orderBy(...order, desc(s.products.id)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE),
    db.select({ total: sql<number>`count(*)::int` }).from(s.products).where(and(...where)),
  ]);

  // facets for the current category / query
  const scope = sql`(select ${s.products.id} from ${s.products} where ${and(...baseWhere)})`;
  const nameCol = locale === "tg" ? sql`c.name_tg` : locale === "en" ? sql`c.name_en` : sql`c.name_ru`;
  const [brandsF, sizesF, colorsF, priceF, attrsF] = await Promise.all([
    db.execute<{ id: number; name: string; n: number }>(sql`select b.id, b.name, count(*)::int n from ${s.products} p join ${s.brands} b on b.id = p.brand_id where p.id in ${scope} group by b.id, b.name order by b.name`),
    db.execute<{ size: string }>(sql`select distinct v.size from ${s.productVariants} v where v.size is not null and v.product_id in ${scope}`),
    db.execute<{ key: string; name: string; hex: string }>(sql`select distinct on (lower(c.name_en)) lower(c.name_en) as key, ${nameCol} as name, c.hex from ${s.productColors} c where c.product_id in ${scope} order by lower(c.name_en), c.id`),
    db.execute<{ min: number | null; max: number | null }>(sql`select min(price)::int as min, max(price)::int as max from ${s.products} where id in ${scope}`),
    db.execute<{ key: string; label: string; value: string }>(sql`select distinct a.key, ${locale === "tg" ? sql`a.label_tg` : locale === "en" ? sql`a.label_en` : sql`a.label_ru`} as label, ${valueCol} as value
      from ${s.productAttributes} a where a.product_id in ${scope} and ${valueCol} <> '' and a.key in ('surface','material','gender','age','level','ballSize','season','lensType','ounces','wheelSize','frameMaterial','shape')`),
  ]);
  const attrGroups = new Map<string, { key: string; label: string; values: string[] }>();
  for (const r of attrsF.rows) {
    const g = attrGroups.get(r.key) ?? { key: r.key, label: r.label, values: [] };
    if (!g.values.includes(r.value)) g.values.push(r.value);
    attrGroups.set(r.key, g);
  }
  return {
    items: rows.map(toCard), total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    facets: {
      brands: brandsF.rows, sizes: sortSizes(sizesF.rows.map((r) => r.size)), colors: colorsF.rows,
      price: priceF.rows[0] ?? { min: null, max: null },
      attrs: [...attrGroups.values()].filter((g) => g.values.length > 1 && g.values.length <= 15),
    },
  };
}

/** Hints while typing: names with a word that starts with what is typed, from the first letter on; only if there are none — anything that mentions it. */
export async function suggest(q: string, locale: Locale) {
  const words = startTerms(q);
  if (!words.length) return { products: [], categories: [], brands: [] };
  const rx = (v: string[], from = "(^|[^[:alnum:]])") => `${from}(${v.map((x) => x.replace(/[^\p{L}\p{N}]/gu, "\\$&")).join("|")})`;
  const name = sql`replace(lower((select t.name from ${s.productTranslations} t where t.product_id = ${s.products.id} and t.locale = ${locale})), 'ё', 'е')`;
  const brand = sql`(select lower(b.name) from ${s.brands} b where b.id = ${s.products.brandId})`;
  const starts = and(published, ...words.map((v) => sql`(${name} ~ ${rx(v)} or coalesce(${brand}, '') ~ ${rx(v)})`));
  const first = sql`case when ${name} ~ ${rx(words[0], "^")} then 0 when ${name} ~ ${rx(words[0])} then 1 else 2 end`;
  let rows = await baseCardQuery(locale).where(starts).orderBy(first, desc(s.products.inStock), desc(s.products.isBestseller), desc(s.products.id)).limit(8);
  const terms = searchTerms(q);
  if (!rows.length && terms.length) rows = await baseCardQuery(locale).where(and(published, ...terms.map(matchWord))).orderBy(desc(s.products.inStock), desc(s.products.isPopular)).limit(8);
  const begins = (text: string) => { const w = text.toLowerCase().replace(/ё/g, "е").split(/[^\p{L}\p{N}]+/u); return words.every((v) => v.some((x) => w.some((y) => y.startsWith(x)))); };
  const cats = (await getCategories(locale)).filter((c) => begins(c.name)).slice(0, 4);
  const brands = (await db.select({ id: s.brands.id, name: s.brands.name }).from(s.brands)).filter((b) => begins(b.name)).slice(0, 4);
  return { products: rows.map(toCard).map((p) => ({ id: p.id, slug: p.slug, name: p.name, brand: p.brand, price: p.price, image: p.image })), categories: cats.map((c) => ({ slug: c.slug, name: c.name })), brands };
}

/* ------------------------------------------------------------------ */
/* Product page                                                        */
/* ------------------------------------------------------------------ */
export async function getProductPage(slug: string, locale: Locale, opts: { includeUnpublished?: boolean } = {}) {
  const p = await db.query.products.findFirst({
    where: eq(s.products.slug, slug),
    with: {
      brand: true,
      translations: true,
      categories: { with: { category: { with: { translations: true } } } },
      colors: { orderBy: (c, { asc }) => [asc(c.sortOrder), asc(c.id)] },
      images: { orderBy: (i, { asc }) => [asc(i.sortOrder), asc(i.id)] },
      videos: { orderBy: (v, { asc }) => [asc(v.sortOrder)] },
      variants: true,
      attributes: { orderBy: (a, { asc }) => [asc(a.sortOrder), asc(a.id)] },
    },
  });
  if (!p || (!opts.includeUnpublished && p.status !== "PUBLISHED")) return null;
  const tr = p.translations.find((t) => t.locale === locale) ?? p.translations[0];
  const L = (o: { tg: string; ru: string; en: string }) => o[locale] || o.ru;
  const revs = await db.select().from(s.reviews).where(and(eq(s.reviews.productId, p.id), eq(s.reviews.status, "PUBLISHED"))).orderBy(desc(s.reviews.createdAt)).limit(50);
  const rating = revs.length ? Math.round((revs.reduce((a, r) => a + r.rating, 0) / revs.length) * 10) / 10 : null;
  return {
    id: p.id, slug: p.slug, sku: p.sku, price: p.price, oldPrice: p.oldPrice, inStock: p.inStock, isOversized: p.isOversized,
    bgPreset: p.bgPreset, bgAuto: p.bgAuto,
    flags: { isBestseller: p.isBestseller, isNew: p.isNew, isPopular: p.isPopular, isDiscount: p.isDiscount },
    name: tr?.name ?? "", description: tr?.description ?? "", seoTitle: tr?.seoTitle, seoDescription: tr?.seoDescription,
    translations: Object.fromEntries(p.translations.map((t) => [t.locale, { name: t.name }])) as Partial<Record<Locale, { name: string }>>,
    brand: p.brand?.name ?? null,
    categories: p.categories.map((pc) => ({ id: pc.category.id, slug: pc.category.slug, name: pc.category.translations.find((t) => t.locale === locale)?.name ?? pc.category.slug })),
    colors: p.colors.map((c) => ({ id: c.id, name: L({ tg: c.nameTg, ru: c.nameRu, en: c.nameEn }), hex: c.hex, bgFrom: c.bgFrom, bgTo: c.bgTo })),
    images: p.images.map((i) => ({ id: i.id, url: i.url, colorId: i.colorId, width: i.width, height: i.height })),
    videos: p.videos.map((v) => ({ id: v.id, url: v.url })),
    variants: p.variants.map((v) => ({ id: v.id, colorId: v.colorId, size: v.size, inStock: v.inStock })),
    attributes: p.attributes.filter((a) => L({ tg: a.valueTg, ru: a.valueRu, en: a.valueEn })).map((a) => ({
      key: a.key, label: L({ tg: a.labelTg, ru: a.labelRu, en: a.labelEn }), value: L({ tg: a.valueTg, ru: a.valueRu, en: a.valueEn }),
    })),
    reviews: revs.map((r) => ({ id: r.id, name: r.name, rating: r.rating, text: r.text, reply: r.reply, photoUrl: r.photoUrl, createdAt: r.createdAt.toISOString(), verified: r.orderId != null })),
    rating,
  };
}
export type ProductPageDTO = NonNullable<Awaited<ReturnType<typeof getProductPage>>>;

/** «Order again»: the goods of a finished order as they are sold today, with the same colour and size chosen where they still exist. */
export async function getReorder(items: { productId: number | null; colorName: string | null; size: string | null; quantity: number }[], locale: Locale) {
  const ids = [...new Set(items.map((i) => i.productId).filter((x): x is number => x != null))];
  if (!ids.length) return [];
  const rows = await db.query.products.findMany({
    where: and(inArray(s.products.id, ids), eq(s.products.status, "PUBLISHED")),
    with: { translations: true, variants: true, colors: { orderBy: (c, { asc }) => [asc(c.sortOrder), asc(c.id)] }, images: { orderBy: (i, { asc }) => [asc(i.sortOrder), asc(i.id)] } },
  });
  return items.flatMap((it, n) => {
    const p = rows.find((r) => r.id === it.productId); if (!p) return [];
    const L = (c: (typeof p.colors)[number]) => ({ tg: c.nameTg, ru: c.nameRu, en: c.nameEn })[locale] || c.nameRu;
    return [{
      key: n, productId: p.id, slug: p.slug, name: (p.translations.find((t) => t.locale === locale) ?? p.translations[0])?.name ?? "", price: p.price, inStock: p.inStock, qty: it.quantity,
      image: p.images[0]?.url ?? null, colors: p.colors.map((c) => ({ id: c.id, name: L(c), hex: c.hex, image: p.images.find((i) => i.colorId === c.id)?.url ?? null })),
      variants: p.variants.map((v) => ({ id: v.id, colorId: v.colorId, size: v.size, inStock: v.inStock })),
      // the order keeps names, not ids: variants are made anew when a product is edited
      colorId: p.colors.find((c) => it.colorName && [c.nameTg, c.nameRu, c.nameEn].includes(it.colorName))?.id ?? (p.colors.length === 1 ? p.colors[0].id : null), size: it.size,
    }];
  });
}
export type ReorderItem = Awaited<ReturnType<typeof getReorder>>[number];

export async function getSimilar(productId: number, categoryIds: number[], locale: Locale, limit = 8) {
  if (!categoryIds.length) return [];
  const rows = await baseCardQuery(locale)
    .where(and(published, sql`${s.products.id} <> ${productId}`, sql`exists (select 1 from ${s.productCategories} pc where pc.product_id = ${s.products.id} and pc.category_id in ${categoryIds})`))
    .orderBy(desc(s.products.inStock), desc(s.products.isPopular), sql`random()`).limit(limit);
  return rows.map(toCard);
}

/* ------------------------------------------------------------------ */
/* Homepage                                                            */
/* ------------------------------------------------------------------ */
export async function getHomepage(locale: Locale) {
  const [sections, banners] = await Promise.all([
    db.query.homepageSections.findMany({
      where: eq(s.homepageSections.isVisible, true), orderBy: (h, { asc }) => [asc(h.sortOrder)],
      with: { translations: true, category: { with: { translations: true } } },
    }),
    db.query.homepageBanners.findMany({
      where: eq(s.homepageBanners.isActive, true), orderBy: (b, { asc }) => [asc(b.sortOrder), asc(b.id)],
      with: { translations: true },
    }),
  ]);
  const bannerData = await Promise.all(banners.map(async (b) => {
    const t = b.translations.find((x) => x.locale === locale);
    const product = b.productId ? (await getCardsByIds([b.productId], locale))[0] ?? null : null;
    return { id: b.id, imageUrl: b.imageUrl, isPhoto: b.isPhoto, link: b.link, bgFrom: b.bgFrom, bgTo: b.bgTo, title: t?.title ?? "", subtitle: t?.subtitle ?? "", buttonText: t?.buttonText ?? "", product };
  }));
  return { sections, banners: bannerData.filter((b) => b.title || b.product) };
}
