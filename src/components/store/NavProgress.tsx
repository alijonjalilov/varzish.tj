"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

/** Red line under the header while the next page is on its way; for a list of products — grey cards in its place. */
export function NavProgress() {
  const path = usePathname(), query = useSearchParams().toString();
  const [to, setTo] = useState<string | null>(null);
  useEffect(() => { setTo(null); }, [path, query]);
  useEffect(() => {
    let wait: ReturnType<typeof setTimeout>, stop: ReturnType<typeof setTimeout>;
    const click = (e: MouseEvent) => {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download") || a.origin !== window.location.origin || a.pathname + a.search === window.location.pathname + window.location.search) return;
      const from = window.location.href, next = a.pathname;
      clearTimeout(wait); clearTimeout(stop);
      wait = setTimeout(() => { if (window.location.href === from) setTo(next); }, 220); // a fast page shows no line at all
      stop = setTimeout(() => setTo(null), 10_000);
    };
    document.addEventListener("click", click, true);
    return () => { document.removeEventListener("click", click, true); clearTimeout(wait); clearTimeout(stop); };
  }, [path, query]);
  if (!to) return null;
  const list = /^\/(tg|ru|en)\/(catalog|c\/[^/]+)$/.test(to) && to !== path;
  return (
    <>
      <div role="progressbar" aria-label="…" data-testid="nav-progress" className="fixed inset-x-0 top-0 z-[60] h-1 overflow-hidden"><span className="anim-nav block h-full rounded-r-full bg-brand" /></div>
      {list && (
        <div aria-hidden data-testid="nav-skeleton" className="anim-fade-in fixed inset-0 z-30 overflow-hidden bg-sand px-4 pt-24 md:px-6">
          <div className="mx-auto max-w-[1400px]"><div className="skeleton h-8 w-44 rounded-full" />
            <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 lg:gap-5">{Array.from({ length: 8 }, (_, i) => <div key={i} className="rounded-[20px] bg-white p-2.5 pb-4"><div className="skeleton aspect-square rounded-2xl" /><div className="skeleton mt-3.5 h-3.5 rounded-full" /><div className="skeleton mt-2 h-3.5 w-3/5 rounded-full" /></div>)}</div></div>
        </div>
      )}
    </>
  );
}
