import type { Metadata } from "next";
import { notFound } from "next/navigation";
import clsx from "clsx";
import { and, desc, eq, notInArray, sql } from "drizzle-orm";
import { AccountForms } from "@/components/store/AccountForms";
import { Profile } from "@/components/store/Profile";
import { db, schema as s } from "@/db";
import { getAccount } from "@/lib/account";
import { digitsLeft } from "@/lib/digits-left";
import { getDict, isLocale } from "@/lib/i18n";

type P = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  return isLocale(locale) ? { title: getDict(locale).nav.account, robots: { index: false } } : {};
}
export const dynamic = "force-dynamic";

export default async function AccountPage({ params }: P) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDict(locale);
  const a = await getAccount();
  const wrap = (x: React.ReactNode, low?: boolean) => <div data-plain className={clsx("mx-auto max-w-lg px-4 pb-24 pt-3 md:px-6 lg:pb-12 lg:pt-8", /* sign-in sits low on a phone, near the thumb */ low && "max-lg:flex max-lg:min-h-[calc(100dvh-56px)] max-lg:flex-col max-lg:justify-between")}><h1 className="mb-4 font-display text-2xl font-extrabold lg:text-3xl">{t.nav.account}</h1>{x}</div>;
  if (!a) return wrap(<AccountForms locale={locale} t={t.account} consent={t.checkout.consent} privacy={t.checkout.privacyLink} left={Array.from({ length: 9 }, (_, i) => digitsLeft(i + 1, locale))} />, true);

  const [[{ n }], now] = await Promise.all([
    db.select({ n: sql<number>`count(*)::int` }).from(s.orders).where(eq(s.orders.accountId, a.id)),
    db.query.orders.findFirst({ where: and(eq(s.orders.accountId, a.id), notInArray(s.orders.status, ["DELIVERED", "CANCELLED"])), orderBy: desc(s.orders.createdAt), with: { items: { limit: 1 } } }),
  ]);
  const label = now && (now.deliveryMethod === "PICKUP" && now.status === "SHIPPED" ? t.order.pickupReady : t.order.statuses[now.status === "PREPARING" ? "CONFIRMED" : now.status]);
  return wrap(
    <Profile locale={locale} t={t.account} labels={{ orders: t.nav.myOrders, favorites: t.nav.favorites, number: t.order.number }} orders={n}
      me={{ nameUsed: !!a.nameChangedAt, name: a.name, phone: a.phone, city: a.city ?? "", address: a.address ?? "" }}
      active={now && label ? { token: now.publicToken, number: now.number, label, image: now.items[0]?.imageUrl ?? null } : null} />,
  );
}
