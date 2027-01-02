import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSettings, getDelivery } from "@/lib/queries";
import { getDict, isLocale, pick, locales, type Locale } from "@/lib/i18n";
import { pickupPlace } from "@/lib/town";
import { ContactsPage } from "@/components/store/ContactsPage";
import { CookieChoice } from "@/components/store/Visits";

const PAGES = ["delivery", "about", "privacy", "terms", "returns", "contacts"] as const;
type Page = (typeof PAGES)[number];
const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

function title(p: Page, t: ReturnType<typeof getDict>) {
  return { delivery: t.footer.delivery, about: t.nav.about, privacy: t.footer.privacy, terms: t.footer.terms, returns: t.footer.returns, contacts: t.nav.contacts }[p];
}
export async function generateMetadata({ params }: { params: Promise<{ locale: string; page: string }> }): Promise<Metadata> {
  const { locale, page } = await params;
  if (!isLocale(locale) || !PAGES.includes(page as Page)) return {};
  return { title: title(page as Page, getDict(locale)), alternates: { canonical: `${site}/${locale}/info/${page}`, languages: Object.fromEntries(locales.map((l) => [l, `${site}/${l}/info/${page}`])) } };
}
export default async function InfoPage({ params }: { params: Promise<{ locale: string; page: string }> }) {
  const { locale: l, page } = await params;
  if (!isLocale(l) || !PAGES.includes(page as Page)) notFound();
  const locale = l as Locale;
  const t = getDict(locale);
  const [s, d] = await Promise.all([getSettings(), getDelivery()]);
  const key = { delivery: "deliveryInfo", about: "about", privacy: "privacy", terms: "terms", returns: "returns", contacts: "about" }[page as Page] as "deliveryInfo";
  const place = pickupPlace(d.pickupCity, d.pickupDistrict, locale);
  const pickupAddr = pick(d.pickupAddress as Record<string, string>, locale);
  return (
    <div className="mx-auto max-w-4xl px-4 pb-10 pt-4 md:px-6">
      <h1 className="mb-6 font-display text-3xl font-extrabold md:text-5xl">{title(page as Page, t)}</h1>
      {page === "contacts" ? <ContactsPage s={s} locale={locale} t={t.contacts} /> : (
        <article className="space-y-4 rounded-[28px] bg-white p-6 text-[15px] leading-relaxed shadow-soft md:p-10">
          {pick(s[key], locale).split("\n").filter(Boolean).map((para, i) => <p key={i}>{para}</p>)}
          {page === "privacy" && <CookieChoice t={t.cookies} />}
          {page === "delivery" && pickupAddr && <p className="rounded-2xl bg-sand p-4">{t.checkout.pickupAddress}: <b>{[place.city, place.district].filter(Boolean).join(", ")}</b>, {pickupAddr}</p>}
        </article>
      )}
    </div>
  );
}
