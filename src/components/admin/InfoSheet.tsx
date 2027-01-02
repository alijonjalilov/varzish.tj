"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronRight, X } from "lucide-react";

/** Big button with a short total; everything else opens in a window on tap. */
export function InfoSheet({ icon, title, total, children }: { icon: React.ReactNode; title: string; total: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    close.current?.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", esc); document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", esc); document.body.style.overflow = ""; };
  }, [open]);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex w-full items-center gap-4 rounded-[24px] bg-white p-5 text-left transition hover:shadow-[0_6px_24px_rgb(0_0_0/0.08)]">
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-zinc-100">{icon}</span><span className="min-w-0 flex-1"><b className="block text-lg">{title}</b><span className="text-zinc-500">{total}</span></span><ChevronRight className="size-5 text-zinc-400" />
      </button>
      {open && createPortal(
        <div className="anim-fade-in fixed inset-0 z-[70] flex items-end justify-center bg-black/45 sm:items-center sm:p-6" onClick={() => setOpen(false)}>
          <div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()} className="anim-fade-up flex max-h-[88dvh] w-full max-w-2xl flex-col rounded-t-[30px] bg-white sm:rounded-[30px]">
            <div className="flex items-center justify-between gap-3 px-6 pb-3 pt-5"><h2 className="font-display text-2xl font-extrabold">{title}</h2><button ref={close} type="button" onClick={() => setOpen(false)} aria-label="Закрыть" className="grid size-11 place-items-center rounded-full bg-zinc-100"><X className="size-5" /></button></div>
            <div className="overflow-y-auto px-6 pb-6">{children}</div>
          </div>
        </div>, document.body)}
    </>
  );
}
