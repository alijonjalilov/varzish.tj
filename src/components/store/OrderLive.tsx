"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Star } from "lucide-react";
import clsx from "clsx";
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
  return <span className="inline-flex items-center gap-1.5 text-xs text-muted"><span className="relative flex size-2"><span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60" /><span className="relative inline-flex size-2 rounded-full bg-emerald-500" /></span>{label}</span>;
}

type Item = { productSlug: string | null; name: string; imageUrl: string | null };
export function ReceivedPrompt({ token, answered, locale, t, items }: { token: string; answered: boolean | null; locale: string; t: Dict["order"]; items: Item[] }) {
  const [ans, setAns] = useState<boolean | null>(answered);
  const [pending, start] = useTransition();
  const router = useRouter();
  const reviewable = items.filter((i) => i.productSlug);
  return (
    <section className="mt-6 rounded-[28px] bg-white p-6 shadow-soft">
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
