"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { ArrowRight, Minus, Plus, RotateCcw, X } from "lucide-react";
import clsx from "clsx";
import { buyNow } from "@/lib/client-store";
import { formatPrice } from "@/lib/format";
import { sortSizes } from "@/lib/sizes";
import type { ReorderItem } from "@/lib/queries";
import type { Dict } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/config";

type Pick = { colorId: number | null; size: string | null; qty: number };
const has = (i: ReorderItem, c: number | null, size: string | null) => i.variants.some((v) => (v.colorId == null || c == null || v.colorId === c) && v.size === size && v.inStock);
const sizesOf = (i: ReorderItem) => sortSizes([...new Set(i.variants.map((v) => v.size).filter((x): x is string => !!x))]);
const colorOk = (i: ReorderItem, c: number) => { const vs = i.variants.filter((v) => v.colorId === c); return !vs.length || vs.some((v) => v.inStock); };
const sold = (i: ReorderItem) => i.inStock && (!sizesOf(i).length || i.variants.some((v) => v.size && v.inStock)) && (!i.colors.length || i.colors.some((c) => colorOk(i, c.id)));
/** the same colour and size as last time, if they are still there */
const start = (i: ReorderItem): Pick => {
  const colorId = i.colorId != null && colorOk(i, i.colorId) ? i.colorId : null, sizes = sizesOf(i), size = i.size ?? (sizes.length === 1 ? sizes[0] : null);
  return { colorId, size: size && has(i, colorId, size) ? size : null, qty: sold(i) ? i.qty : 0 };
};

/** At the end of a finished order: everything is filled in as last time, and the size, the colour and the number may be changed. */
export function Reorder({ items, locale, t, p, close }: { items: ReorderItem[]; locale: Locale; t: Dict["order"]; p: Dict["product"]; close: string }) {
  const [open, setOpen] = useState(false);
  if (!items.some(sold)) return null;
  return (
    <>
      <button type="button" data-testid="reorder" onClick={() => setOpen(true)} className="mt-4 flex h-14 w-full items-center justify-center gap-2.5 rounded-full bg-brand font-bold text-white shadow-lg shadow-brand/30 transition hover:bg-brand-600 active:scale-[.99]"><RotateCcw className="size-5" />{t.again}</button>
      {open && <Sheet items={items} locale={locale} t={t} p={p} closeLabel={close} close={() => setOpen(false)} />}
    </>
  );
}

