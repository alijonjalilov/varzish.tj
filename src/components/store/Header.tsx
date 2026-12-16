"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Search, Heart, ShoppingBag, Menu, X, ChevronDown, Globe, ArrowRight, Loader2, LayoutGrid, Camera, UserRound } from "lucide-react";
import clsx from "clsx";
import { useCart, useFavorites, favorites, cart } from "@/lib/client-store";
import { existingProductIds } from "@/app/actions/store";
import { SportIcon } from "@/components/icons";
import Logo from "@/components/Logo";
import type { Locale } from "@/lib/i18n/config";
import { locales, localeNames, localeShort } from "@/lib/i18n/config";
import type { Dict } from "@/lib/i18n";
import { formatPrice } from "@/lib/format";

type Cat = { slug: string; name: string; icon: string; color: string };
type Props = { locale: Locale; t: Pick<Dict, "nav" | "search">; categories: Cat[]; visual?: boolean };

export default function Header({ locale, t, categories, visual }: Props) {
  const [scrolled, setScrolled] = useState(false);
  const [mega, setMega] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const pathname = usePathname();
  const cartLines = useCart();
  const favs = useFavorites();
  // Drop products that no longer exist (deleted/unpublished) from favorites and cart — once per visit
  useEffect(() => {
    if (sessionStorage.getItem("vz_pruned")) return;
    const ids = [...new Set([...favs, ...cartLines.map((l) => l.productId)])];
    if (!ids.length) { sessionStorage.setItem("vz_pruned", "1"); return; }
    existingProductIds(ids).then((ok) => {
      const keep = new Set(ok);
      if (favs.some((id) => !keep.has(id))) favorites.set(favs.filter((id) => keep.has(id)));
      if (cartLines.some((l) => !keep.has(l.productId))) cart.set(cartLines.filter((l) => keep.has(l.productId)));
      sessionStorage.setItem("vz_pruned", "1");
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [favs.length, cartLines.length]);
  const cartCount = cartLines.reduce((a, l) => a + l.qty, 0);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on(); window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  useEffect(() => { setMega(false); setDrawer(false); setSearchOpen(false); }, [pathname]);
  useEffect(() => { const open = () => setSearchOpen(true); window.addEventListener("vz:open-search", open); return () => window.removeEventListener("vz:open-search", open); }, []);
  useEffect(() => {
    document.body.style.overflow = drawer || searchOpen ? "hidden" : "";
  }, [drawer, searchOpen]);

  const nav = [
    { href: `/${locale}/catalog?flag=bestseller`, label: t.nav.bestsellers },
    { href: `/${locale}/catalog?flag=new`, label: t.nav.newArrivals },
    { href: `/${locale}/catalog?flag=sale`, label: t.nav.sale },
    { href: `/${locale}/info/delivery`, label: t.nav.delivery },
  ];

  return (
    <>
      <header className={clsx("sticky top-0 z-40 transition-all duration-300", scrolled ? "bg-sand/80 backdrop-blur-xl shadow-[0_1px_0_rgb(0_0_0/0.05)]" : "bg-sand")}>
        <div className="mx-auto flex h-16 max-w-[1400px] items-center gap-3 px-4 md:h-20 md:px-6">
          <button onClick={() => setDrawer(true)} className="grid size-10 place-items-center rounded-full hover:bg-black/5 lg:hidden" aria-label={t.nav.menu}>
            <Menu className="size-5" />
          </button>
          <Link href={`/${locale}`} className="flex shrink-0 items-center" aria-label="Varzish TJ">
            <Logo locale={locale} size={38} priority className="hidden sm:block" />
            <Image src="/brand/mark.png" alt="Varzish TJ" width={400} height={485} priority className="h-8 w-auto sm:hidden" />
          </Link>

          {/* desktop pill nav (from the reference) */}
          <nav data-ui="nav" className="mx-auto hidden items-center gap-1 rounded-full bg-graphite p-1.5 text-[13px] font-semibold uppercase tracking-wide text-white/80 shadow-soft lg:flex">
            <button data-ui="nav-cat" onClick={() => setMega((v) => !v)} className={clsx("flex items-center gap-2 rounded-full px-4 py-2 transition", mega ? "bg-white text-ink" : "bg-brand text-white hover:bg-brand-600")}>
              <LayoutGrid className="size-4" /> {t.nav.catalog}
              <ChevronDown className={clsx("size-4 transition", mega && "rotate-180")} />
            </button>
            {nav.map((n) => (
              <Link key={n.href} href={n.href} className="rounded-full px-4 py-2 transition hover:bg-white/10 hover:text-white">{n.label}</Link>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-1 lg:ml-0">
            <button onClick={() => setSearchOpen(true)} data-ui="hdr-search" data-tip={t.search.button} className="grid size-10 place-items-center rounded-full hover:bg-black/5" aria-label={t.search.button}>
              <Search className="size-5" />
            </button>
            <LangSwitch locale={locale} label={t.nav.language} className="hidden sm:block" />
            <a href="/admin" data-tip={t.nav.staffSignIn} aria-label={t.nav.staffSignIn} className="hidden size-10 place-items-center rounded-full hover:bg-black/5 sm:grid">
              <UserRound className="size-5" />
            </a>
            <Link href={`/${locale}/favorites`} data-ui="hdr-fav" data-tip={t.nav.favorites} className="relative grid size-10 place-items-center rounded-full hover:bg-black/5" aria-label={t.nav.favorites}>
              <Heart className="size-5" />
              {favs.length > 0 && <Badge n={favs.length} />}
            </Link>
            <Link href={`/${locale}/cart`} data-ui="cart-btn" data-tip={t.nav.cart} data-m="hdr-cart" className="relative grid size-10 place-items-center rounded-full bg-ink text-white hover:bg-graphite-2" aria-label={t.nav.cart}>
              <ShoppingBag className="size-[18px]" />
              {cartCount > 0 && <Badge n={cartCount} />}
            </Link>
          </div>
        </div>

        {/* phone search bar (design «Корт») */}
        <div data-ui="m-search" className="hidden px-4 pb-3">
          <button type="button" onClick={() => setSearchOpen(true)} className="flex h-11 w-full items-center gap-2.5 rounded-2xl border border-line bg-white px-4 text-left text-sm text-muted">
            <Search className="size-4 shrink-0" /><span className="flex-1 truncate">{t.nav.searchPlaceholder}</span>
          </button>
        </div>

        {/* mega menu */}
        <div className={clsx("absolute inset-x-0 top-full hidden origin-top transition-all duration-300 lg:block", mega ? "visible scale-y-100 opacity-100" : "invisible scale-y-95 opacity-0")}>
          <div className="mx-auto max-w-[1400px] px-6">
            <div className="rounded-[28px] bg-white p-6 shadow-lift">
              <div className="grid grid-cols-4 gap-2 xl:grid-cols-5">
                {categories.map((c) => (
                  <Link key={c.slug} href={`/${locale}/c/${c.slug}`} className="group flex items-center gap-3 rounded-2xl p-2.5 transition hover:bg-sand">
                    <span data-ui="cat-chip" className="grid size-10 shrink-0 place-items-center rounded-xl text-white transition group-hover:scale-110" style={{ background: c.color }}>
                      <SportIcon name={c.icon} className="size-5" />
                    </span>
                    <span className="text-sm font-medium leading-tight">{c.name}</span>
                  </Link>
                ))}
              </div>
              <Link href={`/${locale}/catalog`} className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-brand hover:gap-3 transition-all">
                {t.nav.allProducts} <ArrowRight className="size-4" />
              </Link>
            </div>
          </div>
        </div>
      </header>
      {mega && <div className="fixed inset-0 z-30 hidden bg-black/20 lg:block" onClick={() => setMega(false)} />}

      {/* mobile drawer */}
      <div className={clsx("fixed inset-0 z-50 lg:hidden", drawer ? "visible" : "invisible")}>
        <div className={clsx("absolute inset-0 bg-black/40 transition-opacity", drawer ? "opacity-100" : "opacity-0")} onClick={() => setDrawer(false)} />
        <aside data-ui="drawer" className={clsx("absolute inset-y-0 left-0 flex w-[88%] max-w-sm flex-col bg-graphite text-white transition-transform duration-500 ease-[var(--ease-out-expo)]", drawer ? "translate-x-0" : "-translate-x-full")}>
          <div className="flex items-center justify-between p-4">
            <span data-ui="logo-on-dark"><Logo locale={locale} white size={32} /></span><span data-ui="logo-on-light" className="hidden"><Logo locale={locale} size={32} /></span>
            <button onClick={() => setDrawer(false)} className="grid size-10 place-items-center rounded-full bg-white/10" aria-label={t.nav.close}><X className="size-5" /></button>
          </div>
          <div className="flex-1 overflow-y-auto px-4 pb-6">
            <div className="grid grid-cols-2 gap-2">
              {nav.map((n) => (
                <Link key={n.href} href={n.href} className="rounded-2xl bg-white/5 px-4 py-3 text-sm font-semibold">{n.label}</Link>
              ))}
            </div>
            <p className="mb-2 mt-6 text-xs font-semibold uppercase tracking-widest text-white/50">{t.nav.categories}</p>
            <div className="space-y-1">
              {categories.map((c) => (
                <Link key={c.slug} href={`/${locale}/c/${c.slug}`} className="flex items-center gap-3 rounded-2xl px-2 py-2 active:bg-white/10">
                  <span data-ui="cat-chip" className="grid size-9 place-items-center rounded-xl" style={{ background: c.color }}><SportIcon name={c.icon} className="size-[18px]" /></span>
                  <span className="text-[15px]">{c.name}</span>
                </Link>
              ))}
            </div>
          </div>
          <div className="border-t border-white/10 p-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-white/50">{t.nav.language}</p>
            <LangPills locale={locale} />
            <a href="/admin" className="mt-4 flex items-center gap-2 rounded-2xl bg-white/5 px-4 py-3 text-sm font-semibold"><UserRound className="size-4" />{t.nav.staffSignIn}</a>
          </div>
        </aside>
      </div>

      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} locale={locale} t={t.search} visual={visual} />
    </>
  );
}

function Badge({ n }: { n: number }) {
  return <span className="absolute -right-0.5 -top-0.5 grid min-w-[18px] place-items-center rounded-full bg-brand px-1 text-[10px] font-bold leading-[18px] text-white ring-2 ring-sand">{n > 99 ? "99+" : n}</span>;
}

function useSwitchHref() {
  const pathname = usePathname();
  const sp = useSearchParams();
  return (l: Locale) => {
    const parts = pathname.split("/");
    parts[1] = l;
    const qs = sp.toString();
    return parts.join("/") + (qs ? `?${qs}` : "");
  };
}

function LangSwitch({ locale, label, className }: { locale: Locale; label: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const href = useSwitchHref();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const on = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("click", on); return () => document.removeEventListener("click", on);
  }, []);
  return (
    <div ref={ref} className={clsx("relative", className)}>
      <button onClick={() => setOpen((v) => !v)} data-tip={open ? undefined : label} className="flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold hover:bg-black/5" aria-label={label} aria-expanded={open}>
        <Globe className="size-4" /> {localeShort[locale]}
      </button>
      {open && (
        <div className="absolute right-0 top-12 w-40 overflow-hidden rounded-2xl bg-white p-1 shadow-lift anim-fade-up">
          {locales.map((l) => (
            <a key={l} href={href(l)} hrefLang={l} className={clsx("flex items-center justify-between rounded-xl px-3 py-2 text-sm", l === locale ? "bg-sand font-semibold" : "hover:bg-sand")}>
              {localeNames[l]} <span className="text-xs text-muted">{localeShort[l]}</span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

export function LangPills({ locale }: { locale: Locale }) {
  const href = useSwitchHref();
  return (
    <div className="flex gap-2">
      {locales.map((l) => (
        <a key={l} href={href(l)} hrefLang={l} className={clsx("flex-1 rounded-full py-2 text-center text-sm font-semibold", l === locale ? "bg-brand text-white" : "bg-white/10")}>
          {localeNames[l]}
        </a>
      ))}
    </div>
  );
}

type Sugg = { products: { id: number; slug: string; name: string; brand: string | null; price: number; image: string | null }[]; categories: { slug: string; name: string }[]; brands: { id: number; name: string }[] };

function SearchOverlay({ open, onClose, locale, t, visual }: { open: boolean; onClose: () => void; locale: Locale; t: Dict["search"]; visual?: boolean }) {
  const router = useRouter();
  const [photo, setPhoto] = useState<"idle" | "busy" | "error">("idle");
  const searchByPhoto = async (f: File | undefined) => {
    if (!f) return;
    setPhoto("busy");
    try {
      const fd = new FormData(); fd.append("file", f);
      const r = await fetch(`/api/visual-search?l=${locale}`, { method: "POST", body: fd });
      const j = r.ok ? await r.json() : null;
      if (!j?.url) { setPhoto("error"); return; }
      setPhoto("idle"); onClose(); router.push(j.url);
    } catch { setPhoto("error"); }
  };
  const [q, setQ] = useState("");
  const [data, setData] = useState<Sugg | null>(null);
  const [loading, setLoading] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { if (open) setTimeout(() => input.current?.focus(), 50); }, [open]);
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", on); return () => window.removeEventListener("keydown", on);
  }, [onClose]);
  useEffect(() => {
    if (q.trim().length < 2) { setData(null); return; }
    setLoading(true);
    const ctrl = new AbortController();
    const id = setTimeout(async () => {
      try {
        const r = await fetch(`/api/suggest?l=${locale}&q=${encodeURIComponent(q.trim())}`, { signal: ctrl.signal });
        setData(await r.json());
      } catch { /* aborted */ } finally { setLoading(false); }
    }, 220);
    return () => { clearTimeout(id); ctrl.abort(); };
  }, [q, locale]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!q.trim()) return;
    onClose();
    router.push(`/${locale}/catalog?q=${encodeURIComponent(q.trim())}`);
  };
  if (!open) return null;
  const empty = data && !data.products.length && !data.categories.length && !data.brands.length;
  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm anim-fade-up" onClick={onClose}>
      <div className="mx-auto mt-0 max-w-3xl px-0 sm:mt-20 sm:px-4" onClick={(e) => e.stopPropagation()}>
        <div className="overflow-hidden bg-white shadow-lift sm:rounded-[28px]">
          <form onSubmit={submit} className="flex items-center gap-3 border-b border-line px-5">
            <Search className="size-5 text-muted" />
            <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.placeholder} className="h-16 flex-1 bg-transparent text-lg outline-none" aria-label={t.placeholder} />
            {loading && <Loader2 className="size-5 animate-spin text-muted" />}
            {visual && (
              <label className="grid size-10 cursor-pointer place-items-center rounded-full bg-sand hover:bg-brand-50" title={t.photoButton} aria-label={t.photoButton}>
                {photo === "busy" ? <Loader2 className="size-5 animate-spin text-brand" /> : <Camera className="size-5" />}
                <input type="file" accept="image/*" className="sr-only" disabled={photo === "busy"} onChange={(e) => { searchByPhoto(e.target.files?.[0]); e.target.value = ""; }} />
              </label>
            )}
            <button type="button" onClick={onClose} className="grid size-9 place-items-center rounded-full hover:bg-sand"><X className="size-5" /></button>
          </form>
          <div className="max-h-[70vh] overflow-y-auto p-3">
            {photo === "busy" && <p className="flex items-center justify-center gap-2 p-4 text-muted"><Loader2 className="size-4 animate-spin" />{t.photoSearching}</p>}
            {photo === "error" && <p className="p-4 text-center text-sm text-red-600">{t.photoError}</p>}
            {empty && <p className="p-4 text-center text-muted">{t.noResults}</p>}
            {data?.categories.length ? (
              <div className="flex flex-wrap gap-2 p-2">
                {data.categories.map((c) => (
                  <Link key={c.slug} href={`/${locale}/c/${c.slug}`} onClick={onClose} className="rounded-full bg-sand px-3 py-1.5 text-sm font-medium hover:bg-brand-50">{c.name}</Link>
                ))}
                {data.brands.map((b) => (
                  <Link key={b.id} href={`/${locale}/catalog?brand=${b.id}`} onClick={onClose} className="rounded-full border border-line px-3 py-1.5 text-sm hover:border-brand">{b.name}</Link>
                ))}
              </div>
            ) : null}
            {data?.products.map((p) => (
              <Link key={p.id} href={`/${locale}/p/${p.slug}`} onClick={onClose} className="flex items-center gap-3 rounded-2xl p-2 hover:bg-sand">
                <span className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-sand">
                  {p.image && <Image src={p.image} alt="" fill sizes="56px" className="object-contain p-1" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{p.name}</span>
                  {p.brand && <span className="text-xs text-muted">{p.brand}</span>}
                </span>
                <span className="font-semibold">{formatPrice(p.price, locale)}</span>
              </Link>
            ))}
            {data && !empty && (
              <button onClick={submit} className="mt-2 w-full rounded-2xl bg-ink py-3 text-sm font-semibold text-white">{t.showAll}</button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
