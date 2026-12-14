import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CartView } from "@/components/store/CartCheckout";
import { getDict, isLocale } from "@/lib/i18n";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return isLocale(locale) ? { title: getDict(locale).cart.title, robots: { index: false } } : {};
}
export default async function CartPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDict(locale);
  return (
    <div className="mx-auto max-w-[1200px] px-4 pb-10 pt-4 md:px-6">
      <h1 className="mb-6 font-display text-3xl font-extrabold md:text-5xl">{t.cart.title}</h1>
      <CartView locale={locale} t={t} />
    </div>
  );
}
