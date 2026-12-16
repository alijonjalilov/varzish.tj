"use client";
import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import Link from "next/link";
import { favorites, useFavorites } from "@/lib/client-store";
import { getCards } from "@/app/actions/store";
import ProductCard from "./ProductCard";
import type { ProductCardDTO } from "@/lib/queries";
import type { Dict } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/config";

export default function FavoritesGrid({ locale, t }: { locale: Locale; t: Dict }) {
  const ids = useFavorites();
  const [items, setItems] = useState<ProductCardDTO[] | null>(null);
  const key = ids.join(",");
  useEffect(() => {
    if (!ids.length) { setItems([]); return; }
    getCards(ids, locale).then((cards) => {
      setItems(cards);
      // forget favorites whose products were deleted
      if (cards.length < ids.length) favorites.set(ids.filter((id) => cards.some((c) => c.id === id)));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, locale]);
  if (items === null) return <div className="grid grid-cols-2 gap-4 md:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton aspect-[4/6] rounded-[26px]" />)}</div>;
  if (!items.length) return (
    <div className="grid place-items-center rounded-[32px] bg-white px-6 py-20 text-center shadow-soft">
      <span className="grid size-20 place-items-center rounded-full bg-brand-50 text-brand"><Heart className="size-9" /></span>
      <h2 className="mt-5 font-display text-2xl font-extrabold">{t.favorites.empty}</h2>
      <p className="mt-2 max-w-sm text-muted">{t.favorites.emptyText}</p>
      <Link href={`/${locale}/catalog`} className="mt-6 rounded-full bg-ink px-6 py-3.5 font-semibold text-white">{t.cart.toCatalog}</Link>
    </div>
  );
  return (
    <>
      <div className="mb-4 flex justify-end"><button onClick={() => favorites.clear()} className="text-sm font-semibold text-muted hover:text-red-600">{t.favorites.clear}</button></div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">{items.map((p) => <ProductCard key={p.id} p={p} locale={locale} t={t.product} />)}</div>
    </>
  );
}
