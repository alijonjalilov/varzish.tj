"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2, Loader2, X } from "lucide-react";
import clsx from "clsx";
import { deleteOrders } from "@/app/admin/actions/manage";

type Res = { ok: boolean; error?: string; deleted?: number };

/** Select checkbox for one row of a bulk list. */
export function BulkBox({ scope, id, label }: { scope: string; id: number; label: string }) {
  return <input type="checkbox" data-bulk={scope} value={id} aria-label={label} className="size-4 shrink-0 accent-[var(--color-brand)]" />;
}
/** "Select all" checkbox for a bulk list. */
export function BulkAll({ scope }: { scope: string }) {
  return <input type="checkbox" data-bulk-all={scope} aria-label="Выбрать все" className="size-4 accent-[var(--color-brand)]" />;
}

/** Floating bar: "Выбрано: N · Удалить выбранные". Rows carry <BulkBox scope=…>. */
export function BulkBar({ scope, action, what, warn }: { scope: string; action: (ids: number[]) => Promise<Res>; what: string; warn: string }) {
  const [ids, setIds] = useState<number[]>([]);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const router = useRouter();
  useEffect(() => {
    const boxes = () => Array.from(document.querySelectorAll<HTMLInputElement>(`input[data-bulk="${scope}"]`));
    const sync = () => {
      const all = boxes(); const checked = all.filter((b) => b.checked).map((b) => Number(b.value));
      setIds(checked);
      const head = document.querySelector<HTMLInputElement>(`input[data-bulk-all="${scope}"]`);
      if (head) { head.checked = all.length > 0 && checked.length === all.length; head.indeterminate = checked.length > 0 && checked.length < all.length; }
    };
    const onChange = (e: Event) => {
      const t = e.target as HTMLInputElement;
      if (t.matches(`input[data-bulk-all="${scope}"]`)) boxes().forEach((b) => { b.checked = t.checked; });
      if (t.matches(`input[data-bulk="${scope}"], input[data-bulk-all="${scope}"]`)) sync();
    };
    document.addEventListener("change", onChange);
    sync();
    return () => document.removeEventListener("change", onChange);
  }, [scope]);
  const clear = () => { document.querySelectorAll<HTMLInputElement>(`input[data-bulk="${scope}"], input[data-bulk-all="${scope}"]`).forEach((b) => { b.checked = false; b.indeterminate = false; }); setIds([]); };
  if (!ids.length && !msg) return null;
  return (
    <div className={clsx("sticky top-16 z-20 mb-3 flex flex-wrap items-center gap-3 rounded-2xl bg-zinc-900 px-4 py-3 text-sm text-white shadow-xl")}>
      {ids.length > 0 ? (
        <>
          <span className="font-semibold">Выбрано: {ids.length}</span>
          <button type="button" disabled={pending} onClick={() => {
            if (!confirm(`Удалить выбранных: ${what} (${ids.length})? ${warn} Отменить нельзя.`)) return;
            start(async () => {
              const r = await action(ids);
              if (r.ok) { clear(); setMsg(`Удалено: ${r.deleted ?? ids.length}`); router.refresh(); setTimeout(() => setMsg(null), 3000); }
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

export function OrdersBulkBar() {
  return <BulkBar scope="orders" action={deleteOrders} what="заказы" warn="Они исчезнут навсегда вместе с историей." />;
}

/** On/off switch (e.g. "can receive orders" / "account enabled"). */
export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} title={label} disabled={disabled} onClick={() => onChange(!checked)}
      className={clsx("relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition disabled:opacity-50", checked ? "bg-emerald-500" : "bg-zinc-300")}>
      <span className={clsx("inline-block size-5 rounded-full bg-white shadow transition", checked ? "translate-x-5.5" : "translate-x-0.5")} />
    </button>
  );
}
