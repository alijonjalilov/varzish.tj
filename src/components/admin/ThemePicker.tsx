"use client";
import { useState, useTransition } from "react";
import { ExternalLink, Flame, Leaf, Loader2, Store, Trophy } from "lucide-react";
import clsx from "clsx";
import { setTheme } from "@/app/admin/actions/manage";

type T = "energy" | "court" | "sport" | "shop";
/** each icon wears the colours of its design */
const THEMES = [
  { key: "energy", name: "Энергия", Icon: Flame, bg: "linear-gradient(135deg,#FF7A45,#C42400)", ink: "#fff" },
  { key: "court", name: "Корт", Icon: Leaf, bg: "#E9E7DD", ink: "#5C6347" },
  { key: "shop", name: "Витрина", Icon: Store, bg: "#fff", ink: "#D42800" },
  { key: "sport", name: "Спорт", Icon: Trophy, bg: "#121010", ink: "#FF4B40" },
] as const;

export function ThemePicker({ current }: { current: T }) {
  const [active, setActive] = useState<T>(current);
  const [busy, setBusy] = useState<T | null>(null);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const pick = (k: T) => { setBusy(k); start(async () => { setErr(null); const r = await setTheme(k); if (r.ok) setActive(k); else setErr(r.error ?? "Ошибка"); setBusy(null); }); };
  return (
    <div>
      <div className="grid max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4">
        {THEMES.map(({ key, name, Icon, bg, ink }) => {
          const on = active === key;
          return (
            <button key={key} type="button" data-testid={`theme-${key}`} aria-pressed={on} disabled={pending} onClick={() => !on && pick(key)}
              className={clsx("group flex flex-col items-center rounded-2xl border-2 bg-white px-3 py-4 transition", on ? "cursor-default border-emerald-500" : "border-zinc-200 hover:border-zinc-400", pending && "opacity-70")}>
              <span className="grid size-14 place-items-center rounded-2xl ring-1 ring-black/10" style={{ background: bg, color: ink }}>{busy === key ? <Loader2 className="size-6 animate-spin" /> : <Icon className="size-6" />}</span>
              <span className="mt-2.5 font-semibold">{name}</span>
              {on ? (
                <span className="mt-1 flex items-center gap-1.5 text-[13px] font-semibold text-emerald-700">
                  <span className="relative flex size-2.5"><span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" /><span className="relative inline-flex size-2.5 rounded-full bg-emerald-500" /></span>
                  Активен
                </span>
              ) : <span className="mt-1 text-[13px] text-zinc-500 group-hover:text-zinc-900">Включить</span>}
            </button>
          );
        })}
      </div>
      {err && <p role="alert" className="mt-3 text-sm text-red-600">{err}</p>}
      <a href="/ru" target="_blank" rel="noopener" className="mt-5 flex w-fit items-center gap-2 text-sm font-semibold text-brand"><ExternalLink className="size-4" />Открыть сайт и посмотреть</a>
    </div>
  );
}
