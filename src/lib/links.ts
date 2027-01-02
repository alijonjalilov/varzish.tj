import type { Locale } from "./i18n/config";
export const L = (locale: Locale, path = "") => `/${locale}${path === "/" ? "" : path}`;
export const productHref = (locale: Locale, slug: string) => `/${locale}/p/${slug}`;
export const categoryHref = (locale: Locale, slug: string) => `/${locale}/c/${slug}`;

/** The store's Instagram page, if a real address is filled in. */
export function instagramLink(socials: Record<string, string> | null | undefined): string | null {
  const x = socials?.instagram?.trim() ?? "";
  return /^https:\/\/(www\.)?instagram\.com\//.test(x) ? x : null;
}
