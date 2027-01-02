import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MyOrders } from "@/components/store/MyOrders";
import { getDict, isLocale } from "@/lib/i18n";

type P = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  return isLocale(locale) ? { title: getDict(locale).nav.myOrders, robots: { index: false } } : {};
}
export default async function OrdersPage({ params }: P) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDict(locale);
  return (
    <div data-plain className="mx-auto max-w-2xl px-4 pb-24 pt-3 md:px-6 lg:pb-10">
      <h1 className="mb-4 font-display text-2xl font-extrabold lg:text-3xl">{t.nav.myOrders}</h1>
      <MyOrders locale={locale} t={t} />
    </div>
  );
}
