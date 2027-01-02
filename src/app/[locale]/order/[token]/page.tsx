import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { eq, inArray } from "drizzle-orm";
import { PayComment, PayDetails } from "@/components/store/PayDetails";
import { pickupPlace } from "@/lib/town";
import { BackButton } from "@/components/store/BackButton";
import { OrderBanner, OrderLive, ReceivedPrompt } from "@/components/store/OrderLive";
import { Check, CheckCircle2, Clock, Truck, Store, MapPin } from "lucide-react";
import clsx from "clsx";
import { db, schema as s } from "@/db";
import { fmt, getDict, isLocale, pick, type Locale } from "@/lib/i18n";
import { formatPrice } from "@/lib/format";
import { getDelivery } from "@/lib/queries";

export const metadata: Metadata = { robots: { index: false, follow: false } };
const STAGES = ["NEW", "CONFIRMED", "SHIPPED"] as const;
const STAGE_OF: Record<string, number> = { NEW: 0, CONFIRMED: 1, PREPARING: 1, SHIPPED: 2, DELIVERED: 3 };
const TAGS: Record<Locale, string> = { ru: "ru-RU", en: "en-GB", tg: "tg-TJ" };
const TG_MONTHS = ["январ", "феврал", "март", "апрел", "май", "июн", "июл", "август", "сентябр", "октябр", "ноябр", "декабр"];

/** «18:00, 3 января» — Tajikistan time */
function when(d: Date, locale: Locale, order?: "day") {
  const o = { timeZone: "Asia/Dushanbe" } as const;
  const time = d.toLocaleTimeString("ru-RU", { ...o, hour: "2-digit", minute: "2-digit" });
  const [day, month] = d.toLocaleDateString("ru-RU", { ...o, day: "numeric", month: "numeric" }).split(".").map(Number);
  const date = locale === "tg" ? `${day} ${TG_MONTHS[month - 1]}` : d.toLocaleDateString(TAGS[locale], { ...o, day: "numeric", month: "long" });
  return order === "day" ? `${date}, ${time}` : `${time}, ${date}`;
}
const dayTime = (d: Date, locale: Locale) => when(d, locale, "day");

