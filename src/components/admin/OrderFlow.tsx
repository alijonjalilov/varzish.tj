"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Check, Copy, History, Loader2, PackageCheck, Phone, Store, Truck, Undo2, X } from "lucide-react";
import * as A from "@/app/admin/actions/manage";
import { WheelDate } from "./WheelDate";
import { Status, useAct } from "./editors";
import { Btn, Field, inputCls } from "./ui";

/** Table row that opens the order wherever it is clicked (links, checkboxes and selected text keep working). */
export function OrderRow({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  const router = useRouter();
  const skip = (e: React.MouseEvent) => !!(e.target as Element).closest("a, button, input, label, [data-nolink]") || !!window.getSelection()?.toString();
  return (
    <tr className={clsx("cursor-pointer", className)} onMouseEnter={() => router.prefetch(href)}
      onClick={(e) => { if (skip(e)) return; if (e.metaKey || e.ctrlKey) window.open(href, "_blank"); else router.push(href); }}
      onAuxClick={(e) => { if (e.button === 1 && !skip(e)) window.open(href, "_blank"); }}>{children}</tr>
  );
}

/** Small icon that opens the order's history and the staff-only notes. */
export function HistoryButton({ id, children }: { id: number; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const a = useAct();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", off); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", off); document.removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="История заказа" title="История заказа" className={clsx("grid size-10 place-items-center rounded-xl border transition", open ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-200 bg-white hover:bg-zinc-50")}><History className="size-[18px]" /></button>
      {open && (
        <div role="dialog" aria-label="История заказа" className="absolute right-0 top-12 z-30 max-h-[70vh] w-[min(92vw,400px)] overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-4 shadow-2xl">
          <p className="mb-3 font-semibold">История заказа</p>
          {children}
          <div className="mt-4 border-t border-zinc-100 pt-3">
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className={inputCls + " h-auto py-2"} aria-label="Заметка для сотрудников" placeholder="Заметка, видят только сотрудники" />
            <Btn type="button" variant="ghost" className="mt-2" disabled={a.pending || !note.trim()} onClick={() => a.run(() => A.addOrderNote(id, note), () => setNote(""))}>Добавить заметку</Btn>
            <Status err={a.err} ok={false} />
          </div>
        </div>
      )}
    </div>
  );
}

type Courier = { id: number; name: string; phone: string | null };
type Props = {
  id: number; status: string; pickup: boolean; fee: number | null; feePending: boolean; couriers: Courier[]; task: string; late: boolean;
  current: { courierId: number | null; deadline: string | null; note: string | null };
};
const toLocal = (iso: string | null) => { if (!iso) return ""; const d = new Date(iso); const p = (n: number) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
const shortDate = (d: string) => new Date(d).toLocaleString("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
const diram = (v: string) => { const n = Math.round(Number(v.replace(",", ".")) * 100); return v.trim() && Number.isFinite(n) && n >= 0 ? n : null; };

const big = "h-12 w-full text-[15px]";
function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section data-testid={`step-${n}`} className="rounded-2xl border-2 border-zinc-900 bg-white p-5">
      <p className="text-xs font-semibold text-zinc-500">Шаг {n} из 3</p>
      <h2 className="mb-4 mt-0.5 font-display text-lg font-bold leading-tight">{title}</h2>
      {children}
    </section>
  );
}
function Done({ children, onEdit }: { children: React.ReactNode; onEdit?: () => void }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-sm">
      <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-emerald-600 text-white"><Check className="size-3.5" strokeWidth={3} /></span>
      <div className="min-w-0 flex-1">{children}</div>
      {onEdit && <button type="button" onClick={onEdit} className="shrink-0 font-semibold text-brand">Изменить</button>}
    </div>
  );
}

/** What to do with the order next. Every button moves the order itself, so the status can't be forgotten. */
export function OrderSteps({ id, status, pickup, fee, feePending, couriers, task, late, current }: Props) {
  const a = useAct();
  const [edit, setEdit] = useState(false);
  const [courierId, setCourierId] = useState<number | "">(current.courierId ?? "");
  // filled in after the page opens: the browser's time zone isn't known on the server
  const [deadline, setDeadline] = useState("");
  const [by, setBy] = useState("");
  const [note, setNote] = useState(current.note ?? "");
  const [f, setF] = useState(!feePending && fee != null ? String(fee / 100) : "");
  const [copied, setCopied] = useState(false);
  useEffect(() => { setDeadline(toLocal(current.deadline)); setBy(current.deadline ? shortDate(current.deadline) : ""); }, [current.deadline]);
  const courier = couriers.find((c) => c.id === current.courierId);
  const accepted = ["CONFIRMED", "PREPARING"].includes(status);
  const to = (st: Parameters<typeof A.setOrderStatus>[1]) => a.run(() => A.setOrderStatus(id, st));
  const spin = a.pending && <Loader2 className="size-4 animate-spin" />;
  const feeField = (hint: string) => <Field label="Стоимость доставки, смн" hint={hint}><input inputMode="decimal" name="fee" value={f} onChange={(e) => setF(e.target.value)} placeholder="например, 50" className={inputCls} /></Field>;

  const accept = () => a.run(async () => {
    if (feePending && !pickup && f.trim()) {
      const n = diram(f); if (n == null) return { ok: false, error: "Неверная стоимость доставки" };
      const r = await A.setDeliveryFee(id, n); if (!r.ok) return r;
    }
    return A.setOrderStatus(id, "CONFIRMED");
  });
  const hand = () => a.run(async () => {
    if (!courierId) return { ok: false, error: "Выберите доставщика" };
    const n = diram(f); if (n == null) return { ok: false, error: "Укажите стоимость доставки (0 — бесплатно)" };
    return A.handToCourier(id, { courierId, deadline: deadline ? new Date(deadline).toISOString() : null, note, fee: n });
  }, () => setEdit(false));
  const copy = async () => {
    const text = `${task}${current.deadline ? `\nДоставить до: ${shortDate(current.deadline)}` : ""}${current.note ? `\nКомментарий: ${current.note}` : ""}`;
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* clipboard blocked */ }
  };
  const back = (st: Parameters<typeof A.setOrderStatus>[1], label: string) => <button type="button" disabled={a.pending} onClick={() => to(st)} className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-500 hover:text-zinc-900 disabled:opacity-50"><Undo2 className="size-4" />{label}</button>;
  const reject = <button type="button" disabled={a.pending} onClick={() => { if (confirm("Отклонить заказ? Покупатель увидит, что заказ отменён.")) to("CANCELLED"); }} className="inline-flex items-center gap-1.5 text-sm font-medium text-red-700 hover:underline disabled:opacity-50"><X className="size-4" />Отменить заказ</button>;

  return (
    <div className="space-y-3" data-testid="order-steps">
      {status === "NEW" && (
        <Step n={1} title="Товар есть в наличии? Принимаете заказ?">
          <div className="space-y-3">
            {feePending && !pickup && feeField("Цена этой доставки ещё не назначена. Можно указать сейчас или на следующем шаге.")}
            <Btn type="button" className={big} disabled={a.pending} onClick={accept}>{spin || <Check className="size-5" />}Есть, принять заказ</Btn>
            <Btn type="button" variant="danger" className={big} disabled={a.pending} onClick={() => { if (confirm("Отклонить заказ? Покупатель увидит, что заказ отменён.")) to("CANCELLED"); }}><X className="size-5" />Отклонить</Btn>
          </div>
        </Step>
      )}

      {status !== "NEW" && status !== "CANCELLED" && <Done><b>Заказ принят</b></Done>}

      {accepted && pickup && (
        <Step n={2} title="Товар готов к выдаче?">
          <div className="space-y-4">
            <p className="text-sm text-zinc-600">Покупатель заберёт сам. Он сразу увидит, что можно приходить.</p>
            <Btn type="button" className={big} disabled={a.pending} onClick={() => to("SHIPPED")}>{spin || <Store className="size-5" />}Готов к выдаче</Btn>
            <div className="flex flex-wrap justify-between gap-3">{back("NEW", "Шаг назад")}{reject}</div>
          </div>
        </Step>
      )}

      {!pickup && (accepted || (status === "SHIPPED" && edit)) && (
        <Step n={2} title="Кто доставит?">
          {couriers.length === 0 ? <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Доставщиков пока нет. <a href="/admin/couriers" className="font-semibold underline">Добавьте доставщика</a>, чтобы передать заказ.</p> : (
            <div className="space-y-4">
              <Field label="Доставщик">
                <select value={courierId} onChange={(e) => setCourierId(e.target.value ? Number(e.target.value) : "")} className={inputCls}>
                  <option value="">Выберите</option>
                  {couriers.map((x) => <option key={x.id} value={x.id}>{x.name}{x.phone ? ` · ${x.phone}` : ""}</option>)}
                </select>
              </Field>
              <Field label="Комментарий доставщику" hint="Увидит только он"><textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className={inputCls + " h-auto py-2"} placeholder="Например: позвонить за 30 минут" /></Field>
              {/* not a <label>: a tap on the wheels must not press the field again */}
              <div>
                <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-zinc-500">Доставить до</p>
                <WheelDate value={deadline} onChange={setDeadline} />
                <p className="mt-1 text-xs text-zinc-400">Этот срок увидит и покупатель</p>
              </div>
              {feeField("Начисляется доставщику")}
              <Btn type="button" className={big} disabled={a.pending} onClick={hand}>{spin || <Truck className="size-5" />}{edit ? "Сохранить" : "Передать доставщику"}</Btn>
              <div className="flex flex-wrap justify-between gap-3">{edit ? <button type="button" onClick={() => setEdit(false)} className="text-sm font-medium text-zinc-500 hover:text-zinc-900">Не менять</button> : back("NEW", "Шаг назад")}{reject}</div>
            </div>
          )}
        </Step>
      )}

      {!pickup && ["SHIPPED", "DELIVERED"].includes(status) && !edit && (
        <Done onEdit={status === "SHIPPED" ? () => setEdit(true) : undefined}>
          <b>Передан: {courier?.name ?? "доставщик удалён"}</b>
          {by && <p className={late ? "font-semibold text-red-700" : "text-zinc-600"}>Доставить до {by}{late && ", срок прошёл"}</p>}
          {current.note && <p className="mt-0.5 whitespace-pre-line text-zinc-600">Ему написано: {current.note}</p>}
          {status === "SHIPPED" && <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
            {courier?.phone && <a href={`tel:${courier.phone}`} className="inline-flex items-center gap-1.5 font-semibold text-brand"><Phone className="size-4" />Позвонить</a>}
            <button type="button" onClick={copy} className="inline-flex items-center gap-1.5 font-semibold text-brand">{copied ? <Check className="size-4" /> : <Copy className="size-4" />}{copied ? "Скопировано" : "Скопировать задание"}</button>
          </div>}
        </Done>
      )}
      {pickup && ["SHIPPED", "DELIVERED"].includes(status) && <Done><b>Готов к выдаче</b></Done>}

      {status === "SHIPPED" && !edit && (
        <Step n={3} title={pickup ? "Покупатель забрал заказ?" : "Заказ доставлен?"}>
          <div className="space-y-4">
            {!pickup && <p className="text-sm text-zinc-600">Доставщик может отметить это сам в своём кабинете.</p>}
            <Btn type="button" className={clsx(big, "bg-emerald-700 hover:bg-emerald-800")} disabled={a.pending} onClick={() => to("DELIVERED")}>{spin || <PackageCheck className="size-5" />}{pickup ? "Да, выдан" : "Да, доставлен"}</Btn>
            <div className="flex flex-wrap justify-between gap-3">{back("CONFIRMED", "Шаг назад")}{reject}</div>
          </div>
        </Step>
      )}

      {status === "DELIVERED" && <><Done><b>{pickup ? "Выдан покупателю" : "Доставлен покупателю"}</b><p className="text-zinc-600">Заказ завершён, больше ничего делать не нужно.</p></Done>{back("SHIPPED", "Отметили по ошибке? Вернуть")}</>}
      {status === "CANCELLED" && (
        <div className="rounded-2xl border border-zinc-200 bg-white p-5"><p className="mb-3 font-semibold text-red-700">Заказ отменён</p>{back("NEW", "Вернуть заказ")}</div>
      )}
      <Status err={a.err} ok={false} />
    </div>
  );
}

