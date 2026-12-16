"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, LayoutGrid, Search, Heart, ShoppingCart } from "lucide-react";
import clsx from "clsx";
import { useCart, useFavorites } from "@/lib/client-store";
import type { Dict } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/config";

/** App-style bottom tabs on phones (design «Корт»). Hidden where a page has its own bottom action bar. */
export function MobileTabBar({ locale, t }: { locale: Locale; t: Dict["nav"] }) {
  const path = usePathname();
  const cart = useCart(); const favs = useFavorites();
  const count = cart.reduce((n, l) => n + l.qty, 0);
  if (/\/(p\/|checkout|order\/)/.test(path)) return null;
  const tabs = [
    { href: `/${locale}`, I: Home, label: t.home, on: path === `/${locale}` },
    { href: `/${locale}/catalog`, I: LayoutGrid, label: t.catalog, on: path.startsWith(`/${locale}/catalog`) || path.startsWith(`/${locale}/c/`) },
    { href: `#search`, I: Search, label: t.searchTab, on: false, search: true },
    { href: `/${locale}/favorites`, I: Heart, label: t.favorites, on: path.startsWith(`/${locale}/favorites`), badge: favs.length },
    { href: `/${locale}/cart`, I: ShoppingCart, label: t.cart, on: path.startsWith(`/${locale}/cart`), badge: count },
  ];
  return (
    <nav aria-label="Навигация" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      <ul className="mx-auto grid max-w-md grid-cols-5">
        {tabs.map((x) => {
          const inner = (
            <>
              <span className="relative">
                <x.I className="size-[22px]" strokeWidth={x.on ? 2.2 : 1.7} />
                {!!x.badge && <span className="absolute -right-2 -top-1.5 grid min-w-[16px] place-items-center rounded-full bg-brand px-1 text-[9px] font-bold leading-4 text-white">{x.badge}</span>}
              </span>
              <span className="text-[10.5px] font-medium">{x.label}</span>
            </>
          );
          const cls = clsx("flex flex-col items-center gap-1 py-2", x.on ? "text-brand" : "text-zinc-500");
          return (
            <li key={x.label}>
              {x.search
                ? <button type="button" className={clsx(cls, "w-full")} onClick={() => window.dispatchEvent(new Event("vz:open-search"))}>{inner}</button>
                : <Link href={x.href} className={cls} aria-current={x.on ? "page" : undefined}>{inner}</Link>}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
