"use client";
import { useState, useTransition } from "react";
import clsx from "clsx";
import { Loader2 } from "lucide-react";
import { toggleProductFlag, setProductStatus, updatePrice } from "@/app/admin/actions/products";
import { PRODUCT_STATUS } from "./ui";

type Props =
  | { mode: "flag"; id: number; flag: "isBestseller" | "isNew" | "isPopular" | "isDiscount" | "showOnHome" | "inStock"; value: boolean; disabled?: boolean }
  | { mode: "status"; id: number; status: keyof typeof PRODUCT_STATUS; disabled?: boolean }
  | { mode: "price"; id: number; price: number; oldPrice: number | null; disabled?: boolean };

export default function ProductRowActions(p: Props) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  if (p.mode === "flag") {
    return (
      <button disabled={p.disabled || pending} onClick={() => start(() => toggleProductFlag(p.id, p.flag, !p.value))} className={clsx("relative inline-flex h-5 w-9 rounded-full transition disabled:cursor-not-allowed", p.value ? (p.flag === "inStock" ? "bg-emerald-500" : "bg-brand") : "bg-zinc-200")} aria-pressed={p.value}>
        <span className={clsx("absolute top-0.5 size-4 rounded-full bg-white shadow transition-all", p.value ? "left-[18px]" : "left-0.5")} />
      </button>
    );
  }
  if (p.mode === "status") {
    const tone = { PUBLISHED: "text-emerald-700 bg-emerald-50", DRAFT: "text-zinc-600 bg-zinc-100", HIDDEN: "text-amber-800 bg-amber-50", ARCHIVED: "text-red-700 bg-red-50" }[p.status];
    return (
      <span className="inline-flex items-center gap-1">
        <select disabled={p.disabled || pending} value={p.status} onChange={(e) => start(async () => { const r = await setProductStatus(p.id, e.target.value as "DRAFT" | "PUBLISHED" | "HIDDEN" | "ARCHIVED"); setErr(r.ok ? null : r.error ?? "Ошибка"); })} className={clsx("h-7 rounded-full border-0 px-2 text-xs font-semibold outline-none", tone)}>
          {Object.entries(PRODUCT_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        {pending && <Loader2 className="size-3 animate-spin" />}
        {err && <span className="text-xs text-red-600" title={err}>!</span>}
      </span>
    );
  }
  return <PriceCell {...p} />;
}

function PriceCell({ id, price, oldPrice, disabled }: { id: number; price: number; oldPrice: number | null; disabled?: boolean }) {
  const [edit, setEdit] = useState(false);
  const [v, setV] = useState(String(price / 100));
  const [o, setO] = useState(oldPrice ? String(oldPrice / 100) : "");
  const [pending, start] = useTransition();
  if (!edit) return (
    <button disabled={disabled} onClick={() => setEdit(true)} className="text-left disabled:cursor-default">
      <b>{(price / 100).toLocaleString("ru-RU")}</b> <span className="text-xs text-zinc-400">смн</span>
      {oldPrice ? <span className="block text-xs text-zinc-400 line-through">{(oldPrice / 100).toLocaleString("ru-RU")}</span> : null}
    </button>
  );
  const save = () => start(async () => {
    const n = Math.round(Number(v.replace(",", ".")) * 100); const on = o ? Math.round(Number(o.replace(",", ".")) * 100) : null;
    if (!Number.isFinite(n) || n < 0) return;
    await updatePrice(id, n, on && Number.isFinite(on) ? on : null); setEdit(false);
  });
  return (
    <span className="flex items-center gap-1">
      <input autoFocus value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === "Enter" && save()} className="h-8 w-20 rounded-lg border border-zinc-300 px-2 text-sm" title="Цена" />
      <input value={o} onChange={(e) => setO(e.target.value)} onKeyDown={(e) => e.key === "Enter" && save()} placeholder="стар." className="h-8 w-16 rounded-lg border border-zinc-200 px-2 text-xs" title="Старая цена" />
      <button onClick={save} className="h-8 rounded-lg bg-zinc-900 px-2 text-xs font-semibold text-white">{pending ? "…" : "OK"}</button>
    </span>
  );
}
