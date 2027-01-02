"use client";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

/** Round arrow: the previous page, or `home` when the page was opened by a direct link. */
export function BackButton({ home, label }: { home: string; label: string }) {
  const router = useRouter();
  return <button type="button" aria-label={label} data-testid="back" onClick={() => window.history.length > 1 ? router.back() : router.push(home)} className="-ml-1 grid size-11 shrink-0 place-items-center rounded-full bg-white text-ink shadow-soft transition active:scale-95"><ArrowLeft className="size-5" /></button>;
}
