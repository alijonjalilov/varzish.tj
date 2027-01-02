"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";

const PHONE = { w: 390, h: 844, edge: 12 }, DESK = { w: 1440, h: 900, edge: 14, foot: 64 };

/** The shop as customers see it: a phone on the left, a computer on the right, both alive, all on one screen without scrolling. */
export default function PhoneView() {
  const phone = useRef<HTMLIFrameElement>(null), desk = useRef<HTMLIFrameElement>(null);
  const [fit, setFit] = useState<{ p: number; d: number } | null>(null);
  useEffect(() => {
    const on = () => {
      const narrow = window.innerWidth < 900, W = window.innerWidth - 48, H = window.innerHeight - 88;
      const ph = PHONE.h + 2 * PHONE.edge, pw = PHONE.w + 2 * PHONE.edge, dw = DESK.w + 2 * DESK.edge, dh = DESK.h + 2 * DESK.edge + DESK.foot;
      if (narrow) return setFit({ d: W / dw, p: Math.min(1, (H - (W / dw) * dh - 24) / ph) });
      const p = Math.min(1, H / ph, (W * 0.34) / pw);
      setFit({ p, d: Math.min(1, H / dh, (W - pw * p - 40) / dw) });
    };
    on(); window.addEventListener("resize", on); return () => window.removeEventListener("resize", on);
  }, []);
  // no scrollbar inside the phone (a style sheet outside the page's own HTML, so the site's start-up isn't disturbed)
  useEffect(() => {
    const id = setInterval(() => {
      try {
        const w = phone.current?.contentWindow as (Window & typeof globalThis) | null, doc = w?.document as (Document & { vzPhone?: boolean }) | undefined;
        if (!w || !doc?.body || doc.vzPhone) return;
        doc.vzPhone = true; const c = new w.CSSStyleSheet(); c.replaceSync("html{scrollbar-width:none}::-webkit-scrollbar{display:none}"); doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, c];
      } catch { /* another site is open inside */ }
    }, 200);
    return () => clearInterval(id);
  }, []);
  // a new version of the site went live → both screens show it
  useEffect(() => {
    let v: string | null = null;
    const check = async () => {
      try { const n = (await (await fetch("/api/health", { cache: "no-store" })).json()).v as string; if (v && n !== v) for (const f of [phone, desk]) f.current?.contentWindow?.location.reload(); v = n; } catch { /* the site is restarting */ }
    };
    check(); const id = setInterval(check, 15_000); return () => clearInterval(id);
  }, []);
  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <div className="flex h-16 shrink-0 items-center px-4"><a href="/admin" data-testid="phone-exit" className="flex h-11 items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold shadow-sm transition hover:bg-zinc-50"><ArrowLeft className="size-4" />На панель управления</a></div>
      <div className="flex min-h-0 flex-1 items-center justify-center gap-10 px-6 pb-6 max-[899px]:flex-col-reverse max-[899px]:gap-6" style={{ visibility: fit ? undefined : "hidden" }}>
        <div className="relative shrink-0" style={{ width: (PHONE.w + 2 * PHONE.edge) * (fit?.p ?? 0.5), height: (PHONE.h + 2 * PHONE.edge) * (fit?.p ?? 0.5) }}>
          <div className="absolute left-0 top-0 origin-top-left rounded-[54px] bg-zinc-900 p-3 shadow-[0_30px_60px_-20px_rgb(0_0_0/.45)]" style={{ width: PHONE.w + 2 * PHONE.edge, height: PHONE.h + 2 * PHONE.edge, transform: `scale(${fit?.p ?? 0.5})` }}>
            <iframe ref={phone} src="/ru" aria-label="Сайт на телефоне" data-testid="phone-frame" className="block size-full rounded-[42px] border-0 bg-white" />
          </div>
        </div>
        <div className="relative shrink-0" style={{ width: (DESK.w + 2 * DESK.edge) * (fit?.d ?? 0.5), height: (DESK.h + 2 * DESK.edge + DESK.foot) * (fit?.d ?? 0.5) }}>
          <div className="absolute left-0 top-0 origin-top-left" style={{ width: DESK.w + 2 * DESK.edge, transform: `scale(${fit?.d ?? 0.5})` }}>
            <div className="rounded-[26px] bg-zinc-900 shadow-[0_30px_60px_-20px_rgb(0_0_0/.45)]" style={{ padding: DESK.edge, height: DESK.h + 2 * DESK.edge }}><iframe ref={desk} src="/ru" aria-label="Сайт на компьютере" data-testid="desk-frame" className="block size-full rounded-[14px] border-0 bg-white" /></div>
            <div aria-hidden className="mx-auto h-10 w-56 bg-zinc-400" /><div aria-hidden className="mx-auto h-4 w-[420px] rounded-full bg-zinc-400" />
          </div>
        </div>
      </div>
    </div>
  );
}
