"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { resolveStage, stagePhoto, WHITE } from "@/lib/color";
import { Reel } from "./Reel";
import type { Dict } from "@/lib/i18n";
import type { ProductPageDTO } from "@/lib/queries";

type Props = {
  p: ProductPageDTO; t: Dict["product"]; dark: boolean; /** what the visitor forgot to choose */ missing: string | null; price: React.ReactNode;
  sizes: string[]; size: string | null; sizeOk: (s: string) => boolean; onSize: (s: string) => void;
  colorId: number | null; colorOk: (id: number) => boolean; onColor: (id: number) => void; colorPicked: boolean; /** on a computer: the capsule starts at the left, the price is elsewhere */ desk?: boolean;
};

/**
 * Phones: price on the left, one small capsule on the right. Until something is chosen, the sizes and the colours slide by
 * in little windows; a tap rolls them all out, and after a choice only the chosen one stays.
 */
export function PhoneOptions({ p, t, dark, missing, price, sizes, size, sizeOk, onSize, colorId, colorOk, onColor, colorPicked, desk }: Props) {
  const [open, setOpen] = useState<"s" | "c" | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const show = (k: "s" | "c" | null) => { clearTimeout(timer.current); setOpen(k); };
  const colors = p.colors.length > 1 ? p.colors : [];
  const manySizes = sizes.length > 1;

  useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(null); };
    document.addEventListener("pointerdown", off); return () => document.removeEventListener("pointerdown", off);
  }, [open]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const pick = (f: () => void) => { f(); clearTimeout(timer.current); timer.current = setTimeout(() => setOpen(null), 260); };
  const at = Math.max(0, sizes.indexOf(size ?? ""));
  const wide = (open === "s" && sizes.length > 3) || (open === "c" && colors.length > 3);
  const roll = "transition-all duration-[420ms] ease-[cubic-bezier(.2,.9,.25,1)]";
  const note = open === "s" ? t.size : open === "c" ? colors.find((c) => c.id === colorId)?.name : null;

  /** a colour as a little photo of the product on that colour's background */
  const chip = (c: (typeof colors)[number], on: boolean) => {
    const im = p.images.find((x) => x.colorId === c.id);
    const [from, to] = resolveStage({ colorFrom: c.bgFrom, colorTo: c.bgTo, preset: p.bgPreset });
    return (
      <span className={clsx("relative block size-10 overflow-hidden rounded-full border-2 transition-colors", from === WHITE ? (on ? "border-ink" : "border-line") : on ? "border-white" : "border-white/35")} style={{ background: im ? `linear-gradient(160deg, ${from}, ${to})` : c.hex }}>
        {im && <Image src={stagePhoto(im.url, from)} alt="" fill sizes="48px" className="object-contain p-0.5" />}
      </span>
    );
  };

  return (
    <div className={clsx("relative flex h-14 items-center", desk ? "justify-start" : "justify-end")}>
      <div className={clsx("absolute left-0 transition-all duration-300", wide && "-translate-x-4 opacity-0")} aria-hidden={wide || undefined}>{price}</div>
      {note && <p className={clsx("absolute text-xs font-semibold", desk ? "-top-5 left-3" : "-top-4 right-2")}>{note}</p>}
      {missing && !open && <p role="alert" data-testid="choose" className={clsx("anim-fold-in absolute z-10 rounded-full bg-white px-3 py-1 text-[13px] font-bold text-red-600 shadow-lg", desk ? "-top-8 left-0" : "-top-7 right-0")}>{missing}</p>}
      {(sizes.length > 0 || colors.length > 0) && (
        <div ref={box} data-testid="options" data-open={open ?? undefined} className={clsx("flex max-w-full items-center rounded-full p-1.5 transition-shadow", missing && !open && "ring-2 ring-red-500", dark ? "bg-black/20" : "bg-black/10")}>
          {sizes.length > 0 && (
            <div className="no-scrollbar flex min-w-0 items-center overflow-x-auto rounded-full">
              <button type="button" data-testid="open-sizes" onClick={() => show("s")} aria-expanded={open === "s"} aria-label={t.chooseSize} tabIndex={open === "s" || size ? -1 : 0}
                className={clsx("h-11 shrink-0 overflow-hidden", roll, open === "s" || size ? "w-0 opacity-0" : "w-11")}>
                <Reel items={sizes.map((x) => <b key={x} className="text-[15px]">{x}</b>)} />
              </button>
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
              <button type="button" data-testid="open-colors" onClick={() => show("c")} aria-expanded={open === "c"} aria-label={t.chooseColor} tabIndex={open === "c" || colorPicked ? -1 : 0}
                className={clsx("h-11 shrink-0 overflow-hidden", roll, open === "c" || colorPicked ? "w-0 opacity-0" : "w-11")}>
                <Reel offset={1400} items={colors.map((c) => chip(c, true))} />
              </button>
              {colors.map((c, i) => {
                const on = c.id === colorId, seen = open === "c" || (colorPicked && on);
                return (
                  <button key={c.id} type="button" tabIndex={seen ? 0 : -1} aria-hidden={!seen || undefined} aria-label={c.name} aria-pressed={on} onClick={() => { if (open === "c") pick(() => onColor(c.id)); else show("c"); }} style={{ transitionDelay: open === "c" ? `${i * 45}ms` : "0ms" }}
                    className={clsx("grid h-11 shrink-0 place-items-center overflow-hidden", roll, seen ? "w-12" : "w-0 scale-50 opacity-0", seen && !colorOk(c.id) && "opacity-40")}>
                    {chip(c, on)}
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
