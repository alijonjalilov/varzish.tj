"use client";
import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import clsx from "clsx";

type Item = { /** place in the grid on computers */ className?: string; key: string; label: React.ReactNode; node: React.ReactNode };

/** Phones: a row of buttons, each opens its own block (one at a time). On computers the blocks are simply shown. */
export function PhoneFolds({ items, className, initial = null }: { items: Item[]; className?: string; initial?: string | null }) {
  const [open, setOpen] = useState<string | null>(initial);
  // links such as …#reviews must land on an open block
  useEffect(() => { const k = window.location.hash.slice(1); if (items.some((i) => i.key === k)) setOpen(k); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div data-pt-fade className={className}>
      <div className="flex gap-2 lg:hidden">
        {items.map((i) => (
          <button key={i.key} type="button" data-testid={`fold-${i.key}`} aria-expanded={open === i.key} onClick={() => setOpen(open === i.key ? null : i.key)}
            className={clsx("flex h-12 min-w-0 flex-1 items-center justify-between gap-1 rounded-2xl px-3.5 text-[14px] font-semibold transition active:scale-[.98]", open === i.key ? "bg-ink text-white" : "bg-white text-ink shadow-soft")}>
            <span className="flex min-w-0 items-center gap-2 truncate">{i.label}</span>
            <ChevronDown className={clsx("size-4 shrink-0 transition-transform duration-300", open === i.key && "rotate-180")} />
          </button>
        ))}
      </div>
      {items.map((i) => <div key={i.key} className={clsx("min-w-0", i.className, open === i.key ? "anim-fold-in lg:animate-none" : "max-lg:hidden")}>{i.node}</div>)}
    </div>
  );
}
