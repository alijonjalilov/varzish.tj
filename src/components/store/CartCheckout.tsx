"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { AlertCircle, Minus, Plus, Trash2, X, Lock, ShoppingCart, ArrowLeft, ArrowRight, CarTaxiFront, Clock, MapPin, DoorOpen, Loader2, Truck, Store, AlertTriangle, Wallet, CheckCircle2, Smartphone, Check, MessageSquarePlus } from "lucide-react";
import clsx from "clsx";
import { cart, useCart, buyNow, type CartLine } from "@/lib/client-store";
import { getCartLines, placeOrder, type ResolvedLine } from "@/app/actions/store";
import { formatPrice } from "@/lib/format";
import { digitsLeft } from "@/lib/digits-left";
import { PhoneInput } from "@/components/store/PhoneInput";
import { HintInput } from "@/components/store/HintInput";
import { AccountForms } from "@/components/store/AccountForms";
import { MapPick } from "@/components/store/MapPick";
import { PayDetails } from "@/components/store/PayDetails";
import { fixTown, isDushanbe } from "@/lib/town";
import { consentBox } from "@/lib/consent-box";
import { fmt, type Dict } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/config";

type Delivery = NonNullable<Awaited<ReturnType<typeof getCartLines>>["delivery"]>;

function useResolved(locale: Locale, now = false) {
  const cartLines = useCart();
  // "Buy now" mode: a single item from sessionStorage instead of the cart
  const [nowLines, setNowLines] = useState<CartLine[] | null | undefined>(now ? undefined : null);
  useEffect(() => { if (now) setNowLines(buyNow.get()); }, [now]);
  const lines = nowLines ?? cartLines;
  const isNow = !!nowLines;
  const [data, setData] = useState<{ lines: Omit<ResolvedLine, "costPrice">[]; delivery: Delivery | null } | null>(null);
  const key = JSON.stringify(lines);
  useEffect(() => {
    let alive = true;
    getCartLines(lines, locale).then((r) => {
      if (!alive) return;
      // drop lines whose product no longer exists
      if (r.ok && r.lines.length !== lines.length) {
        const keep = lines.filter((l) => r.lines.some((x) => x.productId === l.productId && x.variantId === l.variantId && x.colorId === l.colorId));
        if (keep.length !== lines.length && !isNow) cart.set(keep);
      }
      setData({ lines: r.lines, delivery: r.delivery });
    });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, locale]);
  return { raw: lines, data, loading: data === null || nowLines === undefined, isNow };
}

const idx = (raw: CartLine[], l: Omit<ResolvedLine, "costPrice">) => raw.findIndex((x) => x.productId === l.productId && x.variantId === l.variantId && x.colorId === l.colorId);

