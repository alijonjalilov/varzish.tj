import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CheckoutForm } from "@/components/store/CartCheckout";
import { getDict, isLocale } from "@/lib/i18n";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return isLocale(locale) ? { title: getDict(locale).checkout.title, robots: { index: false } } : {};
}
export default async function CheckoutPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ now?: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDict(locale);
  return (
    <div className="mx-auto max-w-[1200px] px-4 pb-10 pt-4 md:px-6">
      <h1 className="mb-4 font-display text-2xl font-extrabold lg:mb-6 lg:text-5xl">{t.checkout.title}</h1>
      <CheckoutForm locale={locale} t={t} now={(await searchParams).now === "1"} />
    </div>
  );
}
