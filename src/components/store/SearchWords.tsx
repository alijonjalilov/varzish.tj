"use client";
import { useEffect, useState } from "react";

/** «Поиск: бутсы → мяч → гантели»: shown over an empty search field, one word at a time. */
export function SearchWords({ text, className }: { text: { prefix: string; words: string[] }; className?: string }) {
  const [i, setI] = useState(0);
  const n = text.words.length;
  useEffect(() => {
    if (n < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => { if (document.visibilityState === "visible") setI((x) => (x >= n ? 1 : x + 1)); }, 2200);
    return () => clearInterval(id);
  }, [n]);
  return (
    <span aria-hidden data-testid="search-words" className={`pointer-events-none absolute inset-y-0 left-0 flex items-center gap-[.35em] whitespace-nowrap text-muted ${className ?? ""}`}>
      <span className="block h-[1.5em] leading-[1.5em]">{text.prefix}</span>
      <span className="block h-[1.5em] overflow-hidden leading-[1.5em]">
        {/* the first word is repeated at the end, then we jump back to it unnoticed */}
        <span className="block" style={{ transform: `translateY(${-i * 1.5}em)`, transition: i === 0 ? "none" : "transform 600ms cubic-bezier(.45,.05,.25,1)" }} onTransitionEnd={() => { if (i >= n) setI(0); }}>
          {[...text.words, text.words[0]].map((w, k) => <span key={k} className="block h-[1.5em]">{w}</span>)}
        </span>
      </span>
    </span>
  );
}
