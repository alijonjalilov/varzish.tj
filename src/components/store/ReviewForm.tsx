"use client";
import { useState, useTransition } from "react";
import { Star, Loader2, CheckCircle2 } from "lucide-react";
import { consentBox } from "@/lib/consent-box";
import clsx from "clsx";
import { submitReview } from "@/app/actions/store";
import type { Dict } from "@/lib/i18n";

export default function ReviewForm({ productId, t, tc, locale, orderToken }: { productId: number; t: Dict["product"]; tc: Dict["checkout"]; locale: string; orderToken?: string | null }) {
  const [rating, setRating] = useState(5);
  const [hover, setHover] = useState(0);
  const [done, setDone] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [pending, start] = useTransition();
  if (done) return <p className="flex items-center gap-2 rounded-2xl bg-emerald-50 p-4 text-emerald-800"><CheckCircle2 className="size-5" /> {t.reviewSent}</p>;
  return (
    <form className="space-y-3 rounded-[24px] bg-white p-5 shadow-soft" onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      if (f.get("consent") !== "on") { setErrors(["consent"]); return; }
      start(async () => {
        const r = await submitReview({ productId, rating, name: String(f.get("name") ?? ""), text: String(f.get("text") ?? ""), consent: true, orderToken: orderToken ?? null, website: String(f.get("website") ?? "") });
        if (r.ok) setDone(true); else setErrors(r.fields);
      });
    }}>
      <h3 className="font-display text-lg font-bold">{t.writeReview}</h3>
      <div className="flex items-center gap-1" onMouseLeave={() => setHover(0)} role="radiogroup" aria-label={t.rating}>
        {[1, 2, 3, 4, 5].map((i) => (
          <button type="button" key={i} onMouseEnter={() => setHover(i)} onClick={() => setRating(i)} aria-label={`${i}`} role="radio" aria-checked={rating === i}>
            <Star className={clsx("size-7 transition", i <= (hover || rating) ? "fill-amber-400 text-amber-400" : "fill-zinc-200 text-zinc-200")} />
          </button>
        ))}
      </div>
      <input name="name" placeholder={t.yourName} maxLength={60} className={clsx("h-12 w-full rounded-xl border bg-sand px-4 outline-none focus:border-brand", errors.includes("name") ? "border-red-400" : "border-transparent")} />
      <textarea name="text" placeholder={t.reviewText} rows={4} maxLength={2000} className={clsx("w-full rounded-xl border bg-sand p-4 outline-none focus:border-brand", errors.includes("text") ? "border-red-400" : "border-transparent")} />
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <label className={clsx("flex cursor-pointer items-start gap-2.5 rounded-xl p-2.5 text-sm", errors.includes("consent") ? "bg-red-50 ring-1 ring-red-300" : "bg-sand max-lg:bg-transparent max-lg:px-0")}>
        <input type="checkbox" name="consent" className={clsx("mt-0.5 size-4.5 shrink-0 accent-[var(--color-brand)]", consentBox)} />
        <span className="max-lg:leading-snug">{tc.consent}<span className="max-lg:hidden">. </span><a href={`/${locale}/info/privacy`} target="_blank" rel="noopener" className="font-semibold text-brand hover:underline max-lg:mt-0.5 max-lg:block max-lg:text-xs max-lg:font-medium max-lg:text-muted max-lg:underline">{tc.privacyLink}</a></span>
      </label>
      {errors.length > 0 && <p className="text-sm text-red-600">{errors.includes("consent") ? tc.consentRequired : errors.includes("buyer") ? t.buyersOnly : tc.required}</p>}
      <button disabled={pending} className="flex h-12 items-center gap-2 rounded-full bg-ink px-6 font-semibold text-white disabled:opacity-60">{pending && <Loader2 className="size-4 animate-spin" />}{t.send}</button>
    </form>
  );
}