function Sheet({ items, locale, t, p, closeLabel, close }: { items: ReorderItem[]; locale: Locale; t: Dict["order"]; p: Dict["product"]; closeLabel: string; close: () => void }) {
  const router = useRouter(), x = useRef<HTMLButtonElement>(null);
  const [picks, setPicks] = useState(() => items.map(start));
  const [asked, setAsked] = useState(false);
  useEffect(() => {
    x.current?.focus(); document.body.style.overflow = "hidden";
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", esc); return () => { document.removeEventListener("keydown", esc); document.body.style.overflow = ""; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const put = (n: number, v: Partial<Pick>) => setPicks((a) => a.map((k, i) => (i === n ? { ...k, ...v } : k)));
  const lacks = (i: ReorderItem, k: Pick) => { const s = sizesOf(i).length > 0 && !k.size, c = i.colors.length > 1 && k.colorId == null; return k.qty < 1 ? null : s && c ? p.pickBoth : s ? p.pickSize : c ? p.pickColor : null; };
  const total = items.reduce((a, i, n) => a + i.price * picks[n].qty, 0);
  const go = () => {
    const bad = items.findIndex((i, n) => lacks(i, picks[n]));
    if (bad >= 0) { setAsked(true); document.getElementById(`again${bad}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }); return; }
    buyNow.setAll(items.flatMap((i, n) => {
      const k = picks[n]; if (k.qty < 1) return [];
      const v = i.variants.find((y) => (y.colorId == null || y.colorId === k.colorId) && y.size === k.size) ?? null;
      return [{ productId: i.productId, variantId: v?.id ?? null, colorId: k.colorId, qty: k.qty }];
    }));
    router.push(`/${locale}/checkout?now=1`);
  };
  const round = "grid size-11 place-items-center rounded-full transition active:scale-95 disabled:opacity-30";
  return createPortal(
    <div className="anim-fade-in fixed inset-0 z-[70] flex items-end justify-center bg-black/45 sm:items-center sm:p-6" onClick={close}>
      <div role="dialog" aria-modal="true" aria-label={t.again} data-testid="reorder-sheet" onClick={(e) => e.stopPropagation()} className="anim-fade-up flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-[30px] bg-white sm:rounded-[30px]">
        <div className="flex items-center gap-3 px-5 pb-2 pt-4"><h2 className="flex-1 font-display text-xl font-extrabold">{t.again}</h2><button ref={x} type="button" onClick={close} aria-label={closeLabel} className="grid size-11 place-items-center rounded-full bg-sand"><X className="size-5" /></button></div>
        <ul className="divide-y divide-line overflow-y-auto px-5">
          {items.map((i, n) => {
            const k = picks[n], ok = sold(i), sizes = sizesOf(i), need = asked && lacks(i, k), img = i.colors.find((c) => c.id === k.colorId)?.image ?? i.image;
            return (
              <li key={i.key} id={`again${n}`} data-testid="again-item" className={clsx("py-4", !ok && "opacity-50")}>
                <div className="flex items-center gap-3.5">
                  <span className="relative size-20 shrink-0 overflow-hidden rounded-2xl bg-sand">{img && <Image src={img} alt="" fill sizes="80px" className="object-contain p-1.5" />}</span>
                  <div className="min-w-0 flex-1"><p className="line-clamp-2 font-semibold leading-snug">{i.name}</p><p className="mt-0.5 font-bold">{formatPrice(i.price, locale)}</p></div>
                  {ok ? <div className="flex shrink-0 items-center rounded-full bg-sand">
                    <button type="button" aria-label={`− ${i.name}`} disabled={k.qty <= (items.length > 1 ? 0 : 1)} onClick={() => put(n, { qty: k.qty - 1 })} className={round}><Minus className="size-4" /></button>
                    <b data-testid="again-qty" className="w-5 text-center">{k.qty}</b>
                    <button type="button" aria-label={`+ ${i.name}`} disabled={k.qty >= 99} onClick={() => put(n, { qty: k.qty + 1 })} className={round}><Plus className="size-4" /></button>
                  </div> : <span className="shrink-0 text-sm font-semibold">{p.outOfStock}</span>}
                </div>
                {ok && k.qty > 0 && <>
                  {i.colors.length > 1 && <div className="mt-3 flex flex-wrap gap-2">{i.colors.map((c) => <button key={c.id} type="button" aria-pressed={k.colorId === c.id} aria-label={c.name} title={c.name} disabled={!colorOk(i, c.id)} onClick={() => put(n, { colorId: c.id, size: k.size && has(i, c.id, k.size) ? k.size : null })} className={clsx("relative size-13 overflow-hidden rounded-full border-2 bg-sand transition disabled:opacity-30", k.colorId === c.id ? "border-ink" : "border-line")} style={c.image ? undefined : { background: c.hex }}>{c.image && <Image src={c.image} alt="" fill sizes="52px" className="object-contain p-1" />}</button>)}</div>}
                  {sizes.length > 1 && <div className="mt-3 flex flex-wrap gap-2">{sizes.map((s) => <button key={s} type="button" aria-pressed={k.size === s} aria-label={`${p.size} ${s}`} disabled={!has(i, k.colorId, s)} onClick={() => put(n, { size: s })} className={clsx("h-11 min-w-12 rounded-full px-3.5 font-bold transition disabled:line-through disabled:opacity-30", k.size === s ? "bg-ink text-white" : "bg-sand hover:bg-line")}>{s}</button>)}</div>}
                  {need && <p role="alert" className="anim-fold-in mt-2 text-sm font-bold text-red-600">{need}</p>}
                </>}
              </li>
            );
          })}
        </ul>
        <div className="border-t border-line px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-4">
          <button type="button" data-testid="reorder-go" disabled={!total} onClick={go} className="flex h-14 w-full items-center justify-between gap-3 rounded-full bg-brand px-6 font-bold text-white transition hover:bg-brand-600 active:scale-[.99] disabled:opacity-50"><span className="flex items-center gap-2">{t.againGo}<ArrowRight className="size-5" /></span><span className="whitespace-nowrap">{formatPrice(total, locale)}</span></button>
        </div>
      </div>
    </div>, document.body);
}
