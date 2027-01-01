"use client";
import { useEffect, useId, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import clsx from "clsx";
import type { Hint } from "@/lib/places";

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value" | "defaultValue"> & {
  initial?: string;
  /** returns hints for what is typed; the list of places is downloaded on the first tap */
  find: (places: typeof import("@/lib/places"), text: string) => Hint[];
  /** after a hint is taken: text to add so the person can go on typing (", " before the house number) */
  tail?: string;
  onText?: (v: string) => void;
};

/** Text field with a drop-down of suggestions. Anything else can be typed too. */
export function HintInput({ initial = "", find, tail = "", onText, className, ...props }: Props) {
  const [v, setV] = useState(initial);
  const [hints, setHints] = useState<Hint[]>([]);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const turn = useRef(0);
  const id = useId();
  const load = () => import("@/lib/places");

  useEffect(() => {
    const off = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", off); return () => document.removeEventListener("pointerdown", off);
  }, []);

  const type = async (text: string) => {
    setV(text); onText?.(text);
    const n = ++turn.current;
    try {
      const places = await load();
      const list = find(places, text);
      if (n !== turn.current) return;
      setHints(list); setAt(-1); setOpen(list.length > 0 && !list.some((h) => places.plain(h.value) === places.plain(text)));
    } catch { /* offline: just a text field */ }
  };
  const take = (h: Hint) => {
    turn.current++;
    const text = tail && !/\d/.test(v.replace(/^\d+ /, "")) ? h.value + tail : h.value;
    setV(text); onText?.(text); setOpen(false); setHints([]);
    if (tail) { const el = input.current; el?.focus(); requestAnimationFrame(() => el?.setSelectionRange(text.length, text.length)); }
  };
  const key = (e: React.KeyboardEvent) => {
    if (!open) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setAt((i) => (i + (e.key === "ArrowDown" ? 1 : -1) + hints.length + (i < 0 && e.key === "ArrowUp" ? 1 : 0)) % hints.length); }
    else if (e.key === "Enter" && at >= 0) { e.preventDefault(); take(hints[at]); }
    else if (e.key === "Escape" || e.key === "Tab") setOpen(false);
  };
  useEffect(() => { if (at >= 0) document.getElementById(`${id}-${at}`)?.scrollIntoView({ block: "nearest" }); }, [at, id]);

  return (
    <div ref={box} className="relative">
      <input ref={input} {...props} value={v} onChange={(e) => type(e.target.value)} onKeyDown={key} onFocus={() => { load().catch(() => {}); }} onBlur={() => setTimeout(() => { if (document.activeElement !== input.current) setOpen(false); }, 200)}
        autoComplete="off" role="combobox" aria-expanded={open} aria-controls={id} aria-autocomplete="list" aria-activedescendant={at >= 0 ? `${id}-${at}` : undefined} className={className} />
      {open && (
        <ul id={id} role="listbox" className="absolute inset-x-0 top-full z-30 mt-1.5 max-h-60 overflow-y-auto overscroll-contain rounded-2xl border border-line bg-white p-1.5 shadow-lift">
          {hints.map((h, i) => (
            <li key={h.value} id={`${id}-${i}`} role="option" aria-selected={at === i} onPointerDown={(e) => { if (e.pointerType === "mouse") e.preventDefault(); }} onClick={() => take(h)}
              className={clsx("flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-[15px] hover:bg-sand", at === i && "bg-sand")}>
              <MapPin className="size-4 shrink-0 text-muted" /><span className="min-w-0 flex-1">{h.value}</span>{h.note && <span className="shrink-0 text-xs text-muted">{h.note}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
