"use server";
import { fixTown, isDushanbe, pickupPlace } from "@/lib/town";
import { and, desc, eq, inArray, or, sql } from "drizzle-orm";
import { randomBytes, randomInt } from "crypto";
import { headers } from "next/headers";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { normalizePhone } from "@/lib/format";
import { reviewOrder } from "@/lib/review-access";
import { getAccount } from "@/lib/account";
import { ipFrom } from "@/lib/ip";
import { hit } from "@/lib/ratelimit";

/* ---------------- rate limiting (per visitor IP) ---------------- */
async function limited(kind: string, max: number, windowMs: number) {
  return hit(`${kind}:${ipFrom(await headers())}`, max, windowMs);
}

const LineSchema = z.object({
  productId: z.number().int().positive(),
  variantId: z.number().int().positive().nullable(),
  colorId: z.number().int().positive().nullable(),
  qty: z.number().int().min(1).max(99),
  /** slug of the category the customer came from (only used for stats) */
  src: z.string().max(80).regex(/^[a-z0-9-]+$/).nullable().optional(),
});
type LineIn = z.infer<typeof LineSchema>;

export type ResolvedLine = LineIn & {
  slug: string; name: string; image: string | null; price: number; oldPrice: number | null; costPrice: number | null;
  colorName: string | null; size: string | null; available: boolean; oversized: boolean;
  colors: { id: number; name: string; hex: string }[]; sizes: { variantId: number; size: string; inStock: boolean }[];
};

/** Re-reads every cart line from the DB: current price, names, availability. Never trusts the client. */
async function resolveLines(input: LineIn[], locale: Locale): Promise<ResolvedLine[]> {
  const lines = z.array(LineSchema).max(100).parse(input);
  if (!lines.length) return [];
  const ids = [...new Set(lines.map((l) => l.productId))];
  const products = await db.query.products.findMany({
    where: and(inArray(s.products.id, ids), eq(s.products.status, "PUBLISHED")),
    with: { translations: true, colors: true, variants: true, images: { orderBy: (i, { asc }) => [asc(i.sortOrder), asc(i.id)] } },
  });
  const byId = new Map(products.map((p) => [p.id, p]));
  const out: ResolvedLine[] = [];
  for (const l of lines) {
    const p = byId.get(l.productId);
    if (!p) continue; // deleted / hidden product disappears from the cart
    const tr = p.translations.find((t) => t.locale === locale) ?? p.translations[0];
    const color = l.colorId ? p.colors.find((c) => c.id === l.colorId) ?? null : null;
    const variant = l.variantId ? p.variants.find((v) => v.id === l.variantId) ?? null : null;
    const colorVariants = p.variants.filter((v) => !color || v.colorId == null || v.colorId === color.id);
    const hasSizes = p.variants.some((v) => v.size);
    const variantOk = variant ? variant.inStock && (!color || variant.colorId == null || variant.colorId === color.id) : !hasSizes && (colorVariants.length === 0 || colorVariants.some((v) => v.inStock));
    const img = (color && p.images.find((i) => i.colorId === color.id)) ?? p.images[0];
    const cname = color ? ({ tg: color.nameTg, ru: color.nameRu, en: color.nameEn } as const)[locale] : null;
    out.push({
      ...l, slug: p.slug, name: tr?.name ?? "", image: img?.url ?? null, price: p.price, oldPrice: p.oldPrice, costPrice: p.costPrice,
      colorName: cname, size: variant?.size ?? null, available: p.inStock && variantOk && (!l.colorId || !!color), oversized: p.isOversized,
      colors: p.colors.map((c) => ({ id: c.id, name: ({ tg: c.nameTg, ru: c.nameRu, en: c.nameEn } as const)[locale], hex: c.hex })),
      sizes: colorVariants.filter((v) => v.size).map((v) => ({ variantId: v.id, size: v.size!, inStock: v.inStock })),
    });
  }
  return out;
}

