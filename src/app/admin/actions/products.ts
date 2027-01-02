"use server";
import { revalidatePath } from "next/cache";
import { and, eq, inArray, ne, notInArray } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { requireAction, can, audit, ForbiddenError } from "@/lib/auth";
import { deleteObject } from "@/lib/storage";
import { slugify } from "@/lib/format";
import { translateBatch } from "@/lib/translate";
import { dominantColor } from "@/lib/image-color";
import { BG_PRESETS } from "@/lib/color";

const L3 = z.object({ tg: z.string().trim().max(20000), ru: z.string().trim().max(20000), en: z.string().trim().max(20000) });
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);

const ProductInput = z.object({
  id: z.number().int().positive().optional(),
  slug: z.string().trim().max(120).optional().default(""),
  sku: z.string().trim().max(64).optional().default(""),
  brandId: z.number().int().positive().nullable(),
  productType: z.string().max(64).nullable(),
  price: z.number().int().min(0).max(1_000_000_000),
  oldPrice: z.number().int().min(0).max(1_000_000_000).nullable(),
  costPrice: z.number().int().min(0).max(1_000_000_000).nullable().optional(),
  status: z.enum(["DRAFT", "PUBLISHED", "HIDDEN", "ARCHIVED"]),
  inStock: z.boolean(),
  isBestseller: z.boolean(), isNew: z.boolean(), isPopular: z.boolean(), isDiscount: z.boolean(), showOnHome: z.boolean(), isOversized: z.boolean(),
  name: L3, description: L3, seoTitle: L3, seoDescription: L3,
  categoryIds: z.array(z.number().int().positive()).min(1, "Выберите хотя бы одну категорию").max(20),
  colors: z.array(z.object({ key: z.string().max(40), id: z.number().int().positive().optional(), nameTg: z.string().trim().max(60), nameRu: z.string().trim().min(1, "Укажите название цвета").max(60), nameEn: z.string().trim().max(60), hex, bgFrom: hex.nullable(), bgTo: hex.nullable() })).max(20),
  bgPreset: z.string().max(32).nullable().optional(),
  sizes: z.array(z.string().trim().min(1).max(32)).max(60),
  /** availability per `${colorKey}|${size}`; colorKey "-" when no colors, size "-" when no sizes */
  availability: z.record(z.string().max(80), z.boolean()),
  attributes: z.array(z.object({ key: z.string().trim().min(1).max(64), labelTg: z.string().trim().max(120), labelRu: z.string().trim().min(1, "Укажите название характеристики").max(120), labelEn: z.string().trim().max(120), valueTg: z.string().trim().max(500), valueRu: z.string().trim().max(500), valueEn: z.string().trim().max(500) })).max(60),
  images: z.array(z.object({ id: z.number().int().positive().optional(), url: z.string().max(1000), storageKey: z.string().max(500).nullable().optional(), colorKey: z.string().max(40).nullable(), width: z.number().int().nullable().optional(), height: z.number().int().nullable().optional() })).max(80),
  videos: z.array(z.object({ id: z.number().int().positive().optional(), url: z.string().max(1000), storageKey: z.string().max(500).nullable().optional() })).max(10),
});
export type ProductPayload = z.input<typeof ProductInput>;

export type SaveResult = { ok: true; id: number; slug: string; warning?: string } | { ok: false; error: string };

function okUrl(u: string) {
  return u.startsWith("/media/") || u.startsWith("/demo/") || (!!process.env.R2_PUBLIC_URL && u.startsWith(process.env.R2_PUBLIC_URL)) || /^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//.test(u);
}

