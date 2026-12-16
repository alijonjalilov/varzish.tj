"use client";
import { useState, useTransition } from "react";
import { Check, Loader2, ExternalLink } from "lucide-react";
import clsx from "clsx";
import { setTheme } from "@/app/admin/actions/manage";

type T = "energy" | "court";
const THEMES: { key: T; name: string; text: string }[] = [
  { key: "energy", name: "Энергия", text: "Яркий оранжевый, тёмное меню, цветные плитки видов спорта и цветной фон у товара. Смело и динамично." },
  { key: "court", name: "Корт", text: "Светлый кремовый фон, белые карточки, оливковые кнопки и тонкие иконки. Спокойно и премиально." },
];

/** Schematic previews (not screenshots) so the owner sees the character of each design at a glance. */
function Preview({ k }: { k: T }) {
  const court = k === "court";
  const bg = court ? "#F6F5F1" : "#F4F1ED", accent = court ? "#5C6347" : "#D42800";
  return (
    <div className="overflow-hidden rounded-xl border border-zinc-200" style={{ background: bg }} aria-hidden>
      <div className="flex items-center gap-2 px-3 py-2" style={{ background: court ? "#fff" : bg }}>
        <span className="h-2.5 w-12 rounded" style={{ background: court ? "#141414" : accent }} />
        <span className="mx-auto flex gap-1.5 rounded-full px-2 py-1" style={{ background: court ? "transparent" : "#1E1A17" }}>
          {[0, 1, 2, 3].map((i) => <span key={i} className="h-1.5 w-6 rounded" style={{ background: court ? "#9A9A94" : i === 0 ? accent : "#8a807a" }} />)}
        </span>
        <span className="size-4 rounded-full" style={{ background: court ? accent : "#111" }} />
      </div>
      <div className="m-2 h-24 rounded-lg p-3" style={{ background: court ? "linear-gradient(135deg,#F2F1EC,#E3E1D8)" : "radial-gradient(circle at 70% 40%, #FF7A45, #D42800 60%, #8A1A00)" }}>
        <span className="block h-3 w-28 rounded" style={{ background: court ? "#141414" : "#fff" }} />
        <span className="mt-1.5 block h-3 w-20 rounded" style={{ background: court ? "#141414" : "#fff" }} />
        <span className="mt-3 block h-4 w-16 rounded-full" style={{ background: court ? accent : "#fff" }} />
      </div>
      <div className="mx-2 grid grid-cols-4 gap-1.5">
        {["#3BAF5C", "#2F6FE4", "#E4572E", "#8E44AD"].map((c, i) => <span key={i} className="h-7 rounded-md" style={court ? { background: "#fff", border: "1px solid #E6E4DE" } : { background: c }} />)}
      </div>
      <div className="m-2 grid grid-cols-4 gap-1.5">
        {[0, 1, 2, 3].map((i) => <span key={i} className="h-14 rounded-md bg-white" style={{ border: court ? "1px solid #E6E4DE" : "none" }} />)}
      </div>
      <div className="h-6" style={{ background: court ? "#fff" : "#1E1A17", borderTop: court ? "1px solid #ECEAE4" : "none" }} />
    </div>
  );
}

export function ThemePicker({ current }: { current: T }) {
  const [active, setActive] = useState<T>(current);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {THEMES.map((t) => {
        const on = active === t.key;
        return (
          <section key={t.key} className={clsx("rounded-2xl border-2 bg-white p-4 transition", on ? "border-brand" : "border-zinc-200")}>
            <Preview k={t.key} />
            <div className="mt-4 flex items-start justify-between gap-3">
              <div><h2 className="font-display text-xl font-bold">«{t.name}»</h2><p className="mt-1 text-sm text-zinc-500">{t.text}</p></div>
              {on ? <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-semibold text-emerald-700"><Check className="size-4" />Включён</span> : (
                <button type="button" disabled={pending} onClick={() => start(async () => { setErr(null); const r = await setTheme(t.key); if (r.ok) setActive(t.key); else setErr(r.error ?? "Ошибка"); })}
                  className="flex h-10 shrink-0 items-center gap-2 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white disabled:opacity-60">
                  {pending && <Loader2 className="size-4 animate-spin" />}Включить
                </button>
              )}
            </div>
          </section>
        );
      })}
      {err && <p className="text-sm text-red-600 md:col-span-2">{err}</p>}
      <a href="/ru" target="_blank" rel="noopener" className="flex w-fit items-center gap-2 text-sm font-semibold text-brand md:col-span-2"><ExternalLink className="size-4" />Открыть сайт и посмотреть</a>
    </div>
  );
}
