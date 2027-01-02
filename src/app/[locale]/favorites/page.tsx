import type { Metadata } from "next";
import { notFound } from "next/navigation";
import FavoritesGrid from "@/components/store/FavoritesGrid";
import { getDict, isLocale } from "@/lib/i18n";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return isLocale(locale) ? { title: getDict(locale).favorites.title, robots: { index: false } } : {};
}
export default async function FavoritesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDict(locale);
  return (
    <div data-bare className="mx-auto max-w-[1400px] px-4 pb-10 pt-4 md:px-6">
      <h1 className="mb-6 font-display text-3xl font-extrabold md:text-5xl">{t.favorites.title}</h1>
      <FavoritesGrid locale={locale} t={t} />
    </div>
  );
}
