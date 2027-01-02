"use client";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { CalendarClock, X } from "lucide-react";

const ROW = 40;
const MONTHS = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
const DAYS = ["вс", "пн", "вт", "ср", "чт", "пт", "сб"];
const two = (n: number) => String(n).padStart(2, "0");
const daysIn = (y: number, m: number) => new Date(y, m + 1, 0).getDate();

/** One column of the iPhone-alarm-like picker: spin it, click a number, or use the arrow keys. */
function Wheel({ label, items, index, onIndex, className }: { label: string; items: string[]; index: number; onIndex: (i: number) => void; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const mine = useRef(false); // the column itself is being spun: don't pull it back
  useEffect(() => { const el = ref.current; if (el && !mine.current && Math.round(el.scrollTop / ROW) !== index) el.scrollTop = index * ROW; }, [index, items.length]);
  useEffect(() => () => clearTimeout(timer.current), []);
  const go = (i: number) => ref.current?.scrollTo({ top: Math.max(0, Math.min(items.length - 1, i)) * ROW, behavior: "smooth" });
  return (
    <div ref={ref} role="spinbutton" tabIndex={0} aria-label={label} aria-valuenow={index} aria-valuemin={0} aria-valuemax={items.length - 1} aria-valuetext={items[index]}
      onKeyDown={(e) => { const d = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0; if (d) { e.preventDefault(); onIndex(Math.max(0, Math.min(items.length - 1, index + d))); } }}
      onScroll={(e) => {
        mine.current = true; clearTimeout(timer.current);
        const el = e.currentTarget;
        // written at once, not after the spin: a quick «Готово» must not lose the last turn
        const i = Math.max(0, Math.min(items.length - 1, Math.round(el.scrollTop / ROW))); if (i !== index) onIndex(i);
        timer.current = setTimeout(() => { mine.current = false; }, 160);
      }}
      className={clsx("no-scrollbar relative h-[200px] snap-y snap-mandatory overflow-y-auto overscroll-contain rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-zinc-900", className)}>
      <div style={{ height: ROW * 2 }} />
      {items.map((x, i) => (
        <div key={x} onClick={() => go(i)} style={{ height: ROW }} className={clsx("grid cursor-pointer snap-center place-items-center whitespace-nowrap text-[17px] tabular-nums transition", i === index ? "font-bold text-zinc-900" : Math.abs(i - index) === 1 ? "text-zinc-500" : "text-zinc-300")}>{x}</div>
      ))}
      <div style={{ height: ROW * 2 }} />
    </div>
  );
}

/** Date and time; value is local time "2027-01-04T17:00" or "". */
export function WheelDate({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", off); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", off); document.removeEventListener("keydown", esc); };
  }, [open]);

  const d = value ? new Date(value) : null;
  // columns can move at the same moment, so each changes only its own part of the latest date
  const now = useRef({ y: 0, m: 0, day: 1, h: 18, min: 0 });
  useEffect(() => { if (value) { const v = new Date(value); const day = v.getDate(); now.current = { y: v.getFullYear(), m: v.getMonth(), day: day === Math.min(now.current.day, daysIn(v.getFullYear(), v.getMonth())) ? now.current.day : day, h: v.getHours(), min: v.getMinutes() }; } }, [value]);
  const put = (part: Partial<typeof now.current>) => {
    const n = (now.current = { ...now.current, ...part });
    onChange(`${n.y}-${two(n.m + 1)}-${two(Math.min(n.day, daysIn(n.y, n.m)))}T${two(n.h)}:${two(n.min)}`);
  };
  const start = () => {
    if (!d) { const n = new Date(); if (n.getHours() >= 16) n.setDate(n.getDate() + 1); put({ y: n.getFullYear(), m: n.getMonth(), day: n.getDate(), h: 18, min: 0 }); }
    setOpen(!open);
  };
  const thisYear = new Date().getFullYear();
  const firstYear = Math.min(thisYear, d?.getFullYear() ?? thisYear);
  const years = Array.from({ length: Math.max(3, (d?.getFullYear() ?? 0) - firstYear + 1) }, (_, i) => firstYear + i);
  const mins = Array.from({ length: 12 }, (_, i) => i * 5);
  const past = !!d && d.getTime() < Date.now();

  return (
    <div ref={box}>
      <div className={clsx("flex h-11 items-center rounded-xl border bg-white transition", open ? "border-zinc-900" : "border-zinc-200")}>
        <button type="button" data-testid="deadline" aria-expanded={open} onClick={start} className="flex h-full min-w-0 flex-1 items-center gap-2.5 px-3 text-left text-sm">
          <CalendarClock className="size-[18px] shrink-0 text-zinc-400" />
          {d ? <span className="truncate font-semibold">{DAYS[d.getDay()]}, {d.getDate()} {MONTHS[d.getMonth()]} {d.getFullYear()}, {two(d.getHours())}:{two(d.getMinutes())}</span> : <span className="text-zinc-400">Выбрать день и время</span>}
        </button>
        {d && <button type="button" onClick={() => { onChange(""); setOpen(false); }} aria-label="Убрать срок" title="Убрать срок" className="grid size-11 shrink-0 place-items-center text-zinc-400 hover:text-zinc-900"><X className="size-4" /></button>}
      </div>
      {past && <p className="mt-1 text-xs font-medium text-amber-700">Это время уже прошло</p>}
      {open && d && (
        <div data-testid="wheels" className="mt-2 rounded-2xl border border-zinc-200 bg-white p-3">
          <div className="relative grid grid-cols-[1fr_1.9fr_1.2fr_1fr_1fr] gap-1">
            <div aria-hidden className="pointer-events-none absolute inset-x-0 top-20 h-10 rounded-xl bg-zinc-100" />
            <Wheel label="День" items={Array.from({ length: daysIn(d.getFullYear(), d.getMonth()) }, (_, i) => String(i + 1))} index={d.getDate() - 1} onIndex={(i) => put({ day: i + 1 })} />
            <Wheel label="Месяц" items={MONTHS} index={d.getMonth()} onIndex={(i) => put({ m: i })} />
            <Wheel label="Год" items={years.map(String)} index={years.indexOf(d.getFullYear())} onIndex={(i) => put({ y: years[i] })} />
            <Wheel label="Часы" items={Array.from({ length: 24 }, (_, i) => two(i))} index={d.getHours()} onIndex={(i) => put({ h: i })} />
            <Wheel label="Минуты" items={mins.map(two)} index={Math.floor(d.getMinutes() / 5)} onIndex={(i) => put({ min: mins[i] })} />
          </div>
          <button type="button" onClick={() => setOpen(false)} className="mt-3 h-11 w-full rounded-xl bg-zinc-900 text-sm font-semibold text-white">Готово</button>
        </div>
      )}
    </div>
  );
}
