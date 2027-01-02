import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CheckoutForm } from "@/components/store/CartCheckout";
import { getAccount } from "@/lib/account";
import { getDict, isLocale } from "@/lib/i18n";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return isLocale(locale) ? { title: getDict(locale).checkout.title, robots: { index: false } } : {};
}
export default async function CheckoutPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ now?: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDict(locale);
  const a = await getAccount();
  return (
    <div data-plain className="mx-auto max-w-[1200px] px-4 pb-10 pt-1 md:px-6 lg:pt-4">
      <h1 className="mb-4 font-display text-2xl font-extrabold max-lg:sr-only lg:mb-4 lg:text-3xl">{t.checkout.title}</h1>
      <CheckoutForm key={a?.id ?? "guest"} locale={locale} t={t} now={(await searchParams).now === "1"} me={a && { name: a.name, phone: a.phone.slice(4), city: a.city ?? "", address: a.address ?? "" }} />
    </div>
  );
}