export async function saveProduct(payload: ProductPayload): Promise<SaveResult> {
  let user;
  try { user = await requireAction(payload.id ? "products.edit" : "products.create"); } catch { return { ok: false, error: "Недостаточно прав" }; }
  const parsed = ProductInput.safeParse(payload);
  if (!parsed.success) return { ok: false, error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).slice(0, 3).join("; ") };
  const p = parsed.data;
  if (!p.name.ru) return { ok: false, error: "Введите название товара" };
  if (p.bgPreset && !BG_PRESETS[p.bgPreset]) p.bgPreset = null;
  if (p.status === "PUBLISHED" && p.images.length === 0) return { ok: false, error: "Для публикации добавьте хотя бы одну фотографию" };
  if (p.oldPrice != null && p.oldPrice <= p.price) p.oldPrice = null;
  const mediaAllowed = can(user, "products.media");
  if ([...p.images, ...p.videos].some((m) => !okUrl(m.url))) return { ok: false, error: "Недопустимый адрес файла" };

  // unique slug
  let slug = slugify(p.slug || p.name.en || p.name.ru);
  for (let i = 2; ; i++) {
    const clash = await db.query.products.findFirst({ where: p.id ? and(eq(s.products.slug, slug), ne(s.products.id, p.id)) : eq(s.products.slug, slug) });
    if (!clash) break;
    slug = `${slugify(p.slug || p.name.en || p.name.ru)}-${i}`;
  }
  if (p.sku) {
    const clash = await db.query.products.findFirst({ where: p.id ? and(eq(s.products.sku, p.sku), ne(s.products.id, p.id)) : eq(s.products.sku, p.sku) });
    if (clash) return { ok: false, error: `Артикул ${p.sku} уже используется` };
  }

  /* ---- automatic translation RU → TJ/EN (stored in DB, done once on save) ---- */
  let warning: string | undefined;
  const old = p.id ? await db.query.products.findFirst({ where: eq(s.products.id, p.id), with: { translations: true, colors: true, attributes: true } }) : null;
  const oldRu = (k: "name" | "description" | "seoTitle" | "seoDescription") => old?.translations.find((t) => t.locale === "ru")?.[k] ?? "";
  type Item = { ru: string; oldRu: string; tg: string; en: string; set: (tg: string, en: string) => void };
  const items: Item[] = [];
  for (const k of ["name", "description", "seoTitle", "seoDescription"] as const) {
    items.push({ ru: p[k].ru, oldRu: oldRu(k), tg: p[k].tg, en: p[k].en, set: (tg, en) => { p[k].tg = tg; p[k].en = en; } });
  }
  for (const c of p.colors) {
    const o = old?.colors.find((x) => x.id === c.id);
    items.push({ ru: c.nameRu, oldRu: o?.nameRu ?? "", tg: c.nameTg, en: c.nameEn, set: (tg, en) => { c.nameTg = tg; c.nameEn = en; } });
  }
  for (const a of p.attributes) {
    const o = old?.attributes.find((x) => x.key === a.key);
    items.push({ ru: a.labelRu, oldRu: o?.labelRu ?? "", tg: a.labelTg, en: a.labelEn, set: (tg, en) => { a.labelTg = tg; a.labelEn = en; } });
    items.push({ ru: a.valueRu, oldRu: o?.valueRu ?? "", tg: a.valueTg, en: a.valueEn, set: (tg, en) => { a.valueTg = tg; a.valueEn = en; } });
  }
  // a translation equal to the Russian text means an earlier attempt failed: try again
  const cyr = /[а-яё]/i;
  const need = (i: Item, v: string) => !v || (i.oldRu !== "" && i.ru !== i.oldRu) || (v === i.ru && cyr.test(i.ru));
  const todo = items.filter((i) => i.ru && (need(i, i.tg) || need(i, i.en)));
  if (todo.length) {
    const ask = async (l: "tg" | "en") => {
      // one failed text must not spoil the rest (names usually come from our own dictionary)
      const r = await translateBatch(todo.map((i) => i.ru), l).catch(async () => Promise.all(todo.map((i) => translateBatch([i.ru], l).then((x) => x[0], () => ""))));
      if (r.some((x) => !x)) warning = "Часть текста пока не переведена. Сайт попробует перевести ещё раз сам.";
      return r;
    };
    const [tg, en] = await Promise.all([ask("tg"), ask("en")]);
    todo.forEach((i, k) => i.set(need(i, i.tg) ? tg[k] || i.ru : i.tg, need(i, i.en) ? en[k] || i.ru : i.en));
  }
  items.filter((i) => !i.ru).forEach((i) => i.set("", ""));

  /* ---- automatic background: dominant colour of the main photo ---- */
  let bgAuto = old?.bgAuto ?? null;
  const firstImg = p.images[0]?.url;
  const oldFirst = p.id ? (await db.query.productImages.findFirst({ where: eq(s.productImages.productId, p.id), orderBy: (i, { asc }) => [asc(i.sortOrder), asc(i.id)] }))?.url : undefined;
  if (firstImg && (firstImg !== oldFirst || !bgAuto)) bgAuto = (await dominantColor(firstImg).catch(() => null)) ?? bgAuto;
  if (!firstImg) bgAuto = null;

  const removedKeys: string[] = [];
  const id = await db.transaction(async (tx) => {
    const base = {
      slug, sku: p.sku || null, brandId: p.brandId, productType: p.productType, price: p.price, oldPrice: p.oldPrice, costPrice: p.costPrice ?? null, status: p.status,
      inStock: true, isBestseller: p.isBestseller || p.isPopular, isNew: p.isNew, isPopular: false, isDiscount: p.oldPrice != null && p.oldPrice > p.price,
      showOnHome: p.showOnHome, isOversized: p.isOversized, bgPreset: p.bgPreset ?? null, bgAuto, updatedAt: new Date(),
    };
    let productId = p.id;
    if (productId) {
      const exists = await tx.query.products.findFirst({ where: eq(s.products.id, productId) });
      if (!exists) throw new Error("Товар не найден");
      await tx.update(s.products).set(base).where(eq(s.products.id, productId));
    } else {
      [{ id: productId }] = await tx.insert(s.products).values(base).returning({ id: s.products.id });
    }
    const pid = productId!;

    await tx.delete(s.productTranslations).where(eq(s.productTranslations.productId, pid));
    await tx.insert(s.productTranslations).values((["tg", "ru", "en"] as const).map((l) => ({
      productId: pid, locale: l, name: p.name[l], description: p.description[l] || null, seoTitle: p.seoTitle[l] || null, seoDescription: p.seoDescription[l] || null,
    })));

    await tx.delete(s.productCategories).where(eq(s.productCategories.productId, pid));
    const validCats = await tx.select({ id: s.categories.id }).from(s.categories).where(inArray(s.categories.id, p.categoryIds));
    await tx.insert(s.productCategories).values(validCats.map((c) => ({ productId: pid, categoryId: c.id })));

    // colors: update existing, insert new, delete removed
    const existingColors = await tx.select().from(s.productColors).where(eq(s.productColors.productId, pid));
    const keepIds = p.colors.map((c) => c.id).filter((x): x is number => !!x && existingColors.some((e) => e.id === x));
    if (existingColors.length) await tx.delete(s.productColors).where(and(eq(s.productColors.productId, pid), keepIds.length ? notInArray(s.productColors.id, keepIds) : undefined));
    const colorIdByKey = new Map<string, number>();
    for (const [i, c] of p.colors.entries()) {
      const vals = { nameTg: c.nameTg, nameRu: c.nameRu, nameEn: c.nameEn, hex: c.hex, bgFrom: c.bgFrom, bgTo: c.bgTo, sortOrder: i };
      if (c.id && keepIds.includes(c.id)) { await tx.update(s.productColors).set(vals).where(eq(s.productColors.id, c.id)); colorIdByKey.set(c.key, c.id); }
      else { const [row] = await tx.insert(s.productColors).values({ productId: pid, ...vals }).returning(); colorIdByKey.set(c.key, row.id); }
    }

    // variants: keep ids for unchanged (color,size) pairs so carts in browsers keep working
    const existingVars = await tx.select().from(s.productVariants).where(eq(s.productVariants.productId, pid));
    const wanted: { colorId: number | null; size: string | null; inStock: boolean }[] = [];
    const colorKeys = p.colors.length ? p.colors.map((c) => c.key) : ["-"];
    const sizes = p.sizes.length ? p.sizes : ["-"];
    if (p.colors.length || p.sizes.length) {
      for (const ck of colorKeys) for (const sz of sizes) {
        wanted.push({ colorId: ck === "-" ? null : colorIdByKey.get(ck)!, size: sz === "-" ? null : sz, inStock: true }); // owner: everything on the site is in stock
      }
    }
    const usedVarIds: number[] = [];
    for (const w of wanted) {
      const match = existingVars.find((v) => v.colorId === w.colorId && v.size === w.size && !usedVarIds.includes(v.id));
      if (match) { usedVarIds.push(match.id); if (match.inStock !== w.inStock) await tx.update(s.productVariants).set({ inStock: w.inStock }).where(eq(s.productVariants.id, match.id)); }
      else { const [row] = await tx.insert(s.productVariants).values({ productId: pid, ...w }).returning(); usedVarIds.push(row.id); }
    }
    const staleVars = existingVars.filter((v) => !usedVarIds.includes(v.id)).map((v) => v.id);
    if (staleVars.length) await tx.delete(s.productVariants).where(inArray(s.productVariants.id, staleVars));

    await tx.delete(s.productAttributes).where(eq(s.productAttributes.productId, pid));
    const attrs = p.attributes.filter((a) => a.valueRu || a.valueTg || a.valueEn);
    if (attrs.length) await tx.insert(s.productAttributes).values(attrs.map((a, i) => ({ productId: pid, ...a, labelTg: a.labelTg || a.labelRu, labelEn: a.labelEn || a.labelRu, sortOrder: i })));

    if (mediaAllowed || !p.id) {
      const oldImgs = await tx.select().from(s.productImages).where(eq(s.productImages.productId, pid));
      // a file is deleted only when no image in the saved list still points to it
      // (rows are re-created on every save, so their ids change — never compare by id)
      const keepImg = new Set(p.images.flatMap((i) => [i.storageKey, i.url]).filter(Boolean) as string[]);
      for (const o of oldImgs) if (o.storageKey && !keepImg.has(o.storageKey) && !keepImg.has(o.url)) removedKeys.push(o.storageKey);
      await tx.delete(s.productImages).where(eq(s.productImages.productId, pid));
      if (p.images.length) await tx.insert(s.productImages).values(p.images.map((im, i) => ({
        productId: pid, url: im.url, storageKey: im.storageKey ?? null, width: im.width ?? null, height: im.height ?? null, sortOrder: i,
        colorId: im.colorKey ? colorIdByKey.get(im.colorKey) ?? null : null,
      })));
      const oldVids = await tx.select().from(s.productVideos).where(eq(s.productVideos.productId, pid));
      const keepVid = new Set(p.videos.flatMap((v) => [v.storageKey, v.url]).filter(Boolean) as string[]);
      for (const o of oldVids) if (o.storageKey && !keepVid.has(o.storageKey) && !keepVid.has(o.url)) removedKeys.push(o.storageKey);
      await tx.delete(s.productVideos).where(eq(s.productVideos.productId, pid));
      if (p.videos.length) await tx.insert(s.productVideos).values(p.videos.map((v, i) => ({ productId: pid, url: v.url, storageKey: v.storageKey ?? null, sortOrder: i })));
    }
    return pid;
  }).catch((e: Error) => e);
  if (id instanceof Error) {
    console.error("[saveProduct]", id);
    const dup = /unique|duplicate/i.test(id.message);
    return { ok: false, error: id.message === "Товар не найден" ? id.message : dup ? "Такой адрес (slug) или артикул уже занят другим товаром" : "Не удалось сохранить товар. Попробуйте ещё раз." };
  }
  await Promise.all(removedKeys.map(deleteObject));
  await audit(user.id, p.id ? "product.update" : "product.create", "product", id, { name: p.name.ru, status: p.status });
  revalidatePath("/", "layout");
  return { ok: true, id, slug, warning };
}

