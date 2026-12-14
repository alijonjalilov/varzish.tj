import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CatalogView from "@/components/store/CatalogView";
import { getCategoryBySlug } from "@/lib/queries";
import { getDict, isLocale, locales } from "@/lib/i18n";

const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
type P = { params: Promise<{ locale: string; slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const c = await getCategoryBySlug(slug, locale);
  if (!c) return {};
  const t = getDict(locale);
  return {
    title: c.name, description: c.description || `${c.name} — ${t.meta.description}`,
    alternates: { canonical: `${site}/${locale}/c/${slug}`, languages: Object.fromEntries(locales.map((l) => [l, `${site}/${l}/c/${slug}`])) },
    openGraph: { title: c.name, url: `${site}/${locale}/c/${slug}` },
  };
}
export default async function CategoryPage({ params, searchParams }: P) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const c = await getCategoryBySlug(slug, locale);
  if (!c) notFound();
  return <CatalogView locale={locale} sp={await searchParams} category={slug} title={c.name} subtitle={c.description} />;
}
