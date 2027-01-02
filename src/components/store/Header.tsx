"use client";
import { SearchWords } from "./SearchWords";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Search, Heart, ShoppingCart, Menu, X, ChevronDown, Globe, ArrowRight, Loader2, LayoutGrid, Camera, KeyRound, Lock, LockOpen, UserRound, Flame, Percent } from "lucide-react";
import clsx from "clsx";
import { useCart, useFavorites, favorites, cart } from "@/lib/client-store";
import { existingProductIds } from "@/app/actions/store";
import { SportIcon } from "@/components/icons";
import Logo from "@/components/Logo";
import { LogoMark } from "./LogoMark";
import type { Locale } from "@/lib/i18n/config";
import { locales, localeNames, localeShort } from "@/lib/i18n/config";
import type { Dict } from "@/lib/i18n";
import { shortName } from "@/lib/short-name";
import { formatPrice } from "@/lib/format";

type Cat = { slug: string; name: string; icon: string; color: string };
type Props = { locale: Locale; t: Pick<Dict, "nav" | "search">; categories: Cat[]; visual?: boolean; /** for the owner only: is the shop open to customers */ lock?: "open" | "closed" };

export default function Header({ locale, t, categories, visual, lock }: Props) {
  const [scrolled, setScrolled] = useState(false);
  const [away, setAway] = useState(false);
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
    let last = window.scrollY;
    const on = () => {
      const y = window.scrollY; setScrolled(y > 8);
      // phones: the bar slides away while reading down and is back at the slightest scroll up
      if (Math.abs(y - last) < 6) return;
      setAway(y > last && y > 90 && y + window.innerHeight < document.documentElement.scrollHeight - 4); last = y;
    };
    const back = () => { setAway(false); last = window.scrollY; };
    window.addEventListener("vz:show-header", back);
    on(); window.addEventListener("scroll", on, { passive: true });
    return () => { window.removeEventListener("scroll", on); window.removeEventListener("vz:show-header", back); };
  }, []);
  useEffect(() => { setAway(false); setMega(false); setDrawer(false); setSearchOpen(false); }, [pathname]);
  useEffect(() => { const open = () => setSearchOpen(true); window.addEventListener("vz:open-search", open); return () => window.removeEventListener("vz:open-search", open); }, []);
  useEffect(() => {
    document.body.style.overflow = drawer || searchOpen ? "hidden" : "";
  }, [drawer, searchOpen]);

  const nav = [
    { href: `/${locale}/catalog?flag=bestseller`, label: t.nav.bestsellers },
    { href: `/${locale}/catalog?flag=new`, label: t.nav.newArrivals },
    { href: `/${locale}/catalog?flag=sale`, label: t.nav.sale },
  ];

  return (
    <>
      <header data-away={away || undefined} className={clsx("sticky top-0 z-40 transition-all duration-300 focus-within:top-0", away && "max-lg:-top-20", scrolled ? "bg-sand/80 backdrop-blur-xl shadow-[0_1px_0_rgb(0_0_0/0.05)]" : "bg-sand")}>
        <div className="mx-auto flex h-16 max-w-[1400px] items-center gap-3 px-4 md:h-20 md:px-6">
          <button onClick={() => setDrawer(true)} className="order-last -mr-2 grid size-11 place-items-center rounded-full hover:bg-black/5 lg:hidden" aria-label={t.nav.menu}>
            <Menu className="size-[22px]" />
          </button>
          <Link href={`/${locale}`} className="flex shrink-0 items-center" aria-label="VARZISH.TJ">
            <span data-ui="logo-hdr" className="hidden sm:block"><Logo locale={locale} size={38} priority /></span>
            <span data-ui="logo-hdr-white" className="hidden"><Logo locale={locale} white size={38} /></span>
            <LogoMark />
          </Link>

          {/* desktop pill nav (from the reference) */}
          <nav data-ui="nav" className="mx-auto hidden h-10 min-w-0 items-center whitespace-nowrap rounded-full bg-graphite p-1 text-[12.5px] font-semibold uppercase tracking-wide text-white/80 lg:flex">
            <button data-ui="nav-cat" onClick={() => setMega((v) => !v)} className={clsx("flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3.5 transition", mega ? "bg-white text-ink" : "bg-brand text-white hover:bg-brand-600")}>
              <LayoutGrid className="size-4" /> {t.nav.catalog}
              <ChevronDown className={clsx("size-4 transition", mega && "rotate-180")} />
            </button>
            {nav.map((n, i) => (
              <span key={n.href} className="flex items-center">
                {i > 0 && <span aria-hidden data-ui="nav-dot" className="text-white/35">·</span>}
                <Link href={n.href} className="rounded-full px-2 py-1.5 transition hover:bg-white/10 hover:text-white xl:px-3.5">{n.label}</Link>
              </span>
            ))}
          </nav>

          <div data-ui="hdr-right" className="ml-auto flex items-center gap-1 lg:ml-0">
            {/* wide search field: grows in place when clicked (no window in the middle) */}
            <InlineSearch locale={locale} t={t.search} visual={visual} />
            <button onClick={() => setSearchOpen(true)} data-ui="hdr-search" className="grid size-10 place-items-center rounded-full hover:bg-black/5 sm:hidden" aria-label={t.search.button}>
              <Search className="size-5" />
            </button>
            <Link href={`/${locale}/favorites`} data-ui="hdr-fav" data-tip={t.nav.favorites} className="relative grid size-10 place-items-center rounded-full hover:bg-black/5" aria-label={t.nav.favorites}>
              <Heart className="size-5" />
              {favs.length > 0 && <Badge n={favs.length} />}
            </Link>
            <Link href={`/${locale}/cart`} data-ui="cart-btn" data-tip={t.nav.cart} data-m="hdr-cart" className="relative grid size-10 place-items-center rounded-full hover:bg-black/5" aria-label={t.nav.cart}>
              <ShoppingCart className="size-5" />
              {cartCount > 0 && <Badge n={cartCount} />}
            </Link>
            <Link href={`/${locale}/account`} data-ui="hdr-account" data-tip={t.nav.account} className="hidden size-10 place-items-center rounded-full hover:bg-black/5 lg:grid" aria-label={t.nav.account}><UserRound className="size-5" /></Link>
            {lock && <a href="/admin?lock=1" data-testid="shop-lock" title={lock === "open" ? "Сайт открыт" : "Сайт закрыт для покупателей"} aria-label={lock === "open" ? "Сайт открыт" : "Сайт закрыт для покупателей"} className={clsx("mx-1 grid size-8 shrink-0 place-items-center rounded-full text-white", lock === "open" ? "bg-emerald-600" : "bg-red-600")}>{lock === "open" ? <LockOpen className="size-4" /> : <Lock className="size-4" />}</a>}
            <LangSwitch locale={locale} label={t.nav.language} className="hidden sm:block" />
            {/* staff sign-in: last, apart from the rest, faded — it isn't for customers */}
            <a href="/admin" data-tip={t.nav.staffSignIn} aria-label={t.nav.staffSignIn} className="ml-2 hidden size-9 place-items-center rounded-full text-ink/25 transition hover:text-ink/60 sm:grid">
              <KeyRound className="size-[18px]" />
            </a>
          </div>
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
        <aside data-ui="drawer" className={clsx("absolute inset-y-0 right-0 flex w-[88%] max-w-sm flex-col bg-graphite text-white transition-transform duration-500 ease-[var(--ease-out-expo)]", drawer ? "translate-x-0" : "translate-x-full")}>
          <div className="flex items-center justify-between p-4">
            <span data-ui="logo-on-dark"><Logo locale={locale} white size={32} /></span><span data-ui="logo-on-light" className="hidden"><Logo locale={locale} size={32} /></span>
            <button onClick={() => setDrawer(false)} className="grid size-10 place-items-center rounded-full bg-white/10" aria-label={t.nav.close}><X className="size-5" /></button>
          </div>
          <div className="flex-1 overflow-y-auto px-4 pb-6">
            <div className="grid grid-cols-3 gap-2 pt-1">
              {nav.map((n, i) => (
                <Link key={n.href} href={n.href} className="flex flex-col items-center gap-2 rounded-2xl py-1.5 text-center text-xs font-semibold">
                  <span className={clsx("grid size-14 place-items-center rounded-full", i === 2 ? "bg-brand text-white" : "bg-white/10")}>
                    {i === 0 ? <Flame className="size-6" /> : i === 1 ? <span aria-hidden className="text-[13px] font-extrabold tracking-wide">NEW</span> : <Percent className="size-6" />}
                  </span>{n.label}
                </Link>
              ))}
            </div>
            <p className="mb-3 mt-6 text-xs font-semibold uppercase tracking-widest text-white/50">{t.nav.categories}</p>
            <div data-testid="drawer-cats" className="grid grid-cols-4 gap-x-1 gap-y-3">
              {categories.map((c) => (
                <Link key={c.slug} href={`/${locale}/c/${c.slug}`} aria-label={c.name} className="flex min-w-0 flex-col items-center gap-1.5 rounded-2xl py-1 active:bg-white/10">
                  <span data-ui="cat-chip" className="grid size-12 place-items-center rounded-2xl" style={{ background: c.color }}><SportIcon name={c.icon} className="size-[22px]" /></span>
                  <span className="line-clamp-2 w-full break-words text-center text-[11px] leading-[1.2] hyphens-auto">{shortName(c.name)}</span>
                </Link>
              ))}
            </div>
          </div>
          <div className="border-t border-white/10 p-4">
            <a href="/admin" aria-label={t.nav.staffSignIn} className="grid size-11 place-items-center rounded-full bg-white/10"><KeyRound className="size-5" /></a>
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

/** Globe button with the list of languages; `up`: the dark one at the bottom of the page, opens upwards */
export function LangSwitch({ locale, label, className, up }: { locale: Locale; label: string; className?: string; up?: boolean }) {
  const [open, setOpen] = useState(false);
  const href = useSwitchHref();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const on = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("click", on); return () => document.removeEventListener("click", on);
  }, []);
  return (
    <div ref={ref} className={clsx("relative", className)}>
      <button onClick={() => setOpen((v) => !v)} data-tip={open || up ? undefined : label} className={clsx("grid place-items-center rounded-full", up ? "size-12 bg-white/10" : "size-10 hover:bg-black/5")} aria-label={label} aria-expanded={open}>
        <Globe className="size-5" />
      </button>
      {open && (
        <div className={clsx("absolute w-40 overflow-hidden rounded-2xl bg-white p-1 text-ink shadow-lift anim-fade-up", up ? "bottom-14 left-0 z-10" : "right-0 top-12")}>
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

function useSuggest(q: string, locale: Locale) {
  const [data, setData] = useState<Sugg | null>(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!q.trim()) { setData(null); setLoading(false); return; }
    setLoading(true);
    const ctrl = new AbortController();
    const id = setTimeout(async () => {
      try {
        const r = await fetch(`/api/suggest?l=${locale}&q=${encodeURIComponent(q.trim())}`, { signal: ctrl.signal });
        setData(await r.json());
      } catch { /* aborted */ } finally { setLoading(false); }
    }, 120);
    return () => { clearTimeout(id); ctrl.abort(); };
  }, [q, locale]);
  return { data, loading };
}

function InlineSearch({ locale, t, visual }: { locale: Locale; t: Dict["search"]; visual?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const [q, setQ] = useState("");
  const [focus, setFocus] = useState(false);
  const [photo, setPhoto] = useState<"idle" | "busy" | "error">("idle");
  const ref = useRef<HTMLDivElement>(null);
  const { data, loading } = useSuggest(q, locale);
  useEffect(() => { setFocus(false); }, [pathname]);
  useEffect(() => {
    const on = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setFocus(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setFocus(false); (document.activeElement as HTMLElement)?.blur(); } };
    document.addEventListener("mousedown", on); window.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", on); window.removeEventListener("keydown", key); };
  }, []);
  const go = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!q.trim()) return;
    setFocus(false);
    router.push(`/${locale}/catalog?q=${encodeURIComponent(q.trim())}`);
  };
  const searchByPhoto = async (f: File | undefined) => {
    if (!f) return;
    setPhoto("busy");
    try {
      const fd = new FormData(); fd.append("file", f);
      const r = await fetch(`/api/visual-search?l=${locale}`, { method: "POST", body: fd });
      const j = r.ok ? await r.json() : null;
      if (!j?.url) { setPhoto("error"); return; }
      setPhoto("idle"); setFocus(false); router.push(j.url);
    } catch { setPhoto("error"); }
  };
  const empty = data && !data.products.length && !data.categories.length && !data.brands.length;
  const showList = focus && (data || photo !== "idle");
  return (
    <div ref={ref} data-ui="inline-search" className="relative mr-1 hidden sm:block">
      <form onSubmit={go} className={clsx("flex h-10 items-center gap-2 rounded-full border bg-white pl-3.5 pr-1.5 transition-all duration-300", focus ? "w-[230px] border-ink/40 lg:w-[150px] xl:w-[340px]" : "w-[170px] border-line hover:border-ink/30 lg:w-[128px] xl:w-[210px]")}>
        <Search className="size-4 shrink-0 text-muted" />
        <span className="relative flex h-full min-w-0 flex-1 items-center overflow-hidden text-sm">
          {!q && !focus && <SearchWords text={t.live} />}
          <input value={q} onChange={(e) => setQ(e.target.value)} onFocus={() => setFocus(true)} aria-label={t.placeholder} className="relative w-full bg-transparent outline-none" />
        </span>
        {loading && <Loader2 className="size-4 shrink-0 animate-spin text-muted" />}
        {visual && focus && (
          <label className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-sand" title={t.photoButton} aria-label={t.photoButton}>
            {photo === "busy" ? <Loader2 className="size-4 animate-spin text-brand" /> : <Camera className="size-4" />}
            <input type="file" accept="image/*" className="sr-only" disabled={photo === "busy"} onChange={(e) => { searchByPhoto(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
        )}
        {q && focus && <button type="button" onClick={() => setQ("")} className="grid size-7 shrink-0 place-items-center rounded-full hover:bg-sand" aria-label="×"><X className="size-4" /></button>}
        <button type="submit" data-ui="search-go" className="hidden" aria-label={t.button}><Search className="size-5" /></button>
      </form>
      {showList && (
        <div className="absolute right-0 top-12 z-50 w-[360px] overflow-hidden rounded-3xl bg-white p-2 shadow-lift anim-fade-up">
          <div className="max-h-[60vh] overflow-y-auto">
            {photo === "busy" && <p className="flex items-center justify-center gap-2 p-4 text-sm text-muted"><Loader2 className="size-4 animate-spin" />{t.photoSearching}</p>}
            {photo === "error" && <p className="p-4 text-center text-sm text-red-600">{t.photoError}</p>}
            {empty && <p className="p-4 text-center text-sm text-muted">{t.noResults}</p>}
            {data && (data.categories.length > 0 || data.brands.length > 0) && (
              <div className="flex flex-wrap gap-1.5 p-2">
                {data.categories.map((c) => <Link key={c.slug} href={`/${locale}/c/${c.slug}`} className="rounded-full bg-sand px-3 py-1 text-sm font-medium hover:bg-brand-50">{c.name}</Link>)}
                {data.brands.map((b) => <Link key={b.id} href={`/${locale}/catalog?brand=${b.id}`} className="rounded-full border border-line px-3 py-1 text-sm hover:border-brand">{b.name}</Link>)}
              </div>
            )}
            {data?.products.map((p) => (
              <Link key={p.id} href={`/${locale}/p/${p.slug}`} className="flex items-center gap-3 rounded-2xl p-2 hover:bg-sand">
                <span className="relative size-11 shrink-0 overflow-hidden rounded-xl bg-sand">{p.image && <Image src={p.image} alt="" fill sizes="44px" className="object-contain p-1" />}</span>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{p.name}</span>{p.brand && <span className="text-xs text-muted">{p.brand}</span>}</span>
                <span className="text-sm font-semibold">{formatPrice(p.price, locale)}</span>
              </Link>
            ))}
            {data && !empty && <button onClick={() => go()} className="mt-1 w-full rounded-2xl bg-ink py-2.5 text-sm font-semibold text-white">{t.showAll}</button>}
          </div>
        </div>
      )}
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
    if (!q.trim()) { setData(null); setLoading(false); return; }
    setLoading(true);
    const ctrl = new AbortController();
    const id = setTimeout(async () => {
      try {
        const r = await fetch(`/api/suggest?l=${locale}&q=${encodeURIComponent(q.trim())}`, { signal: ctrl.signal });
        setData(await r.json());
      } catch { /* aborted */ } finally { setLoading(false); }
    }, 120);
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
            <span className="relative min-w-0 flex-1 overflow-hidden text-lg"><input ref={input} value={q} onChange={(e) => setQ(e.target.value)} className="relative h-16 w-full bg-transparent outline-none" aria-label={t.placeholder} /></span>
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
