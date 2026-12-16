"use client";
import { PasswordInput } from "@/components/admin/PasswordInput";
import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { loginAction } from "../actions/auth";
import { inputCls } from "@/components/admin/ui";

export default function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, null);
  return (
    <form action={action} className="mt-8 space-y-4">
      <label className="block"><span className="mb-1.5 block text-sm font-medium">Логин</span><input key={state?.email} defaultValue={state?.email} name="login" type="text" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} required className={inputCls + " h-12"} /></label>
      <label className="block"><span className="mb-1.5 block text-sm font-medium">Пароль</span><PasswordInput name="password" autoComplete="current-password" required className={inputCls + " h-12"} /></label>
      {state?.error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{state.error}</p>}
      <button disabled={pending} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand font-semibold text-white hover:bg-brand-600 disabled:opacity-60">{pending && <Loader2 className="size-4 animate-spin" />}Войти</button>
    </form>
  );
}