export default async function OrderPage({ params, searchParams }: { params: Promise<{ locale: string; token: string }>; searchParams: Promise<{ new?: string }> }) {
  const { locale: l, token } = await params;
  if (!isLocale(l) || !/^[\w-]{20,48}$/.test(token)) notFound();
  const locale = l as Locale;
  const t = getDict(locale);
  const o = await db.query.orders.findFirst({ where: eq(s.orders.publicToken, token), with: { items: true } });
  if (!o) notFound();
  const isNew = (await searchParams).new === "1";
  const d = await getDelivery();
  const pickup = o.deliveryMethod === "PICKUP";
  const place = pickupPlace(d.pickupCity, d.pickupDistrict, locale);
  const methodLabel = { DUSHANBE: t.checkout.methodDelivery, REGIONS: fmt(t.checkout.taxiNote, { city: o.city }), PICKUP: t.checkout.methodPickup }[o.deliveryMethod];
  const MI = { DUSHANBE: Truck, REGIONS: MapPin, PICKUP: Store }[o.deliveryMethod];
  const fee = o.deliveryFeeStatus === "PENDING" ? null : o.deliveryFee ?? 0;
  const cancelled = o.status === "CANCELLED";
  const stage = STAGE_OF[o.status] ?? 0;
  const label = (st: string) => pickup && st === "SHIPPED" ? t.order.pickupReady : pickup && st === "DELIVERED" ? t.order.pickupTaken : t.order.statuses[(st === "PREPARING" ? "CONFIRMED" : st) as keyof typeof t.order.statuses];
  const live = !["DELIVERED", "CANCELLED"].includes(o.status) || o.customerReceived == null;
  // the promised time is shown only while it can still be kept
  const by = !pickup && ["CONFIRMED", "PREPARING", "SHIPPED"].includes(o.status) && o.deliveryDeadline && o.deliveryDeadline > new Date() ? when(o.deliveryDeadline, locale) : null;
  const version = [o.status, o.deliveryFee ?? "", o.deliveryFeeStatus, o.updatedAt.getTime(), o.customerReceived ?? ""].join("|");
  const pids = [...new Set(o.items.map((i) => i.productId).filter((x): x is number => x != null))];
  const slugs = o.status === "DELIVERED" && pids.length
    ? new Map((await db.select({ id: s.products.id, slug: s.products.slug }).from(s.products).where(inArray(s.products.id, pids))).map((r) => [r.id, r.slug]))
    : new Map<number, string>();
  const card = "mt-3 rounded-[24px] bg-white p-4 shadow-soft sm:p-6 lg:mt-5 lg:rounded-[28px]";
  return (
    <div data-plain className="mx-auto max-w-3xl px-4 pb-10 pt-1 md:px-6 lg:pt-4">
      <div className="mb-2"><BackButton home={`/${locale}/orders`} label={t.common.back} /></div>
      <OrderBanner token={token} isNew={isNew} cancelled={cancelled} number={`${t.order.number} ${o.number}`} thanks={t.order.thanks} text={`${t.order.created} ${t.order.saveLink}`} />

      {o.status === "DELIVERED" ? (
        <section className={card} data-testid="order-delivered">
          <h2 data-testid="order-status" className="flex items-center gap-2 font-display text-[28px] font-extrabold leading-none text-emerald-700">{label(o.status)}<CheckCircle2 className="anim-pop size-7" /></h2>
          <span aria-hidden className="anim-fill mt-4 block h-1.5 rounded-full bg-emerald-600" />
          <p className="mt-2.5 text-sm text-muted">{dayTime(o.deliveredAt ?? o.updatedAt, locale)}</p>
          {live && <span className="sr-only"><OrderLive token={token} version={version} label={t.order.live} /></span>}
        </section>
      ) : (
      <section className={card}>
        <h2 className="flex items-center gap-2 font-display text-lg font-bold">
          {live && <OrderLive token={token} version={version} label={t.order.live} />}
          <span>{t.order.status}: <span data-testid="order-status" className={clsx("inline-block", cancelled ? "text-red-600" : "text-brand", live && !cancelled && "anim-beat")}>{label(o.status)}</span></span>
        </h2>
        {!cancelled && (
          <ol className="mt-3 grid grid-cols-3 gap-1.5" data-testid="order-stages">
            {STAGES.map((st, i) => (
              <li key={st} className="text-center" aria-current={i === stage ? "step" : undefined}>
                <span className={clsx("block h-1.5 rounded-full transition-colors duration-500", i === stage ? "bg-brand" : i < stage ? "bg-ink/25" : "bg-line")} />
                <span className={clsx("mt-1.5 flex items-center justify-center gap-1 text-xs leading-tight sm:text-sm", i === stage ? "font-semibold text-ink" : i < stage ? "text-ink/40" : "text-muted")}>{i < stage && <Check className="size-3.5 shrink-0" />}{label(st)}</span>
              </li>
            ))}
          </ol>
        )}
        {(by || o.status === "SHIPPED") && (
          <div className="mt-3 flex items-start gap-2.5 rounded-2xl bg-brand-50 p-3 text-sm leading-snug" data-testid="order-promise">
            {pickup ? <Store className="size-5 shrink-0 text-brand" /> : <Clock className="size-5 shrink-0 text-brand" />}
            <p>{by && <b className="block text-[15px]">{fmt(t.order.deliverBy, { when: by })}</b>}{o.status === "SHIPPED" && (pickup ? t.order.pickupCan : t.order.courierCalls)}</p>
          </div>
        )}
      </section>
      )}

      {/* the order number is the receipt: the courier can't finish the delivery without it, and he doesn't see it */}
      {!pickup && ["CONFIRMED", "PREPARING", "SHIPPED"].includes(o.status) && (
        <section className={clsx(card, "flex items-center gap-4")} data-testid="say-code">
          <b className="font-display text-4xl font-black tracking-wider">{o.number}</b>
          <p className="text-sm font-medium leading-snug">{o.deliveryMethod === "REGIONS" ? t.order.sayCodeTaxi : t.order.sayCode}</p>
        </section>
      )}

      {/* until the parcel leaves: where to transfer and what to write in the comment */}
      {o.paymentMethod !== "COD" && ["NEW", "CONFIRMED", "PREPARING"].includes(o.status) && (
        <section className={card} data-testid="order-pay">
          <h2 className="font-display text-xl font-extrabold">{t.checkout.payDue} {formatPrice(o.subtotal + (fee ?? 0), locale)}{fee == null ? " +" : ""}</h2>
          <div className="mt-3 rounded-2xl bg-sand p-4"><PayDetails t={t.checkout} number={d.payNumber} qr={d.payQr} /></div>
          <div className="mt-4"><PayComment t={t.checkout} number={o.number} /></div>
        </section>
      )}

      {o.status === "DELIVERED" && (
        <ReceivedPrompt token={token} answered={o.customerReceived} locale={locale} t={t.order}
          items={[...new Map(o.items.map((i) => [i.productId, { productSlug: i.productId ? slugs.get(i.productId) ?? null : null, name: i.name, imageUrl: i.imageUrl }])).values()]} />
      )}

      <section className={card}>
        <h2 className="sr-only">{t.order.items}</h2>
        <div className="space-y-3">
          {o.items.map((it) => (
            <div key={it.id} className="flex items-center gap-3">
              <span className="w-5 shrink-0 text-center font-display text-lg font-extrabold" data-testid="item-qty">{it.quantity}</span>
              <span className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-sand sm:size-16">{it.imageUrl && <Image src={it.imageUrl} alt="" fill sizes="64px" className="object-contain p-1" />}</span>
              <span className="min-w-0 flex-1"><span className="line-clamp-2 font-medium leading-snug">{it.name}</span><span className="text-sm text-muted">{[it.colorName, it.size && `${t.product.size} ${it.size}`].filter(Boolean).join(" · ")}</span></span>
              <span className="shrink-0 font-semibold">{formatPrice(it.price * it.quantity, locale)}</span>
            </div>
          ))}
        </div>
        <div className="mt-3 space-y-1.5 border-t border-line pt-3 text-sm">
          <div className="flex justify-between"><span className="text-muted">{t.cart.delivery}</span><span className={fee == null ? "font-semibold text-amber-700" : ""}>{pickup ? t.checkout.methodPickup : fee == null ? t.checkout.feePending : fee === 0 ? t.checkout.free : formatPrice(fee, locale)}</span></div>
          <div className="flex items-baseline justify-between text-base"><b>{t.cart.total}</b><b className="font-display text-2xl">{formatPrice(o.subtotal + (fee ?? 0), locale)}{fee == null ? " +" : ""}</b></div>
          <p className="text-xs text-muted">{o.paymentMethod === "COD" ? t.checkout.cod : t.checkout.payOnline}</p>
        </div>
      </section>

      <section className={clsx(card, "flex items-start gap-3")} data-testid="order-delivery">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand"><MI className="size-5" /></span>
        <div className="min-w-0 flex-1 text-sm">
          {o.recipientName && <div className="mb-2"><h2 className="text-base font-semibold">{o.recipientName}</h2><p>{o.phone2} · {t.checkout.callFirst.toLowerCase()}</p></div>}
          <h2 className="text-base font-semibold">{o.name}</h2>
          <p>{[o.phone, !o.recipientName && o.phone2].filter(Boolean).join(", ")}</p>
          <p className="mt-1.5 text-muted">{methodLabel}</p>
          {pickup && <p className="mt-0.5 text-lg font-bold leading-snug text-ink">{[place.city, place.district].filter(Boolean).join(", ")}</p>}
          <p className="break-words">{pickup ? pick(d.pickupAddress as Record<string, string>, locale) || t.checkout.pickupTbd : [o.city, o.address].filter(Boolean).join(", ")}</p>
        </div>
      </section>
    </div>
  );
}
