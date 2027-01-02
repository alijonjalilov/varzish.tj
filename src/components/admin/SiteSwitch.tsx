"use client";
import { Loader2, Lock, LockOpen } from "lucide-react";
import { setClosed } from "@/app/admin/actions/manage";
import { Btn } from "./ui";
import { useAct } from "./editors";

/** Owner: close the shop for customers for a while, or open it again. */
export function SiteSwitch({ closed, strip }: { closed: boolean; strip?: boolean }) {
  const a = useAct();
  const spin = a.pending && <Loader2 className="size-4 animate-spin" />;
  const open = <Btn type="button" disabled={a.pending} onClick={() => a.run(() => setClosed(false))} className="bg-emerald-600 hover:bg-emerald-700">{spin || <LockOpen className="size-4" />}Открыть сайт</Btn>;
  if (strip) return (
    <div role="status" data-testid="closed-strip" className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl bg-red-600 px-4 py-3 text-sm text-white">
      <Lock className="size-5 shrink-0" /><p className="min-w-0 flex-1 font-medium">Сайт закрыт для покупателей. Вы и ваши сотрудники видите его как обычно.</p>{open}
    </div>
  );
  return (
    <section data-testid="site-switch" className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl bg-white px-5 py-4">
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-emerald-50 text-emerald-700"><LockOpen className="size-5" /></span>
      <div className="min-w-52 flex-1"><p className="font-semibold">Сайт открыт</p><p className="text-sm text-zinc-500">Можно закрыть на время: покупатели увидят «Технический перерыв», а вы увидите сайт как обычно.</p>{a.err && <p className="mt-1 text-sm text-red-600">{a.err}</p>}</div>
      <Btn type="button" variant="ghost" disabled={a.pending} onClick={() => { if (confirm("Закрыть сайт для покупателей? Они не смогут смотреть товары и заказывать, пока вы не откроете его снова.")) a.run(() => setClosed(true)); }}>{spin || <Lock className="size-4" />}Закрыть на время</Btn>
    </section>
  );
}
