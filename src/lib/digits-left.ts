import type { Locale } from "@/lib/i18n/config";

/** «Не хватает ещё 2 цифр» */
export function digitsLeft(n: number, l: Locale) {
  if (l === "tg") return `Боз ${n} рақам намерасад`;
  if (l === "en") return `${n} more digit${n === 1 ? "" : "s"} needed`;
  return n === 1 ? "Не хватает ещё 1 цифры" : `Не хватает ещё ${n} цифр`;
}
