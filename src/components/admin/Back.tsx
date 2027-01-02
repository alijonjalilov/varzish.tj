"use client";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

/** Round arrow: back to exactly where he came from (the same tab, search and day). `home` — when the page was opened by a link in a new tab. */
export function Back({ home }: { home: string }) {
  const router = useRouter();
  return <button type="button" data-testid="back-to-list" aria-label="Назад" title="Назад" onClick={() => (window.history.length > 1 ? router.back() : router.push(home))} className="grid size-11 shrink-0 place-items-center rounded-full bg-white shadow-[0_1px_2px_rgb(0_0_0/0.06)] transition hover:bg-zinc-100 active:scale-95"><ArrowLeft className="size-5" /></button>;
}
