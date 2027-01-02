"use client";
import { useEffect, useRef, useState } from "react";
import { BadgeCheck } from "lucide-react";

/** Green tick next to the reviewer's name; a tap explains what it means. */
export function VerifiedBadge({ title, text }: { title: string; text: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", off); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", off); document.removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <span ref={ref} className="relative inline-flex">
      <button type="button" data-testid="verified" aria-label={title} aria-expanded={open} onClick={() => setOpen(!open)} className="-m-2.5 grid size-10 place-items-center text-emerald-600 active:scale-90"><BadgeCheck className="size-5" /></button>
      {open && (
        <span role="status" className="anim-fold-in absolute -left-8 top-full z-20 mt-2 w-60 rounded-2xl bg-ink p-3.5 text-left text-[13px] font-normal leading-snug text-white shadow-lift">
          <b className="mb-0.5 flex items-center gap-1.5 text-sm"><BadgeCheck className="size-4 text-emerald-400" />{title}</b>{text}
        </span>
      )}
    </span>
  );
}
