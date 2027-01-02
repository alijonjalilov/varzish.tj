"use client";
import { PasswordInput } from "@/components/admin/PasswordInput";
import { useActionState, useState } from "react";
import { saveCls } from "@/components/admin/unsaved";
import { changeOwnPassword } from "@/app/admin/actions/auth";
import { inputCls } from "@/components/admin/ui";

export default function PasswordForm() {
  const [st, action, pending] = useActionState(changeOwnPassword, null);
  const [dirty, setDirty] = useState(false);
  return (
    <form action={action} onInput={(e) => setDirty([...e.currentTarget.querySelectorAll("input")].some((i) => i.value))} onSubmit={() => setDirty(false)} className="max-w-md space-y-3 rounded-2xl border border-zinc-200 bg-white p-5">
      <h2 className="font-semibold">Смена пароля</h2>
      <PasswordInput name="current" placeholder="Текущий пароль" autoComplete="current-password" className={inputCls} required />
      <PasswordInput name="next" placeholder="Новый пароль (5+ символов)" autoComplete="new-password" className={inputCls} required minLength={5} />
      {st?.error && <p className="text-sm text-red-600">{st.error}</p>}
      {st?.ok && <p className="text-sm text-emerald-700">Пароль изменён</p>}
      <button disabled={pending} className={`h-10 rounded-xl px-4 text-sm font-semibold text-white disabled:opacity-60 ${dirty ? saveCls(true) : "bg-brand"}`}>Сохранить</button>
    </form>
  );
}
