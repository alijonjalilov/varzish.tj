"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { useCart } from "@/lib/client-store";
import type { Dict } from "@/lib/i18n";

const choice = () => document.cookie.match(/(?:^|; )vz_ck=([01])/)?.[1] ?? null;
const choose = (v: "0" | "1") => {
  document.cookie = `vz_ck=${v}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax${window.location.protocol === "https:" ? "; secure" : ""}`;
  window.dispatchEvent(new Event("vz-ck"));
};
function sourceOf() {
  try {
    const kept = sessionStorage.getItem("vz_src"); if (kept) return kept;
    const from = `${new URLSearchParams(window.location.search).get("utm_source") ?? ""} ${document.referrer && new URL(document.referrer).host !== window.location.host ? new URL(document.referrer).host : ""} ${/Instagram/.test(navigator.userAgent) ? "instagram" : ""}`.toLowerCase();
    const src = /instagram/.test(from) ? "instagram" : /telegram|t\.me/.test(from) ? "telegram" : /google/.test(from) ? "google" : /yandex|ya\.ru/.test(from) ? "yandex" : /facebook|fb\./.test(from) ? "facebook" : /tiktok/.test(from) ? "tiktok" : from.trim() ? "other" : "direct";
    sessionStorage.setItem("vz_src", src); return src;
  } catch { return "direct"; }
}

/** Cookie bar + our own visitor counter. Nothing is counted until the person taps «Разрешить». */
export function Visits({ locale, t, tabs }: { locale: string; t: Dict["cookies"]; /** the phone has bottom tabs in this design */ tabs: boolean }) {
  const path = usePathname();
  const cart = useCart().length > 0;
  const [answer, setAnswer] = useState<string | null | undefined>(undefined);
  useEffect(() => { const on = () => setAnswer(choice()); const id = setTimeout(on, 1200); window.addEventListener("vz-ck", on); return () => { clearTimeout(id); window.removeEventListener("vz-ck", on); }; }, []);
  const stage = /\/order\//.test(path) ? 0 : /\/checkout/.test(path) ? 3 : cart ? 2 : /\/p\//.test(path) ? 1 : 0;
  const seen = useRef("");
  useEffect(() => {
    if (answer !== "1") return;
    const ordered = /\/order\//.test(path) && new URLSearchParams(window.location.search).has("new");
    const send = (view: boolean) => { fetch("/api/track", { method: "POST", keepalive: true, headers: { "content-type": "application/json" }, body: JSON.stringify({ stage: ordered ? 4 : stage, view, source: sourceOf(), mobile: window.innerWidth < 1024 }) }).catch(() => {}); };
    send(seen.current !== path); seen.current = path;
    const id = setInterval(() => { if (document.visibilityState === "visible") send(false); }, 120_000); // «сейчас на сайте»
    return () => clearInterval(id);
  }, [answer, path, stage]);

  if (answer !== null || /\/(checkout|cart|account|order|orders)(\/|$)/.test(path)) return null;
  const btn = "h-12 flex-1 rounded-full px-3 text-[15px] font-semibold transition active:scale-[.98]";
  return (
    <div data-testid="cookies" role="region" aria-label={t.title} className={clsx("anim-fade-up fixed inset-x-3 z-[45] mx-auto max-w-md rounded-[26px] bg-ink p-5 text-white shadow-2xl lg:bottom-6 lg:left-6 lg:right-auto lg:mx-0", /\/p\//.test(path) ? "bottom-[92px]" : tabs ? "bottom-[72px]" : "bottom-3")}>
      <p className="text-[17px] font-semibold">{t.title}</p>
      <p className="mt-1.5 text-[15px] leading-snug text-white/80">{t.text} <Link href={`/${locale}/info/privacy`} className="underline underline-offset-2">{t.more}</Link></p>
      <div className="mt-4 flex gap-2"><button type="button" onClick={() => choose("1")} className={clsx(btn, "bg-white text-ink")}>{t.yes}</button><button type="button" onClick={() => choose("0")} className={clsx(btn, "border-2 border-white/40")}>{t.no}</button></div>
    </div>
  );
}

/** On the privacy page: change the answer given in the cookie bar. */
export function CookieChoice({ t }: { t: Dict["cookies"] }) {
  const [v, setV] = useState<string | null>(null);
  useEffect(() => { const on = () => setV(choice()); on(); window.addEventListener("vz-ck", on); return () => window.removeEventListener("vz-ck", on); }, []);
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-sand p-4"><span className="flex-1 font-medium">{t.count}</span>
      {(["1", "0"] as const).map((x) => <button key={x} type="button" aria-pressed={v === x} onClick={() => choose(x)} className={clsx("h-11 rounded-full px-5 text-sm font-semibold", v === x ? "bg-ink text-white" : "bg-white")}>{x === "1" ? t.yes : t.no}</button>)}</div>
  );
}
