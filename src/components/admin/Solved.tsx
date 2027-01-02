"use client";
import { Check, Loader2 } from "lucide-react";
import { solveComplaint } from "@/app/admin/actions/manage";
import { useAct } from "./editors";

/** «Покупатель пишет: не получил» is settled: the order leaves «Нужно решить», the customer's answer stays in the history. */
export function Solved({ id }: { id: number }) {
  const a = useAct();
  return <button type="button" data-testid="solved" disabled={a.pending} title={a.err ?? undefined} onClick={() => a.run(() => solveComplaint(id))} className="flex h-10 items-center gap-1.5 rounded-full bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60">{a.pending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" strokeWidth={3} />}{a.err ? "Ещё раз" : "Решено"}</button>;
}
