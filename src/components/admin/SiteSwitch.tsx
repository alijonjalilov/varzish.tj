"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Check, Eye, Loader2, Lock, LockOpen, PencilLine, Sparkles, Type, X } from "lucide-react";
import clsx from "clsx";
import { setClosed } from "@/app/admin/actions/manage";
import { ClosedView } from "@/app/closed/ClosedView";
import { Scene } from "@/app/closed/Scene";
import { SCENES, type SceneKey } from "@/lib/closed-scenes";
import { CLOSED_TEXTS, closedText, type ClosedMsg } from "@/lib/closed-texts";
import { Btn, Field, inputCls } from "./ui";
import { useAct } from "./editors";

export type SiteState = { closed: boolean; msg: ClosedMsg | null; scene: SceneKey; rotate: boolean; insta: string | null };

/** The lock on the Dashboard: green and open, or red and closed. Tap — what customers read, how it looks, and the button itself. */
export function SiteLock({ closed, msg, scene, rotate, insta }: SiteState) {
  const [open, setOpen] = useState(false);
  const sp = useSearchParams(), path = usePathname(), router = useRouter();
  // the same lock in the shop's header leads here
  const asked = sp.get("lock") === "1";
  useEffect(() => { if (asked) { setOpen(true); router.replace(path, { scroll: false }); } }, [asked, path, router]);
  const label = closed ? "Сайт закрыт для покупателей" : "Сайт открыт";
  return (
    <>
      <button type="button" data-testid="site-lock" data-closed={closed || undefined} onClick={() => setOpen(true)} aria-label={label} title={label} className={clsx("flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold text-white transition active:scale-95", closed ? "bg-red-600 hover:bg-red-700" : "bg-emerald-600 hover:bg-emerald-700")}>{closed ? <Lock className="size-4" /> : <LockOpen className="size-4" />}{closed ? "Сайт закрыт" : "Сайт открыт"}</button>
      {open && createPortal(<Sheet closed={closed} msg={msg} scene={scene} rotate={rotate} insta={insta} close={() => setOpen(false)} />, document.body)}
    </>
  );
}

