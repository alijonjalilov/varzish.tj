import type { Locale } from "./i18n/config";

/** diram → "1 250 смн" (whole somoni shown without decimals) */
export function formatPrice(diram: number, locale: Locale) {
  const somoni = diram / 100;
  const num = new Intl.NumberFormat("ru-RU", {
    minimumFractionDigits: somoni % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(somoni);
  const cur = locale === "en" ? "TJS" : locale === "tg" ? "смн" : "смн";
  return `${num} ${cur}`;
}

export function discountPercent(price: number, oldPrice?: number | null) {
  if (!oldPrice || oldPrice <= price) return 0;
  return Math.round((1 - price / oldPrice) * 100);
}

/** From this saving on a sum sounds better than a percent: «−1 500 смн» for 5 000 → 3 500, but «−20%» for 100 → 80. */
export const SUM_FROM = 200_00;
/** What to write on the discount label; null — there is no discount (no old price). */
export function discountLabel(price: number, oldPrice: number | null | undefined, locale: Locale): string | null {
  if (!oldPrice || oldPrice <= price) return null;
  return oldPrice - price >= SUM_FROM ? `−${formatPrice(oldPrice - price, locale)}` : `−${Math.max(1, discountPercent(price, oldPrice))}%`;
}

/** "149.50" | "149,50" → 14950 diram */
export function parsePrice(v: FormDataEntryValue | null | undefined): number | null {
  if (v == null) return null;
  const s = String(v).trim().replace(/\s/g, "").replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0) return NaN;
  return Math.round(n * 100);
}

export function diramToInput(d?: number | null) {
  if (d == null) return "";
  return (d / 100).toString();
}

const translit: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", ғ: "gh", д: "d", е: "e", ё: "yo", ж: "zh", з: "z", и: "i", ӣ: "i", й: "y",
  к: "k", қ: "q", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ӯ: "u", ф: "f",
  х: "kh", ҳ: "h", ц: "ts", ч: "ch", ҷ: "j", ш: "sh", щ: "sch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya",
};
export function slugify(input: string) {
  return input
    .toLowerCase()
    .split("")
    .map((c) => translit[c] ?? c)
    .join("")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "item";
}

export function normalizePhone(p: string) {
  const digits = p.replace(/\D/g, "");
  if (digits.length === 9) return "+992" + digits;
  if (digits.startsWith("992") && digits.length === 12) return "+" + digits;
  return digits.length >= 9 && digits.length <= 15 ? "+" + digits : null;
}
