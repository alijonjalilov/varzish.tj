"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { CarTaxiFront, Check, ChevronDown, Loader2, MapPin, MessageSquare, Phone, Truck, X } from "lucide-react";
import clsx from "clsx";
import { courierSetStatus } from "@/app/admin/actions/courier";
import { RouteButton } from "./RouteSheet";

/** What the courier gets about a delivery. There is no order number here on purpose: the customer says it on receipt. */
export type Active = {
  id: number; status: string; who: string; address: string; city: string; taxi: boolean; till: string; late: boolean; changed: boolean; may: boolean;
  phones: { l: string; n: string }[]; items: string[]; comment: string | null; note: string | null; /** the customer's own point on the map, "lat,lon" */ point: string | null; /** cash to take, null — paid online */ cash: string | null; fee: string | null;
};
export type Done = { id: number; off: boolean; who: string; place: string; address: string; at: string; diff: { text: string; late: boolean } | null; items: string[]; cash: string | null; fee: string; code: string; note: string | null };

/** A delivery comes to the front; the page behind is blurred. Everything fits one screen, so there is nothing to scroll to. */
function Front({ label, close, children }: { label: string; close: () => void; children: React.ReactNode }) {
  useEffect(() => {
    document.body.style.overflow = "hidden";
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector('[data-testid="maps"]')) close(); };
    document.addEventListener("keydown", esc); return () => { document.removeEventListener("keydown", esc); document.body.style.overflow = ""; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return createPortal(
    <div className="anim-fade-in fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-zinc-950/35 px-3 pb-3 pt-[max(12px,env(safe-area-inset-top))] text-zinc-950 backdrop-blur-md sm:items-center" onClick={close}>
      <div role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()} className="anim-fade-up w-full max-w-md rounded-[28px] bg-white p-4 shadow-2xl">{children}</div>
    </div>, document.body);
}
const Close = ({ on }: { on: () => void }) => <button type="button" onClick={on} aria-label="Закрыть" className="grid size-11 shrink-0 place-items-center rounded-full bg-zinc-100 active:scale-95"><X className="size-5" /></button>;
const Goods = ({ items }: { items: string[] }) => <ul data-testid="goods" className="max-h-[6.5rem] space-y-1 overflow-y-auto text-[16px] font-bold leading-snug text-zinc-950">{items.map((x, i) => <li key={i} className="line-clamp-2 break-words">{x}</li>)}</ul>;

