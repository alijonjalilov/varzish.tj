import type { Locale } from "./i18n/config";
export const L = (locale: Locale, path = "") => `/${locale}${path === "/" ? "" : path}`;
export const productHref = (locale: Locale, slug: string) => `/${locale}/p/${slug}`;
export const categoryHref = (locale: Locale, slug: string) => `/${locale}/c/${slug}`;
