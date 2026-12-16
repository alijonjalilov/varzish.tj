"use client";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

/** Password box with an eye button to show/hide what was typed. */
export function PasswordInput({ className = "", ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  return (
    <span className="relative block w-full">
      <input {...props} type={show ? "text" : "password"} autoCapitalize="none" autoCorrect="off" spellCheck={false} className={className + " pr-11"} />
      <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Скрыть пароль" : "Показать пароль"} title={show ? "Скрыть пароль" : "Показать пароль"}
        className="absolute inset-y-0 right-1 my-auto grid size-9 place-items-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900">
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </span>
  );
}
