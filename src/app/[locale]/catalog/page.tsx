import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CatalogView from "@/components/store/CatalogView";
import { getDict, isLocale, locales } from "@/lib/i18n";

const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
type P = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params, searchParams }: P): Promise<Metadata> {
  const { locale } = await params; const sp = await searchParams;
  if (!isLocale(locale)) return {};
  const t = getDict(locale);
  return {
    title: sp.q ? `${t.search.resultsFor} «${sp.q}»` : t.catalog.title,
    alternates: { canonical: `${site}/${locale}/catalog`, languages: Object.fromEntries(locales.map((l) => [l, `${site}/${l}/catalog`])) },
    robots: sp.q || Object.keys(sp).length > 1 ? { index: false, follow: true } : undefined,
  };
}
export default async function Catalog({ params, searchParams }: P) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDict(locale);
  return <CatalogView locale={locale} sp={await searchParams} title={t.catalog.allProducts} />;
}
