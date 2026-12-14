import tg from "./dict/tg";
import ru from "./dict/ru";
import en from "./dict/en";
import type { Locale } from "./config";
export type { Dict } from "./dict/ru";
export * from "./config";

const dicts = { tg, ru, en };
export function getDict(locale: Locale) {
  return dicts[locale];
}
/** Simple {placeholder} interpolation */
export function fmt(s: string, vars: Record<string, string | number>) {
  return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
}