export function DeliveryList({ orders, openId, today, manager }: { orders: Active[]; /** from a notice: open this one at once */ openId: number | null; /** the page shows today */ today: boolean; manager: string | null }) {
  const router = useRouter();
  // a copy is kept while the delivery is open: when it is finished it leaves the list, but the tick still has to be shown
  const [open, setOpen] = useState<Active | null>(null);
  const fresh = open && (orders.find((o) => o.id === open.id) ?? open);
  useEffect(() => {
    if (!openId) return;
    const o = orders.find((x) => x.id === openId); if (o) setOpen(o);
    const u = new URL(window.location.href); u.searchParams.delete("open"); router.replace(u.pathname + u.search, { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openId]);
  return (
    <>
      <ul className="space-y-2">
        {orders.map((o) => (
          <li key={o.id}><button type="button" data-testid="delivery" onClick={() => setOpen(o)} className={clsx("flex w-full items-center gap-3 rounded-[22px] bg-white px-3.5 py-3 text-left transition active:scale-[.99]", o.changed && "ring-2 ring-brand")}>
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand text-white">{o.taxi ? <CarTaxiFront className="size-[18px]" /> : <MapPin className="size-[18px]" />}</span>
            <span className="min-w-0 flex-1 leading-tight"><b className="block truncate">{o.address || "Адрес не указан"}</b><span className="block truncate text-sm text-zinc-600">{o.city}</span></span>
            <b className={clsx("shrink-0 text-[17px]", o.late && "text-red-600")}>{o.till}</b>
          </button></li>
        ))}
      </ul>
      {open && fresh && <Order key={open.id} o={fresh} manager={manager} close={() => setOpen(null)} finished={() => { setOpen(null); if (today) router.refresh(); else router.push("/admin/courier"); }} />}
    </>
  );
}

function Order({ o, manager, close, finished }: { o: Active; manager: string | null; close: () => void; finished: () => void }) {
  const [pending, start] = useTransition();
  const [cash, setCash] = useState(false); // «the money is taken», remembered on this phone
  const [code, setCode] = useState("");
  const [wrong, setWrong] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const [ok, setOk] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { try { setCash(localStorage.getItem(`vz_cash_${o.id}`) === "1"); } catch { /* private mode */ } }, [o.id]);
  const took = () => { setCash(true); try { localStorage.setItem(`vz_cash_${o.id}`, "1"); } catch { /* private mode */ } };
  const go = (to: "SHIPPED" | "DELIVERED") => start(async () => {
    setErr(null); setWrong(false);
    const r = await courierSetStatus(o.id, to, code);
    if (!r.ok) { setErr(r.error ?? "Ошибка"); setWrong(!!r.wrong); if (r.wrong) { input.current?.focus(); input.current?.select(); } return; }
    if (to !== "DELIVERED") return;
    try { localStorage.removeItem(`vz_cash_${o.id}`); } catch { /* private mode */ }
    input.current?.blur(); setTyping(false); setOk(true); setTimeout(finished, 2100);
  });
  const btn = "flex h-13 w-full items-center justify-center gap-2 rounded-full font-bold transition active:scale-[.99]";
  const shipped = o.status === "SHIPPED", ready = o.taxi || code.length === 4, act = "flex h-15 min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl text-[13px] font-semibold active:scale-[.98]";
  const fold = (open: boolean) => clsx("grid transition-all duration-500 ease-[var(--ease-out-expo)]", open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0");
  return (
    <Front label={`Доставка: ${o.who}`} close={ok ? () => {} : close}>
      <div data-testid="delivery-open">
        {/* when it is done everything slides under the button, and the button becomes a tick */}
        <div className={clsx(fold(!ok), ok && "translate-y-16")} aria-hidden={ok || undefined}><div className="overflow-hidden">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 pl-1"><h2 className="truncate text-xl font-bold leading-tight">{o.who}</h2><p className={clsx("mt-0.5 font-semibold", o.late ? "text-red-600" : "text-zinc-600")}>{o.late ? `Опаздываете, нужно было ${o.till}` : o.till}</p></div>
            <Close on={close} />
          </div>
          {/* on a phone the keyboard takes half of the screen: while the number is typed the details step aside */}
          <div className={clsx(fold(!typing), "sm:!grid-rows-[1fr] sm:!opacity-100")}><div className="space-y-2.5 overflow-hidden pt-3">
            <div className="rounded-[20px] bg-[#F3F3EF] p-3.5">
              <p className="break-words text-[17px] font-bold leading-snug">{o.address || "Адрес не указан"}</p>
              <p className="text-sm text-zinc-600">{o.city}</p>
              {o.taxi && <p className="mt-1.5 flex items-center gap-1.5 text-sm font-semibold"><CarTaxiFront className="size-4 shrink-0" />Довезите до такси в этот город</p>}
            </div>
            <div className="space-y-1.5 px-1">
              <Goods items={o.items} />
              {o.comment && <p title={o.comment} className="line-clamp-2 flex gap-2 text-sm leading-snug"><MessageSquare className="mt-0.5 inline size-3.5 shrink-0" /> {o.comment}</p>}
              {o.note && <p className="line-clamp-2 rounded-xl bg-amber-100 px-3 py-1.5 text-sm leading-snug"><b>Комментарий:</b> {o.note}</p>}
            </div>
            <div className="grid auto-cols-fr grid-flow-col gap-2">
              {o.address && !o.taxi && <RouteButton city={o.city} address={o.address} point={o.point} label="Маршрут" className={clsx(act, "bg-zinc-950 text-white")} />}
              {o.phones.map((p) => <a key={p.n} href={`tel:${p.n}`} title={p.n} className={clsx(act, "bg-zinc-100")}><Phone className="size-5" /><span className="max-w-full truncate px-1">{p.l}</span></a>)}
            </div>
          </div></div>
        </div></div>

        {!o.may ? <p className="mt-4 text-center text-sm text-zinc-600">Статус заказа меняет владелец</p>
          : o.status === "NEW" ? <p className="mt-4 text-center text-sm text-zinc-600">Ждём, когда владелец подтвердит заказ</p>
          : !shipped && !ok ? <button type="button" disabled={pending} onClick={() => go("SHIPPED")} className={clsx(btn, "mt-3.5 bg-zinc-950 text-white disabled:opacity-60")}>{pending ? <Loader2 className="size-4 animate-spin" /> : <Truck className="size-5" />}Забрал заказ, везу</button>
          : (
            <form data-testid="finish" onSubmit={(e) => { e.preventDefault(); if (ready) go("DELIVERED"); }} className="mt-3.5">
              <div className={fold(!ok)}><div className="overflow-hidden">
                {/* first the money; once it is taken, the line shrinks and the number is asked */}
                {o.cash && (cash
                  ? <p data-testid="cash-done" className="anim-fold-in mb-2.5 flex items-center gap-1.5 px-1 text-sm font-semibold text-emerald-700"><Check className="size-4" strokeWidth={3} />{o.cash} у вас</p>
                  : <div data-testid="cash" className="flex items-center justify-between gap-3 rounded-[20px] bg-red-50 p-3.5"><p className="text-[13px] leading-tight text-zinc-700">Клиент должен оплатить<b className="mt-0.5 block whitespace-nowrap font-display text-[26px] font-extrabold leading-none text-red-600">{o.cash}</b></p><button type="button" onClick={took} className="h-12 shrink-0 rounded-full bg-zinc-950 px-5 font-bold text-white active:scale-95">Забрал</button></div>)}
                {(!o.cash || cash) && !o.taxi && (
                  <div className="anim-fold-in">
                    <label htmlFor={`code${o.id}`} className="block text-center font-bold">Спросите у покупателя номер заказа</label>
                    <input ref={input} id={`code${o.id}`} name="code" inputMode="numeric" autoComplete="off" value={code} aria-invalid={wrong} onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} onChange={(e) => { setCode(e.target.value.replace(/\D/g, "").slice(0, 4)); setErr(null); setWrong(false); }} placeholder="0000"
                      className={clsx("mt-2 h-14 w-full rounded-2xl border-2 text-center font-display text-3xl font-extrabold tracking-[.4em] outline-none placeholder:text-zinc-300", wrong ? "border-red-500 bg-red-50 text-red-600" : "border-zinc-200 focus:border-zinc-950")} />
                  </div>
                )}
                {err && <p role="alert" className="anim-fold-in mt-2 text-center leading-snug text-red-600"><b>{err}</b>{wrong && <span className="block text-sm text-zinc-600">Покупатель может посмотреть код на странице заказа</span>}</p>}
              </div></div>
              {(!o.cash || cash || ok) && (
                // pointerdown: with the keyboard open the first tap must press the button, not just hide the keyboard
                <button disabled={pending || !ready} onPointerDown={(e) => e.preventDefault()} className={clsx("mx-auto flex items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-full font-bold transition-all duration-500 ease-[var(--ease-out-expo)]", ok ? "my-6 size-24 bg-emerald-600 text-white" : clsx("mt-2.5 h-13 w-full active:scale-[.99]", ready ? "bg-emerald-600 text-white" : "bg-zinc-200 text-zinc-500"))}>
                  {ok ? <Check data-testid="tick" className="anim-pop size-12" strokeWidth={3.2} /> : <>{pending && <Loader2 className="size-4 animate-spin" />}{o.taxi ? "Отдал таксисту" : "Завершить заказ"}</>}
                </button>
              )}
              {ok && <p className="anim-fade-up pb-3 text-center text-lg font-bold">Готово{o.fee && <span className="text-emerald-600">, +{o.fee}</span>}</p>}
              {!ok && !o.taxi && (!o.cash || cash) && <p className="mt-2.5 text-center text-[13px] leading-snug text-zinc-500">Покупатель не знает номер?{" "}{manager ? <a href={`tel:${manager}`} className="font-bold text-zinc-950 underline underline-offset-4">Позвоните менеджеру</a> : <b className="text-zinc-950">Позвоните менеджеру</b>}</p>}
            </form>
          )}
      </div>
    </Front>
  );
}

const row = (o: Done, open: () => void) => (
  <li key={o.id}><button type="button" data-testid="finished-order" onClick={open} className="flex w-full items-center gap-3 rounded-[20px] bg-white/60 px-4 py-2.5 text-left text-zinc-500 transition active:scale-[.99]">
    <span className="min-w-0 flex-1 leading-tight"><b className="block truncate">{o.address}</b><span className="block truncate text-sm">{o.who}</span></span>
    {o.off ? <span className="shrink-0 text-sm font-semibold">Отменён</span> : <b className="shrink-0 whitespace-nowrap text-lg text-emerald-600">+{o.fee}</b>}
  </button></li>
);
/** Finished deliveries: only to look at. `fold`: one line with a button, closed at first. */
export function DoneList({ orders, fold }: { orders: Done[]; fold?: boolean }) {
  const [all, setAll] = useState(!fold);
  const [o, setOpen] = useState<Done | null>(null);
  const line = (l: string, v: React.ReactNode) => <div className="flex items-baseline gap-3 py-2"><dt className="w-28 shrink-0 text-sm text-zinc-500">{l}</dt><dd className="min-w-0 flex-1">{v}</dd></div>;
  return (
    <>
      {fold && <button type="button" data-testid="fold-done" aria-expanded={all} onClick={() => setAll(!all)} className="flex h-12 w-full items-center justify-between rounded-full px-1 font-bold text-zinc-500"><span>Уже доставлено: {orders.length}</span><span className="flex items-center gap-1 rounded-full bg-white px-3.5 py-2 text-sm text-zinc-700">{all ? "Свернуть" : "Развернуть"}<ChevronDown className={clsx("size-4 transition-transform", all && "rotate-180")} /></span></button>}
      {all && <ul className={clsx("space-y-2", fold && "anim-fold-in mt-1")}>{orders.map((x) => row(x, () => setOpen(x)))}</ul>}
      {o && (
        <Front label={`Доставка: ${o.who}`} close={() => setOpen(null)}>
          <div data-testid="finished-open">
            <div className="flex items-start justify-between gap-3"><h2 className="min-w-0 truncate pl-1 pt-1.5 text-xl font-bold">{o.who}</h2><Close on={() => setOpen(null)} /></div>
            <dl className="mt-2 divide-y divide-zinc-100 px-1">
              {line("Куда", <span className="break-words font-semibold">{o.place}</span>)}
              {line(o.off ? "Отменён" : "Доставлено", <span className="flex flex-wrap items-baseline justify-between gap-x-3">{o.at}{o.diff && <b data-testid="in-time" className={o.diff.late ? "text-red-600" : "text-emerald-600"}>{o.diff.text}</b>}</span>)}
              {line("Что везли", <Goods items={o.items} />)}
              {o.cash && line("Оплата", o.cash)}
              {!o.off && line("Вы заработали", <b className="text-lg text-emerald-600">{o.fee}</b>)}
              {!o.off && line("Код заказа", o.code)}
              {o.note && line("Комментарий", o.note)}
            </dl>
          </div>
        </Front>
      )}
    </>
  );
}
