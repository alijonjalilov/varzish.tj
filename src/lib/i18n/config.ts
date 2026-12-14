export const locales = ["tg", "ru", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "tg";
export const localeCookie = "vz_locale";

export const localeNames: Record<Locale, string> = { tg: "Тоҷикӣ", ru: "Русский", en: "English" };
export const localeShort: Record<Locale, string> = { tg: "TJ", ru: "RU", en: "EN" };
/** BCP-47 tags for hreflang / Intl */
export const localeTags: Record<Locale, string> = { tg: "tg-TJ", ru: "ru-TJ", en: "en" };

export function isLocale(v: unknown): v is Locale {
  return typeof v === "string" && (locales as readonly string[]).includes(v);
}

/** Translated JSON values stored in DB: { tg, ru, en } */
export type L10n = Partial<Record<Locale, string>>;
export function pick(v: L10n | null | undefined, locale: Locale): string {
  if (!v) return "";
  return v[locale] || v.ru || v.tg || v.en || "";
}