export async function getCartLines(input: LineIn[], locale: string) {
  const loc = isLocale(locale) ? locale : "ru";
  try {
    const lines = await resolveLines(input, loc);
    const d = await db.query.deliverySettings.findFirst();
    const pickup = d?.pickupAddress as Record<string, string> | undefined;
    return {
      // never expose purchase cost to the browser
      ok: true as const, lines: lines.map(({ costPrice: _c, ...l }) => l),
      delivery: {
        dushanbeFee: d?.dushanbeFee ?? 2000, oversizedFromFee: d?.oversizedFromFee ?? 5000,
        dushanbeEnabled: d?.dushanbeEnabled ?? true, regionsEnabled: d?.regionsEnabled ?? true, pickupEnabled: d?.pickupEnabled ?? true,
        pickupPlace: pickupPlace(d?.pickupCity ?? "", d?.pickupDistrict ?? "", loc), pickupAddress: pickup?.[loc] || "", pickupHours: (d?.pickupHours as Record<string, string> | undefined)?.[loc] || "",
        onlinePayEnabled: d?.onlinePayEnabled ?? true, payNumber: d?.payNumber ?? "", payQr: d?.payQr ?? null,
      },
    };
  } catch {
    return { ok: false as const, lines: [] as Omit<ResolvedLine, "costPrice">[], delivery: null };
  }
}

const OrderSchema = z.object({
  locale: z.string(),
  // who ordered is taken from the account, never from the form; somebody else may receive it
  recipient: z.object({ name: z.string().trim().min(2).max(80), phone: z.string().trim().max(25) }).nullable().default(null),
  city: z.string().trim().max(80).optional().default(""), // not asked for pickup
  address: z.string().trim().max(300).optional().default(""),
  /** the point confirmed on the map, "lat,lon" in and around Dushanbe */
  point: z.string().regex(/^38\.\d{1,6},6[89]\.\d{1,6}$/).nullable().default(null),
  comment: z.string().trim().max(1000).optional().default(""),
  method: z.enum(["DELIVERY", "PICKUP"]),
  payment: z.enum(["COD", "ONLINE"]).default("COD"),
  lines: z.array(LineSchema).min(1).max(100),
  consent: z.literal(true), // "I agree to the processing of personal data" — must be ticked by the customer
  website: z.string().max(0).optional(), // honeypot
});

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
/**
 * Short order number for customers: exactly 4 digits, no letters.
 * Unique among orders of the last 12 months (older numbers may be reused — orders are always opened by id/token).
 */
async function pickOrderNumber(tx: Tx): Promise<string> {
  await tx.execute(sql`select pg_advisory_xact_lock(727001)`); // serialize concurrent checkouts
  const used = new Set((await tx.execute<{ number: string }>(sql`select number from ${s.orders} where created_at > now() - interval '365 days' and number ~ '^[0-9]{4}$'`)).rows.map((r) => r.number));
  if (used.size >= 8999) throw new Error("order numbers exhausted for this year");
  for (;;) {
    const n = String(1000 + randomInt(9000));
    if (!used.has(n)) return n;
  }
}

export type PlaceOrderResult =
  | { ok: true; token: string; number: string }
  | { ok: false; error: "validation" | "unavailable" | "rate" | "account" | "server"; fields?: string[] };

