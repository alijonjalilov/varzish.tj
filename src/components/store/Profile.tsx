"use client";
import { isDushanbe } from "@/lib/town";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { AlertCircle, Check, ChevronDown, ChevronRight, ClipboardList, Heart, KeyRound, Loader2, Lock, LogOut, Package, Trash2, UserRound } from "lucide-react";
import clsx from "clsx";
import { changePassword, deleteAccount, saveProfile, signOut } from "@/app/actions/account";
import { favorites, myOrders, useFavorites } from "@/lib/client-store";
import type { Locale } from "@/lib/i18n/config";
import { box, errText, F, Fail, mainBtn, PasswordInput, type AccT } from "./AccountForms";
import { HintInput } from "./HintInput";

type Me = { nameUsed: boolean; name: string; phone: string; city: string; address: string };
type Active = { token: string; number: string; label: string; image: string | null } | null;

const Locked = ({ children }: { children: React.ReactNode }) => <span className="flex h-13 items-center justify-between gap-3 rounded-2xl border border-line px-4 text-ink/70"><span className="truncate">{children}</span><Lock className="size-4 shrink-0 text-muted" /></span>;

export function Profile({ locale, t, labels, me, active, orders }: { locale: Locale; t: AccT; labels: { orders: string; favorites: string; number: string }; me: Me; active: Active; orders: number }) {
  const router = useRouter();
  const favs = useFavorites();
  const [open, setOpen] = useState<"data" | "pw" | "del" | null>(null);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [name, setName] = useState(me.name);
  const [city, setCity] = useState(me.city);
  const [address, setAddress] = useState(me.address);
  const [cur, setCur] = useState(""); const [next, setNext] = useState("");
  const toggle = (k: typeof open) => { setOpen(open === k ? null : k); setErr(null); setOk(null); setCur(""); setNext(""); };
  const act = (f: () => Promise<{ ok: true } | { ok: false; error: Parameters<typeof errText>[1] }>, after: () => void) => { setErr(null); start(async () => { const r = await f(); if (r.ok) after(); else setErr(errText(t, r.error)); }); };
  const saved = (k: string) => { setOk(k); setOpen(null); router.refresh(); setTimeout(() => setOk(null), 2500); };
  const bye = async () => { const r = await signOut(); myOrders.forget(r.orders); favorites.clear(); router.refresh(); window.scrollTo({ top: 0 }); };
  const spin = pending && <Loader2 className="size-5 animate-spin" />;

  const row = "flex min-h-15 w-full items-center gap-3 py-2 text-left";
  const ic = (I: typeof Heart, red?: boolean) => <span className={clsx("grid size-10 shrink-0 place-items-center rounded-xl", red ? "bg-red-50 text-red-600" : "bg-sand")}><I className="size-5" /></span>;
  const fold = (k: NonNullable<typeof open>, I: typeof Heart, title: string, hint: string | null, body: React.ReactNode, red?: boolean) => (
    <li>
      <button type="button" data-testid={`profile-${k}`} aria-expanded={open === k} onClick={() => toggle(k)} className={row}>
        {ic(I, red)}<span className="min-w-0 flex-1"><span className={clsx("block font-semibold", red && "text-red-700")}>{title}</span>{hint && <span className="block truncate text-[13px] text-muted">{hint}</span>}</span>
        {ok === k ? <span className="anim-fold-in flex items-center gap-1 text-sm font-semibold text-emerald-700"><Check className="size-4" />{t.saved}</span> : <ChevronDown className={clsx("size-5 text-muted transition-transform duration-300", open === k && "rotate-180")} />}
      </button>
      {open === k && <div className="anim-fold-in space-y-4 pb-5 pt-2">{body}<Fail text={err} /></div>}
    </li>
  );

  return (
    <div className="space-y-3" data-testid="profile">
      <section className="flex items-center gap-4 rounded-[24px] bg-white p-5 shadow-soft">
        <span className="grid size-14 shrink-0 place-items-center rounded-full bg-brand font-display text-xl font-extrabold text-white">{me.name.trim().charAt(0).toUpperCase()}</span>
        <div className="min-w-0"><h2 className="truncate font-display text-lg font-bold">{me.name}</h2><p className="text-sm tabular-nums text-muted">{me.phone.replace(/^(\+992)(\d{3})(\d{3})(\d{3})$/, "$1 $2 $3 $4")}</p></div>
      </section>

      {active && (
        <Link href={`/${locale}/order/${active.token}`} data-testid="profile-active" className="flex items-center gap-3 rounded-[24px] bg-ink p-4 text-white shadow-soft active:scale-[.99]">
          <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-2xl bg-white">{active.image ? <img src={active.image} alt="" className="size-full object-contain p-1" /> : <Package className="size-5 text-ink" />}</span>
          <span className="min-w-0 flex-1"><span className="block text-[13px] text-white/70">{labels.number} {active.number}</span><span className="block font-display text-lg font-bold leading-tight">{active.label}</span></span>
          <ChevronRight className="size-5 text-white/60" />
        </Link>
      )}

      <ul className="divide-y divide-line rounded-[24px] bg-white px-4 py-1 shadow-soft">
        {[{ href: "orders", I: ClipboardList, l: labels.orders, n: orders }, { href: "favorites", I: Heart, l: labels.favorites, n: favs.length }].map((x) => (
          <li key={x.href}><Link href={`/${locale}/${x.href}`} className={row}>{ic(x.I)}<span className="flex-1 font-semibold">{x.l}</span>{x.n > 0 && <span className="text-sm font-semibold text-muted">{x.n}</span>}<ChevronRight className="size-5 text-muted" /></Link></li>
        ))}
        {fold("data", UserRound, t.myData, me.address ? [me.city, me.address].filter(Boolean).join(", ") : t.myDataHint, <>
          <F label={t.name} wrong={name.trim().length < 2 ? t.errName : null}>{() => me.nameUsed ? <Locked>{me.name}</Locked> : <input name="name" value={name} maxLength={80} autoComplete="name" onChange={(e) => setName(e.target.value)} className={box} />}</F>
          {me.nameUsed ? <p className="!mt-1.5 text-[13px] leading-snug text-muted">{t.nameUsed}</p> : <p data-testid="name-once" className="flex gap-2.5 rounded-2xl bg-amber-50 p-3 text-sm leading-snug text-amber-900"><AlertCircle className="size-5 shrink-0" /><span><b>{t.nameOnce}</b> {t.nameOnceText}</span></p>}
          <div><p className="mb-1.5 text-sm font-semibold">{t.phone}</p><Locked>{me.phone.replace(/^(\+992)(\d{3})(\d{3})(\d{3})$/, "$1 $2 $3 $4")}</Locked><p className="mt-1.5 text-[13px] leading-snug text-muted">{t.phoneFixed}</p></div>
          <F label={t.city}>{() => <HintInput name="city" maxLength={80} initial={me.city} find={(p, x) => p.townHints(x, locale)} onText={setCity} className={box} />}</F>
          <F label={t.address}>{() => <HintInput name="address" maxLength={300} initial={me.address} find={(p, x) => isDushanbe(city || "Душанбе") ? p.streetHints(x, locale) : []} tail=", " onText={setAddress} className={box} />}</F>
          <p className="text-[13px] text-muted">{t.addressHint}</p>
          <button type="button" disabled={pending} onClick={() => name.trim().length < 2 ? setErr(t.errName) : act(() => saveProfile({ name, city, address }), () => saved("data"))} className={mainBtn}>{spin}{t.save}</button>
        </>)}
        {fold("pw", KeyRound, t.changePassword, null, <>
          <F label={t.currentPassword}>{() => <PasswordInput t={t} name="current" value={cur} onValue={setCur} auto="current-password" />}</F>
          <F label={`${t.newPassword} · ${t.passwordHint.toLowerCase()}`} wrong={next.length < 6 ? t.errPassword : null}>{(bad) => <PasswordInput t={t} name="next" value={next} onValue={setNext} bad={bad} auto="new-password" />}</F>
          <button type="button" disabled={pending} onClick={() => next.length < 6 ? setErr(t.errPassword) : act(() => changePassword({ current: cur, next }), () => saved("pw"))} className={mainBtn}>{spin}{t.save}</button>
        </>)}
      </ul>

      <ul className="divide-y divide-line rounded-[24px] bg-white px-4 py-1 shadow-soft">
        <li><button type="button" data-testid="sign-out" disabled={pending} onClick={() => start(bye)} className={row}>{ic(LogOut)}<span className="flex-1 font-semibold">{t.signOut}</span>{spin}</button></li>
        {fold("del", Trash2, t.remove, null, <>
          <p className="text-sm leading-snug text-muted">{t.removeText}</p>
          <F label={t.password}>{() => <PasswordInput t={t} name="del" value={cur} onValue={setCur} auto="current-password" />}</F>
          <div className="flex gap-2.5">
            <button type="button" onClick={() => toggle("del")} className="h-13 flex-1 rounded-full bg-sand font-semibold">{t.cancel}</button>
            <button type="button" disabled={pending || !cur} onClick={() => act(() => deleteAccount(cur), () => { favorites.clear(); router.refresh(); window.scrollTo({ top: 0 }); })} className="h-13 flex-1 rounded-full bg-red-600 font-semibold text-white disabled:opacity-50">{t.removeBtn}</button>
          </div>
        </>, true)}
      </ul>
    </div>
  );
}