const FLAG = z.enum(["isBestseller", "isNew", "isPopular", "isDiscount", "showOnHome", "inStock"]);
export async function toggleProductFlag(id: number, flag: z.infer<typeof FLAG>, value: boolean) {
  const user = await requireAction("products.edit");
  const f = FLAG.parse(flag);
  await db.update(s.products).set({ [f]: value, updatedAt: new Date() }).where(eq(s.products.id, z.number().int().parse(id)));
  await audit(user.id, "product.flag", "product", id, { [f]: value });
  revalidatePath("/admin/products");
}

export async function setProductStatus(id: number, status: "DRAFT" | "PUBLISHED" | "HIDDEN" | "ARCHIVED") {
  const user = await requireAction("products.edit");
  const st = z.enum(["DRAFT", "PUBLISHED", "HIDDEN", "ARCHIVED"]).parse(status);
  if (st === "PUBLISHED") {
    const img = await db.query.productImages.findFirst({ where: eq(s.productImages.productId, id) });
    if (!img) return { ok: false, error: "Нельзя опубликовать товар без фотографии" };
  }
  await db.update(s.products).set({ status: st, updatedAt: new Date() }).where(eq(s.products.id, id));
  await audit(user.id, "product.status", "product", id, { status: st });
  revalidatePath("/admin/products");
  return { ok: true };
}

