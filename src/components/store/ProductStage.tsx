"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ShoppingCart, Check, ChevronLeft, ChevronRight, Truck, Play, Zap } from "lucide-react";
import clsx from "clsx";
import { flyToCart } from "@/lib/fly-to-cart";
import { cart, buyNow } from "@/lib/client-store";
import { formatPrice, discountPercent } from "@/lib/format";
import { luminance, resolveStage, stagePhoto, textOn, WHITE } from "@/lib/color";
import { sortSizes } from "@/lib/sizes";
import type { Locale } from "@/lib/i18n/config";
import type { Dict } from "@/lib/i18n";
import type { ProductPageDTO } from "@/lib/queries";
import { arriveAtStage, cameFromShop, closeToCard, isOpening, onBack } from "@/lib/product-transition";
import { PhoneOptions } from "./PhoneOptions";
import { Flags, FavButton } from "./ProductCard";

const useIsoLayout = typeof window === "undefined" ? useEffect : useLayoutEffect;

type Props = { p: ProductPageDTO; locale: Locale; t: Dict["product"]; tCart: Dict["cart"]; backLabel: string; backHref: string; social?: React.ReactNode; fromCategory?: string | null };

export default function ProductStage({ p, locale, t, tCart, backLabel, backHref, fromCategory }: Props) {
  const colorAvailable = (colorId: number) => {
    const vs = p.variants.filter((v) => v.colorId === colorId);
    return vs.length === 0 ? p.inStock : vs.some((v) => v.inStock);
  };
  const initialColor = p.colors.find((c) => colorAvailable(c.id)) ?? p.colors[0];
  const [colorId, setColorId] = useState<number | null>(initialColor?.id ?? null);
  const [imgIdx, setImgIdx] = useState(0);
  const [size, setSize] = useState<string | null>(() => { const all = [...new Set(p.variants.map((v) => v.size).filter(Boolean))]; return all.length === 1 ? all[0]! : null; }); // the only size needs no choosing
  const [added, setAdded] = useState(false);
  const [hint, setHint] = useState(false);
  const [colorPicked, setColorPicked] = useState(false); // phones: the colour must be chosen, not just shown first
  const [asked, setAsked] = useState(false);
  const touch = useRef<{ x: number; y: number } | null>(null);

  const color = p.colors.find((c) => c.id === colorId) ?? null;
  const images = useMemo(() => {
    const own = p.images.filter((i) => i.colorId === colorId);
    const shared = p.images.filter((i) => i.colorId == null);
    const list = colorId != null ? [...own, ...shared] : p.images;
    return list.length ? list : p.images;
  }, [p.images, colorId]);
  const main = images[Math.min(imgIdx, images.length - 1)];

  const variantsForColor = p.variants.filter((v) => colorId == null || v.colorId == null || v.colorId === colorId);
  const sizes = sortSizes(p.variants.filter((v) => v.size).map((v) => v.size!));
  const hasSizes = sizes.length > 0;
  const sizeAvailable = (s: string) => variantsForColor.some((v) => v.size === s && v.inStock);
  const variant = hasSizes
    ? variantsForColor.find((v) => v.size === size) ?? null
    : variantsForColor.find((v) => colorId == null || v.colorId === colorId) ?? null;
  const available = p.inStock && (colorId == null || colorAvailable(colorId)) && (hasSizes ? (size ? sizeAvailable(size) : variantsForColor.some((v) => v.size && v.inStock)) : variant ? variant.inStock : true);

  const [from, to] = resolveStage({ colorFrom: color?.bgFrom, colorTo: color?.bgTo, preset: p.bgPreset });
  const plain = from === WHITE; // the usual white page; a coloured panel only when the owner picked one
  const photo = (url: string) => stagePhoto(url, from);
  const tone = textOn(from);
  const light = tone === "light";
  const paleOnPhone = luminance(from) > 0.32; // white text would be unreadable on a pale panel
  const pct = discountPercent(p.price, p.oldPrice);

  const nextColor = p.colors.length > 1 ? p.colors[(p.colors.findIndex((c) => c.id === colorId) + 1) % p.colors.length] : null;
  const nextColorImg = nextColor ? p.images.find((i) => i.colorId === nextColor.id) ?? null : null;

  const pickColor = (id: number) => { setColorPicked(true); setColorId(id); setImgIdx(0); if (size && !p.variants.some((v) => (v.colorId == null || v.colorId === id) && v.size === size && v.inStock)) setSize(null); };

  // phones: arrows / swipe go through this colour's photos, then on to the next colour
  const canStep = images.length > 1 || p.colors.length > 1;
  const step = (d: 1 | -1) => {
    const i = imgIdx + d;
    if (i >= 0 && i < images.length) return setImgIdx(i);
    if (p.colors.length < 2) return setImgIdx((i + images.length) % images.length);
    pickColor(p.colors[(p.colors.findIndex((c) => c.id === colorId) + d + p.colors.length) % p.colors.length].id);
  };
  // the bar at the bottom appears only when the main buttons are scrolled away
  const buyRef = useRef<HTMLDivElement>(null);
  const [barOn, setBarOn] = useState(false);
  useEffect(() => {
    const el = buyRef.current; if (!el) return;
    const o = new IntersectionObserver(([e]) => setBarOn(!e.isIntersecting && e.boundingClientRect.top < 200), { rootMargin: "-130px 0px 0px" }); // 130px: the sticky header
    o.observe(el); return () => o.disconnect();
  }, []);

  // phones: say in red what isn't chosen yet
  const noSize = hasSizes && !size, noColor = p.colors.length > 1 && !colorPicked;
  const missing = !asked ? null : noSize && noColor ? t.pickBoth : noSize ? t.pickSize : noColor ? t.pickColor : null;
  const askTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(askTimer.current), []);
  const incomplete = () => {
    const phone = window.matchMedia("(max-width: 1023px)").matches;
    if (!noSize && !(phone && noColor)) return false;
    if (phone) {
      setAsked(true); clearTimeout(askTimer.current); askTimer.current = setTimeout(() => setAsked(false), 4500);
      if (barOn) window.scrollTo({ top: 0, behavior: "smooth" });
    } else { setHint(true); setTimeout(() => setHint(false), 2200); }
    return true;
  };
  const addToCart = async (e: React.MouseEvent<HTMLButtonElement>) => {
    if (incomplete()) return;
    if (!available) return;
    const button = e.currentTarget;
    cart.add({ productId: p.id, variantId: variant?.id ?? null, colorId, src: fromCategory ?? null });
    await flyToCart(photoRef.current, button); // into the cart in the header
    setAdded(true); setTimeout(() => setAdded(false), 1800);
  };
  const router = useRouter();
  // Buy now: only this item goes to checkout; the cart is left alone
  const buyItNow = () => {
    if (incomplete()) return;
    if (!available) return;
    buyNow.set({ productId: p.id, variantId: variant?.id ?? null, colorId, qty: 1, src: fromCategory ?? null });
    router.push(`/${locale}/checkout?now=1`);
  };

  // the card the visitor tapped grows into this panel, and shrinks back on "back" (src/lib/product-transition.ts)
  const stageRef = useRef<HTMLDivElement>(null);
  const photoRef = useRef<HTMLDivElement>(null);
  const [flewIn] = useState(() => isOpening(p.slug));
  useIsoLayout(() => {
    if (stageRef.current && photoRef.current) arriveAtStage(p.slug, stageRef.current, photoRef.current);
    return onBack((e) => { if (stageRef.current && photoRef.current) closeToCard(p.slug, stageRef.current, photoRef.current, [from, to], e); });
  }, [p.slug, from, to]);
  const goBack = () => { if (cameFromShop()) router.back(); else router.push(backHref); };

  const sizePicker = hasSizes && (
    <div>
      <p className={clsx("mb-2 text-sm font-semibold", hint && "animate-pulse")}>{hint ? t.selectVariantFirst : t.chooseSize}</p>
      <div className="flex flex-wrap gap-2 lg:justify-end">
        {sizes.map((s) => {
          const ok = sizeAvailable(s);
          return (
            <button key={s} disabled={!ok} onClick={() => setSize(s)} title={ok ? s : t.sizeUnavailable}
              className={clsx("grid h-12 min-w-12 place-items-center rounded-full px-3 text-sm font-bold transition",
                size === s ? (plain ? "bg-ink text-white scale-105" : "bg-white text-ink shadow-lg scale-105") : ok ? (plain ? "bg-sand hover:bg-line" : light ? "bg-black/25 text-white hover:bg-black/40" : "bg-black/10 hover:bg-black/20") : "cursor-not-allowed opacity-35 line-through",
              )}>{s}</button>
          );
        })}
      </div>
    </div>
  );

  const colorPicker = p.colors.length > 1 && (
    <div>
      <p className="mb-2 text-sm font-semibold">{t.color}: <span className="font-normal opacity-80">{color?.name}</span></p>
      <div className="flex flex-wrap gap-2 lg:justify-end">
        {p.colors.map((c) => (
          <button key={c.id} onClick={() => pickColor(c.id)} aria-label={c.name} title={c.name}
            className={clsx("relative size-10 rounded-full p-1 transition", c.id === colorId ? (plain ? "ring-2 ring-ink scale-110" : "ring-2 ring-white scale-110") : plain ? "ring-1 ring-ink/15 hover:scale-105" : "ring-1 ring-white/30 hover:scale-105", !colorAvailable(c.id) && "opacity-40")}>
            <span className="block size-full rounded-full shadow-inner" style={{ background: c.hex }} />
          </button>
        ))}
      </div>
    </div>
  );

  const titleBlock = (H: "h2" | "p") => (
    <>
      <Flags p={{ ...p.flags, price: p.price, oldPrice: p.oldPrice }} t={t} />
      {p.brand && <p className="mt-4 text-xs font-bold uppercase tracking-[.25em] opacity-70">{p.brand}</p>}
      <H data-ui="p-title" className="mt-2 font-display text-3xl font-extrabold leading-[1.05] text-balance break-words md:text-5xl lg:text-[clamp(1.75rem,2.9vw,2.75rem)]">{p.name}</H>
    </>
  );

  const buy = (
    <div className="flex items-center gap-2 lg:flex-wrap">
      {available && (
        <button onClick={buyItNow} data-ui="buy-now"
          className={clsx("flex h-14 min-w-0 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 text-[15px] font-extrabold transition hover:scale-[1.02] active:scale-[.98] sm:px-7 lg:flex-none lg:px-5", plain ? "bg-brand text-white shadow-lg shadow-brand/30" : "bg-white text-brand shadow-xl ring-4 ring-white/30 hover:shadow-2xl")}>
          <Zap className="size-5 fill-current max-lg:hidden" /> {t.buyNow}
        </button>
      )}
      <button onClick={addToCart} disabled={!available}
        data-ui="add-cart" aria-label={t.addToCart} className={clsx("relative flex h-14 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-[15px] font-bold transition active:scale-[.98] sm:px-5 lg:px-4",
          !available ? "cursor-not-allowed bg-black/20 text-white/70" : added ? "bg-emerald-500 text-white" : plain ? "border-2 border-ink/15 hover:border-ink/40" : "border-2 border-white/70 bg-white/10 backdrop-blur hover:bg-white/20")}>
        {added ? <><Check className="size-5" /> <span className="hidden sm:inline lg:max-xl:hidden">{t.added}</span></> : !available ? t.outOfStock : <><ShoppingCart className="size-5" /> <span className="hidden sm:inline lg:max-xl:hidden">{t.addToCart}</span></>}
      </button>
      <FavButton id={p.id} t={t} className="size-14 shrink-0 lg:size-12" />
    </div>
  );

  return (
    <section className="mx-auto max-w-[1400px] px-0 sm:px-4 md:px-6">
      <div ref={stageRef}
        data-ui="pstage" data-plain-stage={plain || undefined} className={clsx("stage relative overflow-hidden sm:rounded-[var(--radius-panel)] shadow-lift max-lg:shadow-none", !plain && "stage-noise", light ? "text-white" : "text-ink", paleOnPhone && "max-lg:text-ink")}
        style={{ ["--g-from" as string]: from, ["--g-to" as string]: to }}
      >
        <button type="button" onClick={goBack} aria-label={backLabel} title={backLabel} data-testid="pstage-back" data-pt-fade
          className="absolute left-4 top-4 z-10 hidden size-11 place-items-center rounded-full bg-black/20 text-white backdrop-blur transition hover:bg-black/35 active:scale-95 lg:grid"><ChevronLeft className="size-5" /></button>
        <div className="relative grid gap-4 px-4 pb-6 pt-4 lg:min-h-[640px] lg:grid-cols-[minmax(0,1.16fr)_minmax(0,1.2fr)_minmax(0,0.8fr)] lg:gap-4 lg:px-12 lg:pb-10 lg:pt-12">
          {/* PHONE — name on top; price, sizes, colours at the lower corner of the photo; buttons right under it */}
          <div data-pt-fade className="order-first lg:hidden">
            {/* switched on in the product's settings; the discount is shown next to the price */}
            <Flags p={{ ...p.flags, isDiscount: false, price: p.price, oldPrice: null }} t={t} className="float-right ml-3 justify-end [&>span]:px-2 [&>span]:py-0.5 [&>span]:text-[10px]" />
            {p.brand && <p className="text-[11px] font-bold uppercase tracking-[.2em] opacity-75">{p.brand}</p>}
            <h1 data-ui="p-title" className="mt-1 font-display text-lg font-extrabold leading-tight text-balance">{p.name}</h1>
          </div>
          <div data-pt-fade className="order-2 min-w-0 lg:hidden">
            <PhoneOptions p={p} t={t} dark={light && !paleOnPhone} missing={missing} colorPicked={colorPicked} sizes={sizes} size={size} sizeOk={sizeAvailable} onSize={setSize} colorId={colorId} colorOk={colorAvailable} onColor={pickColor}
              price={<>
                <p data-ui="p-price" className="font-display text-xl font-bold leading-none">{formatPrice(p.price, locale)}</p>
                {p.oldPrice && p.oldPrice > p.price && <p className="mt-1.5 text-sm font-medium opacity-70"><span className="line-through">{formatPrice(p.oldPrice, locale)}</span> −{pct}%</p>}
              </>} />
            <div ref={buyRef} className="mt-3">{buy}</div>
            {p.isOversized && <p className="mt-3 flex items-start gap-2 text-sm opacity-85"><Truck className="mt-0.5 size-4 shrink-0" />{t.oversizedNote}</p>}
          </div>

          {/* LEFT — info */}
          <div data-pt-fade className="order-3 hidden flex-col lg:order-1 lg:flex lg:pt-6">
            <div className="hidden lg:block">{titleBlock("p")}</div>
            {p.description && <p className="line-clamp-5 max-w-md max-lg:hidden text-[15px] leading-relaxed opacity-85 lg:mt-5">{p.description}</p>}
            <div className="mt-6 hidden lg:block">{buy}</div>
            <div className="mt-auto hidden items-center gap-2 pt-8 text-sm lg:flex">
              {!available && <><span className="size-2.5 rounded-full bg-zinc-400" />{t.outOfStock}</>}
              {p.sku && <span className={clsx("opacity-60", !available && "ml-3")}>{t.sku}: {p.sku}</span>}
            </div>
          </div>

          {/* CENTER — big image */}
          <div className="relative order-1 lg:order-2">
            <div ref={photoRef} className="relative mx-auto aspect-[4/3] w-full max-w-[560px] touch-pan-y select-none lg:aspect-square"
              onTouchStart={(e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
              onTouchEnd={(e) => {
                const s = touch.current; touch.current = null;
                if (!s || !canStep) return;
                const dx = e.changedTouches[0].clientX - s.x, dy = e.changedTouches[0].clientY - s.y;
                if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) step(dx < 0 ? 1 : -1);
              }}>
              {main ? (
                <Image key={`${colorId}-${main.id}`} src={photo(main.url)} alt={`${p.name}${color ? " — " + color.name : ""}`} fill priority
                  sizes="(max-width:1024px) 100vw, 45vw" className={clsx("object-contain", !(flewIn && imgIdx === 0 && colorId === (initialColor?.id ?? null)) && "anim-swap", !plain && "drop-shadow-[0_40px_40px_rgb(0_0_0/0.35)]")} />
              ) : (
                <div className="grid size-full place-items-center"><Image src="/brand/mark-white.png" alt="" width={120} height={145} className="opacity-30" /></div>
              )}
              {!plain && <div className="pointer-events-none absolute inset-x-[18%] bottom-[2%] h-6 rounded-[50%] bg-black/30 blur-xl" />}
              {canStep && ([-1, 1] as const).map((d) => (
                <button key={d} type="button" data-pt-fade onClick={() => step(d)} aria-label={d < 0 ? "←" : "→"} className={clsx("absolute top-1/2 grid h-16 w-11 -translate-y-1/2 place-items-center active:scale-90 lg:hidden", d < 0 ? "-left-3" : "-right-3")}>
                  {d < 0 ? <ChevronLeft className="size-7" /> : <ChevronRight className="size-7" />}
                </button>
              ))}
              {images.length > 1 && (
                <>
                  <button onClick={() => setImgIdx((i) => (i - 1 + images.length) % images.length)} className="absolute left-0 top-1/2 hidden size-10 lg:grid -translate-y-1/2 place-items-center rounded-full bg-black/20 text-white backdrop-blur hover:bg-black/35" aria-label="prev"><ChevronLeft className="size-5" /></button>
                  <button onClick={() => setImgIdx((i) => (i + 1) % images.length)} className="absolute right-0 top-1/2 hidden size-10 lg:grid -translate-y-1/2 place-items-center rounded-full bg-black/20 text-white backdrop-blur hover:bg-black/35" aria-label="next"><ChevronRight className="size-5" /></button>
                </>
              )}
            </div>
            {images.length > 1 && (
              <div className="mt-2 flex justify-center gap-1.5 lg:hidden" aria-hidden>
                {images.map((im, i) => <span key={im.id} className={clsx("h-1.5 rounded-full bg-current transition-all", i === imgIdx ? "w-6 opacity-100" : "w-1.5 opacity-40")} />)}
              </div>
            )}
            {images.length > 1 && (
              <div data-pt-fade className="no-scrollbar mt-3 hidden justify-center gap-2 overflow-x-auto p-1 lg:flex">
                {images.map((im, i) => (
                  <button key={im.id} onClick={() => setImgIdx(i)} aria-label={`${p.name} — ${i + 1} / ${images.length}`} aria-current={i === imgIdx} className={clsx("relative size-14 shrink-0 overflow-hidden rounded-2xl transition md:size-16", plain ? "ring-1 ring-line" : "bg-white/15 backdrop-blur", i === imgIdx ? (plain ? "!ring-2 !ring-ink" : "ring-2 ring-white") : "opacity-70 hover:opacity-100")}>
                    <Image src={photo(im.url)} alt="" fill sizes="64px" className="object-contain p-1.5" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* RIGHT — price & variants */}
          <div data-pt-fade className="hidden flex-col gap-6 lg:order-3 lg:flex lg:items-end lg:pt-6 lg:text-right">
            <div>
              <p data-ui="p-price" className="whitespace-nowrap font-display text-4xl font-extrabold md:text-5xl lg:text-[clamp(1.75rem,2.9vw,2.75rem)]">{formatPrice(p.price, locale)}</p>
              {p.oldPrice && p.oldPrice > p.price && (
                <p className="mt-1 flex items-center gap-2 font-display text-2xl font-bold opacity-70 lg:justify-end">
                  <span className="line-through decoration-2">{formatPrice(p.oldPrice, locale)}</span>
                  <span className={clsx("rounded-full px-2 py-0.5 text-sm", plain ? "bg-brand-50 text-brand" : "bg-white text-brand")}>−{pct}%</span>
                </p>
              )}
            </div>
            {sizePicker}
            {colorPicker}
            {p.isOversized && <p className="flex max-w-xs items-start gap-2 text-sm opacity-85"><Truck className="mt-0.5 size-4 shrink-0" />{t.oversizedNote}</p>}

            {/* next color preview — like the reference */}
            {nextColor && (
              <button onClick={() => pickColor(nextColor.id)} className="group mt-auto hidden items-center gap-3 self-end lg:flex" aria-label={`${t.nextColor}: ${nextColor.name}`}>
                <span className="text-right text-xs font-semibold uppercase tracking-widest opacity-70 group-hover:opacity-100">{t.nextColor}<br /><span className="normal-case tracking-normal">{nextColor.name}</span></span>
                <span className="relative size-28 transition duration-500 group-hover:scale-110 group-hover:-rotate-3">
                  {nextColorImg ? <Image src={photo(nextColorImg.url)} alt="" fill sizes="112px" className={clsx("object-contain", !plain && "drop-shadow-xl")} /> : <span className="block size-16 rounded-full" style={{ background: nextColor.hex }} />}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
      {/* mobile sticky buy bar */}
      <div data-testid="buy-bar" inert={!barOn} className={clsx("fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 p-3 pb-[calc(.75rem+env(safe-area-inset-bottom))] backdrop-blur transition-transform duration-300 lg:hidden", !barOn && "translate-y-[110%]")}>
        <div className="flex items-center gap-3">
          <div className="min-w-0">
            <p data-ui="p-price" className="font-display text-lg font-extrabold leading-none">{formatPrice(p.price, locale)}</p>
            <p className="truncate text-xs text-muted">{[color?.name, size && `${t.size} ${size}`].filter(Boolean).join(" · ") || p.name}</p>
          </div>
          <button onClick={addToCart} disabled={!available} aria-label={t.addToCart} className={clsx("ml-auto grid size-12 shrink-0 place-items-center rounded-full border-2", !available ? "border-zinc-200 bg-zinc-100 text-muted" : added ? "border-emerald-500 bg-emerald-500 text-white" : "border-ink/15 text-ink")}>
            {added ? <Check className="size-5" /> : <ShoppingCart className="size-5" />}
          </button>
          {available ? (
            <button onClick={buyItNow} className="flex h-12 items-center whitespace-nowrap rounded-full bg-brand px-5 text-sm font-extrabold text-white shadow-lg shadow-brand/30">{t.buyNow}</button>
          ) : <span className="rounded-full bg-zinc-200 px-4 py-3 text-sm font-bold text-muted">{t.outOfStock}</span>}
          {added && <Link href={`/${locale}/cart`} className="hidden text-sm font-semibold text-brand sm:inline">{tCart.title}</Link>}
        </div>
      </div>
    </section>
  );
}

export function VideoBlock({ url }: { url: string }) {
  const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)([\w-]{11})/);
  if (yt) return <iframe className="aspect-video w-full rounded-3xl" src={`https://www.youtube-nocookie.com/embed/${yt[1]}`} allowFullScreen loading="lazy" title="video" />;
  return <video src={url} controls playsInline preload="metadata" className="aspect-video w-full rounded-3xl bg-black" />;
}
export { Play };
