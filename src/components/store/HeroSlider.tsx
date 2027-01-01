"use client";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import clsx from "clsx";
import { formatPrice } from "@/lib/format";
import { textOn } from "@/lib/color";
import type { Locale } from "@/lib/i18n/config";
import type { ProductCardDTO } from "@/lib/queries";

export type Banner = { id: number; imageUrl: string | null; isPhoto?: boolean; link: string | null; bgFrom: string; bgTo: string; title: string; subtitle: string; buttonText: string; product: ProductCardDTO | null };

export default function HeroSlider({ banners, locale, cta, socials, tagline }: { banners: Banner[]; locale: Locale; cta: string; socials?: React.ReactNode; tagline?: string }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const touch = useRef<number | null>(null);
  // phones show only the first banner
  const [solo, setSolo] = useState(false);
  useEffect(() => { const m = window.matchMedia("(max-width: 1023px)"); const on = () => { setSolo(m.matches); if (m.matches) setI(0); }; on(); m.addEventListener("change", on); return () => m.removeEventListener("change", on); }, []);
  const n = solo ? Math.min(1, banners.length) : banners.length;
  const go = useCallback((d: number) => setI((x) => (x + d + n) % n), [n]);
  useEffect(() => {
    if (n < 2 || paused) return;
    const id = setInterval(() => go(1), 7000);
    return () => clearInterval(id);
  }, [n, paused, go]);
  if (!n) return null;
  const b = banners[i];
  const next = n > 1 ? banners[(i + 1) % n] : null;
  const img = b.imageUrl ?? b.product?.image ?? null;
  const photo = !!(b.isPhoto && b.imageUrl);
  const light = photo || textOn(b.bgFrom) === "light";
  const link = b.link ? (b.link.startsWith("/") && !b.link.startsWith(`/${locale}`) ? `/${locale}${b.link}` : b.link) : b.product ? `/${locale}/p/${b.product.slug}` : `/${locale}/catalog`;

  return (
    <section className="mx-auto max-w-[1400px] touch-pan-y px-0 sm:px-4 md:px-6" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; setPaused(true); }}
      onTouchEnd={(e) => { const s = touch.current; touch.current = null; setPaused(false); if (s == null) return; const dx = e.changedTouches[0].clientX - s; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1); }}>
      <div data-ui="hero" className={clsx("stage stage-noise relative overflow-hidden shadow-lift sm:rounded-[var(--radius-panel)]", light ? "text-white" : "text-ink")}
        style={{ ["--g-from" as string]: b.bgFrom, ["--g-to" as string]: b.bgTo }}>
        {photo && (
          <>
            <Image key={`p${b.id}`} src={b.imageUrl!} alt={b.title} fill priority sizes="(max-width:1400px) 100vw, 1400px" className="anim-swap object-cover object-[65%_40%]" />
            <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/55 to-black/0 max-lg:bg-gradient-to-t" />
          </>
        )}
        {/* oversized brand mark watermark */}
        <Image data-ui="watermark" src="/brand/mark-white.png" alt="" width={400} height={485} className="pointer-events-none absolute -right-16 -top-10 w-[420px] opacity-[0.07]" />
        <div data-ui="hero-body" className="relative grid min-h-[560px] gap-6 px-6 pb-8 pt-8 md:min-h-[600px] md:px-12 md:pt-12 lg:grid-cols-[1.05fr_1fr_0.55fr]">
          <div className="z-10 flex flex-col">
            {n > 1 && (
              <div data-ui="hero-arrows" className="mb-6 flex gap-2">
                <button onClick={() => go(-1)} className="grid size-9 place-items-center rounded-full bg-black/25 backdrop-blur hover:bg-black/40" aria-label="prev"><ChevronLeft className="size-4" /></button>
                <button onClick={() => go(1)} className="grid size-9 place-items-center rounded-full bg-black/25 backdrop-blur hover:bg-black/40" aria-label="next"><ChevronRight className="size-4" /></button>
              </div>
            )}
            <h1 key={`t${b.id}`} className="anim-fade-up font-display text-[2.6rem] font-extrabold leading-[1.02] text-balance md:text-6xl xl:text-7xl">{b.title}</h1>
            {b.subtitle && <p key={`s${b.id}`} className="anim-fade-up mt-5 max-w-md text-[15px] leading-relaxed opacity-90 [animation-delay:.08s] md:text-base">{b.subtitle}</p>}
            <Link data-ui="hero-cta" href={link} className="group mt-8 inline-flex w-fit items-center gap-2 rounded-full bg-white px-6 py-3.5 text-sm font-bold text-ink shadow-xl transition hover:gap-3">
              {b.buttonText || cta} <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
            </Link>
            <div className="mt-auto hidden pt-10 lg:block">{socials}</div>
          </div>

          <div data-ui="hero-art" className="relative flex items-center justify-center">
            {photo ? null : img ? (
              <div className="anim-float relative aspect-square w-full max-w-[480px]">
                <Image key={`i${b.id}`} src={img} alt={b.product?.name ?? b.title} fill priority sizes="(max-width:1024px) 90vw, 40vw" className="anim-swap object-contain drop-shadow-[0_40px_40px_rgb(0_0_0/0.35)]" />
              </div>
            ) : (
              <Image key={`m${b.id}`} src="/brand/mark-white.png" alt="" width={400} height={485} className="anim-swap w-[55%] max-w-[300px] opacity-95 drop-shadow-[0_30px_30px_rgb(0_0_0/0.25)]" />
            )}
            {tagline && <p className="absolute bottom-0 hidden text-center font-display text-lg font-semibold leading-tight opacity-90 lg:block">{tagline}</p>}
          </div>

          <div data-ui="hero-side" className="z-10 flex flex-row items-end justify-between gap-4 lg:flex-col lg:items-end">
            {b.product && (
              <Link href={`/${locale}/p/${b.product.slug}`} className="text-left lg:pt-14 lg:text-right">
                <p className="text-xs font-semibold uppercase tracking-widest opacity-70">{b.product.name}</p>
                <p className="mt-1 font-display text-4xl font-extrabold">{formatPrice(b.product.price, locale)}</p>
                {b.product.oldPrice && b.product.oldPrice > b.product.price && <p className="font-display text-2xl font-bold opacity-70 line-through">{formatPrice(b.product.oldPrice, locale)}</p>}
              </Link>
            )}
            {next && (
              <button onClick={() => go(1)} className="group ml-auto mt-auto flex items-center gap-3" aria-label={next.title}>
                <span className="hidden max-w-[140px] text-right text-xs font-semibold leading-tight opacity-70 group-hover:opacity-100 md:block">{next.title}</span>
                <span className="relative grid size-24 place-items-center overflow-hidden rounded-3xl transition duration-500 group-hover:scale-105" style={{ background: `linear-gradient(135deg, ${next.bgFrom}, ${next.bgTo})` }}>
                  {next.imageUrl ?? next.product?.image ? <Image src={(next.imageUrl ?? next.product?.image)!} alt="" fill sizes="96px" className="object-contain p-2" /> : <Image src="/brand/mark-white.png" alt="" width={40} height={48} />}
                </span>
              </button>
            )}
          </div>
        </div>
        {n > 1 && (
          <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-1.5">
            {banners.map((x, k) => <button key={x.id} onClick={() => setI(k)} className={clsx("h-1.5 rounded-full bg-white transition-all", k === i ? "w-8" : "w-1.5 opacity-50")} aria-label={`${k + 1}`} />)}
          </div>
        )}
      </div>
    </section>
  );
}
