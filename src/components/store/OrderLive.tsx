"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Star, XCircle } from "lucide-react";
import clsx from "clsx";
import { myOrders } from "@/lib/client-store";
import { answerReceived } from "@/app/actions/store";
import type { Dict } from "@/lib/i18n";

/** Polls the order fingerprint every second while the tab is visible and re-renders the page when it changes. */
export function OrderLive({ token, version, label }: { token: string; version: string; label: string }) {
  const router = useRouter();
  const last = useRef(version);
  useEffect(() => { last.current = version; }, [version]);
  useEffect(() => {
    let busy = false;
    const tick = async () => {
      if (busy || document.visibilityState !== "visible") return;
      busy = true;
      try {
        const r = await fetch(`/api/order/${token}`, { cache: "no-store" });
        if (r.ok) { const { v } = await r.json(); if (v && v !== last.current) { last.current = v; router.refresh(); } }
      } catch { /* offline — try again next tick */ } finally { busy = false; }
    };
    const id = setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", tick); };
  }, [token, router]);
  return (
    <span role="img" aria-label={label} title={label} data-testid="order-live" className="relative flex size-3 shrink-0">
      <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-70" /><span className="relative inline-flex size-3 rounded-full bg-emerald-500" />
    </span>
  );
}

/** «Thank you» for a couple of seconds, then it folds into a line with the order number and the page moves up. */
export function OrderBanner({ token, isNew, cancelled, number, thanks, text }: { token: string; isNew: boolean; cancelled: boolean; number: string; thanks: string; text: string }) {
  const [big, setBig] = useState(isNew);
  // remember it for «My orders» — but not when staff look at the page from the admin panel
  useEffect(() => { if (new URLSearchParams(window.location.search).get("from") !== "admin") myOrders.add(token); }, [token]);
  useEffect(() => {
    if (!big) return;
    const id = setTimeout(() => { setBig(false); window.history.replaceState(null, "", window.location.pathname); }, 3500);
    return () => clearTimeout(id);
  }, [big]);
  return (
    <div data-testid="order-banner" data-big={big || undefined} className={clsx("relative overflow-hidden text-white transition-all duration-700 ease-[var(--ease-out-expo)]", cancelled ? "bg-zinc-600" : "bg-brand", big ? "rounded-[28px] px-5 py-6" : "rounded-2xl px-4 py-2.5")}>
      <h1 className="flex items-center gap-2.5 font-display text-lg font-extrabold">{cancelled ? <XCircle className="size-6 shrink-0" /> : <CheckCircle2 className="size-6 shrink-0" />}{number}</h1>
      <div className={clsx("grid transition-all duration-700 ease-[var(--ease-out-expo)]", big ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")} aria-hidden={!big}>
        <div className="min-h-0 overflow-hidden"><p className="pt-3 font-display text-2xl font-extrabold sm:text-3xl">{thanks}</p><p className="mt-2 max-w-lg text-sm leading-snug opacity-95">{text}</p></div>
      </div>
    </div>
  );
}

type Item = { productSlug: string | null; name: string; imageUrl: string | null };
export function ReceivedPrompt({ token, answered, locale, t, items }: { token: string; answered: boolean | null; locale: string; t: Dict["order"]; items: Item[] }) {
  const [ans, setAns] = useState<boolean | null>(answered);
  const [pending, start] = useTransition();
  const router = useRouter();
  const reviewable = items.filter((i) => i.productSlug);
  return (
    <section className="mt-3 rounded-[24px] bg-white p-4 shadow-soft sm:p-6 lg:mt-5 lg:rounded-[28px]">
      {ans == null ? (
        <>
          <h2 className="font-display text-xl font-bold">{t.receivedQ}</h2>
          <div className="mt-4 flex gap-3">
            {[true, false].map((v) => (
              <button key={String(v)} disabled={pending} onClick={() => start(async () => { const r = await answerReceived(token, v); setAns(v); if (r.ok) router.refresh(); })}
                className={clsx("h-12 flex-1 rounded-full font-bold transition disabled:opacity-60 sm:flex-none sm:px-10", v ? "bg-brand text-white hover:bg-brand-600" : "bg-sand text-ink hover:bg-line")}>{v ? t.yes : t.no}</button>
            ))}
          </div>
        </>
      ) : (
        <p className="flex items-center gap-2 font-semibold text-emerald-700"><CheckCircle2 className="size-5" />{ans ? t.receivedThanks : t.notReceived}</p>
      )}
      {ans != null && reviewable.length > 0 && (
        <div className="mt-5 border-t border-line pt-5">
          <p className="font-semibold">{t.reviewAsk}</p>
          <div className="mt-3 space-y-2">
            {reviewable.map((i) => (
              <Link key={i.productSlug} href={`/${locale}/p/${i.productSlug}?review=${token}#reviews`} className="flex items-center gap-3 rounded-2xl bg-sand p-3 transition hover:bg-line">
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{i.name}</span>
                <span className="flex shrink-0 items-center gap-1 text-sm font-bold text-brand"><Star className="size-4 fill-amber-400 text-amber-400" />{t.leaveReview}</span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
