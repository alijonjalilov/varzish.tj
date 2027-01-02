"use client";
import { useState } from "react";
import { KeyRound, Loader2, Phone } from "lucide-react";
import { dropResetRequest, issueResetCode } from "@/app/admin/actions/manage";
import { ActBtn } from "./editors";
import { Btn } from "./ui";

/** «Forgot password»: call the number, read out the code. */
export function ResetRequest({ id, name, phone, asked }: { id: number; name: string; phone: string; asked: string }) {
  const [code, setCode] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const get = async () => { setBusy(true); setErr(null); const r = await issueResetCode(id); setBusy(false); if (r.ok && r.code) setCode(r.code); else setErr(r.error ?? "Ошибка"); };
  return (
    <div data-testid="reset-request" className="flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-amber-200 py-3 first:border-t-0">
      <div className="min-w-40 flex-1"><b>{name}</b><p className="text-xs text-zinc-500">Просит новый пароль · {asked}</p></div>
      <a href={`tel:${phone}`} className="inline-flex h-10 items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3.5 text-sm font-semibold"><Phone className="size-4" />{phone}</a>
      {code ? <span data-testid="reset-code" className="rounded-xl bg-zinc-900 px-4 py-2 font-mono text-xl font-bold tracking-[.25em] text-white">{code}</span>
        : <Btn type="button" disabled={busy} onClick={get}>{busy ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />}Показать код</Btn>}
      <ActBtn fn={dropResetRequest.bind(null, id)} confirmText="Убрать заявку? Код, если он был показан, перестанет работать.">Убрать</ActBtn>
      {code && <p className="w-full text-xs text-zinc-600">Позвоните сами на {phone} и назовите код. Он действует 1 час, 5 попыток.</p>}
      {err && <p className="w-full text-xs text-red-600">{err}</p>}
    </div>
  );
}
