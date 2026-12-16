"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2, Loader2, X } from "lucide-react";
import { deleteOrders } from "@/app/admin/actions/manage";

/** Bar for bulk actions on the orders table. Rows carry <input data-bulk value=id>, the header <input data-bulk-all>. */
export function OrdersBulkBar() {
  const [ids, setIds] = useState<number[]>([]);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const router = useRouter();
  useEffect(() => {
    const boxes = () => Array.from(document.querySelectorAll<HTMLInputElement>("input[data-bulk]"));
    const sync = () => {
      const all = boxes(); const checked = all.filter((b) => b.checked).map((b) => Number(b.value));
      setIds(checked);
      const head = document.querySelector<HTMLInputElement>("input[data-bulk-all]");
      if (head) { head.checked = all.length > 0 && checked.length === all.length; head.indeterminate = checked.length > 0 && checked.length < all.length; }
    };
    const onChange = (e: Event) => {
      const t = e.target as HTMLInputElement;
      if (t.matches("input[data-bulk-all]")) boxes().forEach((b) => { b.checked = t.checked; });
      if (t.matches("input[data-bulk], input[data-bulk-all]")) sync();
    };
    document.addEventListener("change", onChange);
    sync();
    return () => document.removeEventListener("change", onChange);
  }, []);
  const clear = () => { document.querySelectorAll<HTMLInputElement>("input[data-bulk], input[data-bulk-all]").forEach((b) => { b.checked = false; b.indeterminate = false; }); setIds([]); };
  if (!ids.length && !msg) return null;
  return (
    <div className="sticky top-16 z-20 mb-3 flex flex-wrap items-center gap-3 rounded-2xl bg-zinc-900 px-4 py-3 text-sm text-white shadow-xl">
      {ids.length > 0 ? (
        <>
          <span className="font-semibold">Выбрано: {ids.length}</span>
          <button type="button" disabled={pending} onClick={() => {
            if (!confirm(`Удалить выбранные заказы (${ids.length})? Они исчезнут навсегда вместе с историей. Отменить нельзя.`)) return;
            start(async () => {
              const r = await deleteOrders(ids);
              if (r.ok) { clear(); setMsg(`Удалено заказов: ${r.deleted}`); router.refresh(); setTimeout(() => setMsg(null), 3000); }
              else setMsg(r.error ?? "Ошибка");
            });
          }} className="flex h-9 items-center gap-2 rounded-xl bg-red-600 px-4 font-semibold hover:bg-red-700 disabled:opacity-60">
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}Удалить выбранные
          </button>
          <button type="button" onClick={clear} className="flex items-center gap-1 text-white/70 hover:text-white"><X className="size-4" />Снять выбор</button>
        </>
      ) : <span>{msg}</span>}
    </div>
  );
}
