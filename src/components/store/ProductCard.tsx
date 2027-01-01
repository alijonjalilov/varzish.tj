"use client";
import Link from "next/link";
import Image from "next/image";
import { Heart, Star } from "lucide-react";
import clsx from "clsx";
import { favorites, useFavorites } from "@/lib/client-store";
import { formatPrice, discountPercent } from "@/lib/format";
import { openFromCard } from "@/lib/product-transition";
import type { Locale } from "@/lib/i18n/config";
import type { ProductCardDTO } from "@/lib/queries";
import type { Dict } from "@/lib/i18n";

export type CardT = Pick<Dict["product"], "inStock" | "outOfStock" | "bestseller" | "new" | "popular" | "discount" | "addToFavorites" | "inFavorites">;

export function Flags({ p, t, className }: { p: Pick<ProductCardDTO, "isBestseller" | "isNew" | "isPopular" | "isDiscount" | "price" | "oldPrice">; t: CardT; className?: string }) {
  const pct = discountPercent(p.price, p.oldPrice);
  const items = [
    p.isBestseller && { l: t.bestseller, c: "bg-ink text-white" },
    p.isNew && { l: t.new, c: "bg-white text-ink" },
    (p.isDiscount || pct > 0) && { l: pct > 0 ? `−${pct}%` : t.discount, c: "bg-brand text-white" },
  ].filter(Boolean) as { l: string; c: string }[];
  if (!items.length) return null;
  return (
    <div className={clsx("flex flex-wrap gap-1", className)}>
      {items.map((i) => <span key={i.l} data-ui="flag" className={clsx("rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide shadow-sm", i.c)}>{i.l}</span>)}
    </div>
  );
}

export function FavButton({ id, t, className }: { id: number; t: CardT; className?: string }) {
  const favs = useFavorites();
  const on = favs.includes(id);
  return (
    <button
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); favorites.toggle(id); }}
      className={clsx("grid size-10 place-items-center rounded-full backdrop-blur transition active:scale-90", on ? "bg-brand text-white" : "bg-white/80 text-ink hover:bg-white", className)}
      aria-label={on ? t.inFavorites : t.addToFavorites} aria-pressed={on}
    >
      <Heart className={clsx("size-[18px]", on && "fill-current")} />
    </button>
  );
}

