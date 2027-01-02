import { visualSearchEnabled } from "@/lib/vision";
import { AccountSync } from "@/components/store/AccountSync";
import { MobileTabBar } from "@/components/store/MobileTabBar";
import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { NavProgress } from "@/components/store/NavProgress";
import { Visits } from "@/components/store/Visits";
import { Suspense } from "react";
import "@fontsource-variable/montserrat";
import "@fontsource-variable/inter";
import "@fontsource-variable/playfair-display";
import "@fontsource-variable/oswald";
import "../globals.css";
import { GuestBar } from "@/components/GuestBar";
import Header from "@/components/store/Header";
import { Footer } from "@/components/store/Sections";
import { getAdmin } from "@/lib/auth";
import { getCategories, getSettings } from "@/lib/queries";
import { getDict, isLocale, localeTags, pick, type Locale } from "@/lib/i18n";

export const dynamic = "force-dynamic";
const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getDict(locale);
  const s = await getSettings();
  const title = pick(s.seoTitle, locale) || t.meta.title;
  const description = pick(s.seoDescription, locale) || t.meta.description;
  return {
    metadataBase: new URL(site),
    title: { default: title, template: "%s — VARZISH.TJ" },
    description,
    icons: { icon: "/brand/favicon.png", apple: "/brand/apple-touch-icon.png" },
    manifest: "/manifest.webmanifest",
    openGraph: { type: "website", siteName: "VARZISH.TJ", locale: localeTags[locale].replace("-", "_"), title, description, images: ["/brand/og.png"] },
    twitter: { card: "summary_large_image", title, description },
  };
}
export const viewport: Viewport = { themeColor: "#FF3203", width: "device-width", initialScale: 1 };

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale: l } = await params;
  if (!isLocale(l)) notFound();
  const locale = l as Locale;
  const t = getDict(locale);
  const [categories, settings] = await Promise.all([getCategories(locale), getSettings()]);
  const cats = categories.map(({ slug, name, icon, color }) => ({ slug, name, icon, color }));
  const jar = await cookies();
  const staff = jar.has("vz_admin"); // staff are not counted and see no cookie bar
  const guest = staff && jar.has("vz_guest"); // a member of staff looking at the shop as a customer
  const lock = staff && !guest && (await getAdmin())?.isOwner ? (settings.closed ? "closed" as const : "open" as const) : undefined;
  return (
    <html lang={locale === "tg" ? "tg" : locale} data-theme={["court", "sport", "shop"].includes(settings.theme) ? settings.theme : "energy"}>
      <body>
        <Suspense fallback={<div className="h-16 md:h-20" />}>
          <Header locale={locale} t={{ nav: t.nav, search: t.search }} categories={cats} visual={visualSearchEnabled()} lock={lock} />
        </Suspense>
        <AccountSync />
        <Suspense><NavProgress /></Suspense>
        {guest && <GuestBar closed={settings.closed} />}
        <main className="min-h-[60vh]">{children}</main>
        <Footer s={settings} locale={locale} t={t} categories={categories} />
        {(settings.theme === "court" || settings.theme === "shop") && <MobileTabBar locale={locale} t={t.nav} />}
        {!staff && <Visits locale={locale} t={t.cookies} tabs={settings.theme === "court" || settings.theme === "shop"} />}
      </body>
    </html>
  );
}
