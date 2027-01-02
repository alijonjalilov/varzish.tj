"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { resolveStage } from "@/lib/color";
import type { Dict } from "@/lib/i18n";
import type { ProductPageDTO } from "@/lib/queries";

type Props = {
  p: ProductPageDTO; t: Dict["product"]; dark: boolean; hint: boolean; price: React.ReactNode;
  sizes: string[]; size: string | null; sizeOk: (s: string) => boolean; onSize: (s: string) => void;
  colorId: number | null; colorOk: (id: number) => boolean; onColor: (id: number) => void;
};

/**
 * Phones: price on the left, one small capsule on the right — the chosen size and a disc cut into the product's colours.
 * A tap rolls out the sizes (or the colours, as little photos); after a choice it rolls back.
 */
export function PhoneOptions({ p, t, dark, hint, price, sizes, size, sizeOk, onSize, colorId, colorOk, onColor }: Props) {
  const [open, setOpen] = useState<"s" | "c" | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const show = (k: "s" | "c" | null) => { clearTimeout(timer.current); setOpen(k); };
  const colors = p.colors.length > 1 ? p.colors : [];
  const manySizes = sizes.length > 1;

  useEffect(() => { if (hint && manySizes) setOpen("s"); }, [hint, manySizes]); // «buy» without a size: open the sizes at once
  useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(null); };
    document.addEventListener("pointerdown", off); return () => document.removeEventListener("pointerdown", off);
  }, [open]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const pick = (f: () => void) => { f(); clearTimeout(timer.current); timer.current = setTimeout(() => setOpen(null), 260); };
  const at = Math.max(0, sizes.indexOf(size ?? ""));
  const wide = (open === "s" && sizes.length > 3) || (open === "c" && colors.length > 3);
  const part = 360 / (colors.length || 1);
  const roll = "transition-all duration-[420ms] ease-[cubic-bezier(.2,.9,.25,1)]";
  const note = hint ? t.selectVariantFirst : open === "c" ? colors.find((c) => c.id === colorId)?.name : null;

  return (
    <div className="relative flex h-14 items-center justify-end">
      <div className={clsx("absolute left-0 transition-all duration-300", wide && "-translate-x-4 opacity-0")} aria-hidden={wide || undefined}>{price}</div>
      {note && <p className={clsx("absolute -top-4 right-2 text-xs font-semibold", hint && "animate-pulse")}>{note}</p>}
      {(sizes.length > 0 || colors.length > 0) && (
        <div ref={box} data-testid="options" data-open={open ?? undefined} className={clsx("flex max-w-full items-center rounded-full p-1.5", dark ? "bg-black/20" : "bg-black/10")}>
          {sizes.length > 0 && (
            <div className="no-scrollbar flex min-w-0 items-center overflow-x-auto rounded-full">
              <button type="button" data-testid="open-sizes" disabled={!manySizes} onClick={() => show("s")} aria-expanded={manySizes ? open === "s" : undefined} tabIndex={open ? -1 : 0}
                className={clsx("h-11 shrink-0 overflow-hidden whitespace-nowrap text-sm font-semibold", roll, open ? "max-w-0 opacity-0" : "max-w-32 px-3")}>{t.size}</button>
              {sizes.map((s, i) => {
                const on = size === s, seen = open === "s" || on;
                return (
                  <button key={s} type="button" disabled={open === "s" && !sizeOk(s)} tabIndex={seen ? 0 : -1} aria-hidden={!seen || undefined} aria-pressed={on} aria-label={`${t.size} ${s}`}
                    onClick={() => { if (open === "s") pick(() => onSize(s)); else if (manySizes) show("s"); }} style={{ transitionDelay: open === "s" ? `${Math.abs(i - at) * 30}ms` : "0ms" }}
                    className={clsx("grid h-11 shrink-0 place-items-center overflow-hidden whitespace-nowrap rounded-full text-[15px] font-bold", roll, seen ? "min-w-11 max-w-28 px-2" : "min-w-0 max-w-0 scale-50 opacity-0", on && "bg-white text-ink", open === "s" && !sizeOk(s) && "line-through opacity-40")}>{s}</button>
                );
              })}
            </div>
          )}
          {sizes.length > 0 && colors.length > 0 && <span aria-hidden className="mx-1 h-5 w-px shrink-0 bg-current opacity-25" />}
          {colors.length > 0 && (
            <div className={clsx("no-scrollbar flex items-center overflow-x-auto rounded-full", sizes.length > 0 && open !== "c" ? "shrink-0" : "min-w-0")}>
              <button type="button" data-testid="open-colors" onClick={() => show("c")} aria-expanded={open === "c"} tabIndex={open === "c" ? -1 : 0} aria-label={`${t.color}: ${colors.find((c) => c.id === colorId)?.name ?? ""}`}
                className={clsx("grid h-11 shrink-0 place-items-center overflow-hidden", roll, open === "c" ? "w-0 rotate-180 opacity-0" : "w-11")}>
                <span className="block size-8 rounded-full border-2 border-white" style={{ background: `conic-gradient(${colors.map((c, i) => `${c.hex} ${i * part}deg ${(i + 1) * part}deg`).join(",")})` }} />
              </button>
              {colors.map((c, i) => {
                const im = p.images.find((x) => x.colorId === c.id), on = c.id === colorId, seen = open === "c";
                const [from, to] = resolveStage({ colorHex: c.hex, colorFrom: c.bgFrom, colorTo: c.bgTo, preset: p.bgPreset, auto: p.bgAuto });
                return (
                  <button key={c.id} type="button" tabIndex={seen ? 0 : -1} aria-hidden={!seen || undefined} aria-label={c.name} aria-pressed={on} onClick={() => pick(() => onColor(c.id))} style={{ transitionDelay: seen ? `${i * 45}ms` : "0ms" }}
                    className={clsx("grid h-11 shrink-0 place-items-center overflow-hidden", roll, seen ? "w-12" : "w-0 scale-50 opacity-0", seen && !colorOk(c.id) && "opacity-40")}>
                    <span className={clsx("relative block size-10 overflow-hidden rounded-full border-2 transition-colors", on ? "border-white" : "border-white/35")} style={{ background: im ? `linear-gradient(160deg, ${from}, ${to})` : c.hex }}>
                      {im && <Image src={im.url} alt="" fill sizes="48px" className="object-contain p-0.5" />}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