export default function ProductCard({ p, locale, t, view = "grid", priority, from }: { p: ProductCardDTO; locale: Locale; t: CardT; view?: "grid" | "list"; priority?: boolean; from?: string }) {
  const href = `/${locale}/p/${p.slug}${from ? `?c=${from}` : ""}`;
  const onClick = (e: React.MouseEvent<HTMLAnchorElement>) => openFromCard(e, p.slug, p.stage);
  if (view === "list") {
    return (
      <Link href={href} onClick={onClick} className="group flex gap-4 rounded-[24px] bg-white p-3 shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift sm:gap-6 sm:p-4">
        <div data-pt-card={p.slug} className="relative aspect-square w-32 shrink-0 overflow-hidden rounded-2xl bg-sand sm:w-48">
          {p.image && <Image src={p.image} alt={p.name} fill sizes="200px" className="object-contain p-3 transition duration-500 group-hover:scale-105" />}
          <FavButton id={p.id} t={t} className="absolute right-2 top-2 size-9" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col py-1">
          <Flags p={p} t={t} />
          {p.brand && <p className="mt-2 text-xs font-semibold uppercase tracking-widest text-muted">{p.brand}</p>}
          <h3 data-ui="p-name" className="mt-1 line-clamp-2 font-display text-base font-bold sm:text-lg">{p.name}</h3>
          {p.description && <p className="mt-2 line-clamp-2 hidden text-sm text-muted sm:block">{p.description}</p>}
          <div className="mt-auto flex flex-wrap items-end justify-between gap-2 pt-3">
            <Price p={p} locale={locale} />
            {!p.inStock && <Stock inStock={false} t={t} />}
          </div>
        </div>
      </Link>
    );
  }
  return (
    <Link href={href} onClick={onClick} className="group relative flex flex-col rounded-[26px] bg-white p-2.5 shadow-soft transition duration-300 hover:-translate-y-1 hover:shadow-lift">
      <div data-ui="card-img" data-pt-card={p.slug} className="relative aspect-[4/5] overflow-hidden rounded-[20px] bg-gradient-to-b from-sand to-[#ebe6e0]">
        {p.image ? (
          <>
            <Image src={p.image} alt={p.name} fill priority={priority} sizes="(max-width:640px) 50vw, (max-width:1024px) 33vw, 25vw"
              className={clsx("object-contain p-3 drop-shadow-[0_18px_18px_rgb(0_0_0/0.18)] transition duration-700 ease-[var(--ease-out-expo)] group-hover:scale-[1.06]", p.image2 && "group-hover:opacity-0")} />
            {p.image2 && <Image src={p.image2} alt="" fill sizes="25vw" className="object-contain p-4 opacity-0 transition duration-700 group-hover:scale-[1.06] group-hover:opacity-100" />}
          </>
        ) : <div className="absolute inset-0 grid place-items-center"><Image src="/brand/mark.png" alt="" width={60} height={72} className="opacity-15" /></div>}
        <Flags p={p} t={t} className="absolute left-2.5 top-2.5 max-w-[75%] max-lg:left-2 max-lg:top-2 max-lg:max-w-[calc(100%-3.5rem)] max-lg:[&>span]:px-2 max-lg:[&>span]:py-0.5 max-lg:[&>span]:text-[9.5px] max-lg:[&>span]:tracking-normal" />
        <FavButton id={p.id} t={t} className="absolute right-2.5 top-2.5" />
        {!p.inStock && <span className="absolute inset-x-2.5 bottom-2.5 rounded-full bg-white/90 py-1.5 text-center text-xs font-semibold text-muted backdrop-blur">{t.outOfStock}</span>}
      </div>
      <div className="flex flex-1 flex-col px-1.5 pb-1.5 pt-3">
        <div className="flex items-center justify-between gap-2">
          {p.brand ? <p className="truncate text-[11px] font-semibold uppercase tracking-widest text-muted">{p.brand}</p> : <span />}
          {p.colors.length > 1 && (
            <div className="flex -space-x-1">
              {p.colors.slice(0, 4).map((c) => <span key={c} className="size-3.5 rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.12)] ring-2 ring-white" style={{ background: c }} />)}
            </div>
          )}
        </div>
        <h3 data-ui="p-name" className="mt-1 line-clamp-2 text-[15px] font-semibold leading-snug">{p.name}</h3>
        {p.rating != null && (
          <p className="mt-1 flex items-center gap-1 text-xs text-muted"><Star className="size-3.5 fill-amber-400 text-amber-400" /> {p.rating} · {p.reviewsCount}</p>
        )}
        <div className="mt-auto pt-2"><Price p={p} locale={locale} /></div>
      </div>
    </Link>
  );
}

function Price({ p, locale }: { p: Pick<ProductCardDTO, "price" | "oldPrice">; locale: Locale }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2">
      <span data-ui="p-price" className={clsx("font-display text-lg font-extrabold", p.oldPrice && p.oldPrice > p.price && "text-brand")}>{formatPrice(p.price, locale)}</span>
      {p.oldPrice && p.oldPrice > p.price ? <span className="text-sm text-muted line-through">{formatPrice(p.oldPrice, locale)}</span> : null}
    </div>
  );
}
function Stock({ inStock, t }: { inStock: boolean; t: CardT }) {
  return <span className={clsx("flex items-center gap-1.5 text-xs font-semibold", inStock ? "text-emerald-600" : "text-muted")}><span className={clsx("size-2 rounded-full", inStock ? "bg-emerald-500" : "bg-zinc-300")} />{inStock ? t.inStock : t.outOfStock}</span>;
}
