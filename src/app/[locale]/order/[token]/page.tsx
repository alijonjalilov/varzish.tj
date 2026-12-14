import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { eq, inArray } from "drizzle-orm";
import { OrderLive, ReceivedPrompt } from "@/components/store/OrderLive";
import { CheckCircle2, Clock, Truck, Store, MapPin } from "lucide-react";
import clsx from "clsx";
import { db, schema as s } from "@/db";
import { getDict, isLocale, pick, type Locale } from "@/lib/i18n";
import { formatPrice } from "@/lib/format";
import { getDelivery } from "@/lib/queries";

export const metadata: Metadata = { robots: { index: false, follow: false } };
const FLOW = ["NEW", "CONFIRMED", "PREPARING", "SHIPPED", "DELIVERED"] as const;

export default async function OrderPage({ params, searchParams }: { params: Promise<{ locale: string; token: string }>; searchParams: Promise<{ new?: string }> }) {
  const { locale: l, token } = await params;
  if (!isLocale(l) || !/^[\w-]{20,48}$/.test(token)) notFound();
  const locale = l as Locale;
  const t = getDict(locale);
  const o = await db.query.orders.findFirst({ where: eq(s.orders.publicToken, token), with: { items: true } });
  if (!o) notFound();
  const isNew = (await searchParams).new === "1";
  const d = await getDelivery();
  const methodLabel = { DUSHANBE: t.checkout.methodDushanbe, REGIONS: t.checkout.methodRegions, PICKUP: t.checkout.methodPickup }[o.deliveryMethod];
  const MI = { DUSHANBE: Truck, REGIONS: MapPin, PICKUP: Store }[o.deliveryMethod];
  const fee = o.deliveryFeeStatus === "PENDING" ? null : o.deliveryFee ?? 0;
  const step = FLOW.indexOf(o.status as (typeof FLOW)[number]);
  const version = [o.status, o.deliveryFee ?? "", o.deliveryFeeStatus, o.updatedAt.getTime(), o.customerReceived ?? ""].join("|");
  const pids = [...new Set(o.items.map((i) => i.productId).filter((x): x is number => x != null))];
  const slugs = o.status === "DELIVERED" && pids.length
    ? new Map((await db.select({ id: s.products.id, slug: s.products.slug }).from(s.products).where(inArray(s.products.id, pids))).map((r) => [r.id, r.slug]))
    : new Map<number, string>();
  return (
    <div className="mx-auto max-w-3xl px-4 pb-10 pt-4 md:px-6">
      <div className="stage stage-noise relative overflow-hidden rounded-[32px] p-8 text-white shadow-lift" style={{ ["--g-from" as string]: o.status === "CANCELLED" ? "#6b6460" : "#FF5A1F", ["--g-to" as string]: o.status === "CANCELLED" ? "#2a2420" : "#A82300" }}>
        <Image src="/brand/mark-white.png" alt="" width={400} height={485} className="pointer-events-none absolute -right-10 -top-6 w-52 opacity-10" />
        {isNew ? <CheckCircle2 className="size-12" /> : <Clock className="size-12" />}
        <h1 className="mt-4 font-display text-3xl font-extrabold md:text-4xl">{isNew ? t.order.thanks : `${t.order.number} ${o.number}`}</h1>
        {isNew && <p className="mt-2 font-display text-xl font-bold opacity-90">{t.order.number} {o.number}</p>}
        <p className="mt-3 max-w-lg opacity-90">{isNew ? t.order.created : ""} {t.order.saveLink}</p>
      </div>

      <section className="mt-6 rounded-[28px] bg-white p-6 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-bold">{t.order.status}: <span className={o.status === "CANCELLED" ? "text-red-600" : "text-brand"}>{t.order.statuses[o.status]}</span></h2>
          {!["DELIVERED", "CANCELLED"].includes(o.status) || o.customerReceived == null ? <OrderLive token={token} version={version} label={t.order.live} /> : null}
        </div>
        {o.status !== "CANCELLED" && (
          <ol className="mt-5 grid grid-cols-5 gap-1">
            {FLOW.map((st, i) => (
              <li key={st} className="text-center">
                <span className={clsx("mx-auto block h-1.5 rounded-full", i <= step ? "bg-brand" : "bg-line")} />
                <span className={clsx("mt-2 block text-[11px] leading-tight sm:text-xs", i <= step ? "font-semibold text-ink" : "text-muted")}>{t.order.statuses[st]}</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      {o.status === "DELIVERED" && (
        <ReceivedPrompt token={token} answered={o.customerReceived} locale={locale} t={t.order}
          items={[...new Map(o.items.map((i) => [i.productId, { productSlug: i.productId ? slugs.get(i.productId) ?? null : null, name: i.name, imageUrl: i.imageUrl }])).values()]} />
      )}

      <section className="mt-6 rounded-[28px] bg-white p-6 shadow-soft">
        <h2 className="mb-4 font-display text-lg font-bold">{t.order.items}</h2>
        <div className="space-y-3">
          {o.items.map((it) => (
            <div key={it.id} className="flex items-center gap-3">
              <span className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-sand">{it.imageUrl && <Image src={it.imageUrl} alt="" fill sizes="64px" className="object-contain p-1" />}</span>
              <span className="min-w-0 flex-1"><span className="block font-medium">{it.name}</span><span className="text-sm text-muted">{[it.colorName, it.size, `× ${it.quantity}`].filter(Boolean).join(" · ")}</span></span>
              <span className="font-semibold">{formatPrice(it.price * it.quantity, locale)}</span>
            </div>
          ))}
        </div>
        <div className="mt-5 space-y-2 border-t border-line pt-4 text-sm">
          <div className="flex justify-between"><span className="text-muted">{t.cart.subtotal}</span><span>{formatPrice(o.subtotal, locale)}</span></div>
          <div className="flex justify-between"><span className="text-muted">{t.cart.delivery}</span><span className={fee == null ? "font-semibold text-amber-700" : ""}>{o.deliveryMethod === "PICKUP" ? t.checkout.methodPickup : fee == null ? t.checkout.feePending : fee === 0 ? t.checkout.free : formatPrice(fee, locale)}</span></div>
          <div className="flex justify-between border-t border-line pt-3 text-base"><b>{t.cart.total}</b><b className="font-display text-2xl">{formatPrice(o.subtotal + (fee ?? 0), locale)}{fee == null ? " +" : ""}</b></div>
          {o.paymentMethod === "COD" ? <p className="text-xs text-muted">{t.checkout.cod}</p> : (
            <div className="mt-2 rounded-2xl bg-sand p-4">
              <p className="text-sm font-semibold">{t.checkout.payOnline}: {o.paymentMethod === "ALIF" ? t.checkout.payAlif : t.checkout.payDc}</p>
              {(o.paymentMethod === "ALIF" ? d.alifNumber : d.dcNumber)
                ? <p className="mt-1"><span className="text-xs uppercase tracking-wide text-muted">{t.checkout.payNumber}: </span><b className="font-display text-xl">{o.paymentMethod === "ALIF" ? d.alifNumber : d.dcNumber}</b></p>
                : <p className="mt-1 text-sm text-muted">{t.checkout.payNumberLater}</p>}
              <p className="mt-1 text-xs text-muted">{t.checkout.payHint} ({o.number})</p>
            </div>
          )}
        </div>
      </section>

      <section className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-[28px] bg-white p-6 shadow-soft">
          <h3 className="flex items-center gap-2 font-semibold"><MI className="size-5 text-brand" /> {t.order.deliveryInfo}</h3>
          <p className="mt-2 text-sm">{methodLabel}</p>
          <p className="text-sm text-muted">{o.deliveryMethod === "PICKUP" ? pick(d.pickupAddress as Record<string, string>, locale) || t.checkout.pickupTbd : [o.city, o.address].filter(Boolean).join(", ")}</p>
        </div>
        <div className="rounded-[28px] bg-white p-6 shadow-soft">
          <h3 className="font-semibold">{t.order.customer}</h3>
          <p className="mt-2 text-sm">{o.name}</p>
          <p className="text-sm text-muted">{o.phone.replace(/(\+992)(\d{2})(\d{3})(\d{2})(\d{2})/, "$1 $2 ••• •• $5")}</p>
        </div>
      </section>
    </div>
  );
}
