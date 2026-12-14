"use client";
import { useState, useTransition } from "react";
import { Star, Loader2, CheckCircle2 } from "lucide-react";
import clsx from "clsx";
import { submitReview } from "@/app/actions/store";
import type { Dict } from "@/lib/i18n";

export default function ReviewForm({ productId, t, tc }: { productId: number; t: Dict["product"]; tc: Dict["checkout"] }) {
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
      start(async () => {
        const r = await submitReview({ productId, rating, name: String(f.get("name") ?? ""), text: String(f.get("text") ?? ""), website: String(f.get("website") ?? "") });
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
      {errors.length > 0 && <p className="text-sm text-red-600">{tc.required}</p>}
      <button disabled={pending} className="flex h-12 items-center gap-2 rounded-full bg-ink px-6 font-semibold text-white disabled:opacity-60">{pending && <Loader2 className="size-4 animate-spin" />}{t.send}</button>
    </form>
  );
}
