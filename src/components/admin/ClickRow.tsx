"use client";
import { useRouter } from "next/navigation";
import clsx from "clsx";

/** Table row that opens a page wherever it is clicked (links, buttons and selected text keep working). */
export function ClickRow({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  const router = useRouter();
  const skip = (e: React.MouseEvent) => !!(e.target as Element).closest("a, button, input, label, [role=dialog]") || !!window.getSelection()?.toString();
  return (
    <tr className={clsx("cursor-pointer hover:bg-zinc-50", className)} onMouseEnter={() => router.prefetch(href)}
      onClick={(e) => { if (skip(e)) return; if (e.metaKey || e.ctrlKey) window.open(href, "_blank"); else router.push(href); }}
      onAuxClick={(e) => { if (e.button === 1 && !skip(e)) window.open(href, "_blank"); }}>{children}</tr>
  );
}
