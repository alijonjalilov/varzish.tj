import "server-only";
import { asc, eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import type { ProductFormState } from "@/components/admin/ProductForm";
import { diramToInput } from "@/lib/format";

export async function loadRefs() {
  const [cats, brands] = await Promise.all([
    db.select({ id: s.categories.id, slug: s.categories.slug, name: s.categoryTranslations.name }).from(s.categories)
      .innerJoin(s.categoryTranslations, eq(s.categoryTranslations.categoryId, s.categories.id)).where(eq(s.categoryTranslations.locale, "ru")).orderBy(asc(s.categories.sortOrder)),
    db.select({ id: s.brands.id, name: s.brands.name }).from(s.brands).orderBy(asc(s.brands.name)),
  ]);
  return { cats, brands };
}

export const emptyProduct = (): ProductFormState => ({
  slug: "", sku: "", brandId: null, productType: null, price: "", oldPrice: "", costPrice: "", status: "DRAFT", inStock: true,
  isBestseller: false, isNew: true, isPopular: false, isDiscount: false, showOnHome: false, isOversized: false,
  name: { tg: "", ru: "", en: "" }, description: { tg: "", ru: "", en: "" }, seoTitle: { tg: "", ru: "", en: "" }, seoDescription: { tg: "", ru: "", en: "" },
  categoryIds: [], colors: [], sizes: [], availability: {}, attributes: [], images: [], videos: [], bgPreset: null, bgAuto: null,
});

export async function loadProduct(id: number): Promise<ProductFormState | null> {
  const p = await db.query.products.findFirst({
    where: eq(s.products.id, id),
    with: { translations: true, categories: true, colors: { orderBy: (c, { asc }) => [asc(c.sortOrder), asc(c.id)] }, variants: true, attributes: { orderBy: (a, { asc }) => [asc(a.sortOrder)] }, images: { orderBy: (i, { asc }) => [asc(i.sortOrder), asc(i.id)] }, videos: true },
  });
  if (!p) return null;
  const tr = (l: "tg" | "ru" | "en") => p.translations.find((t) => t.locale === l);
  const L = (k: "name" | "description" | "seoTitle" | "seoDescription") => ({ tg: tr("tg")?.[k] ?? "", ru: tr("ru")?.[k] ?? "", en: tr("en")?.[k] ?? "" });
  const ck = (id: number | null) => (id == null ? "-" : `c${id}`);
  const sizes = [...new Set(p.variants.map((v) => v.size).filter(Boolean) as string[])];
  const availability: Record<string, boolean> = {};
  for (const v of p.variants) availability[`${ck(v.colorId)}|${v.size ?? "-"}`] = v.inStock;
  return {
    id: p.id, slug: p.slug, sku: p.sku ?? "", brandId: p.brandId, productType: p.productType, price: p.price > 0 ? diramToInput(p.price) : "", oldPrice: diramToInput(p.oldPrice), costPrice: diramToInput(p.costPrice),
    bgPreset: p.bgPreset, bgAuto: p.bgAuto,
    status: p.status, inStock: p.inStock, isBestseller: p.isBestseller, isNew: p.isNew, isPopular: p.isPopular, isDiscount: p.isDiscount, showOnHome: p.showOnHome, isOversized: p.isOversized,
    name: L("name"), description: L("description"), seoTitle: L("seoTitle"), seoDescription: L("seoDescription"),
    categoryIds: p.categories.map((c) => c.categoryId),
    colors: p.colors.map((c) => ({ key: ck(c.id), id: c.id, nameTg: c.nameTg, nameRu: c.nameRu, nameEn: c.nameEn, hex: c.hex, bgFrom: c.bgFrom, bgTo: c.bgTo })),
    sizes, availability,
    attributes: p.attributes.map((a) => ({ key: a.key, labelTg: a.labelTg, labelRu: a.labelRu, labelEn: a.labelEn, valueTg: a.valueTg, valueRu: a.valueRu, valueEn: a.valueEn })),
    images: p.images.map((i) => ({ id: i.id, url: i.url, storageKey: i.storageKey, colorKey: i.colorId ? ck(i.colorId) : null, width: i.width, height: i.height })),
    videos: p.videos.map((v) => ({ id: v.id, url: v.url, storageKey: v.storageKey })),
  };
}
