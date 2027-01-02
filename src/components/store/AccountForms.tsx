"use client";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff, Loader2, PhoneCall, Send } from "lucide-react";
import clsx from "clsx";
import { askReset, checkReset, finishReset, register, signIn } from "@/app/actions/account";
import { favorites, myOrders } from "@/lib/client-store";
import { consentBox } from "@/lib/consent-box";
import type { Dict } from "@/lib/i18n";
import { PhoneInput } from "./PhoneInput";

export type AccT = Dict["account"];
type Code = "check" | "taken" | "wrong" | "locked" | "weak" | "code" | "rate" | "out" | "name";
export const errText = (t: AccT, e: Code) => ({ check: t.errCheck, taken: t.errTaken, wrong: t.errWrong, locked: t.errLocked, weak: t.errWeak, code: t.errCode, rate: t.errRate, out: t.errOut, name: t.nameUsed })[e];

export const box = "h-13 w-full rounded-2xl border border-transparent bg-sand px-4 py-3.5 outline-none transition focus:border-brand focus:bg-white";
export const mainBtn = "flex h-14 w-full items-center justify-center gap-2 rounded-full bg-brand font-bold text-white shadow-lg shadow-brand/30 transition hover:bg-brand-600 active:scale-[.99] disabled:opacity-60";

/** label, field and — after the person has left it — what is wrong, in words */
export function F({ label, wrong, ok, children }: { label: string; wrong?: string | null; ok?: boolean; children: (bad: boolean) => React.ReactNode }) {
  const [left, setLeft] = useState(false);
  const bad = left && !!wrong;
  return (
    <label className="block" onBlur={(e) => { if ((e.target as unknown as HTMLInputElement).value) setLeft(true); }}>
      <span className="mb-1.5 block text-sm font-semibold">{label}</span>
      <span className="relative block">{children(bad)}{ok && <CheckCircle2 aria-hidden className="anim-fold-in pointer-events-none absolute right-3.5 top-4 size-5 text-emerald-600" />}</span>
      {bad && <span aria-live="polite" className="anim-fold-in mt-1 block text-xs font-medium text-red-600">{wrong}</span>}
    </label>
  );
}
export function PasswordInput({ t, value, onValue, bad, auto, name = "password" }: { t: AccT; value: string; onValue: (v: string) => void; bad?: boolean; auto: "current-password" | "new-password"; name?: string }) {
  const [see, setSee] = useState(false);
  return (
    <>
      <input name={name} type={see ? "text" : "password"} autoComplete={auto} maxLength={72} value={value} onChange={(e) => onValue(e.target.value)} aria-invalid={bad} className={clsx(box, "pr-13", bad && "!border-red-400 !bg-red-50")} />
      <button type="button" onClick={() => setSee(!see)} aria-label={see ? t.hide : t.show} className="absolute right-1 top-1 grid size-11 place-items-center rounded-xl text-muted hover:text-ink">{see ? <EyeOff className="size-5" /> : <Eye className="size-5" />}</button>
    </>
  );
}
export const Fail = ({ text }: { text: string | null }) => text ? <p role="alert" className="anim-fold-in flex items-start gap-2 rounded-2xl bg-red-50 p-3 text-sm font-medium text-red-700"><AlertCircle className="mt-0.5 size-4 shrink-0" />{text}</p> : null;