export async function updatePrice(id: number, price: number, oldPrice: number | null) {
  const user = await requireAction("products.edit");
  const pr = z.number().int().min(0).parse(price);
  const op = oldPrice != null && oldPrice > pr ? z.number().int().parse(oldPrice) : null;
  await db.update(s.products).set({ price: pr, oldPrice: op, updatedAt: new Date() }).where(eq(s.products.id, id));
  await audit(user.id, "product.price", "product", id, { price: pr, oldPrice: op });
  revalidatePath("/admin/products");
}

export async function deleteProduct(id: number) {
  let user;
  try { user = await requireAction("products.delete"); } catch (e) { if (e instanceof ForbiddenError) return { ok: false, error: "Удаление товаров запрещено для вашей роли. Используйте «Архив»." }; throw e; }
  const p = await db.query.products.findFirst({ where: eq(s.products.id, id), with: { images: true, videos: true, translations: true } });
  if (!p) return { ok: false, error: "Не найден" };
  await db.delete(s.products).where(eq(s.products.id, id));
  await Promise.all([...p.images, ...p.videos].map((m) => deleteObject(m.storageKey)));
  await audit(user.id, "product.delete", "product", id, { name: p.translations.find((t) => t.locale === "ru")?.name });
  revalidatePath("/", "layout");
  return { ok: true };
}
