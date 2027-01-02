"use client";
import { useState } from "react";
import Link from "next/link";
import { Banknote, Check, ChevronDown, Loader2, Undo2 } from "lucide-react";
import clsx from "clsx";
import { setCashReceived } from "@/app/admin/actions/manage";
import type { CashLine, CourierCash } from "@/lib/couriers";
import { useAct } from "./editors";

const som = (d: number) => `${(d / 100).toLocaleString("ru-RU")} смн`;
const day = (d: string) => new Date(d).toLocaleDateString("ru-RU", { day: "numeric", month: "long", timeZone: "Asia/Dushanbe" });

function Got({ ids, label, big }: { ids: number[]; label: string; big?: boolean }) {
  const a = useAct();
  return <button type="button" data-testid={big ? "cash-all" : "cash-got"} disabled={a.pending} title={a.err ?? undefined} onClick={() => a.run(() => setCashReceived(ids, true))} className={clsx("flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-emerald-600 font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60", big ? "h-12 px-6" : "h-10 px-4 text-sm")}>{a.pending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" strokeWidth={3} />}{a.err ? "Ещё раз" : label}</button>;
}
function Undo({ id }: { id: number }) {
  const a = useAct();
  return <button type="button" data-testid="cash-undo" aria-label="Вернуть: деньги не получены" title="Отметили по ошибке? Вернуть" disabled={a.pending} onClick={() => a.run(() => setCashReceived([id], false))} className="grid size-10 shrink-0 place-items-center rounded-full text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900">{a.pending ? <Loader2 className="size-4 animate-spin" /> : <Undo2 className="size-4" />}</button>;
}

/** In the order: where the cash is now. */
export function CashState({ id, courier, total, fee, gotAt }: { id: number; courier: string; total: number; fee: number; gotAt: string | null }) {
  return gotAt ? (
    <div data-testid="cash-state" className="mt-3 flex items-center gap-3 rounded-2xl bg-emerald-50 py-2 pl-4 pr-2 text-sm text-emerald-900"><Check className="size-5 shrink-0" strokeWidth={3} /><p className="flex-1"><b>{som(total - fee)} в магазине</b><br />Передал {courier}, {gotAt}</p><Undo id={id} /></div>
  ) : (
    <div data-testid="cash-state" className="mt-3 flex flex-wrap items-center gap-3 rounded-2xl bg-red-50 p-3.5 text-sm"><Banknote className="size-6 shrink-0 text-red-600" /><p className="min-w-0 flex-1 basis-44"><b className="text-base text-red-700">{som(total - fee)} у доставщика</b><br /><span className="text-zinc-700">{courier} взял {som(total)}{fee > 0 && <>, из них {som(fee)} ему за доставку</>}</span></p><Got ids={[id]} label="Деньги получил" /></div>
  );
}

const Line = ({ o, can }: { o: CashLine; can: boolean }) => (
  <li className="flex items-center gap-3 py-3">
    <div className="min-w-0 flex-1"><Link href={`/admin/orders/${o.id}`} className="font-bold hover:text-brand">№ {o.number}</Link><p className="text-sm text-zinc-500">{day(o.at)} · взял {som(o.total)}{o.fee > 0 && `, себе ${som(o.fee)}`}</p></div>
    <b className={clsx("shrink-0 whitespace-nowrap", o.gotAt && "text-emerald-700")}>{som(o.owed)}</b>
    {can && (o.gotAt ? <Undo id={o.id} /> : <Got ids={[o.id]} label="Получил" />)}
  </li>
);
/** Finance: who of the couriers owes how much and for which orders. A tap on a courier unfolds his orders. */
export function CashBoard({ rows, can }: { rows: CourierCash[]; can: boolean }) {
  const owe = rows.filter((r) => r.owed > 0).length;
  // the only debtor is unfolded at first; afterwards nothing folds by itself when his money is marked
  const [first] = useState(() => (owe === 1 ? rows.find((r) => r.owed > 0)?.id : undefined));
  return (
    <section data-testid="cash-board" className="mb-4 rounded-2xl border border-zinc-200 bg-white p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1"><h2 className="text-lg font-bold">Наличные у доставщиков</h2><b data-testid="cash-sum" className={clsx("font-display text-3xl font-extrabold", owe ? "text-red-600" : "text-emerald-700")}>{som(rows.reduce((a, r) => a + r.owed, 0))}</b></div>
      <p className="mt-1 text-sm text-zinc-500">Столько доставщики должны вернуть магазину. Их плата за доставку уже вычтена.</p>
      {rows.length === 0 ? <p className="mt-4 rounded-xl bg-zinc-50 p-4 text-sm text-zinc-500">Доставленных заказов за наличные пока нет</p> : (
        <div className="mt-4 space-y-2">
          {rows.map((r) => (
            <details key={r.id} data-testid="cash-courier" open={r.id === first} className="group rounded-2xl bg-zinc-50">
              <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-zinc-900 font-bold text-white">{r.name.slice(0, 1).toUpperCase()}</span>
                <span className="min-w-0 flex-1"><b className="block truncate">{r.name}</b><span className="text-sm text-zinc-500">{r.open.length ? `не передал за заказов: ${r.open.length}` : "всё передал"}</span></span>
                <b className={clsx("whitespace-nowrap text-lg", r.owed ? "text-red-600" : "text-emerald-700")}>{som(r.owed)}</b><ChevronDown className="size-5 shrink-0 text-zinc-400 transition-transform group-open:rotate-180" />
              </summary>
              <div className="px-4 pb-4">
                {r.open.length > 0 && <div className="rounded-2xl bg-white px-4 pb-4 pt-1">
                  <ul className="divide-y divide-zinc-100">{r.open.map((o) => <Line key={o.id} o={o} can={can} />)}</ul>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-4"><p className="text-sm text-zinc-600">{r.name} взял {som(r.owed + r.fees)}{r.fees > 0 && `, себе ${som(r.fees)}`}<b className="block text-base text-zinc-950">Должен магазину {som(r.owed)}</b></p>{can && r.open.length > 1 && <Got big ids={r.open.map((o) => o.id)} label="Получил всё" />}</div>
                </div>}
                {r.got.length > 0 && <div className="mt-3 rounded-2xl bg-white px-4 pb-1 pt-3"><p className="text-sm font-semibold text-emerald-700">Уже передал</p><ul className="divide-y divide-zinc-100">{r.got.map((o) => <Line key={o.id} o={o} can={can} />)}</ul></div>}
              </div>
            </details>
          ))}
        </div>
      )}
    </section>
  );
}
