"use client";
import { useLayoutEffect, useRef, useState } from "react";
import clsx from "clsx";

const MASK = "___ ___ ___";
const group = (d: string) => d.replace(/(\d{3})(?=\d)/g, "$1 ");
/** nine digits after +992; a pasted or auto-filled full number is accepted too */
const nine = (x: string) => { let d = x.replace(/\D/g, ""); if (d.length >= 12 && d.startsWith("992")) d = d.slice(3); return d.slice(0, 9); };

/** Tajik number: «+992» always stays, and the empty places show that nine more digits are needed. */
export function PhoneInput({ onText, className, invalid, initial = "", ...props }: Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> & { onText?: (digits: string) => void; invalid?: boolean; /** nine digits already known */ initial?: string }) {
  const [v, setV] = useState(group(nine(initial)));
  const ref = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);
  useLayoutEffect(() => { if (caret.current != null && document.activeElement === ref.current) ref.current?.setSelectionRange(caret.current, caret.current); caret.current = null; });
  return (
    <span className={clsx("flex items-center text-base tabular-nums", className)}>
      <span className="mr-2 select-none font-semibold">+992</span>
      <span className="relative min-w-0 flex-1">
        <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center whitespace-pre tracking-[.06em]"><span className="invisible">{v}</span><span className="text-ink/35">{MASK.slice(v.length)}</span></span>
        <input ref={ref} {...props} type="tel" inputMode="numeric" autoComplete="tel-national" value={v} aria-invalid={invalid}
          onChange={(e) => {
            let raw = e.target.value, at = e.target.selectionStart ?? raw.length;
            // Backspace on the space between groups removes the digit before it
            if (raw.length === v.length - 1 && raw.replace(/\D/g, "") === v.replace(/\D/g, "")) { raw = raw.slice(0, at - 1) + raw.slice(at); at--; }
            const d = nine(raw), next = group(d);
            // keep the cursor where the person is editing, not at the end
            const before = raw.slice(0, at).replace(/\D/g, "").length;
            caret.current = at >= raw.length ? next.length : group(d.slice(0, before)).length;
            setV(next); onText?.(d);
          }}
          className="relative w-full bg-transparent tracking-[.06em] outline-none" />
      </span>
    </span>
  );
}
