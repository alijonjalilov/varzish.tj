"use client";
import { useEffect } from "react";

/** The page opens by itself as soon as the owner opens the shop again. */
export function Reopen() {
  useEffect(() => {
    const id = setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      try { const r = await fetch("/api/site-state", { cache: "no-store" }); if (r.ok && !(await r.json()).closed) window.location.reload(); } catch { /* offline */ }
    }, 15_000);
    return () => clearInterval(id);
  }, []);
  return null;
}