function Sheet({ closed, msg, scene, rotate, insta, close }: SiteState & { close: () => void }) {
  const a = useAct();
  const own = !!msg && "title" in msg, now = closedText(msg);
  const [key, setKey] = useState(own ? "own" : msg && "key" in msg ? msg.key : CLOSED_TEXTS[0].key);
  const [title, setTitle] = useState(now.title.ru), [text, setText] = useState(now.text.ru);
  const [tab, setTab] = useState<"text" | "anim">("text"), [sc, setSc] = useState<SceneKey>(scene), [turn, setTurn] = useState(rotate);
  const x = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    x.current?.focus(); document.body.style.overflow = "hidden";
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", esc); return () => { document.removeEventListener("keydown", esc); document.body.style.overflow = ""; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const pick = (k: string) => { setKey(k); const t = CLOSED_TEXTS.find((c) => c.key === k); if (t) { setTitle(t.title.ru); setText(t.text.ru); } else { setTitle(""); setText(""); } };
  const edit = (f: () => void) => { f(); setKey("own"); }; // a changed ready-made text becomes his own
  const send = () => a.run(() => setClosed(true, key === "own" ? { title, text } : { key }, sc, turn), closed ? undefined : close);
  const changed = closed && (title !== now.title.ru || text !== now.text.ru || sc !== scene || turn !== rotate);
  const look = { title: title || "Заголовок", text, insta, instaLabel: "Мы в Instagram", scene: sc, rotate: turn, locale: "ru" as const };
  return (
    <div className="anim-fade-in fixed inset-0 z-[70] flex items-end justify-center bg-black/45 sm:items-center sm:p-6" onClick={close}>
      <div role="dialog" aria-modal="true" aria-label="Открыть или закрыть сайт" data-testid="site-sheet" onClick={(e) => e.stopPropagation()} className="anim-fade-up flex max-h-[92dvh] w-full max-w-5xl flex-col rounded-t-[30px] bg-white sm:rounded-[30px]">
        <div className="flex items-center gap-3 px-6 pb-3 pt-5">
          <span className={clsx("grid size-10 shrink-0 place-items-center rounded-full text-white", closed ? "bg-red-600" : "bg-emerald-600")}>{closed ? <Lock className="size-5" /> : <LockOpen className="size-5" />}</span>
          <h2 className="flex-1 font-display text-2xl font-extrabold">{closed ? "Сайт закрыт" : "Сайт открыт"}</h2>
          <button ref={x} type="button" onClick={close} aria-label="Закрыть окно" className="grid size-11 place-items-center rounded-full bg-zinc-100"><X className="size-5" /></button>
        </div>
        <div className="grid gap-x-8 gap-y-6 overflow-y-auto px-6 pb-6 pt-1 md:grid-cols-[1fr_320px]">
          <div className="space-y-5">
            <div role="tablist" aria-label="Что настроить" className="flex rounded-full bg-zinc-100 p-1 text-[15px] font-semibold">
              {([["text", "Текст", Type], ["anim", "Анимация", Sparkles]] as const).map(([k, l, I]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={clsx("flex h-11 flex-1 items-center justify-center gap-2 rounded-full transition", tab === k ? "bg-white shadow-sm" : "text-zinc-500 hover:text-zinc-900")}><I className="size-4" />{l}</button>)}
            </div>
            {tab === "anim" ? (<>
              <label className="flex cursor-pointer items-center gap-3 rounded-2xl bg-zinc-100 px-4 py-3"><input type="checkbox" name="closed-rotate" checked={turn} onChange={(e) => setTurn(e.target.checked)} className="size-5 shrink-0 accent-zinc-900" /><span className="leading-snug"><b className="block text-[15px] font-semibold">Менять анимацию каждые 30 секунд</b><span className="text-sm text-zinc-500">{turn ? "Начнём с выбранной и покажем все по кругу" : "Сейчас всегда показываем только выбранную"}</span></span></label>
              <div data-testid="scenes" className="grid grid-cols-2 gap-2.5 p-0.5 md:max-h-[360px] md:overflow-y-auto md:overscroll-contain lg:grid-cols-3">
                {SCENES.map((c) => <button key={c.key} type="button" aria-pressed={sc === c.key} onClick={() => setSc(c.key)} className={clsx("relative rounded-[20px] bg-sand p-2.5 pb-3 text-sm font-semibold transition", sc === c.key ? "ring-2 ring-zinc-900" : "hover:brightness-95")}><Scene k={c.key} className="mx-auto h-24 w-full" /><span className="mt-1.5 block leading-tight">{c.name}</span>{sc === c.key && <span className="absolute right-2 top-2 grid size-6 place-items-center rounded-full bg-zinc-900 text-white"><Check className="size-3.5" strokeWidth={3} /></span>}</button>)}
              </div>
            </>) : <>
            <div>
              <p className="mb-2.5 font-semibold">{closed ? "Что сейчас читают покупатели" : "Что увидят покупатели, если закрыть"}</p>
              <div className="flex flex-wrap gap-2">
                {CLOSED_TEXTS.map((c) => <button key={c.key} type="button" aria-pressed={key === c.key} onClick={() => pick(c.key)} className={clsx("flex h-11 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition", key === c.key ? "bg-zinc-900 text-white" : "bg-zinc-100 hover:bg-zinc-200")}>{key === c.key && <Check className="size-4" />}{c.title.ru}</button>)}
                <button type="button" aria-pressed={key === "own"} onClick={() => pick("own")} className={clsx("flex h-11 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition", key === "own" ? "bg-zinc-900 text-white" : "border border-dashed border-zinc-300 hover:border-zinc-500")}><PencilLine className="size-4" />Свой текст</button>
              </div>
            </div>
            <Field label="Заголовок"><input name="closed-title" value={title} maxLength={60} onChange={(e) => edit(() => setTitle(e.target.value))} placeholder="Например: скоро откроемся" className={inputCls} /></Field>
            <Field label="Текст под ним" hint="На таджикский и английский переведём сами"><textarea name="closed-text" rows={3} value={text} maxLength={240} onChange={(e) => edit(() => setText(e.target.value))} className={clsx(inputCls, "h-auto py-2.5")} /></Field>
            </>}
            {a.err && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{a.err}</p>}
            <div className="flex flex-wrap gap-2.5">
              {closed && <Btn type="button" disabled={a.pending} onClick={() => a.run(() => setClosed(false), close)} className="h-12 bg-emerald-600 px-6 hover:bg-emerald-700">{a.pending ? <Loader2 className="size-4 animate-spin" /> : <LockOpen className="size-4" />}Открыть сайт</Btn>}
              {(!closed || changed) && <Btn type="button" variant={closed ? "dark" : undefined} disabled={a.pending || title.trim().length < 2} onClick={send} className={clsx("h-12 px-6", !closed && "bg-red-600 hover:bg-red-700")}>{a.pending ? <Loader2 className="size-4 animate-spin" /> : closed ? <Check className="size-4" /> : <Lock className="size-4" />}{closed ? "Сохранить" : "Закрыть сайт"}</Btn>}
              <a href="/admin/guest" target="_blank" rel="noopener" className="flex h-12 items-center gap-2 rounded-xl border border-zinc-200 px-5 text-sm font-semibold hover:bg-zinc-50"><Eye className="size-4" />Посмотреть как покупатель</a>
            </div>
            <p className="text-sm text-zinc-500">{closed ? "Вы и сотрудники видите сайт как обычно. Страница уже сделанного заказа у покупателя открывается." : "Покупатели не смогут смотреть товары и заказывать, пока вы не откроете сайт снова."}</p>
          </div>
          {/* the real page, drawn at the size of a computer (1280×800) and of a phone (375×760) and made smaller */}
          <figure className="mx-auto flex w-[320px] max-w-full flex-col items-center gap-4">
            <div>
              <div data-testid="closed-preview-desktop" className="h-[202px] w-[314px] overflow-hidden rounded-[14px] border-[7px] border-zinc-900 bg-sand"><div className="h-[802px] w-[1280px] origin-top-left scale-[.2344]"><ClosedView mini="desktop" {...look} /></div></div>
              <div aria-hidden className="mx-auto h-2.5 w-14 bg-zinc-300" /><div aria-hidden className="mx-auto h-1.5 w-28 rounded-full bg-zinc-300" />
            </div>
            <div data-testid="closed-preview" className="h-[352px] w-[180px] overflow-hidden rounded-[28px] border-[6px] border-zinc-900 bg-sand"><div className="h-[759px] w-[375px] origin-top-left scale-[.448]"><ClosedView mini="phone" {...look} /></div></div>
            <figcaption className="text-center text-sm text-zinc-500">Так выглядит у покупателя</figcaption>
          </figure>
        </div>
      </div>
    </div>
  );
}
