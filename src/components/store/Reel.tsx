"use client";
import { useEffect, useState } from "react";

/** A small window where the options slide up one after another, hinting that there is something to choose. */
export function Reel({ items, offset = 0 }: { items: React.ReactNode[]; offset?: number }) {
  const [i, setI] = useState(0);
  const n = items.length;
  useEffect(() => {
    if (n < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let id: ReturnType<typeof setInterval> | undefined;
    const step = () => { if (document.visibilityState === "visible") setI((x) => (x >= n ? 1 : x + 1)); };
    const start = setTimeout(() => { id = setInterval(step, 2800); }, offset);
    return () => { clearTimeout(start); clearInterval(id); };
  }, [n, offset]);
  // the first item is repeated at the end; once it is in the window we jump back to the real first one unnoticed
  return (
    <span aria-hidden data-testid="reel" className="block size-11 overflow-hidden rounded-full">
      <span className="block" style={{ transform: `translateY(${-i * 44}px)`, transition: i === 0 ? "none" : `transform 900ms cubic-bezier(.45,.05,.25,1)` }} onTransitionEnd={() => { if (i >= n) setI(0); }}>
        {[...items, items[0]].map((x, k) => <span key={k} className="grid size-11 place-items-center">{x}</span>)}
      </span>
    </span>
  );
}
