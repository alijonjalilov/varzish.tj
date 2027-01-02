"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { CalendarDays, ChevronDown, Loader2, Search, SquareCheck, X } from "lucide-react";
import clsx from "clsx";
import { BulkAll } from "./OrdersBulk";

const pill = "flex h-12 items-center gap-2.5 rounded-full bg-white px-5 text-[15px] shadow-[0_1px_2px_rgb(0_0_0/0.04)]";

/** Search, day, courier and the "select" mode. Everything lives in the address, so Back and refresh keep it. */
export function OrdersFilters({ couriers, canSelect }: { couriers: { id: number; name: string }[]; canSelect: boolean }) {
  const router = useRouter(), path = usePathname(), sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [select, setSelect] = useState(false);
  const [pending, start] = useTransition();
  const day = sp.get("day") ?? "", date = useRef<HTMLInputElement>(null), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const put = (k: string, v: string) => {
    const n = new URLSearchParams(window.location.search); if (v) n.set(k, v); else n.delete(k);
    start(() => router.replace(n.size ? `${path}?${n}` : path, { scroll: false }));
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  // the checkboxes on the cards appear only in the "select" mode
  useEffect(() => { document.getElementById("orders")?.toggleAttribute("data-select", select); });
  return (
    <div className="grid grid-cols-2 gap-2 lg:grid-cols-[1fr_220px_220px_auto]">
      <label className={clsx(pill, "col-span-2 lg:col-span-1")}>
        {pending ? <Loader2 className="size-5 shrink-0 animate-spin text-zinc-400" /> : <Search className="size-5 shrink-0 text-zinc-500" />}
        <input name="q" value={q} onChange={(e) => { const v = e.target.value; setQ(v); clearTimeout(timer.current); timer.current = setTimeout(() => put("q", v.trim()), 350); }} placeholder="Имя, телефон или номер заказа" className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-zinc-500" />
        {q && <button type="button" aria-label="Очистить поиск" onClick={() => { setQ(""); put("q", ""); }} className="grid size-8 place-items-center rounded-full text-zinc-400 hover:bg-zinc-100"><X className="size-4" /></button>}
      </label>
      <div className={clsx(pill, "relative max-lg:px-4")}>
        <CalendarDays className="size-5 shrink-0" />
        <span className="flex-1">{day ? new Date(`${day}T12:00:00`).toLocaleDateString("ru-RU", { day: "numeric", month: "long" }) : "Все даты"}</span>
        <input ref={date} type="date" aria-label="Показать заказы за день" value={day} onChange={(e) => put("day", e.target.value)} onClick={() => { try { date.current?.showPicker(); } catch { /* old browser: it opens by itself */ } }} className="absolute inset-0 cursor-pointer opacity-0" />
        {day && <button type="button" aria-label="Все даты" onClick={() => put("day", "")} className="relative grid size-8 place-items-center rounded-full text-zinc-400 hover:bg-zinc-100"><X className="size-4" /></button>}
      </div>
      <div className={clsx(pill, "relative !p-0")}>
        <select aria-label="Доставщик" value={sp.get("courier") ?? ""} onChange={(e) => put("courier", e.target.value)} className="h-full w-full cursor-pointer appearance-none truncate rounded-full bg-transparent pl-4 pr-9 outline-none lg:pl-5 lg:pr-11">
          <option value="">Все доставщики</option>{couriers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <ChevronDown className="pointer-events-none absolute right-4 size-4 lg:right-5" />
      </div>
      {canSelect && <span className="flex items-center gap-3">
        <button type="button" aria-pressed={select} onClick={() => { if (select) document.querySelectorAll<HTMLInputElement>('input[data-bulk="orders"]:checked').forEach((b) => b.click()); setSelect(!select); }} className={clsx(pill, "font-semibold transition", select && "!bg-zinc-900 text-white")}><SquareCheck className="size-5" />{select ? "Готово" : "Выбрать"}</button>
        {select && <label className="flex cursor-pointer items-center gap-2 whitespace-nowrap text-sm font-medium"><BulkAll scope="orders" />Все</label>}
      </span>}
    </div>
  );
}

/** One order. A tap anywhere opens it; the round arrow unfolds phone, goods and comment right here. */
export function OrderCard({ href, id, number, children, more }: { href: string; id: number; number: string; children: React.ReactNode; more: React.ReactNode }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const skip = (e: React.MouseEvent) => !!(e.target as Element).closest("a, button, input, label") || !!window.getSelection()?.toString();
  return (
    <article data-testid="order-card" onMouseEnter={() => router.prefetch(href)}
      onClick={(e) => {
        if (skip(e)) return;
        // in the "select" mode the whole card is a checkbox
        if (document.getElementById("orders")?.hasAttribute("data-select")) { e.currentTarget.querySelector<HTMLInputElement>("input[data-bulk]")?.click(); return; }
        if (e.metaKey || e.ctrlKey) window.open(href, "_blank"); else router.push(href);
      }}
      onAuxClick={(e) => { if (e.button === 1 && !skip(e)) window.open(href, "_blank"); }}
      className="relative cursor-pointer rounded-[26px] bg-white p-5 shadow-[0_1px_2px_rgb(0_0_0/0.04)] transition hover:shadow-[0_6px_24px_rgb(0_0_0/0.08)] has-[input[data-bulk]:checked]:ring-2 has-[input[data-bulk]:checked]:ring-zinc-900">
      <input type="checkbox" data-bulk="orders" value={id} aria-label={`Выбрать заказ ${number}`} className="absolute right-4 top-4 z-10 hidden size-6 cursor-pointer accent-zinc-900 [[data-select]_&]:block" />
      {children}
      <button type="button" aria-expanded={open} aria-label={open ? "Свернуть" : "Подробнее"} onClick={() => setOpen(!open)} className="absolute bottom-4 right-4 grid size-9 place-items-center rounded-full bg-zinc-100 transition hover:bg-zinc-200"><ChevronDown className={clsx("size-4 transition-transform", open && "rotate-180")} /></button>
      {open && <div className="anim-fold-in mt-4 border-t border-zinc-100 pb-10 pt-4 text-sm">{more}</div>}
    </article>
  );
}
