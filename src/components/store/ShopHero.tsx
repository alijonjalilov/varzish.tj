"use client";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import type { Locale } from "@/lib/i18n/config";
import type { Banner } from "./HeroSlider";

/** «Витрина» hero: a compact photo card (not full-screen) — headline, one main button, dots. */
export default function ShopHero({ banners, locale, cta, allLabel }: { banners: Banner[]; locale: Locale; cta: string; allLabel: string }) {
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
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => go(1), 7000);
    return () => clearInterval(id);
  }, [n, paused, go]);
  if (!n) return null;
  const b = banners[i];
  const img = b.imageUrl ?? b.product?.image ?? null;
  const photo = !!(b.isPhoto && b.imageUrl);
  const link = b.link ? (b.link.startsWith("/") && !b.link.startsWith(`/${locale}`) ? `/${locale}${b.link}` : b.link) : b.product ? `/${locale}/p/${b.product.slug}` : `/${locale}/catalog`;
  // last word(s) of the headline in the brand colour, like the mock-up ("…с тебя")
  const words = b.title.trim().split(/\s+/);
  const tail = words.length >= 4 ? 2 : words.length >= 2 ? 1 : 0;
  const head = words.slice(0, words.length - tail).join(" ");
  const accent = words.slice(words.length - tail).join(" ");

  return (
    <section className="mx-auto max-w-[1400px] px-4 md:px-6" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; setPaused(true); }}
      onTouchEnd={(e) => { const s = touch.current; touch.current = null; setPaused(false); if (s == null) return; const dx = e.changedTouches[0].clientX - s; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1); }}>
      <div data-ui="shop-hero" className="relative h-[400px] overflow-hidden rounded-[24px] bg-ink text-white md:h-[440px] md:rounded-[28px]"
        style={photo ? undefined : { background: `linear-gradient(120deg, ${b.bgFrom}, ${b.bgTo})` }}>
        {photo ? (
          <>
            <Image key={`p${b.id}`} src={b.imageUrl!} alt={b.title} fill priority sizes="(max-width:1400px) 100vw, 1400px" className="anim-swap object-cover object-[55%_30%] md:object-[60%_45%]" />
            {/* computers: the words stand on the right, so the rider on the left is in full view */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/0 md:bg-gradient-to-r md:from-black/90 md:via-black/60 md:to-black/0 lg:bg-gradient-to-l lg:from-black/85 lg:via-black/55 lg:to-black/10" />
          </>
        ) : img ? (
          <div className="absolute inset-y-6 right-4 w-[55%] md:inset-y-8 md:right-12 md:w-[42%]">
            <Image key={`i${b.id}`} src={img} alt={b.product?.name ?? b.title} fill priority sizes="(max-width:768px) 55vw, 40vw" className="anim-swap object-contain object-right drop-shadow-[0_30px_30px_rgb(0_0_0/0.35)] max-md:object-top" />
          </div>
        ) : null}
        <div className={clsx("relative flex h-full flex-col justify-end gap-4 p-6 pb-16 md:justify-center md:gap-5 md:px-14 md:pb-24", photo ? "max-lg:max-w-[640px]" : "max-w-[640px]")}>
          <div className={clsx("flex flex-col gap-4 md:gap-5", photo && "lg:absolute lg:right-8 lg:top-14 lg:w-[390px] xl:right-16 xl:top-12 xl:w-[500px] 2xl:w-[520px]")}>
          <h1 key={`t${b.id}`} className={clsx("anim-fade-up font-display text-[2rem] font-black uppercase italic leading-[0.98] tracking-tight text-balance md:text-[3.6rem]", photo && "lg:text-[2.9rem] xl:text-[3.6rem]")}>
            {head}{tail > 0 && <> <span className="text-[#FF5A2A]">{accent}</span></>}
          </h1>
          {b.subtitle && <p key={`s${b.id}`} className={clsx("anim-fade-up max-w-md text-[15px] leading-relaxed text-white/85 md:text-base", photo && "lg:font-display lg:text-[18px] lg:font-bold lg:italic lg:leading-snug lg:text-white/90 xl:text-[21px]")}>{b.subtitle}</p>}
          </div>
          <div className={clsx("flex flex-wrap gap-3", photo && "lg:absolute lg:bottom-[120px] lg:left-14")}>
            <Link data-ui="hero-cta" href={link} className="inline-flex h-12 items-center rounded-full bg-brand px-6 font-display text-sm font-bold text-white transition hover:bg-brand-600">{b.buttonText || cta} →</Link>
            <Link href={`/${locale}/catalog`} className="hidden h-12 items-center rounded-full border-[1.5px] border-white/55 px-6 font-display text-sm font-semibold text-white transition hover:bg-white/10 sm:inline-flex">{allLabel}</Link>
          </div>
        </div>
        {n > 1 && (
          <div className="absolute right-5 top-5 flex gap-1.5 max-lg:hidden md:right-7 md:top-7">
            {banners.map((x, k) => (
              <button key={x.id} onClick={() => setI(k)} aria-label={`${k + 1}`} aria-current={k === i}
                className="grid h-6 place-items-center"><span className={clsx("block h-1 rounded-full bg-white transition-all", k === i ? "w-7" : "w-2.5 opacity-45")} /></button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
