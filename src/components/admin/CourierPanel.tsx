"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Bell, BellRing, X, Loader2, PackageCheck, Truck } from "lucide-react";
import { courierSetStatus } from "@/app/admin/actions/courier";

type Item = { id: number; number: string; status: string; v: string };
const ST: Record<string, string> = { NEW: "Новый", CONFIRMED: "Подтверждён", PREPARING: "Готовится", SHIPPED: "Передан доставке", DELIVERED: "Доставлен", CANCELLED: "Отменён" };
type Toast = { key: number; text: string; orderId: number };

// Orders this courier changed himself — don't notify about his own actions
const selfChanged = new Map<number, number>();

function beep() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx(); const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = "sine"; o.frequency.value = 880; g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5);
    o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.55);
  } catch { /* audio blocked until first tap */ }
}

/** Polls the courier's orders every 4 s and raises a visible + audible notification on any change. */
export function CourierFeed({ initial }: { initial: Item[] }) {
  const router = useRouter();
  const known = useRef(new Map(initial.map((i) => [i.id, i])));
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [perm, setPerm] = useState<string>("unsupported");
  useEffect(() => { if ("Notification" in window) setPerm(Notification.permission); }, []);
  useEffect(() => { known.current = new Map(initial.map((i) => [i.id, i])); }, [initial]);

  useEffect(() => {
    let busy = false;
    const tick = async () => {
      if (busy) return; busy = true;
      try {
        const r = await fetch("/api/courier/feed", { cache: "no-store" });
        if (r.status === 403) { router.refresh(); return; }
        if (!r.ok) return;
        const { items } = (await r.json()) as { items: Item[] };
        const next = new Map(items.map((i) => [i.id, i]));
        const msgs: Toast[] = [];
        for (const it of items) {
          const old = known.current.get(it.id);
          const mine = (selfChanged.get(it.id) ?? 0) > Date.now();
          if (!old) msgs.push({ key: Math.random(), orderId: it.id, text: `Новый заказ №${it.number} назначен вам` });
          else if (old.v !== it.v && !mine) msgs.push({ key: Math.random(), orderId: it.id, text: old.status !== it.status ? `Заказ №${it.number}: статус «${ST[it.status] ?? it.status}»` : `Заказ №${it.number} изменён (срок, комментарий или сумма)` });
        }
        for (const [id, old] of known.current) if (!next.has(id) && old.status !== "DELIVERED" && old.status !== "CANCELLED") msgs.push({ key: Math.random(), orderId: id, text: `Заказ №${old.number} снят с вас` });
        known.current = next;
        if (msgs.length) {
          setToasts((t) => [...msgs, ...t].slice(0, 6));
          beep(); navigator.vibrate?.([120, 60, 120]);
          if ("Notification" in window && Notification.permission === "granted" && document.visibilityState !== "visible") {
            for (const m of msgs) new Notification("Varzish — доставка", { body: m.text, tag: `o${m.orderId}` });
          }
          router.refresh();
        }
      } catch { /* offline: retry next tick */ } finally { busy = false; }
    };
    const id = setInterval(tick, 4000);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", tick); };
  }, [router]);

  return (
    <>
      {(perm === "default" || perm === "denied") && (
        <button type="button" onClick={async () => { const p = await Notification.requestPermission(); setPerm(p); beep(); }} className="flex h-10 items-center gap-2 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white">
          <Bell className="size-4" />{perm === "denied" ? "Уведомления запрещены в браузере" : "Включить уведомления"}
        </button>
      )}
      {perm === "granted" && <span className="flex items-center gap-1.5 text-sm text-emerald-700"><BellRing className="size-4" />Уведомления включены</span>}
      <div className="fixed inset-x-3 top-16 z-50 space-y-2 sm:left-auto sm:right-4 sm:w-96" aria-live="assertive">
        {toasts.map((t) => (
          <div key={t.key} className="flex items-start gap-3 rounded-2xl bg-zinc-900 p-4 text-white shadow-2xl ring-2 ring-brand">
            <BellRing className="mt-0.5 size-5 shrink-0 text-brand" />
            <a href={`#o${t.orderId}`} className="flex-1 text-sm font-semibold">{t.text}</a>
            <button type="button" onClick={() => setToasts((x) => x.filter((y) => y.key !== t.key))} aria-label="Закрыть"><X className="size-4 opacity-70" /></button>
          </div>
        ))}
      </div>
    </>
  );
}

export function CourierOrderButtons({ id, status }: { id: number; status: string }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();
  const go = (to: "SHIPPED" | "DELIVERED") => start(async () => {
    setErr(null);
    selfChanged.set(id, Date.now() + 15000);
    const r = await courierSetStatus(id, to);
    if (!r.ok) setErr(r.error ?? "Ошибка"); else router.refresh();
  });
  return (
    <div className="mt-4">
      {(status === "CONFIRMED" || status === "PREPARING") && (
        <button type="button" disabled={pending} onClick={() => go("SHIPPED")} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 font-bold text-white disabled:opacity-60">{pending ? <Loader2 className="size-4 animate-spin" /> : <Truck className="size-5" />}Забрал заказ, везу</button>
      )}
      {status === "SHIPPED" && (
        <button type="button" disabled={pending} onClick={() => { if (confirm("Заказ передан покупателю?")) go("DELIVERED"); }} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 font-bold text-white disabled:opacity-60">{pending ? <Loader2 className="size-4 animate-spin" /> : <PackageCheck className="size-5" />}Доставлен</button>
      )}
      {status === "NEW" && <p className="text-center text-sm text-zinc-500">Ждём подтверждения заказа владельцем</p>}
      {err && <p className="mt-2 rounded-lg bg-red-50 p-2 text-sm text-red-700">{err}</p>}
    </div>
  );
}
