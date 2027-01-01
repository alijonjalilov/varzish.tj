"use client";
import { useEffect, useRef } from "react";

/** A sideways-scrolling row that gently moves by itself until it is touched, so it is clear there is more to the right. */
export default function ScrollHint({ children, ...p }: React.HTMLAttributes<HTMLElement>) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    // phones only
    if (!el || !window.matchMedia("(max-width: 1023px)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let back = 0;
    const nudge = () => {
      const r = el.getBoundingClientRect();
      if (document.hidden || el.scrollWidth - el.clientWidth < 24 || el.scrollLeft > 2 || r.bottom < 0 || r.top > window.innerHeight) return;
      el.scrollTo({ left: 64, behavior: "smooth" });
      back = window.setTimeout(() => el.scrollTo({ left: 0, behavior: "smooth" }), 750);
    };
    const first = window.setTimeout(nudge, 1400), id = window.setInterval(nudge, 5000);
    const stop = () => { clearTimeout(first); clearTimeout(back); clearInterval(id); };
    const on = ["pointerdown", "touchstart", "wheel", "focusin"] as const;
    on.forEach((e) => el.addEventListener(e, stop, { passive: true }));
    return () => { stop(); on.forEach((e) => el.removeEventListener(e, stop)); };
  }, []);
  return <nav ref={ref} {...p}>{children}</nav>;
}
