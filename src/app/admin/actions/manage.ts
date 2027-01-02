"use server";
import bcrypt from "bcryptjs";
import { wipeHistory } from "@/lib/history";
import { hit } from "@/lib/ratelimit";
import { SCENES } from "@/lib/closed-scenes";
import { normalizePhone } from "@/lib/format";
import { courierCash, forCourier, tellCourier, whenText } from "@/lib/couriers";
import { fixTown, isDushanbe } from "@/lib/town";
import { CLOSED_TEXTS, type ClosedMsg } from "@/lib/closed-texts";
import { autoTranslate, type Tri } from "@/lib/translate";
import { revalidatePath } from "next/cache";
import { isNull, and, eq, inArray, isNotNull, notInArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { requireAction, audit, hashPassword, normLogin, LOGIN_RE, MIN_PASSWORD } from "@/lib/auth";
import { slugify } from "@/lib/format";
import { PERMISSIONS, DEFAULT_STAFF_PERMISSIONS } from "@/lib/permissions";

type R = { ok: boolean; error?: string };
const L3 = z.object({ tg: z.string().trim().max(20000), ru: z.string().trim().max(20000), en: z.string().trim().max(20000) });
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
/** Turns an error into a message for the admin UI without leaking internals (SQL, file paths, stack traces). */
const fail = (e: unknown): R => {
  if (e instanceof z.ZodError) return { ok: false, error: e.issues.map((i) => i.message).join("; ") };
  if ((e as Error)?.message === "FORBIDDEN" || (e as Error)?.name === "ForbiddenError") return { ok: false, error: "Недостаточно прав" };
  console.error("[admin action]", e);
  return { ok: false, error: "Не удалось сохранить. Проверьте данные и попробуйте ещё раз." };
};
const refresh = () => revalidatePath("/", "layout");

/* ============================== Categories ============================== */
const CategoryIn = z.object({
  id: z.number().int().positive().optional(), slug: z.string().trim().max(120).default(""), icon: z.string().max(40), color: hex,
  imageUrl: z.string().max(1000).nullable(), isActive: z.boolean(), name: L3, description: L3,
});
export async function saveCategory(input: z.input<typeof CategoryIn>): Promise<R> {
  try {
    const u = await requireAction("categories.manage");
    const c = CategoryIn.parse(input);
    if (!c.name.ru) return { ok: false, error: "Введите название на русском" };
    const prevRows = c.id ? await db.select().from(s.categoryTranslations).where(eq(s.categoryTranslations.categoryId, c.id)) : [];
    const prev = (f: "name" | "description") => prevRows.length ? Object.fromEntries(prevRows.map((r) => [r.locale, (r[f] ?? "") as string])) as Tri : null;
    const tr = await autoTranslate([{ next: c.name, prev: prev("name") }, { next: c.description, prev: prev("description") }]);
    [c.name, c.description] = tr.values;
    const slug = slugify(c.slug || c.name.en || c.name.ru);
    const clash = await db.query.categories.findFirst({ where: eq(s.categories.slug, slug) });
    if (clash && clash.id !== c.id) return { ok: false, error: `Адрес «${slug}» уже занят` };
    await db.transaction(async (tx) => {
      let id = c.id;
      if (id) await tx.update(s.categories).set({ slug, icon: c.icon, color: c.color, imageUrl: c.imageUrl, isActive: c.isActive }).where(eq(s.categories.id, id));
      else {
        const [{ m }] = await tx.select({ m: sql<number>`coalesce(max(sort_order), 0)::int` }).from(s.categories);
        [{ id }] = await tx.insert(s.categories).values({ slug, icon: c.icon, color: c.color, imageUrl: c.imageUrl, isActive: c.isActive, sortOrder: m + 1 }).returning({ id: s.categories.id });
      }
      await tx.delete(s.categoryTranslations).where(eq(s.categoryTranslations.categoryId, id!));
      await tx.insert(s.categoryTranslations).values((["tg", "ru", "en"] as const).map((l) => ({ categoryId: id!, locale: l, name: c.name[l], description: c.description[l] || null })));
    });
    await audit(u.id, c.id ? "category.update" : "category.create", "category", c.id, { name: c.name.ru });
    refresh(); return { ok: true };
  } catch (e) { return fail(e); }
}
export async function moveCategory(id: number, dir: -1 | 1): Promise<R> {
  try {
    await requireAction("categories.manage");
    const all = await db.select({ id: s.categories.id }).from(s.categories).orderBy(s.categories.sortOrder, s.categories.id);
    const i = all.findIndex((c) => c.id === id); const j = i + dir;
    if (i < 0 || j < 0 || j >= all.length) return { ok: true };
    [all[i], all[j]] = [all[j], all[i]];
    await db.transaction(async (tx) => { for (const [k, c] of all.entries()) await tx.update(s.categories).set({ sortOrder: k }).where(eq(s.categories.id, c.id)); });
    refresh(); return { ok: true };
  } catch (e) { return fail(e); }
}
export async function deleteCategory(id: number): Promise<R> {
  try {
    const u = await requireAction("owner");
    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(s.productCategories).where(eq(s.productCategories.categoryId, id));
    if (n > 0) return { ok: false, error: `В категории ${n} товаров. Сначала перенесите их или скройте категорию.` };
    await db.delete(s.categories).where(eq(s.categories.id, id));
    await audit(u.id, "category.delete", "category", id); refresh(); return { ok: true };
  } catch (e) { return fail(e); }
}

/* ============================== Brands ============================== */
export async function saveBrand(input: { id?: number; name: string }): Promise<R> {
  try {
    const u = await requireAction("categories.manage");
    const b = z.object({ id: z.number().int().positive().optional(), name: z.string().trim().min(1).max(80) }).parse(input);
    const slug = slugify(b.name);
    const clash = await db.query.brands.findFirst({ where: eq(s.brands.slug, slug) });
    if (clash && clash.id !== b.id) return { ok: false, error: "Такой бренд уже есть" };
    if (b.id) await db.update(s.brands).set({ name: b.name, slug }).where(eq(s.brands.id, b.id));
    else await db.insert(s.brands).values({ name: b.name, slug });
    await audit(u.id, "brand.save", "brand", b.id, { name: b.name }); refresh(); return { ok: true };
  } catch (e) { return fail(e); }
}
export async function deleteBrand(id: number): Promise<R> {
  try {
    const u = await requireAction("owner");
    await db.delete(s.brands).where(eq(s.brands.id, id));
    await audit(u.id, "brand.delete", "brand", id); refresh(); return { ok: true };
  } catch (e) { return fail(e); }
}

/* ============================== Orders ============================== */
const STATUS_RU: Record<string, string> = { NEW: "Новый", CONFIRMED: "Подтверждён", PREPARING: "Подтверждён", SHIPPED: "Доставляется", DELIVERED: "Доставлен", CANCELLED: "Отменён" };
const STATUSES = ["NEW", "CONFIRMED", "PREPARING", "SHIPPED", "DELIVERED", "CANCELLED"] as const;
export async function setOrderStatus(id: number, status: (typeof STATUSES)[number]): Promise<R> {
  try {
    const u = await requireAction("orders.manage");
    const st = z.enum(STATUSES).parse(status);
    const o = await db.query.orders.findFirst({ where: eq(s.orders.id, id) });
    if (!o) return { ok: false, error: "Заказ не найден" };
    if (o.status === st) return { ok: true };
    if (["PREPARING", "SHIPPED", "DELIVERED"].includes(st) && o.deliveryFeeStatus === "PENDING" && o.deliveryMethod !== "PICKUP") {
      return { ok: false, error: "Сначала укажите стоимость доставки" };
    }
    if (["SHIPPED", "DELIVERED"].includes(st) && o.deliveryMethod !== "PICKUP" && !o.courierId) {
      return { ok: false, error: "Сначала выберите доставщика" };
    }
    await db.transaction(async (tx) => {
      await tx.update(s.orders).set({ status: st, updatedAt: new Date(), deliveredAt: st === "DELIVERED" ? new Date() : o.status === "DELIVERED" ? null : o.deliveredAt }).where(eq(s.orders.id, id));
      await tx.insert(s.orderEvents).values({ orderId: id, userId: u.id, type: "STATUS", fromValue: o.status, toValue: st });
      if (o.deliveryMethod !== "PICKUP") await tellCourier(tx, o.courierId, id, st === "CANCELLED" ? `${forCourier(o)}: отменён` : `${forCourier(o)}: статус «${STATUS_RU[st]}»`, st === "CANCELLED" ? "Везти его не нужно." : st === "CONFIRMED" ? "Пока не везите, менеджер вернул заказ на шаг назад." : null);
    });
    await audit(u.id, "order.status", "order", id, { from: o.status, to: st });
    revalidatePath(`/admin/orders/${id}`); return { ok: true };
  } catch (e) { return fail(e); }
}
/** The courier handed over (or, by mistake, did not) the cash of these delivered orders. */
export async function setCashReceived(ids: number[], got: boolean): Promise<R> {
  try {
    const u = await requireAction("orders.manage"), list = z.array(z.number().int().positive()).min(1).max(500).parse(ids), on = z.boolean().parse(got);
    await db.transaction(async (tx) => {
      const rows = await tx.update(s.orders).set({ cashReceivedAt: on ? new Date() : null })
        .where(and(inArray(s.orders.id, list), eq(s.orders.paymentMethod, "COD"), eq(s.orders.status, "DELIVERED"), eq(s.orders.cashTracked, true), isNotNull(s.orders.courierId), on ? isNull(s.orders.cashReceivedAt) : isNotNull(s.orders.cashReceivedAt)))
        .returning({ id: s.orders.id, number: s.orders.number, sum: s.orders.subtotal, courierId: s.orders.courierId });
      if (!rows.length) return;
      await tx.insert(s.orderEvents).values(rows.map((o) => ({ orderId: o.id, userId: u.id, type: "CASH", toValue: on ? "yes" : "no" })));
      // one message per courier, however many orders were settled at once
      for (const c of new Set(rows.map((r) => r.courierId))) {
        const his = rows.filter((r) => r.courierId === c), sum = `${(his.reduce((x, r) => x + r.sum, 0) / 100).toLocaleString("ru-RU")} смн`;
        await tellCourier(tx, c, null, on ? `Магазин получил от вас ${sum}` : `Отметка о деньгах снята: ${sum}`, `За заказ ${his.map((r) => `№ ${r.number}`).join(", ")}`);
      }
    });
    await audit(u.id, on ? "cash.received" : "cash.undo", "order", list[0], { orders: list.length });
    revalidatePath("/admin/finance"); revalidatePath("/admin/orders"); return { ok: true };
  } catch (e) { return fail(e); }
}
/** The store called the customer who had answered «не получил» and settled it. */
export async function solveComplaint(id: number): Promise<R> {
  try {
    const u = await requireAction("orders.manage"), oid = z.number().int().positive().parse(id);
    await db.transaction(async (tx) => {
      const [o] = await tx.update(s.orders).set({ complaintSolvedAt: new Date() }).where(and(eq(s.orders.id, oid), eq(s.orders.customerReceived, false), isNull(s.orders.complaintSolvedAt))).returning({ id: s.orders.id });
      if (o) await tx.insert(s.orderEvents).values({ orderId: oid, userId: u.id, type: "SOLVED" });
    });
    await audit(u.id, "order.solved", "order", oid);
    revalidatePath("/admin/orders"); return { ok: true };
  } catch (e) { return fail(e); }
}
export async function setDeliveryFee(id: number, fee: number): Promise<R> {
  try {
    const u = await requireAction("orders.manage");
    const f = z.number().int().min(0).max(100_000_000).parse(fee);
    const o = await db.query.orders.findFirst({ where: eq(s.orders.id, id) });
    if (!o) return { ok: false, error: "Заказ не найден" };
    await db.transaction(async (tx) => {
      await tx.update(s.orders).set({ deliveryFee: f, deliveryFeeStatus: "FIXED", updatedAt: new Date() }).where(eq(s.orders.id, id));
      await tx.insert(s.orderEvents).values({ orderId: id, userId: u.id, type: "FEE", fromValue: o.deliveryFeeStatus === "PENDING" ? "Уточняется" : String((o.deliveryFee ?? 0) / 100), toValue: String(f / 100) });
      if (o.deliveryFee !== f) await tellCourier(tx, o.courierId, id, `${forCourier(o)}: ваша оплата ${f / 100} смн`);
    });
    await audit(u.id, "order.fee", "order", id, { fee: f });
    revalidatePath(`/admin/orders/${id}`); return { ok: true };
  } catch (e) { return fail(e); }
}
export async function addOrderNote(id: number, text: string): Promise<R> {
  try {
    const u = await requireAction("orders.manage");
    const t = z.string().trim().min(1).max(2000).parse(text);
    await db.insert(s.orderEvents).values({ orderId: id, userId: u.id, type: "NOTE", message: t });
    revalidatePath(`/admin/orders/${id}`); return { ok: true };
  } catch (e) { return fail(e); }
}

/* ============================== Reviews ============================== */
export async function moderateReview(id: number, action: "publish" | "hide" | "delete" | "home" | "unhome"): Promise<R> {
  try {
    const u = await requireAction("reviews.manage");
    if (action === "delete") await db.delete(s.reviews).where(eq(s.reviews.id, id));
    else if (action === "home" || action === "unhome") await db.update(s.reviews).set({ showOnHome: action === "home" }).where(eq(s.reviews.id, id));
    else await db.update(s.reviews).set({ status: action === "publish" ? "PUBLISHED" : "HIDDEN" }).where(eq(s.reviews.id, id));
    await audit(u.id, `review.${action}`, "review", id); refresh(); return { ok: true };
  } catch (e) { return fail(e); }
}
export async function replyReview(id: number, reply: string): Promise<R> {
  try {
    const u = await requireAction("reviews.manage");
    const r = z.string().trim().max(2000).parse(reply);
    await db.update(s.reviews).set({ reply: r || null }).where(eq(s.reviews.id, id));
    await audit(u.id, "review.reply", "review", id); refresh(); return { ok: true };
  } catch (e) { return fail(e); }
}

/* ============================== Delivery ============================== */
const DeliveryIn = z.object({
  dushanbeFee: z.number().int().min(0), oversizedFromFee: z.number().int().min(0),
  dushanbeEnabled: z.boolean(), regionsEnabled: z.boolean(), pickupEnabled: z.boolean(), pickupCity: z.string().trim().min(2, "Напишите город самовывоза").max(80), pickupDistrict: z.string().trim().max(80), pickupAddress: L3, pickupHours: L3,
  onlinePayEnabled: z.boolean(), payNumber: z.string().trim().max(40),
  payQr: z.string().max(500).refine((u) => u.startsWith("/media/") || (!!process.env.R2_PUBLIC_URL && u.startsWith(process.env.R2_PUBLIC_URL))).nullable(),
});
export async function saveDelivery(input: z.input<typeof DeliveryIn>): Promise<R> {
  try {
    const u = await requireAction("delivery.manage");
    const d = DeliveryIn.parse(input);
    const cur = await db.query.deliverySettings.findFirst({ where: eq(s.deliverySettings.id, 1) });
    const tr = await autoTranslate([{ next: d.pickupAddress, prev: cur?.pickupAddress as Tri }, { next: d.pickupHours, prev: cur?.pickupHours as Tri }]);
    [d.pickupAddress, d.pickupHours] = tr.values;
    if (!d.dushanbeEnabled && !d.regionsEnabled && !d.pickupEnabled) return { ok: false, error: "Должен быть включён хотя бы один способ получения" };
    await db.update(s.deliverySettings).set({ ...d, updatedAt: new Date() }).where(eq(s.deliverySettings.id, 1));
    await audit(u.id, "delivery.update", "delivery", 1, d); refresh(); return { ok: true };
  } catch (e) { return fail(e); }
}

/* ============================== Store settings (owner) ============================== */
const SettingsIn = z.object({
  storeName: z.string().trim().max(80), showPhones: z.boolean().default(false), phone: z.string().trim().max(40), phone2: z.string().trim().max(40), email: z.string().trim().max(120),
  workingHours: L3, address: L3, about: L3, deliveryInfo: L3, privacy: L3, terms: L3, returns: L3, seller: L3, seoTitle: L3, seoDescription: L3,
  /** «38.5598, 68.7870» or a Google Maps link with the numbers in it */
  mapPoint: z.string().trim().max(1000).default("").transform((x, ctx) => {
    if (!x) return "";
    const m = x.match(/(-?\d{1,2}\.\d{2,})\s*[,;\s]\s*(-?\d{1,3}\.\d{2,})/);
    if (!m || Math.abs(+m[1]) > 90 || Math.abs(+m[2]) > 180) { ctx.addIssue({ code: "custom", message: "Точка на карте: нужны две цифры через запятую, например 38.5598, 68.7870" }); return z.NEVER; }
    return `${+(+m[1]).toFixed(6)},${+(+m[2]).toFixed(6)}`;
  }),
  socials: z.object({ instagram: z.string().trim().max(200), telegram: z.string().trim().max(200), whatsapp: z.string().trim().max(200), facebook: z.string().trim().max(200), tiktok: z.string().trim().max(200) }),
});
export async function saveSettings(input: z.input<typeof SettingsIn>): Promise<R> {
  try {
    const u = await requireAction("owner");
    const d = SettingsIn.parse(input);
    for (const [k, v] of Object.entries(d.socials)) if (v && /^javascript:/i.test(v)) return { ok: false, error: `Недопустимая ссылка: ${k}` };
    const curRows = await db.select().from(s.storeSettings);
    const cur = Object.fromEntries(curRows.map((r) => [r.key, r.value])) as Record<string, Tri>;
    const keys = ["workingHours", "address", "about", "deliveryInfo", "privacy", "terms", "returns", "seller", "seoTitle", "seoDescription"] as const;
    const tr = await autoTranslate(keys.map((k) => ({ next: d[k], prev: cur[k] ?? null })));
    keys.forEach((k, i) => { d[k] = tr.values[i]; });
    await db.transaction(async (tx) => {
      for (const [key, value] of Object.entries(d)) {
        await tx.insert(s.storeSettings).values({ key, value: value as object }).onConflictDoUpdate({ target: s.storeSettings.key, set: { value: value as object, updatedAt: new Date() } });
      }
    });
    await audit(u.id, "settings.update", "settings"); refresh(); return { ok: true };
  } catch (e) { return fail(e); }
}

/* ============================== Homepage ============================== */
export async function saveSection(input: { id: number; isVisible: boolean; categoryId: number | null; t: Record<"tg" | "ru" | "en", { title: string; subtitle: string; items?: { icon: string; title: string; text: string }[] }>; productIds: number[] }): Promise<R> {
  try {
    const u = await requireAction("homepage.manage");
    const d = z.object({
      id: z.number().int().positive(), isVisible: z.boolean(), categoryId: z.number().int().positive().nullable(),
      t: z.record(z.enum(["tg", "ru", "en"]), z.object({ title: z.string().trim().max(200), subtitle: z.string().trim().max(400), items: z.array(z.object({ icon: z.string().max(30), title: z.string().trim().max(80), text: z.string().trim().max(200) })).max(8).optional() })),
      productIds: z.array(z.number().int().positive()).max(24),
    }).parse(input);
    {
      // Russian-first: translate title/subtitle and advantage items into TJ/EN
      const prevRows = await db.select().from(s.sectionTranslations).where(eq(s.sectionTranslations.sectionId, d.id));
      const P = Object.fromEntries(prevRows.map((r) => [r.locale, r])) as Record<string, (typeof prevRows)[number] | undefined>;
      const ru = d.t.ru ?? { title: "", subtitle: "", items: [] };
      const get = (l: "tg" | "en" | "ru", f: "title" | "subtitle") => d.t[l]?.[f] ?? "";
      const pairs: { next: Tri; prev: Tri | null }[] = [];
      const has = prevRows.length > 0;
      const pv = (f: (l: string) => string) => (has ? { tg: f("tg"), ru: f("ru"), en: f("en") } : null);
      for (const f of ["title", "subtitle"] as const) pairs.push({ next: { tg: get("tg", f), ru: get("ru", f), en: get("en", f) }, prev: pv((l) => (P[l]?.[f] ?? "") as string) });
      const items = ru.items ?? [];
      const itemsOf = (l: string) => ((P[l]?.items as { title: string; text: string }[] | null) ?? []);
      items.forEach((it, i) => {
        for (const f of ["title", "text"] as const) pairs.push({ next: { tg: d.t.tg?.items?.[i]?.[f] ?? "", ru: it[f], en: d.t.en?.items?.[i]?.[f] ?? "" }, prev: pv((l) => itemsOf(l)[i]?.[f] ?? "") });
      });
      const tr = await autoTranslate(pairs);
      for (const l of ["tg", "en"] as const) {
        d.t[l] = {
          title: tr.values[0][l], subtitle: tr.values[1][l],
          items: items.length ? items.map((it, i) => ({ icon: it.icon, title: tr.values[2 + i * 2][l], text: tr.values[3 + i * 2][l] })) : d.t[l]?.items,
        };
      }
    }
    await db.transaction(async (tx) => {
      await tx.update(s.homepageSections).set({ isVisible: d.isVisible, categoryId: d.categoryId }).where(eq(s.homepageSections.id, d.id));
      await tx.delete(s.sectionTranslations).where(eq(s.sectionTranslations.sectionId, d.id));
      await tx.insert(s.sectionTranslations).values((["tg", "ru", "en"] as const).map((l) => ({ sectionId: d.id, locale: l, title: d.t[l]?.title || null, subtitle: d.t[l]?.subtitle || null, items: d.t[l]?.items ?? null })));
      await tx.delete(s.sectionProducts).where(eq(s.sectionProducts.sectionId, d.id));
      if (d.productIds.length) await tx.insert(s.sectionProducts).values(d.productIds.map((p, i) => ({ sectionId: d.id, productId: p, sortOrder: i })));
    });
    await audit(u.id, "homepage.section", "section", d.id); refresh(); return { ok: true };
  } catch (e) { return fail(e); }
}
export async function moveSection(id: number, dir: -1 | 1): Promise<R> {
  try {
    await requireAction("homepage.manage");
    const all = await db.select({ id: s.homepageSections.id }).from(s.homepageSections).orderBy(s.homepageSections.sortOrder, s.homepageSections.id);
    const i = all.findIndex((c) => c.id === id); const j = i + dir;
    if (i < 0 || j < 0 || j >= all.length) return { ok: true };
    [all[i], all[j]] = [all[j], all[i]];
    await db.transaction(async (tx) => { for (const [k, c] of all.entries()) await tx.update(s.homepageSections).set({ sortOrder: k }).where(eq(s.homepageSections.id, c.id)); });
    refresh(); return { ok: true };
  } catch (e) { return fail(e); }
}
export async function addCollection(categoryId: number): Promise<R> {
  try {
    const u = await requireAction("homepage.manage");
    const [{ m }] = await db.select({ m: sql<number>`coalesce(max(sort_order), 0)::int` }).from(s.homepageSections);
    const [sec] = await db.insert(s.homepageSections).values({ type: "COLLECTION", categoryId, sortOrder: m + 1 }).returning();
    await audit(u.id, "homepage.add", "section", sec.id); refresh(); return { ok: true };
  } catch (e) { return fail(e); }
}
export async function deleteSection(id: number): Promise<R> {
  try {
    const u = await requireAction("homepage.manage");
    const sec = await db.query.homepageSections.findFirst({ where: eq(s.homepageSections.id, id) });
    if (sec?.type !== "COLLECTION") return { ok: false, error: "Удалять можно только подборки. Остальные блоки можно скрыть." };
    await db.delete(s.homepageSections).where(eq(s.homepageSections.id, id));
    await audit(u.id, "homepage.delete", "section", id); refresh(); return { ok: true };
  } catch (e) { return fail(e); }
}

const BannerIn = z.object({
  id: z.number().int().positive().optional(), imageUrl: z.string().max(1000).nullable(), link: z.string().trim().max(500).nullable(),
  productId: z.number().int().positive().nullable(), bgFrom: hex, bgTo: hex, isActive: z.boolean(), isPhoto: z.boolean().optional(),
  t: z.record(z.enum(["tg", "ru", "en"]), z.object({ title: z.string().trim().max(160), subtitle: z.string().trim().max(400), buttonText: z.string().trim().max(40) })),
});
export async function saveBanner(input: z.input<typeof BannerIn>): Promise<R> {
  try {
    const u = await requireAction("homepage.manage");
    const b = BannerIn.parse(input);
    if (!b.t.ru?.title) return { ok: false, error: "Введите заголовок на русском" };
    {
      const prevRows = b.id ? await db.select().from(s.bannerTranslations).where(eq(s.bannerTranslations.bannerId, b.id)) : [];
      const pv = (f: "title" | "subtitle" | "buttonText") => prevRows.length ? Object.fromEntries(prevRows.map((r) => [r.locale, (r[f] ?? "") as string])) as Tri : null;
      const tri = (f: "title" | "subtitle" | "buttonText") => ({ tg: b.t.tg?.[f] ?? "", ru: b.t.ru![f] ?? "", en: b.t.en?.[f] ?? "" });
      const fields = ["title", "subtitle", "buttonText"] as const;
      const tr = await autoTranslate(fields.map((f) => ({ next: tri(f), prev: pv(f) })));
      for (const l of ["tg", "en"] as const) b.t[l] = { title: tr.values[0][l], subtitle: tr.values[1][l], buttonText: tr.values[2][l] };
    }
    if (b.link && !/^(\/|https:\/\/)/.test(b.link)) return { ok: false, error: "Ссылка должна начинаться с / или https://" };
    await db.transaction(async (tx) => {
      let id = b.id;
      const vals = { imageUrl: b.imageUrl, link: b.link || null, productId: b.productId, bgFrom: b.bgFrom, bgTo: b.bgTo, isActive: b.isActive, isPhoto: b.isPhoto ?? false };
      if (id) await tx.update(s.homepageBanners).set(vals).where(eq(s.homepageBanners.id, id));
      else {
        const [{ m }] = await tx.select({ m: sql<number>`coalesce(max(sort_order), -1)::int` }).from(s.homepageBanners);
        [{ id }] = await tx.insert(s.homepageBanners).values({ ...vals, sortOrder: m + 1 }).returning({ id: s.homepageBanners.id });
      }
      await tx.delete(s.bannerTranslations).where(eq(s.bannerTranslations.bannerId, id!));
      await tx.insert(s.bannerTranslations).values((["tg", "ru", "en"] as const).map((l) => ({ bannerId: id!, locale: l, title: b.t[l]!.title, subtitle: b.t[l]!.subtitle || null, buttonText: b.t[l]!.buttonText || null })));
    });
    await audit(u.id, "banner.save", "banner", b.id); refresh(); return { ok: true };
  } catch (e) { return fail(e); }
}
export async function moveBanner(id: number, dir: -1 | 1): Promise<R> {
  try {
    await requireAction("homepage.manage");
    const all = await db.select({ id: s.homepageBanners.id }).from(s.homepageBanners).orderBy(s.homepageBanners.sortOrder, s.homepageBanners.id);
    const i = all.findIndex((c) => c.id === id); const j = i + dir;
    if (i < 0 || j < 0 || j >= all.length) return { ok: true };
    [all[i], all[j]] = [all[j], all[i]];
    await db.transaction(async (tx) => { for (const [k, c] of all.entries()) await tx.update(s.homepageBanners).set({ sortOrder: k }).where(eq(s.homepageBanners.id, c.id)); });
    refresh(); return { ok: true };
  } catch (e) { return fail(e); }
}
export async function deleteBanner(id: number): Promise<R> {
  try {
    const u = await requireAction("homepage.manage");
    await db.delete(s.homepageBanners).where(eq(s.homepageBanners.id, id));
    await audit(u.id, "banner.delete", "banner", id); refresh(); return { ok: true };
  } catch (e) { return fail(e); }
}

/** Product picker search for homepage blocks / banners */
export async function findProducts(q: string) {
  await requireAction("homepage.manage");
  const like = `%${q.slice(0, 60)}%`;
  return db.select({ id: s.products.id, name: s.productTranslations.name, price: s.products.price, image: sql<string | null>`(select url from ${s.productImages} i where i.product_id = ${s.products.id} order by i.sort_order limit 1)` })
    .from(s.products).innerJoin(s.productTranslations, and(eq(s.productTranslations.productId, s.products.id), eq(s.productTranslations.locale, "ru")))
    .where(and(eq(s.products.status, "PUBLISHED"), sql`(${s.productTranslations.name} ilike ${like} or ${s.products.sku} ilike ${like})`)).limit(12);
}

/* ============================== Users & permissions (owner only) ============================== */
const LoginIn = z.string().transform(normLogin).refine((v) => LOGIN_RE.test(v), "Логин: 3–40 символов — буквы, цифры, точка, дефис, _ или @");
const PasswordIn = z.string().min(MIN_PASSWORD, `Пароль — минимум ${MIN_PASSWORD} символов`).max(200);
export async function createStaff(input: { login: string; name: string; password: string }): Promise<R> {
  try {
    const u = await requireAction("owner");
    const d = z.object({ login: LoginIn, name: z.string().trim().min(2).max(80), password: PasswordIn }).parse(input);
    if (await db.query.users.findFirst({ where: eq(s.users.login, d.login) })) return { ok: false, error: "Такой логин уже занят" };
    const staff = await db.query.roles.findFirst({ where: eq(s.roles.key, "STAFF") });
    const [nu] = await db.insert(s.users).values({ login: d.login, name: d.name, passwordHash: await hashPassword(d.password), roleId: staff!.id }).returning();
    const perms = await db.select().from(s.permissions).where(inArray(s.permissions.key, DEFAULT_STAFF_PERMISSIONS));
    if (perms.length) await db.insert(s.userPermissions).values(perms.map((p) => ({ userId: nu.id, permissionId: p.id })));
    await audit(u.id, "user.create", "user", nu.id, { login: d.login }); revalidatePath("/admin/users"); return { ok: true };
  } catch (e) { return fail(e); }
}
export async function setPermission(userId: number, key: string, on: boolean): Promise<R> {
  try {
    const u = await requireAction("owner");
    if (!PERMISSIONS.some((p) => p.key === key)) return { ok: false, error: "Неизвестное право" };
    const target = await db.query.users.findFirst({ where: eq(s.users.id, userId), with: { role: true } });
    if (!target || target.role.key === "OWNER") return { ok: false, error: "Права владельца не настраиваются" };
    const perm = await db.query.permissions.findFirst({ where: eq(s.permissions.key, key) });
    if (on) await db.insert(s.userPermissions).values({ userId, permissionId: perm!.id }).onConflictDoNothing();
    else await db.delete(s.userPermissions).where(and(eq(s.userPermissions.userId, userId), eq(s.userPermissions.permissionId, perm!.id)));
    await audit(u.id, on ? "perm.grant" : "perm.revoke", "user", userId, { key }); revalidatePath("/admin/users"); return { ok: true };
  } catch (e) { return fail(e); }
}
export async function setUserActive(userId: number, active: boolean): Promise<R> {
  try {
    const u = await requireAction("owner");
    if (userId === u.id) return { ok: false, error: "Нельзя отключить себя" };
    const target = await db.query.users.findFirst({ where: eq(s.users.id, userId), with: { role: true } });
    if (!target || target.role.key === "OWNER") return { ok: false, error: "Нельзя отключить владельца" };
    await db.update(s.users).set({ isActive: active }).where(eq(s.users.id, userId));
    if (!active) await db.delete(s.sessions).where(eq(s.sessions.userId, userId));
    await audit(u.id, active ? "user.enable" : "user.disable", "user", userId); revalidatePath("/admin/users"); return { ok: true };
  } catch (e) { return fail(e); }
}
export async function resetStaffPassword(userId: number, password: string): Promise<R> {
  try {
    const u = await requireAction("owner");
    const pw = PasswordIn.parse(password);
    const target = await db.query.users.findFirst({ where: eq(s.users.id, userId), with: { role: true } });
    if (!target || (target.role.key === "OWNER" && target.id !== u.id)) return { ok: false, error: "Недопустимо" };
    await db.update(s.users).set({ passwordHash: await hashPassword(pw) }).where(eq(s.users.id, userId));
    await db.delete(s.sessions).where(eq(s.sessions.userId, userId));
    await audit(u.id, "user.password_reset", "user", userId); return { ok: true };
  } catch (e) { return fail(e); }
}
/** Owner edits any account — own, staff or courier: name, login, password (optional). */
export async function updateAccount(userId: number, input: { name: string; login: string; password?: string }): Promise<R> {
  try {
    const u = await requireAction("owner");
    const d = z.object({ name: z.string().trim().min(2).max(80), login: LoginIn, password: z.string().max(200).optional() }).parse(input);
    const target = await db.query.users.findFirst({ where: eq(s.users.id, userId) });
    if (!target) return { ok: false, error: "Аккаунт не найден" };
    const taken = await db.query.users.findFirst({ where: eq(s.users.login, d.login) });
    if (taken && taken.id !== userId) return { ok: false, error: "Такой логин уже занят" };
    const set: Partial<typeof s.users.$inferInsert> = { name: d.name, login: d.login };
    if (d.password) set.passwordHash = await hashPassword(PasswordIn.parse(d.password));
    await db.update(s.users).set(set).where(eq(s.users.id, userId));
    if (target.courierId) await db.update(s.couriers).set({ name: d.name }).where(eq(s.couriers.id, target.courierId));
    if (d.password && userId !== u.id) await db.delete(s.sessions).where(eq(s.sessions.userId, userId));
    await audit(u.id, "user.update", "user", userId, { login: d.login, passwordChanged: !!d.password });
    revalidatePath("/admin/users"); revalidatePath("/admin/couriers"); return { ok: true };
  } catch (e) { return fail(e); }
}
export async function deleteStaff(userId: number): Promise<R> {
  try {
    const u = await requireAction("owner");
    const target = await db.query.users.findFirst({ where: eq(s.users.id, userId), with: { role: true } });
    if (!target || target.role.key === "OWNER") return { ok: false, error: "Нельзя удалить владельца" };
    await db.delete(s.users).where(eq(s.users.id, userId));
    await audit(u.id, "user.delete", "user", userId, { login: target.login }); revalidatePath("/admin/users"); return { ok: true };
  } catch (e) { return fail(e); }
}

/* ============================== Couriers ============================== */
const CourierIn = z.object({
  id: z.number().int().positive().optional(), name: z.string().trim().min(2).max(80), phone: z.string().trim().max(32).optional().default(""),
  telegram: z.string().trim().max(64).optional().default(""), note: z.string().trim().max(500).optional().default(""), isActive: z.boolean().default(true), canUpdateStatus: z.boolean().optional(),
});
export async function saveCourier(input: z.input<typeof CourierIn>): Promise<R> {
  try {
    const u = await requireAction("orders.manage");
    const c = CourierIn.parse(input);
    const vals = { name: c.name, phone: c.phone || null, telegram: c.telegram.replace(/^@/, "") || null, note: c.note || null, isActive: c.isActive, ...(c.canUpdateStatus === undefined ? {} : { canUpdateStatus: c.canUpdateStatus }) };
    if (c.id) {
      await db.update(s.couriers).set(vals).where(eq(s.couriers.id, c.id));
      await db.update(s.users).set({ isActive: c.isActive, name: c.name }).where(eq(s.users.courierId, c.id));
      if (!c.isActive) { const lu = await db.query.users.findFirst({ where: eq(s.users.courierId, c.id) }); if (lu) await db.delete(s.sessions).where(eq(s.sessions.userId, lu.id)); }
    }
    else await db.insert(s.couriers).values(vals);
    await audit(u.id, c.id ? "courier.update" : "courier.create", "courier", c.id, { name: c.name });
    revalidatePath("/admin/couriers"); return { ok: true };
  } catch (e) { return fail(e); }
}
export async function recordPayout(courierId: number, amount: number, note: string, method: "CASH" | "CARD" = "CASH"): Promise<R> {
  try {
    const u = await requireAction("finance.view");
    const a = z.number().int().positive().max(100_000_000).parse(amount);
    const m = z.enum(["CASH", "CARD"]).parse(method);
    await db.insert(s.courierPayouts).values({ courierId, amount: a, method: m, note: z.string().trim().max(300).parse(note) || null, userId: u.id });
    await audit(u.id, "courier.payout", "courier", courierId, { amount: a, method: m });
    revalidatePath("/admin/couriers"); revalidatePath("/admin/finance"); return { ok: true };
  } catch (e) { return fail(e); }
}
/** Owner gives a courier a login for the courier panel (or changes it / resets the password). */
export async function saveCourierLogin(courierId: number, login: string, password: string): Promise<R> {
  try {
    const u = await requireAction("owner");
    const c = await db.query.couriers.findFirst({ where: eq(s.couriers.id, courierId) });
    if (!c) return { ok: false, error: "Доставщик не найден" };
    const lg = LoginIn.parse(login);
    const existing = await db.query.users.findFirst({ where: eq(s.users.courierId, courierId) });
    const taken = await db.query.users.findFirst({ where: eq(s.users.login, lg) });
    if (taken && taken.id !== existing?.id) return { ok: false, error: "Такой логин уже занят" };
    if (existing) {
      const set: Partial<typeof s.users.$inferInsert> = { login: lg, name: c.name, isActive: c.isActive };
      if (password) set.passwordHash = await hashPassword(PasswordIn.parse(password));
      await db.update(s.users).set(set).where(eq(s.users.id, existing.id));
      if (password) await db.delete(s.sessions).where(eq(s.sessions.userId, existing.id));
    } else {
      const role = await db.query.roles.findFirst({ where: eq(s.roles.key, "COURIER") });
      if (!role) return { ok: false, error: "Роль «Доставщик» не создана — перезапустите сервер (seed)" };
      await db.insert(s.users).values({ login: lg, name: c.name, passwordHash: await hashPassword(PasswordIn.parse(password)), roleId: role.id, courierId, isActive: c.isActive });
    }
    await audit(u.id, existing ? "courier.login_update" : "courier.login_create", "courier", courierId, { login: lg });
    revalidatePath("/admin/couriers"); return { ok: true };
  } catch (e) { return fail(e); }
}
export async function removeCourierLogin(courierId: number): Promise<R> {
  try {
    const u = await requireAction("owner");
    await db.delete(s.users).where(eq(s.users.courierId, courierId));
    await audit(u.id, "courier.login_remove", "courier", courierId);
    revalidatePath("/admin/couriers"); return { ok: true };
  } catch (e) { return fail(e); }
}
/** One step: courier, deadline, instructions and delivery fee are saved and the order goes out (SHIPPED). Also used to change them later. */
export async function handToCourier(orderId: number, input: { courierId: number; deadline: string | null; note: string; fee: number }): Promise<R> {
  try {
    const u = await requireAction("orders.manage");
    const d = z.object({ courierId: z.number().int().positive(), deadline: z.string().max(40).nullable(), note: z.string().trim().max(1000), fee: z.number().int().min(0).max(100_000_000) }).parse(input);
    const o = await db.query.orders.findFirst({ where: eq(s.orders.id, orderId) });
    if (!o) return { ok: false, error: "Заказ не найден" };
    if (o.deliveryMethod === "PICKUP") return { ok: false, error: "Это самовывоз, доставщик не нужен" };
    if (!["CONFIRMED", "PREPARING", "SHIPPED"].includes(o.status)) return { ok: false, error: "Статус уже изменился, обновите страницу" };
    let deadline: Date | null = null;
    if (d.deadline) { deadline = new Date(d.deadline); if (isNaN(deadline.getTime())) return { ok: false, error: "Неверный срок доставки" }; }
    const c = await db.query.couriers.findFirst({ where: eq(s.couriers.id, d.courierId) });
    if (!c || (!c.isActive && c.id !== o.courierId)) return { ok: false, error: "Доставщик не найден или отключён" };
    const wasPending = o.deliveryFeeStatus === "PENDING";
    await db.transaction(async (tx) => {
      await tx.update(s.orders).set({ courierId: c.id, deliveryDeadline: deadline, courierNote: d.note || null, deliveryFee: d.fee, deliveryFeeStatus: "FIXED", status: "SHIPPED", updatedAt: new Date() }).where(eq(s.orders.id, orderId));
      if (wasPending || o.deliveryFee !== d.fee) await tx.insert(s.orderEvents).values({ orderId, userId: u.id, type: "FEE", fromValue: wasPending ? "Уточняется" : String((o.deliveryFee ?? 0) / 100), toValue: String(d.fee / 100) });
      if (o.courierId !== c.id) await tx.insert(s.orderEvents).values({ orderId, userId: u.id, type: "COURIER", toValue: c.name });
      if (o.status !== "SHIPPED") await tx.insert(s.orderEvents).values({ orderId, userId: u.id, type: "STATUS", fromValue: o.status, toValue: "SHIPPED" });
      const n = forCourier(o), place = [o.city, o.address].filter(Boolean).join(", ");
      if (o.courierId !== c.id) {
        await tellCourier(tx, c.id, orderId, `${n}: вам новая доставка`, [deadline && `До ${whenText(deadline)}`, place].filter(Boolean).join(" · "));
        await tellCourier(tx, o.courierId, null, `${n}: больше не ваш`, "Его повезёт другой доставщик.");
      } else {
        if (o.status !== "SHIPPED") await tellCourier(tx, c.id, orderId, `${n}: можно везти`, place);
        if ((o.deliveryDeadline?.getTime() ?? 0) !== (deadline?.getTime() ?? 0)) await tellCourier(tx, c.id, orderId, `${n}: изменилось время`, `Было: ${whenText(o.deliveryDeadline)}. Стало: ${whenText(deadline)}.`);
        if ((o.courierNote ?? "") !== d.note) await tellCourier(tx, c.id, orderId, `${n}: ${d.note ? "новый комментарий" : "комментарий убран"}`, d.note);
        if (!wasPending && o.deliveryFee !== d.fee) await tellCourier(tx, c.id, orderId, `${n}: изменилась ваша оплата`, `Было ${(o.deliveryFee ?? 0) / 100} смн, стало ${d.fee / 100} смн.`);
      }
    });
    await audit(u.id, "order.courier", "order", orderId, { courierId: c.id, deadline: d.deadline, fee: d.fee });
    revalidatePath(`/admin/orders/${orderId}`); return { ok: true };
  } catch (e) { return fail(e); }
}

/** The customer called and changed something: name, phones, address or comment. The courier sees what exactly. */
const DetailsIn = z.object({ recipientName: z.string().trim().max(80), name: z.string().trim().min(2, "Напишите имя").max(80), phone: z.string().max(25), phone2: z.string().max(25), city: z.string().trim().max(80), address: z.string().trim().max(300), comment: z.string().trim().max(1000) });
export async function saveOrderDetails(orderId: number, input: z.input<typeof DetailsIn>): Promise<R> {
  try {
    const u = await requireAction("orders.manage");
    const d = DetailsIn.parse(input);
    const o = await db.query.orders.findFirst({ where: eq(s.orders.id, z.number().int().positive().parse(orderId)) });
    if (!o) return { ok: false, error: "Заказ не найден" };
    if (["DELIVERED", "CANCELLED"].includes(o.status)) return { ok: false, error: "Заказ уже завершён, менять нельзя" };
    const phone = normalizePhone(d.phone), phone2 = d.phone2.trim() ? normalizePhone(d.phone2) : null;
    if (!phone || (d.phone2.trim() && !phone2)) return { ok: false, error: "Проверьте номер телефона" };
    if (d.recipientName && !phone2) return { ok: false, error: "Напишите телефон получателя" };
    const pickup = o.deliveryMethod === "PICKUP", city = pickup ? "" : fixTown(d.city, "ru"), address = pickup ? null : d.address;
    if (!pickup && (city.length < 2 || d.address.length < 3)) return { ok: false, error: "Напишите город и адрес" };
    const place = (c: string, a: string | null) => [c, a].filter(Boolean).join(", ");
    const diff = ([["Адрес", place(o.city, o.address), place(city, address)], ["Телефон", [o.phone, o.phone2].filter(Boolean).join(", "), [phone, phone2].filter(Boolean).join(", ")], ["Имя", o.name, d.name], ["Получатель", o.recipientName ?? "", d.recipientName], ["Комментарий покупателя", o.comment ?? "", d.comment]] as const).filter(([, a, b]) => a !== b);
    if (!diff.length) return { ok: true };
    await db.transaction(async (tx) => {
      await tx.update(s.orders).set({ name: d.name, phone, phone2, recipientName: d.recipientName || null, city, address, ...(diff.some(([k]) => k === "Адрес") ? { mapPoint: null } : {}), comment: d.comment || null, ...(pickup ? {} : { deliveryMethod: isDushanbe(city) ? "DUSHANBE" as const : "REGIONS" as const }), updatedAt: new Date() }).where(eq(s.orders.id, orderId));
      // the history keeps what was changed, not the old personal data
      await tx.insert(s.orderEvents).values({ orderId, userId: u.id, type: "EDIT", message: diff.map(([k]) => k).join(", ") });
      for (const [k, , b] of diff) await tellCourier(tx, o.courierId, orderId, `${forCourier(o)}: ${{ Адрес: "изменился адрес", Телефон: "изменился телефон", Имя: "изменилось имя", Получатель: "изменился получатель", "Комментарий покупателя": "новый комментарий покупателя" }[k]}`, b ? `Теперь: ${b}` : k === "Получатель" ? "Заказ получит сам покупатель." : "Комментарий убран.");
    });
    await audit(u.id, "order.details", "order", orderId, { changed: diff.map(([k]) => k) });
    revalidatePath(`/admin/orders/${orderId}`); return { ok: true };
  } catch (e) { return fail(e); }
}

/** Owner erases a customer's personal data on request ("delete my data"). */
export async function eraseCustomerData(customerId: number): Promise<R> {
  try {
    const u = await requireAction("owner");
    const { eraseCustomer } = await import("@/lib/privacy");
    const r = await eraseCustomer(z.number().int().positive().parse(customerId));
    if (!r.ok) return { ok: false, error: r.error };
    await audit(u.id, "customer.erase", "customer", customerId, { orders: r.orders });
    revalidatePath("/admin/customers"); return { ok: true };
  } catch (e) { return fail(e); }
}

/** Owner deletes selected orders for good (with their items and history). */
export async function deleteOrders(ids: number[]): Promise<R & { deleted?: number }> {
  try {
    const u = await requireAction("owner");
    const list = z.array(z.number().int().positive()).min(1).max(500).parse(ids);
    const his = await db.select({ name: s.orders.name, recipientName: s.orders.recipientName, c: s.orders.courierId }).from(s.orders).where(and(inArray(s.orders.id, list), isNotNull(s.orders.courierId), notInArray(s.orders.status, ["DELIVERED", "CANCELLED"])));
    if (his.length) await db.transaction(async (tx) => { for (const o of his) await tellCourier(tx, o.c, null, `${forCourier(o)}: удалён`, "Везти его не нужно."); });
    const gone = await db.delete(s.orders).where(inArray(s.orders.id, list)).returning({ id: s.orders.id, number: s.orders.number });
    await audit(u.id, "order.bulk_delete", "order", undefined, { count: gone.length, numbers: gone.map((g) => g.number) });
    revalidatePath("/admin/orders"); revalidatePath("/admin");
    return { ok: true, deleted: gone.length };
  } catch (e) { return fail(e); }
}

/** Owner switches the storefront design. */
export async function setTheme(theme: "energy" | "court" | "sport" | "shop"): Promise<R> {
  try {
    const u = await requireAction("owner");
    const t = z.enum(["energy", "court", "sport", "shop"]).parse(theme);
    await db.insert(s.storeSettings).values({ key: "theme", value: t }).onConflictDoUpdate({ target: s.storeSettings.key, set: { value: t } });
    await audit(u.id, "settings.theme", "settings", "theme", { theme: t });
    revalidatePath("/", "layout"); return { ok: true };
  } catch (e) { return fail(e); }
}

/**
 * Owner closes the shop for customers for a while (or opens it again). Staff keep seeing it: src/middleware.ts.
 * `msg`: what customers read meanwhile — the key of a ready-made text or his own words in Russian (translated here).
 */
export async function setClosed(closed: boolean, msg?: { key: string } | { title: string; text: string }, scene?: string, rotate?: boolean): Promise<R> {
  try {
    const u = await requireAction("owner");
    const v = z.boolean().parse(closed);
    if (rotate !== undefined) {
      const value = z.boolean().parse(rotate);
      await db.insert(s.storeSettings).values({ key: "closedRotate", value }).onConflictDoUpdate({ target: s.storeSettings.key, set: { value } });
    }
    if (scene !== undefined) {
      const value = z.string().refine((k) => SCENES.some((x) => x.key === k)).parse(scene);
      await db.insert(s.storeSettings).values({ key: "closedScene", value }).onConflictDoUpdate({ target: s.storeSettings.key, set: { value } });
    }
    if (v && msg) {
      const m = z.union([z.object({ key: z.string().refine((k) => CLOSED_TEXTS.some((x) => x.key === k)) }).strict(), z.object({ title: z.string().trim().min(2, "Напишите заголовок").max(60), text: z.string().trim().max(240) }).strict()]).parse(msg);
      let value: ClosedMsg;
      if ("key" in m) value = m;
      else { const tr = await autoTranslate([{ next: { ru: m.title, tg: "", en: "" } }, { next: { ru: m.text, tg: "", en: "" } }]); value = { title: tr.values[0], text: tr.values[1] }; }
      await db.insert(s.storeSettings).values({ key: "closedMsg", value }).onConflictDoUpdate({ target: s.storeSettings.key, set: { value } });
    }
    await db.insert(s.storeSettings).values({ key: "closed", value: v }).onConflictDoUpdate({ target: s.storeSettings.key, set: { value: v } });
    await audit(u.id, v ? "site.close" : "site.open", "settings", "closed");
    revalidatePath("/", "layout"); return { ok: true };
  } catch (e) { return fail(e); }
}

/** «Очистить историю» on the Dashboard: cannot be undone, so the owner types his password once more. */
export async function clearHistory(password: string): Promise<R> {
  try {
    const u = await requireAction("owner"), pw = z.string().min(1, "Введите пароль").max(200).parse(password);
    if (hit(`wipe:${u.id}`, 5, 15 * 60_000)) return { ok: false, error: "Слишком много попыток. Попробуйте через 15 минут." };
    const me = await db.query.users.findFirst({ where: eq(s.users.id, u.id) });
    if (!me || !(await bcrypt.compare(pw, me.passwordHash))) return { ok: false, error: "Пароль неверный" };
    const orders = await wipeHistory();
    await audit(u.id, "history.clear", "orders", undefined, { orders });
    revalidatePath("/", "layout"); return { ok: true };
  } catch (e) { return fail(e); }
}

/** Owner deletes several couriers (their logins and payouts go too; orders keep, just without a courier). */
export async function deleteCouriers(ids: number[]): Promise<R & { deleted?: number }> {
  try {
    const u = await requireAction("owner");
    const list = z.array(z.number().int().positive()).min(1).max(200).parse(ids);
    const debts = (await courierCash()).filter((c) => list.includes(c.id) && c.owed > 0);
    if (debts.length) return { ok: false, error: `Сначала примите деньги в «Финансах»: ${debts.map((c) => `${c.name}, ${(c.owed / 100).toLocaleString("ru-RU")} смн`).join("; ")}` };
    const gone = await db.delete(s.couriers).where(inArray(s.couriers.id, list)).returning({ id: s.couriers.id, name: s.couriers.name });
    await audit(u.id, "courier.bulk_delete", "courier", undefined, { names: gone.map((g) => g.name) });
    revalidatePath("/admin/couriers"); return { ok: true, deleted: gone.length };
  } catch (e) { return fail(e); }
}
/** Owner deletes several staff accounts (never the owner). */
export async function deleteStaffMany(ids: number[]): Promise<R & { deleted?: number }> {
  try {
    const u = await requireAction("owner");
    const list = z.array(z.number().int().positive()).min(1).max(200).parse(ids).filter((id) => id !== u.id);
    const owners = await db.select({ id: s.users.id }).from(s.users).innerJoin(s.roles, eq(s.roles.id, s.users.roleId)).where(and(inArray(s.users.id, list), eq(s.roles.key, "OWNER")));
    const ok = list.filter((id) => !owners.some((o) => o.id === id));
    if (!ok.length) return { ok: false, error: "Нельзя удалить владельца" };
    const gone = await db.delete(s.users).where(inArray(s.users.id, ok)).returning({ login: s.users.login });
    await audit(u.id, "user.bulk_delete", "user", undefined, { logins: gone.map((g) => g.login) });
    revalidatePath("/admin/users"); return { ok: true, deleted: gone.length };
  } catch (e) { return fail(e); }
}

/** Clears the history the courier sees in his own panel. Nothing is deleted: owner reports keep everything. */
export async function clearCourierHistory(courierId: number): Promise<R> {
  try {
    const u = await requireAction("owner");
    await db.update(s.couriers).set({ historyClearedAt: new Date() }).where(eq(s.couriers.id, z.number().int().positive().parse(courierId)));
    await audit(u.id, "courier.history_clear", "courier", courierId);
    revalidatePath("/admin/couriers"); revalidatePath("/admin/courier"); return { ok: true };
  } catch (e) { return fail(e); }
}

/** «Forgot password»: a one-time code for the call. Staff phone the number in the account and read it out; it is shown once and lives an hour. */
export async function issueResetCode(accountId: number): Promise<R & { code?: string }> {
  try {
    const u = await requireAction("customers.view");
    const a = await db.query.accounts.findFirst({ where: eq(s.accounts.id, z.number().int().positive().parse(accountId)) });
    if (!a?.resetAskedAt) return { ok: false, error: "Покупатель не просил новый пароль" };
    const { randomInt } = await import("crypto"); const { codeHash } = await import("@/lib/account");
    const code = String(randomInt(1_000_000)).padStart(6, "0");
    await db.update(s.accounts).set({ resetCodeHash: codeHash(a.id, code), resetExpiresAt: new Date(Date.now() + 3600_000), resetTries: 0 }).where(eq(s.accounts.id, a.id));
    await audit(u.id, "account.reset_code", "account", a.id);
    return { ok: true, code };
  } catch (e) { return fail(e); }
}
export async function dropResetRequest(accountId: number): Promise<R> {
  try {
    const u = await requireAction("customers.view"); const id = z.number().int().positive().parse(accountId);
    await db.update(s.accounts).set({ resetAskedAt: null, resetCodeHash: null, resetExpiresAt: null, resetTries: 0 }).where(eq(s.accounts.id, id));
    await audit(u.id, "account.reset_drop", "account", id);
    revalidatePath("/admin/customers"); return { ok: true };
  } catch (e) { return fail(e); }
}