export async function placeOrder(input: z.input<typeof OrderSchema>): Promise<PlaceOrderResult> {
  const parsed = OrderSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "validation", fields: parsed.error.issues.map((i) => String(i.path[0])) };
  const o = parsed.data;
  const locale: Locale = isLocale(o.locale) ? o.locale : "ru";
  const phone2 = o.recipient ? normalizePhone(o.recipient.phone) : null;
  if (o.recipient && !phone2) return { ok: false, error: "validation", fields: ["phone2"] };
  if (o.method !== "PICKUP" && o.address.length < 3) return { ok: false, error: "validation", fields: ["address"] };
  if (o.method !== "PICKUP" && o.city.length < 2) return { ok: false, error: "validation", fields: ["city"] };
  // ordering needs an account (made on the first step); many phones share one address, so the tight limit is per account
  const me = await getAccount();
  if (!me) return { ok: false, error: "account" };
  const { name, phone } = me;
  if (phone2 === phone) return { ok: false, error: "validation", fields: ["phone2"] };
  if (hit(`order:acc:${me.id}`, 8, 60 * 60_000) || await limited("order", 40, 60 * 60_000)) return { ok: false, error: "rate" };

  const lines = await resolveLines(o.lines, locale);
  if (lines.length !== o.lines.length || lines.some((l) => !l.available)) return { ok: false, error: "unavailable" };

  const d = await db.query.deliverySettings.findFirst();
  // Dushanbe and its districts — to the door, everywhere else — to the taxi going there
  const city = o.method === "PICKUP" ? "" : fixTown(o.city, locale).slice(0, 80);
  const method = o.method === "PICKUP" ? "PICKUP" as const : isDushanbe(city) ? "DUSHANBE" as const : "REGIONS" as const;
  const enabled = { DUSHANBE: d?.dushanbeEnabled ?? true, REGIONS: d?.regionsEnabled ?? true, PICKUP: d?.pickupEnabled ?? true };
  if (!enabled[method]) return { ok: false, error: "validation", fields: [method === "PICKUP" ? "method" : "city"] };
  // other towns pay in advance: the goods leave with a taxi, and nobody can take the money at the door
  const payment = method === "REGIONS" ? "ONLINE" as const : o.payment;
  if (method !== "REGIONS" && payment !== "COD" && !(d?.onlinePayEnabled ?? true)) return { ok: false, error: "validation", fields: ["payment"] };
  const oversized = lines.some((l) => l.oversized);
  // Fee rules: Dushanbe and regions cost the same fixed fee (for regions we deliver to the taxi/carrier leaving Dushanbe),
  // oversized items = set by admin later, pickup = free
  let fee: number | null = null;
  let feeStatus: "FIXED" | "PENDING" = "FIXED";
  if (o.method === "PICKUP") fee = 0;
  else if (!oversized) fee = d?.dushanbeFee ?? 2000;
  else feeStatus = "PENDING";
  const subtotal = lines.reduce((a, l) => a + l.price * l.qty, 0);

  // Source category per line: only accepted if the product really is in that category
  const srcSlugs = [...new Set(o.lines.map((l) => l.src).filter((x): x is string => !!x))];
  const srcMap = new Map<string, number>();
  if (srcSlugs.length) {
    const rows = await db.select({ slug: s.categories.slug, categoryId: s.productCategories.categoryId, productId: s.productCategories.productId })
      .from(s.productCategories).innerJoin(s.categories, eq(s.categories.id, s.productCategories.categoryId))
      .where(and(inArray(s.categories.slug, srcSlugs), inArray(s.productCategories.productId, lines.map((l) => l.productId))));
    for (const r of rows) srcMap.set(`${r.productId}:${r.slug}`, r.categoryId);
  }
  const srcOf = (i: number) => { const src = o.lines[i]?.src; return src ? srcMap.get(`${lines[i].productId}:${src}`) ?? null : null; };

  try {
    const result = await db.transaction(async (tx) => {
      const [cust] = await tx.insert(s.customers).values({ name, phone, city: city || null })
        .onConflictDoUpdate({ target: s.customers.phone, set: { name, ...(city ? { city } : {}) } }).returning();
      const token = randomBytes(18).toString("base64url");
      const [order] = await tx.insert(s.orders).values({
        number: `TMP-${token.slice(0, 10)}`, publicToken: token, customerId: cust.id, accountId: me.id, name, phone, recipientName: o.recipient?.name ?? null, phone2, city, paymentMethod: payment,
        address: o.method === "PICKUP" ? null : o.address, mapPoint: method === "DUSHANBE" ? o.point : null, comment: o.comment || null, locale,
        deliveryMethod: method, deliveryFeeStatus: feeStatus, deliveryFee: fee, subtotal, consentAt: new Date(),
      }).returning();
      const number = await pickOrderNumber(tx);
      await tx.update(s.orders).set({ number }).where(eq(s.orders.id, order.id));
      await tx.insert(s.orderItems).values(lines.map((l, i) => ({
        orderId: order.id, productId: l.productId, variantId: l.variantId, name: l.name, colorName: l.colorName, size: l.size,
        imageUrl: l.image, price: l.price, costPrice: l.costPrice, quantity: l.qty, sourceCategoryId: srcOf(i),
      })));
      await tx.insert(s.orderEvents).values({ orderId: order.id, type: "CREATED", message: oversized ? "oversized" : null, toValue: "NEW" });
      // the first delivery address is remembered for the next time
      if (!me.address && o.method !== "PICKUP") await tx.update(s.accounts).set({ city, address: o.address }).where(eq(s.accounts.id, me.id));
      return { token, number };
    });
    return { ok: true, ...result };
  } catch (e) {
    console.error("placeOrder", e);
    return { ok: false, error: "server" };
  }
}

