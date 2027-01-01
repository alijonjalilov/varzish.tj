"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Re-renders the server page every N seconds while the tab is visible (new orders show up without F5). */
export function AutoRefresh({ seconds = 15, quiet }: { seconds?: number; quiet?: boolean }) {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => { if (document.visibilityState === "visible" && !document.querySelector("input[data-bulk]:checked")) router.refresh(); }, seconds * 1000);
    return () => clearInterval(id);
  }, [router, seconds]);
  return quiet ? null : <span className="text-xs text-zinc-400">обновляется автоматически</span>;
}