export function CartView({ locale, t }: { locale: Locale; t: Dict }) {
  const { raw, data, loading } = useResolved(locale);
  if (loading && raw.length) return <Skeleton />;
  if (!raw.length) return <Empty locale={locale} title={t.cart.empty} text={t.cart.emptyText} cta={t.cart.toCatalog} />;
  const lines = data?.lines ?? [];
  const subtotal = lines.filter((l) => l.available).reduce((a, l) => a + l.price * l.qty, 0);
  const hasUnavailable = lines.some((l) => !l.available);
  return (
    <div className="grid gap-3 lg:grid-cols-[1fr_380px] lg:gap-6">
      <div className="space-y-3">
        {lines.map((l) => {
          const i = idx(raw, l);
          return (
            <div key={`${l.productId}-${l.variantId}-${l.colorId}`} className={clsx("flex gap-4 rounded-[24px] bg-white p-3 shadow-soft sm:p-4", !l.available && "ring-2 ring-amber-300")}>
              <Link href={`/${locale}/p/${l.slug}`} className="relative size-24 shrink-0 overflow-hidden rounded-2xl bg-sand sm:size-32">
                {l.image && <Image src={l.image} alt={l.name} fill sizes="128px" className="object-contain p-2" />}
              </Link>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start gap-2">
                  <Link href={`/${locale}/p/${l.slug}`} className="line-clamp-2 flex-1 font-semibold hover:text-brand">{l.name}</Link>
                  <button onClick={() => cart.remove(i)} className="grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-sand hover:text-red-600" aria-label={t.cart.remove}><Trash2 className="size-4" /></button>
                </div>
                <div className="mt-2 flex flex-wrap gap-2 text-sm">
                  {l.colors.length > 1 && (
                    <select value={l.colorId ?? ""} onChange={(e) => cart.replace(i, { colorId: Number(e.target.value), variantId: null })} className="h-9 rounded-full border border-line bg-sand px-3 outline-none" aria-label={t.product.color}>
                      {l.colors.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  )}
                  {l.sizes.length > 0 && (
                    <select value={l.variantId ?? ""} onChange={(e) => cart.replace(i, { variantId: Number(e.target.value) })} className={clsx("h-9 rounded-full border bg-sand px-3 outline-none", !l.variantId ? "border-amber-400" : "border-line")} aria-label={t.product.size}>
                      {!l.variantId && <option value="">{t.product.chooseSize}</option>}
                      {l.sizes.map((s) => <option key={s.variantId} value={s.variantId} disabled={!s.inStock}>{s.size}{!s.inStock ? ` — ${t.product.outOfStock}` : ""}</option>)}
                    </select>
                  )}
                  {l.colors.length === 1 && l.colorName && <span className="rounded-full bg-sand px-3 py-1.5">{l.colorName}</span>}
                </div>
                {!l.available && <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-amber-700"><AlertTriangle className="size-4" />{l.sizes.length && !l.variantId ? t.product.selectVariantFirst : t.cart.unavailable}</p>}
                <div className="mt-auto flex items-end justify-between gap-2 pt-3">
                  <div className="flex items-center rounded-full bg-sand p-1">
                    <button onClick={() => cart.setQty(i, l.qty - 1)} className="grid size-8 place-items-center rounded-full hover:bg-white" aria-label="−"><Minus className="size-4" /></button>
                    <span className="w-8 text-center font-semibold">{l.qty}</span>
                    <button onClick={() => cart.setQty(i, l.qty + 1)} disabled={!l.available || l.qty >= 99} className="grid size-8 place-items-center rounded-full hover:bg-white disabled:opacity-30" aria-label="+"><Plus className="size-4" /></button>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-lg font-extrabold">{formatPrice(l.price * l.qty, locale)}</p>
                    {l.qty > 1 && <p className="text-xs text-muted">{l.qty} × {formatPrice(l.price, locale)}</p>}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <aside className="h-fit space-y-4 rounded-[28px] bg-white p-6 shadow-soft max-lg:p-4 lg:sticky lg:top-24">
        <div className="space-y-4 max-lg:hidden"><Row k={t.cart.subtotal} v={formatPrice(subtotal, locale)} />
        <Row k={t.cart.delivery} v={<span className="text-sm text-muted">{t.cart.deliveryCalculated}</span>} /></div>
        <div className="border-line lg:border-t lg:pt-4"><Row k={<b>{t.cart.total}</b>} v={<b className="font-display text-2xl">{formatPrice(subtotal, locale)}</b>} /></div>
        {hasUnavailable ? (
          <button onClick={() => cart.set(raw.filter((r) => lines.some((l) => l.available && l.productId === r.productId && l.variantId === r.variantId && l.colorId === r.colorId)))} className="h-14 w-full rounded-full bg-amber-100 font-semibold text-amber-900">
            {t.cart.remove}: {t.cart.unavailable.toLowerCase()}
          </button>
        ) : (
          <Link href={`/${locale}/checkout`} className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-brand font-bold text-white shadow-lg shadow-brand/30 transition hover:bg-brand-600">{t.cart.checkout} <ArrowRight className="size-5" /></Link>
        )}
        <Link href={`/${locale}/catalog`} className="block text-center text-sm font-semibold text-muted hover:text-ink">{t.cart.continue}</Link>
      </aside>
    </div>
  );
}

const STEP_OF: Record<string, number> = { recipient: 2, phone2: 2, city: 2, address: 2, consent: 3 };

type Method = "DELIVERY" | "PICKUP";

export function CheckoutForm({ locale, t, now = false, me = null }: { locale: Locale; t: Dict; now?: boolean; /** signed-in customer: contacts are known, so the order starts with delivery; a guest signs up first */ me?: { name: string; phone: string; city: string; address: string } | null }) {
  const { raw, data, loading, isNow } = useResolved(locale, now);
  const router = useRouter();
  const [method, setMethod] = useState<Method>("DELIVERY");
  const [pay, setPay] = useState<"COD" | "ONLINE">("COD");
  const first = me ? 2 : 1;
  const [point, setPoint] = useState<string | null>(null); // confirmed on the map
  const [step, setStepState] = useState(first);
  const [other, setOther] = useState(false); // somebody else receives the order
  const [commentOpen, setCommentOpen] = useState(false);
  const home = locale === "en" ? "Dushanbe" : "Душанбе";
  const [city, setCity] = useState(me?.city || home);
  const [cityKey, setCityKey] = useState(0);
  const [settled, setSettled] = useState(city); // the town once the typing has stopped: the note below reads it
  useEffect(() => { const id = setTimeout(() => setSettled(city.trim()), 450); return () => clearTimeout(id); }, [city]);
  const cityNow = useRef(city); useEffect(() => { cityNow.current = city; }, [city]);
  /** «район Сино» → «Душанбе, район Сино» */
  const tidyCity = () => { const x = fixTown(cityNow.current, locale); if (x && x !== cityNow.current) { setCity(x); setSettled(x); setCityKey((k) => k + 1); } return x; };
  const form = useRef<HTMLFormElement>(null);
  // every step is a history entry, so swiping back returns to the previous step, not out of the order
  useEffect(() => {
    const on = () => setStepState(Math.max(first, Number(new URLSearchParams(window.location.search).get("step")) || first));
    if (new URLSearchParams(window.location.search).has("step")) { const u = new URL(window.location.href); u.searchParams.delete("step"); window.history.replaceState(null, "", u); }
    window.addEventListener("popstate", on); return () => window.removeEventListener("popstate", on);
  }, [first]);
  const goStep = (n: number) => {
    // step 3 always stands right after step 2; the contacts are opened from anywhere
    if (n === 2 && step === 3) { window.history.back(); return; }
    { const u = new URL(window.location.href); u.searchParams.set("step", String(n)); window.history.pushState(null, "", u); }
    setStepState(n); window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  };
  const [errors, setErrors] = useState<string[]>([]);
  const [vals, setVals] = useState<Record<string, string>>(me ? { address: me.address } : {});
  const [left, setLeft] = useState<string[]>([]); // fields the person has already filled in and left
  const [general, setGeneral] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const tc = t.checkout;
  const d = data?.delivery;
  const lines = useMemo(() => data?.lines ?? [], [data]);
  const oversized = lines.some((l) => l.oversized);
  const subtotal = lines.reduce((a, l) => a + l.price * l.qty, 0);

  useEffect(() => {
    if (!d) return;
    if (method === "DELIVERY" && !d.dushanbeEnabled && !d.regionsEnabled && d.pickupEnabled) setMethod("PICKUP");
    if (method === "PICKUP" && !d.pickupEnabled) setMethod("DELIVERY");
  }, [d, method]);

  if (loading && (raw.length || now)) return <Skeleton />;
  if (!raw.length) return <Empty locale={locale} title={t.cart.empty} text={t.cart.emptyText} cta={t.cart.toCatalog} />;

  // Regions cost the same as Dushanbe: we deliver to the taxi/carrier leaving the city. Oversized → price set by manager.
  const fee: number | null = method === "PICKUP" ? 0 : !oversized ? d?.dushanbeFee ?? 2000 : null;
  const door = isDushanbe(settled);
  // other towns pay in advance, by transfer
  const ahead = method === "DELIVERY" && !door, payNow = ahead ? "ONLINE" as const : pay;
  const methods = ([
    (d?.dushanbeEnabled || d?.regionsEnabled) && { k: "DELIVERY" as const, I: Truck, title: tc.methodDelivery, text: oversized ? fmt(tc.oversizedText, { fee: formatPrice(d!.oversizedFromFee, locale) }) : null, price: oversized ? tc.feePending : formatPrice(d!.dushanbeFee, locale) },
    d?.pickupEnabled && { k: "PICKUP" as const, I: Store, title: tc.methodPickup, text: null, price: tc.free },
  ].filter(Boolean)) as { k: Method; I: typeof Truck; title: string; text: string | null; price: string }[];

  /** what exactly is wrong with a field, in words; null — it's fine */
  const problem = (k: string, value: string): string | null => {
    const v = value.trim(), n = v.replace(/\D/g, "").length;
    if (k === "recipient") return v.length < 2 ? tc.errRecipient : null;
    if (k === "phone2") return !n ? tc.errPhone : n < 9 ? digitsLeft(9 - n, locale) : me && me.phone.endsWith(v.replace(/\D/g, "").slice(-9)) ? tc.errSamePhone : null;
    if (k === "city") return v.length < 2 ? tc.errCity : d && !(isDushanbe(v) ? d.dushanbeEnabled : d.regionsEnabled) ? tc.errArea : null;
    if (k === "address") return v.length < 3 ? tc.errAddress : null;
    return null;
  };
  const check = (f: FormData) => {
    const errs = [...(other ? ["recipient", "phone2"] : []), ...(method === "PICKUP" ? [] : ["city", "address"])].filter((k) => problem(k, String(f.get(k) ?? "")));
    if (f.get("consent") !== "on") errs.push("consent");
    return errs;
  };
  // while the person types nothing is scolded; once an error is shown it goes away the moment it is fixed
  const typed = (k: string, value: string) => { setVals((x) => ({ ...x, [k]: value })); if (!problem(k, value)) setErrors((x) => x.filter((y) => y !== k)); };
  const next = () => {
    if (step === 2 && method === "DELIVERY") tidyCity();
    const errs = check(new FormData(form.current!)).filter((k) => STEP_OF[k] === step);
    setErrors(errs); setGeneral(null);
    if (errs.length) form.current!.querySelector<HTMLInputElement>(`[name="${errs[0]}"]`)?.focus(); else goStep(step + 1);
  };
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (step < 3) return next();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? "").trim();
    const errs = check(f);
    setErrors(errs); setGeneral(null);
    if (errs.length && STEP_OF[errs[0]] < step) return goStep(STEP_OF[errs[0]]);
    if (errs.length) { document.querySelector<HTMLInputElement>(`[name="${errs[0]}"]`)?.focus(); return; }
    start(async () => {
      const r = await placeOrder({ locale, recipient: other ? { name: v("recipient"), phone: v("phone2") } : null, city: fixTown(v("city"), locale), address: v("address"), point: method === "DELIVERY" && isDushanbe(fixTown(v("city"), locale)) ? point : null, comment: v("comment"), method, payment: payNow, lines: raw, consent: true, website: v("website") });
      if (r.ok) { if (isNow) buyNow.clear(); else cart.clear(); router.push(`/${locale}/order/${r.token}?new=1`); }
      else if (r.error === "validation") { setErrors(r.fields ?? []); const at = STEP_OF[r.fields?.[0] ?? ""]; if (at && at < step) goStep(at); }
      else if (r.error === "account") router.refresh(); // signed out meanwhile: the first step comes back
      else if (r.error === "unavailable") { setGeneral(tc.errorUnavailable); router.push(`/${locale}/cart`); }
      else setGeneral(tc.errorGeneric);
    });
  };

  const field = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, hint?: string, k?: string, places?: Pick<React.ComponentProps<typeof HintInput>, "initial" | "find" | "tail" | "onText">) => {
    const value = name === "city" ? city : vals[name] ?? "";
    const wrong = problem(name, value), bad = errors.includes(name) || (left.includes(name) && !!wrong), good = !!value.trim() && !wrong && !bad;
    const look = { name, ...props, className: clsx("h-13 w-full rounded-2xl border bg-sand py-3.5 pl-4 pr-11 outline-none transition", bad ? "border-red-400 bg-red-50" : "border-transparent focus:border-brand focus:bg-white"), "aria-invalid": bad, "aria-describedby": `err-${name}` };
    return (
    <label className="block" onBlur={() => { if (name === "city") setTimeout(tidyCity, 350); if (value.trim()) setLeft((x) => x.includes(name) ? x : [...x, name]); }}>
      <span className="mb-1.5 block text-sm font-semibold">{label}{props.required && <span className="text-brand"> *</span>}</span>
      <span className="relative block">
        {name.startsWith("phone") ? <PhoneInput name={name} required={props.required} invalid={bad} aria-describedby={`err-${name}`} className={clsx(look.className, !bad && "focus-within:border-brand focus-within:bg-white")} />
        : places ? <HintInput key={k} {...look} {...places} /> : <input key={k} {...look} />}
        {good && <CheckCircle2 data-testid={`ok-${name}`} aria-hidden className="anim-fold-in pointer-events-none absolute right-3.5 top-4 size-5 text-emerald-600" />}
        {bad && <AlertCircle aria-hidden className="pointer-events-none absolute right-3.5 top-4 size-5 text-red-500" />}
      </span>
      <span id={`err-${name}`} aria-live="polite">{bad ? <span data-testid={`err-${name}`} className="anim-fold-in mt-1 block text-xs font-medium text-red-600">{wrong ?? (name.startsWith("phone") ? tc.invalidPhone : tc.required)}</span> : hint && <span className="mt-1 hidden text-xs text-muted lg:block">{hint}</span>}</span>
    </label>
    );
  };
  const on = (n: number) => step !== n && "hidden";
  const backBtn = <button type="button" onClick={() => step === 3 ? goStep(2) : window.history.length > 1 ? router.back() : router.push(`/${locale}/cart`)} aria-label={t.common.back} data-testid="checkout-back" className="grid size-14 shrink-0 place-items-center rounded-full bg-sand text-ink transition hover:bg-line active:scale-95"><ArrowLeft className="size-5" /></button>;
  const commentBtn = (cls: string) => <button type="button" aria-expanded={commentOpen} onClick={() => setCommentOpen((x) => !x)} className={clsx("h-10 items-center gap-2 rounded-full bg-sand px-3.5 text-[13px] font-semibold", cls)}><MessageSquarePlus className="size-4" />{tc.addComment}</button>;
  const nextBtn = <div className="mt-5 flex items-center gap-2.5">{backBtn}<button type="button" onClick={next} className="flex h-14 flex-1 lg:max-w-72 transition hover:bg-brand-600 items-center justify-center gap-2 rounded-full bg-brand font-bold text-white shadow-lg shadow-brand/30 active:scale-[.99]">{tc.next} <ArrowRight className="size-5" /></button>{step === 2 && commentBtn("ml-auto hidden lg:inline-flex")}</div>;

  const steps = (
      <ol className="grid grid-cols-3 gap-2" data-testid="checkout-steps">
        {[tc.stepContact, tc.stepDelivery, tc.payment].map((l, i) => (
          <li key={l}>
            <button type="button" disabled={i + 1 >= step || i + 1 < first} onClick={() => goStep(i + 1)} aria-current={step === i + 1 ? "step" : undefined} className="w-full py-1 text-left">
              <span className={clsx("block h-1.5 rounded-full transition-colors", i < step ? "bg-brand" : "bg-ink/10")} />
              <span className={clsx("mt-1.5 flex items-center gap-1 text-xs font-semibold lg:text-sm", step === i + 1 ? "text-ink" : "text-muted")}>{i + 1 < step && <Check className="size-3.5 text-emerald-600" />}{l}</span>
            </button>
          </li>
        ))}
      </ol>
  );
  const summary = (
    <>
        <h2 className="mb-4 font-display text-xl font-bold max-lg:sr-only">{tc.summary}</h2>
        {isNow && raw.length === 1 && <p className="mb-3 hidden rounded-xl bg-brand-50 px-3 py-2 text-xs font-medium text-brand lg:block">{tc.buyNowNote}</p>}
        <div className="max-h-72 space-y-3 overflow-y-auto">
          {lines.map((l) => (
            <div key={`${l.productId}-${l.variantId}-${l.colorId}`} className="flex gap-3">
              <span className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-sand">{l.image && <Image src={l.image} alt="" fill sizes="56px" className="object-contain p-1" />}<span className="absolute -right-0 -top-0 grid size-5 place-items-center rounded-full bg-ink text-[10px] font-bold text-white">{l.qty}</span></span>
              <span className="min-w-0 flex-1 text-sm"><span className="line-clamp-1 font-medium">{l.name}</span><span className="text-muted">{l.colorName}{l.colorName && l.size && " · "}{l.size && <><span className="lg:hidden">{t.product.size} </span>{l.size}</>}</span></span>
              <span className="text-sm font-semibold">{formatPrice(l.price * l.qty, locale)}</span>
            </div>
          ))}
        </div>
        <div className="mt-4 space-y-2 border-t border-line pt-4 max-lg:mt-3 max-lg:pt-3">
          <div className="max-lg:hidden"><Row k={t.cart.subtotal} v={formatPrice(subtotal, locale)} /></div>
          <Row k={t.cart.delivery} v={method === "PICKUP" ? tc.methodPickup : fee == null ? <span className="font-semibold text-amber-700">{tc.feePending}</span> : fee === 0 ? tc.free : formatPrice(fee, locale)} />
          <div className="border-line lg:border-t lg:pt-3"><Row k={<b>{t.cart.total}</b>} v={<b className="font-display text-2xl">{formatPrice(subtotal + (fee ?? 0), locale)}{fee == null && " +"}</b>} /></div>
        </div>
    </>
  );

  // first step of a guest: sign up (or sign in), and the contacts of the order are ready
  if (!me) return (
    <div className="grid gap-4 lg:grid-cols-[1fr_400px] lg:gap-6">
      <div className="flex min-w-0 flex-col gap-4">
        {steps}
        <section data-testid="order-gate" className="rounded-[28px] bg-white p-5 shadow-soft lg:p-6">
          <div className="mb-5 flex items-center gap-3">{backBtn}<h2 className="font-display text-xl font-bold">{tc.gateTitle}</h2></div>
          <div className="lg:max-w-md"><AccountForms inOrder locale={locale} t={t.account} consent={tc.consent} privacy={tc.privacyLink} left={Array.from({ length: 9 }, (_, i) => digitsLeft(i + 1, locale))} /></div>
        </section>
      </div>
      <aside className="h-fit rounded-[28px] bg-white p-5 shadow-soft max-lg:hidden lg:sticky lg:top-24 lg:p-6">{summary}</aside>
    </div>
  );

  return (
    <form ref={form} onSubmit={submit} onInput={(e) => { const el = e.target as HTMLInputElement; if (el.name && el.type !== "checkbox") typed(el.name, el.value); }} noValidate className="grid gap-4 lg:grid-cols-[1fr_400px] lg:gap-6">
      <div className="flex min-w-0 flex-col gap-4">
      {steps}
        {/* who ordered comes from the account and is locked; another person may be added, and is called first */}
        <section data-testid="who" className={clsx("rounded-[28px] bg-white p-5 shadow-soft lg:p-6", on(2))}>
          <h2 className="mb-4 font-display text-xl font-bold">{tc.who}</h2>
          <div className="grid items-start gap-2.5 lg:grid-cols-2">
            {other && (
              <div data-testid="recipient" className="anim-fold-in space-y-3.5 rounded-2xl border-2 border-brand p-3.5 lg:col-span-2 lg:p-4">
                <div className="flex items-center justify-between"><span className="rounded-full bg-brand px-3 py-1 text-[13px] font-semibold text-white">{tc.callFirst}</span><button type="button" aria-label={tc.removeOther} onClick={() => { setOther(false); setErrors((x) => x.filter((k) => k !== "recipient" && k !== "phone2")); setLeft((x) => x.filter((k) => k !== "recipient" && k !== "phone2")); setVals((x) => ({ ...x, recipient: "", phone2: "" })); }} className="grid size-11 place-items-center rounded-full bg-sand active:scale-95"><X className="size-5" /></button></div>
                <div className="grid gap-3.5 lg:grid-cols-2">{field("recipient", tc.recipient, { required: true, maxLength: 80, autoComplete: "off" })}{field("phone2", tc.recipientPhone, { required: true })}</div>
              </div>
            )}
            <div data-testid="me" className="flex min-h-16 items-center gap-3 rounded-2xl bg-sand px-4 py-3 text-sm">
              <CheckCircle2 className="size-5 shrink-0 text-emerald-600" /><span className="min-w-0 flex-1"><b className="block truncate font-semibold">{me.name}</b>+992 {me.phone.replace(/(\d{3})(?=\d)/g, "$1 ")}</span><Lock aria-hidden className="size-4 shrink-0 text-muted" />
            </div>
            {other ? <p className="px-1 text-[13px] text-muted lg:self-center">{tc.ifNoAnswer}</p> : (
              <button type="button" data-testid="add-recipient" onClick={() => setOther(true)} className="flex min-h-16 w-full items-center gap-3 rounded-2xl border-2 border-dashed border-ink/15 px-4 py-2.5 text-left text-sm transition hover:border-ink/30">
                <Plus className="size-5 shrink-0 text-brand" /><span><b className="block font-semibold">{tc.other}</b><span className="text-[13px] text-muted">{tc.otherHint}</span></span>
              </button>
            )}
          </div>
        </section>
        <section className={clsx("rounded-[28px] bg-white p-5 shadow-soft lg:p-6", on(2))}>
          <h2 className="mb-4 font-display text-xl font-bold">{tc.method}</h2>
          <div className="grid gap-2 lg:gap-2.5">
            {methods.map((m) => (
              <div key={m.k} className={clsx("rounded-2xl border-2 transition", method === m.k ? "border-brand bg-brand-50" : "border-line hover:border-ink/20")}>
              <button type="button" aria-pressed={method === m.k} onClick={() => setMethod(m.k)} className="flex w-full items-center gap-4 p-2.5 text-left max-lg:gap-3 max-lg:pr-3.5">
                <span className={clsx("grid size-11 shrink-0 place-items-center rounded-xl", method === m.k ? "bg-brand text-white" : "bg-sand")}><m.I className="size-5" /></span>
                <span className="flex-1"><span className="block font-semibold max-lg:text-[15px] max-lg:leading-tight">{m.title}</span>{m.text && <span className={clsx("mt-0.5 block text-sm text-muted max-lg:text-xs", method !== m.k && "hidden")}>{m.text}</span>}</span>
                <span className="shrink-0 font-semibold">{m.price}</span>
              </button>
              {/* town and district first and large: people in other towns must not take it for a shop near them */}
              {m.k === "PICKUP" && method === "PICKUP" && d && (
                <div data-testid="pickup-place" className="anim-fold-in mx-2.5 mb-2.5 rounded-xl bg-white p-4">
                  <p className="font-display text-2xl font-extrabold leading-tight">{d.pickupPlace.city}</p>
                  {d.pickupPlace.district && <p className="mt-0.5 text-[17px] font-bold">{d.pickupPlace.district}</p>}
                  <p className="mt-3 flex items-start gap-2.5 text-[15px] leading-snug text-ink/80"><MapPin className="size-5 shrink-0 text-brand" />{d.pickupAddress || tc.pickupTbd}</p>
                  {d.pickupHours && <p className="mt-2 flex items-start gap-2.5 text-[15px] leading-snug text-ink/80"><Clock className="size-5 shrink-0 text-brand" />{d.pickupHours}</p>}
                </div>
              )}
              </div>
            ))}
          </div>
          {method !== "PICKUP" && <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {field("city", tc.city, { required: true, maxLength: 80 }, undefined, `city${cityKey}`, { initial: city, find: (p, x) => p.townHints(x, locale), onText: (x) => { setCity(x); typed("city", x); } })}
            {field("address", tc.address, { required: true, maxLength: 300 }, tc.addressHint, undefined, { initial: vals.address, find: (p, x) => isDushanbe(city) ? p.streetHints(x, locale) : [], tail: ", ", onText: (x) => { typed("address", x); setPoint(null); } })}
            {door && <div className="sm:col-span-2"><MapPick address={vals.address ?? ""} point={point} onPoint={setPoint} t={tc} close={tc.mapClose} /></div>}
            {settled.length > 1 && !problem("city", settled) && (
              <p key={door ? "door" : settled} data-testid="where-to" aria-live="polite" className={clsx("anim-fold-in flex items-center gap-3 rounded-2xl p-3 text-sm font-medium leading-snug sm:col-span-2", door ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900")}>
                {door ? <DoorOpen className="size-5 shrink-0" /> : <CarTaxiFront className="size-6 shrink-0" />}<span>{door ? tc.doorNote : <>{fmt(tc.taxiNote, { city: settled })}. <b>{tc.aheadShort}</b></>}</span>
              </p>
            )}
          </div>}
          {commentBtn("mt-4 inline-flex lg:hidden")}
          <label className={clsx("mt-4 block", !commentOpen && "hidden")}>
            <span className="mb-1.5 block text-sm sr-only">{tc.comment}</span>
            <textarea name="comment" rows={2} maxLength={1000} className="w-full rounded-2xl border border-transparent bg-sand p-4 outline-none focus:border-brand focus:bg-white" />
          </label>
          <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
          {nextBtn}
        </section>
        <section className={clsx("rounded-[28px] bg-white p-5 shadow-soft lg:p-6", on(3))}>
          <h2 className="mb-4 font-display text-xl font-bold max-lg:mb-3">{tc.payment}</h2>
          {ahead && <p data-testid="pay-ahead" className="mb-3 flex items-start gap-3 rounded-2xl bg-amber-50 p-3.5 text-sm font-medium leading-snug text-amber-900"><CarTaxiFront className="size-6 shrink-0" /><span>{tc.ahead}</span></p>}
          <div className="grid gap-2 sm:grid-cols-2 lg:gap-3">
            {([
              ...(ahead ? [] : [{ k: "COD" as const, I: Wallet, title: tc.cod, text: tc.codText }]),
              ...(d?.onlinePayEnabled || ahead ? [{ k: "ONLINE" as const, I: Smartphone, title: tc.payOnline, text: tc.payOnlineText }] : []),
            ]).map((m) => {
              const active = m.k === payNow;
              return (
                <button type="button" key={m.k} onClick={() => setPay(m.k)} className={clsx("flex items-start gap-3 rounded-2xl border-2 p-4 text-left transition max-lg:items-center max-lg:p-2.5", active ? "border-brand bg-brand-50" : "border-line hover:border-ink/20")}>
                  <span className={clsx("grid size-11 shrink-0 place-items-center rounded-xl", active ? "bg-brand text-white" : "bg-sand")}><m.I className="size-5" /></span>
                  <span className="flex-1"><span className="block font-semibold">{m.title}</span><span className={clsx("mt-0.5 block text-sm text-muted max-lg:text-xs", !active && "max-lg:hidden")}>{m.text}</span></span>
                  {active && <CheckCircle2 className="size-5 shrink-0 text-brand" />}
                </button>
              );
            })}
          </div>
          {payNow !== "COD" && (
            <div className="mt-4 rounded-2xl bg-sand p-4">
              <PayDetails t={tc} number={d?.payNumber ?? ""} qr={d?.payQr ?? null} />
            </div>
          )}
        </section>
      </div>
      <aside className={clsx("h-fit rounded-[28px] bg-white p-5 shadow-soft lg:sticky lg:top-24 lg:p-6", step !== 3 && "max-lg:hidden")}>
        {summary}
        {/* computers: the order is always in view; consent and the button join it on the last step */}
        <div className={step === 3 ? undefined : "hidden"}>
        <label className={clsx("mt-4 flex cursor-pointer items-start gap-3 rounded-2xl p-3 text-sm transition max-lg:mt-5", errors.includes("consent") ? "bg-red-50 ring-1 ring-red-300" : "bg-sand max-lg:bg-transparent max-lg:p-0")}>
          <input type="checkbox" name="consent" onChange={(e) => e.target.checked && setErrors((x) => x.filter((k) => k !== "consent"))} className={clsx("mt-0.5 size-5 shrink-0 accent-[var(--color-brand)]", consentBox)} aria-invalid={errors.includes("consent")} />
          <span className="max-lg:leading-snug">{tc.consent}<span className="max-lg:hidden">. </span><a href={`/${locale}/info/privacy`} target="_blank" rel="noopener" className="font-semibold text-brand underline-offset-2 hover:underline max-lg:mt-0.5 max-lg:block max-lg:text-xs max-lg:font-medium max-lg:text-muted max-lg:underline">{tc.privacyLink}</a>
            {errors.includes("consent") && <span className="mt-1 block text-xs text-red-600">{tc.consentRequired}</span>}</span>
        </label>
        {general && <p className="mt-4 rounded-2xl bg-red-50 p-3 text-sm text-red-700">{general}</p>}
        <div className="mt-5 flex gap-2.5">{backBtn}<button disabled={pending || lines.some((l) => !l.available)} className="flex h-14 min-w-0 flex-1 items-center justify-center gap-2 rounded-full bg-brand font-bold text-white shadow-lg shadow-brand/30 transition hover:bg-brand-600 disabled:opacity-60">
          {pending ? <><Loader2 className="size-5 animate-spin" />{tc.placing}</> : tc.placeOrder}
        </button></div>
        <p className="mt-3 text-center text-xs text-muted">{tc.agreement}</p>
        </div>
      </aside>
    </form>
  );
}

function Row({ k, v }: { k: React.ReactNode; v: React.ReactNode }) {
  return <div className="flex items-center justify-between gap-4"><span className="text-muted">{k}</span><span>{v}</span></div>;
}
function Skeleton() {
  return <div className="grid gap-6 lg:grid-cols-[1fr_380px]"><div className="space-y-3">{[0, 1].map((i) => <div key={i} className="skeleton h-36 rounded-[24px]" />)}</div><div className="skeleton h-64 rounded-[28px]" /></div>;
}
export function Empty({ locale, title, text, cta }: { locale: Locale; title: string; text: string; cta: string }) {
  return (
    <div className="grid place-items-center rounded-[32px] bg-white px-6 py-20 text-center shadow-soft">
      <span className="grid size-20 place-items-center rounded-full bg-brand-50 text-brand"><ShoppingCart className="size-9" /></span>
      <h2 className="mt-5 font-display text-2xl font-extrabold">{title}</h2>
      <p className="mt-2 max-w-sm text-muted">{text}</p>
      <Link href={`/${locale}/catalog`} className="mt-6 rounded-full bg-ink px-6 py-3.5 font-semibold text-white">{cta}</Link>
    </div>
  );
}
