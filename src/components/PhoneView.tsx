"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { ArrowLeft, LogOut, Check, Copy, MousePointerClick, RotateCw, Trash2, X } from "lucide-react";

type Note = { id: number; path: string; what: string; text: string; x: number; y: number };
const SIZES = [["Обычный", 390, 844], ["Маленький", 360, 680], ["Большой", 430, 932]] as const;
const PAGES = [["Главная", "/ru"], ["Каталог", "/ru/catalog"], ["Корзина", "/ru/cart"], ["Избранное", "/ru/favorites"]] as const;
const KEY = "vz_phone_notes";

/** what was pointed at, in words a person would use */
function describe(el: Element): string {
  const t = (e: Element | null) => (e?.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
  const hit = el.closest("button, a, h1, h2, h3, label, input, select, p, img, dt, dd") ?? el;
  const name = hit.getAttribute("aria-label") || (hit as HTMLInputElement).placeholder || (hit as HTMLImageElement).alt || t(hit);
  const kind: Record<string, string> = { BUTTON: "кнопка", A: "ссылка", H1: "заголовок", H2: "заголовок", H3: "название", IMG: "фото", INPUT: "поле", SELECT: "список" };
  const card = el.closest("main a[href*='/p/']");
  const where = el.closest("header") ? "шапка" : el.closest("footer") ? "подвал" : card && hit !== card ? `карточка «${t(card.querySelector("h3"))}»` : t(el.closest("section")?.querySelector("h1, h2") ?? null);
  return `${kind[hit.tagName] ?? "место"}${name ? ` «${name}»` : ""}${where && where !== name ? ` (${where})` : ""}`;
}

export default function PhoneView() {
  const frame = useRef<HTMLIFrameElement>(null);
  const [size, setSize] = useState(0);
  const [scale, setScale] = useState(1);
  const [path, setPath] = useState("/ru");
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [mark, setMark] = useState(false);
  const [notes, setNotes] = useState<Note[]>([]);
  const [focus, setFocus] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [fresh, setFresh] = useState(false);
  const [, W, H] = SIZES[size];
  const win = () => { try { const w = frame.current?.contentWindow; return w?.document?.body ? w : null; } catch { return null; } };

  useEffect(() => { try { setNotes(JSON.parse(localStorage.getItem(KEY) ?? "[]")); } catch { /* private mode */ } }, []);
  const save = useCallback((fn: (n: Note[]) => Note[]) => setNotes((n) => { const r = fn(n); try { localStorage.setItem(KEY, JSON.stringify(r)); } catch { /* private mode */ } return r; }), []);
  useEffect(() => {
    const fit = () => setScale(Math.min(1, (window.innerHeight - (window.innerWidth < 760 ? 150 : 32)) / (H + 24)));
    fit(); window.addEventListener("resize", fit); return () => window.removeEventListener("resize", fit);
  }, [H]);

  // follow the page inside the phone: address, scroll position, and a phone-like scrollbar
  useEffect(() => {
    const id = setInterval(() => {
      const w = win(); if (!w) return;
      setPath(w.location.pathname + w.location.search);
      setPos((p) => p.x === w.scrollX && p.y === w.scrollY ? p : { x: w.scrollX, y: w.scrollY });
      // a style sheet outside the page's own HTML, so the site's start-up isn't disturbed
      const doc = w.document as Document & { vzPhone?: boolean };
      if (!doc.vzPhone) { doc.vzPhone = true; const c = new (w as Window & typeof globalThis).CSSStyleSheet(); c.replaceSync("html{scrollbar-width:none}::-webkit-scrollbar{display:none}html[data-vz-mark] *{cursor:crosshair!important}"); doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, c]; }
    }, 120);
    return () => clearInterval(id);
  }, []);

  // a new version of the site went live → reload what is shown, in the same place
  useEffect(() => {
    let v: string | null = null;
    const check = async () => {
      try {
        const n = (await (await fetch("/api/health", { cache: "no-store" })).json()).v as string;
        if (v && n !== v) { const w = win(), y = w?.scrollY ?? 0; const f = frame.current; f?.addEventListener("load", () => setTimeout(() => win()?.scrollTo({ top: y, behavior: "instant" as ScrollBehavior }), 300), { once: true }); w?.location.reload(); setFresh(true); setTimeout(() => setFresh(false), 6000); }
        v = n;
      } catch { /* the site is restarting */ }
    };
    check(); const id = setInterval(check, 15_000); return () => clearInterval(id);
  }, []);

  // pointing mode: a tap marks the place instead of pressing it
  useEffect(() => {
    if (!mark) return;
    let w: Window | null = null;
    const pick = (e: MouseEvent) => {
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.type !== "click" || !w) return;
      const id = Date.now(), n = { id, path: w.location.pathname, what: describe(e.target as Element), text: "", x: e.clientX + w.scrollX, y: e.clientY + w.scrollY };
      save((l) => [...l, n]); setFocus(id); setMark(false);
    };
    const types = ["click", "mousedown", "pointerdown"] as const;
    const off = () => { try { types.forEach((t) => w?.removeEventListener(t, pick as EventListener, true)); w?.document.documentElement.removeAttribute("data-vz-mark"); } catch { /* page changed */ } };
    const on = () => { off(); w = win(); types.forEach((t) => w?.addEventListener(t, pick as EventListener, true)); w?.document.documentElement.setAttribute("data-vz-mark", ""); };
    on(); const f = frame.current; f?.addEventListener("load", on);
    return () => { off(); f?.removeEventListener("load", on); };
  }, [mark, save]);

  const go = (p: string) => { const w = win(); if (w) w.location.href = p; };
  const text = notes.map((n, i) => `${i + 1}. ${n.path} — ${n.what}${n.text ? `: ${n.text}` : ""}`).join("\n");
  const copy = async () => { try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* not allowed here */ } };
  const btn = "flex h-10 items-center justify-center gap-2 rounded-xl bg-white px-3 text-[13px] font-semibold shadow-sm transition hover:bg-zinc-50 disabled:opacity-40";

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-4 min-[760px]:flex-row min-[760px]:gap-10">
      <div style={{ width: (W + 24) * scale, height: (H + 24) * scale }} className="relative shrink-0">
        <div style={{ width: W + 24, height: H + 24, transform: `scale(${scale})`, transformOrigin: "0 0" }} className="absolute left-0 top-0 rounded-[54px] bg-zinc-900 p-3 shadow-[0_30px_60px_-20px_rgb(0_0_0/.45)]">
          <div className="relative size-full overflow-hidden rounded-[42px] bg-white">
            <iframe ref={frame} src="/ru" aria-label="Сайт на телефоне" data-testid="phone-frame" className="block size-full border-0" />
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              {notes.map((n, i) => n.path === path.split("?")[0] && <span key={n.id} className="absolute grid size-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white bg-blue-600 text-xs font-bold text-white shadow-lg" style={{ left: n.x - pos.x, top: n.y - pos.y }}>{i + 1}</span>)}
            </div>
            {mark && <p className="pointer-events-none absolute inset-x-6 top-4 rounded-full bg-blue-600 py-2.5 text-center text-sm font-semibold text-white shadow-lg">Нажмите на место, которое нужно изменить</p>}
            {fresh && <p role="status" className="pointer-events-none absolute inset-x-6 top-4 rounded-full bg-emerald-600 py-2.5 text-center text-sm font-semibold text-white shadow-lg">Сайт обновился</p>}
          </div>
        </div>
      </div>

      <div className="w-full max-w-[320px] space-y-4">
        <a href="/admin" data-testid="phone-exit" className={clsx(btn, "h-12 w-full")}><LogOut className="size-4" /> Выйти в панель управления</a>
        <div className="grid grid-cols-2 gap-1.5">
          <button type="button" className={btn} disabled={path === "/ru"} onClick={() => win()?.history.back()}><ArrowLeft className="size-4" /> Назад</button>
          <button type="button" className={btn} onClick={() => win()?.location.reload()}><RotateCw className="size-4" /> Обновить</button>
          {PAGES.map(([l, p]) => <button key={p} type="button" aria-pressed={path === p} className={clsx(btn, path === p && "ring-2 ring-zinc-900")} onClick={() => go(p)}>{l}</button>)}
        </div>
        <div>
          <p className="mb-1.5 text-xs font-semibold text-zinc-600">Размер телефона</p>
          <div className="grid grid-cols-3 gap-1.5">{SIZES.map(([l], i) => <button key={l} type="button" aria-pressed={size === i} onClick={() => setSize(i)} className={clsx(btn, "px-1", size === i && "ring-2 ring-zinc-900")}>{l}</button>)}</div>
        </div>
        <button type="button" aria-pressed={mark} onClick={() => setMark(!mark)} className={clsx("flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold text-white transition", mark ? "bg-zinc-900" : "bg-blue-600 hover:bg-blue-700")}>{mark ? <><X className="size-4" /> Отмена</> : <><MousePointerClick className="size-4" /> Отметить, что изменить</>}</button>
        {notes.length > 0 && (
          <div className="space-y-2">
            <ol className="max-h-[38vh] space-y-2 overflow-y-auto" data-testid="phone-notes">
              {notes.map((n, i) => (
                <li key={n.id} className="rounded-xl bg-white p-3 shadow-sm">
                  <div className="flex items-start gap-2">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-blue-600 text-xs font-bold text-white">{i + 1}</span>
                    <button type="button" onClick={() => { if (path.split("?")[0] !== n.path) go(n.path); else win()?.scrollTo({ top: Math.max(0, n.y - H / 2) }); }} className="min-w-0 flex-1 text-left text-[13px] leading-snug text-zinc-600 hover:text-zinc-900">{n.what}</button>
                    <button type="button" aria-label={`Удалить отметку ${i + 1}`} onClick={() => save((l) => l.filter((x) => x.id !== n.id))} className="-mr-1 -mt-1 grid size-8 shrink-0 place-items-center rounded-full text-zinc-500 hover:bg-zinc-100 hover:text-red-600"><Trash2 className="size-4" /></button>
                  </div>
                  <textarea rows={2} autoFocus={focus === n.id} value={n.text} aria-label="Что изменить" placeholder="Что изменить? Например: поднять выше"
                    onChange={(e) => save((l) => l.map((x) => x.id === n.id ? { ...x, text: e.target.value } : x))} className="mt-2 w-full resize-none rounded-lg border border-zinc-200 px-2.5 py-2 text-sm outline-none focus:border-blue-600" />
                </li>
              ))}
            </ol>
            <div className="flex gap-1.5">
              <button type="button" onClick={copy} className={clsx(btn, "flex-1")}>{copied ? <><Check className="size-4 text-emerald-600" /> Скопировано</> : <><Copy className="size-4" /> Скопировать список</>}</button>
              <button type="button" onClick={() => save(() => [])} className={btn}>Очистить</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