const ReviewSchema = z.object({
  productId: z.number().int().positive(),
  name: z.string().trim().min(2).max(60),
  rating: z.number().int().min(1).max(5),
  text: z.string().trim().min(5).max(2000),
  consent: z.literal(true),
  orderToken: z.string().regex(/^[\w-]{20,48}$/).nullable().optional(),
  website: z.string().max(0).optional(),
});
export async function submitReview(input: z.input<typeof ReviewSchema>) {
  const r = ReviewSchema.safeParse(input);
  if (!r.success) return { ok: false as const, fields: r.error.issues.map((i) => String(i.path[0])) };
  if (await limited("review", 5, 60 * 60_000)) return { ok: false as const, fields: ["rate"] };
  const p = await db.query.products.findFirst({ where: and(eq(s.products.id, r.data.productId), eq(s.products.status, "PUBLISHED")) });
  if (!p) return { ok: false as const, fields: ["productId"] };
  // only buyers: checked here too, not just by hiding the form
  const order = r.data.orderToken ? await reviewOrder(r.data.orderToken, p.id) : null;
  if (!order || order.sent) return { ok: false as const, fields: ["buyer"] };
  // Reviews are never auto-published: they wait for moderation.
  await db.insert(s.reviews).values({ productId: p.id, name: r.data.name, rating: r.data.rating, text: r.data.text, status: "PENDING", orderId: order.id, consentAt: new Date() });
  return { ok: true as const };
}

export async function getCards(ids: number[], locale: string) {
  const { getCardsByIds } = await import("@/lib/queries");
  const clean = z.array(z.number().int().positive()).max(200).safeParse(ids);
  if (!clean.success) return [];
  return getCardsByIds(clean.data, isLocale(locale) ? locale : "ru");
}

/** Customer's answer to "Did you receive the order?" (only after the store marked it delivered). Informational. */
export async function answerReceived(token: string, received: boolean) {
  if (!/^[\w-]{20,48}$/.test(token) || typeof received !== "boolean") return { ok: false as const };
  if (await limited("received", 20, 60 * 60_000)) return { ok: false as const };
  const o = await db.query.orders.findFirst({ where: eq(s.orders.publicToken, token) });
  if (!o || o.status !== "DELIVERED" || o.customerReceived != null) return { ok: false as const };
  await db.transaction(async (tx) => {
    await tx.update(s.orders).set({ customerReceived: received, customerReceivedAt: new Date() }).where(eq(s.orders.id, o.id));
    await tx.insert(s.orderEvents).values({ orderId: o.id, type: "RECEIVED", toValue: received ? "yes" : "no" });
  });
  return { ok: true as const };
}

/** Which of these product ids still exist on the site (used to drop deleted products from favorites/cart). */
export async function existingProductIds(ids: number[]): Promise<number[]> {
  const clean = z.array(z.number().int().positive()).max(300).safeParse(ids);
  if (!clean.success || !clean.data.length) return [];
  const rows = await db.select({ id: s.products.id }).from(s.products).where(and(inArray(s.products.id, clean.data), eq(s.products.status, "PUBLISHED")));
  return rows.map((r) => r.id);
}

/** Short list for «My orders»: the account's orders plus the links this device already has; no names, phones or addresses. */
export async function getMyOrders(tokens: string[]) {
  const t = z.array(z.string().regex(/^[\w-]{20,48}$/)).max(30).safeParse(tokens);
  const me = await getAccount();
  if (!t.success || (!t.data.length && !me)) return [];
  if (hit(`myorders:${ipFrom(await headers())}`, 300, 60_000)) return null;
  const rows = await db.query.orders.findMany({ where: or(t.data.length ? inArray(s.orders.publicToken, t.data) : undefined, me ? eq(s.orders.accountId, me.id) : undefined), orderBy: desc(s.orders.createdAt), limit: 100, with: { items: true } });
  return rows.map((o) => ({
    token: o.publicToken, number: o.number, status: o.status, pickup: o.deliveryMethod === "PICKUP", date: o.createdAt.toISOString(),
    total: o.subtotal + (o.deliveryFeeStatus === "PENDING" ? 0 : o.deliveryFee ?? 0), pending: o.deliveryFeeStatus === "PENDING",
    images: o.items.map((i) => i.imageUrl).filter((x): x is string => !!x).slice(0, 4), name: o.items[0]?.name ?? "", more: Math.max(0, o.items.length - 1),
  }));
}
