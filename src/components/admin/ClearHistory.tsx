"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Loader2, Trash2, TriangleAlert, X } from "lucide-react";
import { clearHistory } from "@/app/admin/actions/manage";
import type { HistorySize } from "@/lib/history";
import { PasswordInput } from "./PasswordInput";
import { useAct } from "./editors";
import { inputCls } from "./ui";

/** At the very end of the Dashboard, so that it is never pressed by accident. */
export function ClearHistory({ size }: { size: HistorySize }) {
  const [open, setOpen] = useState(false), [done, setDone] = useState(false);
  const empty = !(size.orders + size.people + size.reviews + size.payouts + size.visits);
  return (
    <div className="mt-8 flex justify-center">
      {done && empty ? <p role="status" data-testid="history-empty" className="flex h-11 items-center gap-2 font-semibold text-emerald-700"><Check className="size-5" strokeWidth={3} />История очищена</p>
        : <button type="button" data-testid="clear-history" disabled={empty} onClick={() => setOpen(true)} className="flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:text-zinc-400 disabled:hover:bg-transparent"><Trash2 className="size-4" />{empty ? "История пустая" : "Очистить историю"}</button>}
      {open && createPortal(<Sheet size={size} close={() => setOpen(false)} done={() => { setDone(true); setOpen(false); }} />, document.body)}
    </div>
  );
}

function Sheet({ size, close, done }: { size: HistorySize; close: () => void; done: () => void }) {
  const a = useAct(), [pw, setPw] = useState(""), x = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    x.current?.focus(); document.body.style.overflow = "hidden";
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", esc); return () => { document.removeEventListener("keydown", esc); document.body.style.overflow = ""; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const rows: [string, number][] = [["Заказы и все деньги в «Финансах»", size.orders], ["Покупатели и их аккаунты", size.people], ["Отзывы", size.reviews], ["Выплаты доставщикам", size.payouts], ["Посещения сайта", size.visits]];
  return (
    <div className="anim-fade-in fixed inset-0 z-[70] flex items-end justify-center bg-black/45 sm:items-center sm:p-6" onClick={close}>
      <form role="dialog" aria-modal="true" aria-label="Очистить историю" data-testid="clear-sheet" onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); if (pw && !a.pending) a.run(() => clearHistory(pw), done); }} className="anim-fade-up max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-[30px] bg-white p-6 sm:rounded-[30px]">
        <div className="flex items-center gap-3"><h2 className="flex-1 font-display text-2xl font-extrabold">Очистить историю</h2><button ref={x} type="button" onClick={close} aria-label="Закрыть окно" className="grid size-11 place-items-center rounded-full bg-zinc-100"><X className="size-5" /></button></div>
        <p className="mt-3 font-semibold">Удалится навсегда:</p>
        <ul className="mt-1 divide-y divide-zinc-100">{rows.map(([l, n]) => <li key={l} className="flex justify-between gap-4 py-2"><span>{l}</span><b>{n}</b></li>)}</ul>
        <p className="mt-2 text-sm text-zinc-500">Останутся товары, категории, настройки, работники и доставщики.</p>
        {size.active > 0 && <p data-testid="clear-active" className="mt-4 flex gap-2.5 rounded-2xl bg-red-50 p-3.5 text-sm font-semibold leading-snug text-red-700"><TriangleAlert className="size-5 shrink-0" />Незавершённых заказов: {size.active}. Они тоже удалятся, и вы не сможете их доставить.</p>}
        <label className="mt-4 block"><span className="mb-1.5 block text-sm font-semibold">Ваш пароль от панели</span><PasswordInput name="wipe-password" autoComplete="current-password" value={pw} onChange={(e) => { setPw(e.target.value); a.setErr(null); }} className={inputCls.replace("h-10", "h-12")} /></label>
        {a.err && <p role="alert" className="mt-2 text-sm font-semibold text-red-600">{a.err}</p>}
        <button disabled={!pw || a.pending} className="mt-4 flex h-13 w-full items-center justify-center gap-2 rounded-full bg-red-600 font-bold text-white transition hover:bg-red-700 disabled:opacity-40">{a.pending ? <Loader2 className="size-5 animate-spin" /> : <Trash2 className="size-5" />}Удалить навсегда</button>
      </form>
    </div>
  );
}