export function AccountForms({ locale, t, consent, privacy, left, inOrder }: { /** first step of an order: sits in a white card */ inOrder?: boolean; locale: string; t: AccT; consent: string; privacy: string; /** «Не хватает ещё N цифр» for N = 1…9 */ left: string[] }) {
  const router = useRouter();
  const [view, setView] = useState<"in" | "up" | "forgot" | "code" | "new">("up");
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [pw, setPw] = useState("");
  const [code, setCode] = useState("");
  const [agree, setAgree] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const id = useId();
  const go = (v: typeof view) => { setView(v); setErr(null); setPw(""); };
  const phoneWrong = phone.length < 9 ? left[9 - phone.length - 1] : null;
  const pwWrong = pw.length < 6 ? t.errPassword : null;
  const done = (r: { ok: true; favorites: number[] } | { ok: false; error: Code }) => {
    if (!r.ok) { setErr(errText(t, r.error)); return; }
    favorites.set(r.favorites); router.refresh(); window.scrollTo({ top: 0 });
  };
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setErr(null);
    const website = String(new FormData(e.currentTarget).get("website") ?? "");
    if (phoneWrong) return setErr(phoneWrong);
    const mine = { favorites: favorites.all(), orders: myOrders.all() };
    if (view === "forgot") return start(async () => { const r = await askReset(phone); if (r.ok) setView("code"); else setErr(errText(t, r.error)); });
    if (view === "in") { if (!pw) return setErr(t.errPassword); return start(async () => done(await signIn({ phone, password: pw, ...mine }))); }
    if (view === "code") {
      if (!/^\d{6}$/.test(code)) return setErr(t.errCode);
      return start(async () => { const r = await checkReset(phone, code); if (r.ok) go("new"); else setErr(errText(t, r.error)); });
    }
    if (view === "up" && name.trim().length < 2) return setErr(t.errName);
    if (pwWrong) return setErr(pwWrong);
    if (view === "new") return start(async () => { const r = await finishReset({ phone, code, password: pw }); if (!r.ok && r.error === "code") go("code"); done(r); });
    if (!agree) return setErr(t.errConsent);
    start(async () => done(await register({ name, phone, password: pw, consent: true, website, ...mine })));
  };
  const spin = pending && <Loader2 className="size-5 animate-spin" />;
  const phoneField = (
    <F label={t.phone} wrong={phoneWrong} ok={phone.length === 9}>{(bad) => <PhoneInput key={view === "code" ? "code" : "phone"} name="phone" initial={phone} invalid={bad} onText={setPhone} className={clsx(box, "focus-within:border-brand focus-within:bg-white", bad && "!border-red-400 !bg-red-50")} />}</F>
  );
  const tabs = view === "in" || view === "up";

  return (
    <form onSubmit={submit} noValidate data-testid={`account-${view}`} className={clsx("space-y-4", !inOrder && "[&_.bg-sand]:bg-white")}>
      {tabs ? (
        <div role="tablist" className="relative grid grid-cols-2 rounded-full bg-ink/8 p-1">
          <span aria-hidden className={clsx("absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-white shadow transition-transform duration-300 ease-[var(--ease-out-expo)]", view === "in" && "translate-x-full")} />
          {(["up", "in"] as const).map((v) => <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => go(v)} className={clsx("relative h-11 rounded-full text-[15px] font-semibold transition-colors", view === v ? "text-ink" : "text-muted")}>{v === "in" ? t.signIn : t.signUp}</button>)}
        </div>
      ) : (
        <div>
          <button type="button" onClick={() => go(view === "new" ? "code" : "in")} className="-ml-1 mb-3 inline-flex h-9 items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" />{t.back}</button>
          <h2 className="font-display text-xl font-bold">{{ forgot: t.forgotTitle, code: t.askedTitle, new: t.newTitle }[view as "forgot"]}</h2>
          <p className="mt-1.5 text-sm leading-snug text-muted">{{ forgot: t.forgotText, code: t.askedText, new: t.newText }[view as "forgot"]}</p>
        </div>
      )}
      {view === "up" && <F label={t.name} wrong={name.trim().length < 2 ? t.errName : null} ok={name.trim().length >= 2}>{(bad) => <input name="name" autoComplete="name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} className={clsx(box, "pr-11", bad && "!border-red-400 !bg-red-50")} />}</F>}
      {view === "up" && <p data-testid="name-rule" className="!mt-1.5 text-[13px] leading-snug text-muted">{t.nameRule}</p>}
      {view !== "new" && phoneField}
      {view === "code" && <F label={t.code}>{() => <input name="code" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="______" className={clsx(box, "font-display text-xl font-bold tracking-[.35em]")} />}</F>}
      {view !== "forgot" && view !== "code" && <F key={view} label={view === "in" ? t.password : `${view === "new" ? t.newPassword : t.password} · ${t.passwordHint.toLowerCase()}`} wrong={view === "in" ? null : pwWrong}>{(bad) => <PasswordInput t={t} value={pw} onValue={setPw} bad={bad} auto={view === "in" ? "current-password" : "new-password"} />}</F>}
      {view === "up" && (
        <label htmlFor={id} className="flex cursor-pointer items-start gap-3 text-sm leading-snug">
          <input id={id} type="checkbox" name="consent" checked={agree} onChange={(e) => setAgree(e.target.checked)} className={clsx("mt-0.5 size-5 shrink-0 accent-[var(--color-brand)]", consentBox)} />
          <span>{consent}. <a href={`/${locale}/info/privacy`} target="_blank" rel="noopener" className="text-muted underline">{privacy}</a></span>
        </label>
      )}
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <Fail text={err} />
      <button disabled={pending} className={mainBtn}>{spin || (view === "forgot" && <PhoneCall className="size-5" />)}{{ in: t.enter, up: t.create, forgot: t.callMe, code: t.checkCode, new: t.savePassword }[view]}</button>
      {view === "in" && <button type="button" onClick={() => go("forgot")} className="mx-auto block h-9 text-sm font-semibold text-muted underline-offset-4 hover:text-ink hover:underline">{t.forgot}</button>}
      {view === "forgot" && <button type="button" onClick={() => go("code")} className="mx-auto block h-9 text-sm font-semibold text-muted hover:text-ink">{t.haveCode}</button>}
      {tabs && !inOrder && (
        <>
          <p className="flex items-center gap-3 text-xs text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">{t.or}</p>
          {/* not connected yet: needs the store's Telegram bot */}
          <button type="button" disabled data-testid="telegram" className="flex h-13 w-full items-center justify-center gap-2 rounded-full border border-line bg-white font-semibold text-ink/55"><Send className="size-5 text-[#229ED9]" />{t.telegram}<span className="rounded-full bg-ink/6 px-2 py-0.5 text-xs font-medium text-muted">{t.soon}</span></button>
        </>
      )}
    </form>
  );
}
