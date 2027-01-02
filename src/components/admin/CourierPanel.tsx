"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Bell, BellRing, Loader2, PackageCheck, Truck } from "lucide-react";
import clsx from "clsx";
import { courierSeen, courierSetStatus } from "@/app/admin/actions/courier";

type Item = { id: number; v: string };
type Note = { id: number; title: string; text: string | null };

function beep() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx(); const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = "sine"; o.frequency.value = 880; g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5);
    o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.55);
  } catch { /* audio blocked until first tap */ }
}

/** Asks the server every 4 s: new changes ring and appear on the page, anything else just refreshes it. */
export function CourierFeed({ items, notices }: { items: Item[]; notices: number[] }) {
  const router = useRouter();
  const known = useRef({ v: "", ids: new Set<number>() });
  const [perm, setPerm] = useState<string>("unsupported");
  const print = (x: Item[]) => x.map((i) => `${i.id}:${i.v}`).join(";");
  useEffect(() => { if ("Notification" in window) setPerm(Notification.permission); }, []);
  useEffect(() => { known.current = { v: print(items), ids: new Set([...known.current.ids, ...notices]) }; }, [items, notices]);
  useEffect(() => {
    let busy = false;
    const tick = async () => {
      if (busy) return; busy = true;
      try {
        const r = await fetch("/api/courier/feed", { cache: "no-store" });
        if (r.status === 403) { router.refresh(); return; }
        if (!r.ok) return;
        const j = (await r.json()) as { items: Item[]; notices: Note[] };
        const fresh = j.notices.filter((n) => !known.current.ids.has(n.id));
        if (!fresh.length && print(j.items) === known.current.v) return;
        known.current = { v: print(j.items), ids: new Set([...known.current.ids, ...fresh.map((n) => n.id)]) };
        if (fresh.length) {
          beep(); navigator.vibrate?.([120, 60, 120]);
          if ("Notification" in window && Notification.permission === "granted" && document.visibilityState !== "visible") for (const n of fresh) { try { new Notification(n.title, { body: n.text ?? "", tag: `n${n.id}` }); } catch { /* not allowed on this phone */ } }
        }
        router.refresh();
      } catch { /* offline: retry next tick */ } finally { busy = false; }
    };
    const id = setInterval(tick, 4000);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", tick); };
  }, [router]);
  if (perm !== "default" && perm !== "denied") return null;
  return (
    <button type="button" disabled={perm === "denied"} onClick={async () => { setPerm(await Notification.requestPermission()); beep(); }} className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-white px-5 text-sm font-semibold disabled:text-zinc-500">
      <Bell className="size-4" />{perm === "denied" ? "Уведомления запрещены в настройках браузера" : "Включить звук и уведомления"}
    </button>
  );
}

/** A change he has to notice: tap opens the delivery, «Понятно» just puts it away. */
export function NoticeCard({ id, title, text, at, href, plain }: Note & { at: string; href: string | null; /** already read: in the list of changes */ plain?: boolean }) {
  const [gone, setGone] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  if (gone && !plain) return null;
  const read = (then?: () => void) => start(async () => { const r = plain ? { ok: true } : await courierSeen(id); if (r.ok) { setGone(true); then?.(); router.refresh(); } });
  return (
    <div data-testid="notice" data-read={plain || undefined} className={clsx("relative rounded-[26px] p-5", plain ? "bg-white" : "anim-fade-up bg-[#EFA94A] text-zinc-950")}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
        {href ? <button type="button" disabled={pending} onClick={() => read(() => router.push(href))} className="text-left text-lg font-bold after:absolute after:inset-0 after:rounded-[26px]">{title}</button> : <b className="text-lg">{title}</b>}
        <span className={clsx("text-sm", plain ? "text-zinc-500" : "text-zinc-900")}>{at}</span>
      </div>
      {text && <p className="mt-1.5 break-words leading-snug">{text}</p>}
      {!plain && <button type="button" disabled={pending} onClick={() => read()} className="relative mt-4 flex h-12 items-center gap-2 rounded-full bg-white px-6 font-semibold">{pending && <Loader2 className="size-4 animate-spin" />}Понятно</button>}
    </div>
  );
}
export function AllSeen() {
  const [pending, start] = useTransition(); const router = useRouter();
  return <button type="button" disabled={pending} onClick={() => start(async () => { if ((await courierSeen("all")).ok) router.refresh(); })} className="flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-zinc-900 px-5 text-sm font-semibold text-white">{pending ? <Loader2 className="size-4 animate-spin" /> : <BellRing className="size-4 max-sm:hidden" />}Всё понятно</button>;
}

export function CourierOrderButtons({ id, status }: { id: number; status: string }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();
  const go = (to: "SHIPPED" | "DELIVERED") => start(async () => {
    setErr(null);
    const r = await courierSetStatus(id, to);
    if (!r.ok) setErr(r.error ?? "Ошибка"); else router.refresh();
  });
  const btn = "flex h-14 w-full items-center justify-center gap-2 rounded-full font-bold text-white transition active:scale-[.99] disabled:opacity-60";
  return (
    <div className="mt-2.5">
      {(status === "CONFIRMED" || status === "PREPARING") && <button type="button" disabled={pending} onClick={() => go("SHIPPED")} className={clsx(btn, "bg-zinc-900")}>{pending ? <Loader2 className="size-4 animate-spin" /> : <Truck className="size-5" />}Забрал заказ, везу</button>}
      {status === "SHIPPED" && <button type="button" disabled={pending} onClick={() => { if (confirm("Заказ передан покупателю?")) go("DELIVERED"); }} className={clsx(btn, "bg-emerald-700")}>{pending ? <Loader2 className="size-4 animate-spin" /> : <PackageCheck className="size-5" />}Доставлен</button>}
      {status === "NEW" && <p className="text-center text-sm text-zinc-600">Ждём подтверждения заказа владельцем</p>}
      {err && <p role="alert" className="mt-2 rounded-2xl bg-red-50 p-3 text-sm text-red-700">{err}</p>}
    </div>
  );
}
