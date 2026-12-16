import type { Metadata } from "next";
import { notFound } from "next/navigation";
import HeroSlider from "@/components/store/HeroSlider";
import { SectionHead, CategoryGrid, ProductRail, Advantages, ReviewsRail, ContactsBlock, SocialLinks } from "@/components/store/Sections";
import { getCategories, getFlagged, getHomepage, getSettings, getByCategory, getSectionProducts } from "@/lib/queries";
import { getDict, isLocale, locales, type Locale } from "@/lib/i18n";
import { db, schema as s } from "@/db";
import { and, desc, eq } from "drizzle-orm";

const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return { alternates: { canonical: `${site}/${locale}`, languages: Object.fromEntries(locales.map((l) => [l, `${site}/${l}`])) } };
}

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: l } = await params;
  if (!isLocale(l)) notFound();
  const locale = l as Locale;
  const t = getDict(locale);
  const [{ sections, banners }, settings, categories] = await Promise.all([getHomepage(locale), getSettings(), getCategories(locale)]);

  const blocks = await Promise.all(sections.map(async (sec) => {
    const tr = sec.translations.find((x) => x.locale === locale);
    switch (sec.type) {
      case "HERO":
        return banners.length ? (
          <HeroSlider key={sec.id} banners={banners} locale={locale} cta={t.home.heroCta} socials={<SocialLinks socials={settings.socials} />} />
        ) : null;
      case "CATEGORIES":
        return (
          <section key={sec.id} className="mx-auto max-w-[1400px] md:px-6">
            <SectionHead title={tr?.title || t.home.categoriesTitle} subtitle={tr?.subtitle || t.home.categoriesSubtitle} href={`/${locale}/catalog`} linkLabel={t.home.viewAll} />
            <CategoryGrid categories={categories} locale={locale} allLabel={t.nav.allProducts} />
          </section>
        );
      case "FEATURED": {
        const manual = await getSectionProducts(sec.id, locale);
        const items = manual.length ? manual : await getFlagged("showOnHome", locale, 8);
        if (!items.length) return null;
        return (
          <section key={sec.id} className="mx-auto max-w-[1400px] md:px-6">
            <SectionHead title={tr?.title || t.home.bestsellersTitle} subtitle={tr?.subtitle} href={`/${locale}/catalog`} linkLabel={t.home.viewAll} />
            <ProductRail items={items} locale={locale} t={t.product} />
          </section>
        );
      }
      case "BESTSELLERS":
      case "NEW_ARRIVALS": {
        const manual = await getSectionProducts(sec.id, locale);
        const items = manual.length ? manual : await getFlagged(sec.type === "BESTSELLERS" ? "isBestseller" : "isNew", locale, 8);
        if (!items.length) return null;
        const isB = sec.type === "BESTSELLERS";
        return (
          <section key={sec.id} className="mx-auto max-w-[1400px] md:px-6">
            <SectionHead title={tr?.title || (isB ? t.home.bestsellersTitle : t.home.newTitle)} subtitle={tr?.subtitle} href={`/${locale}/catalog?flag=${isB ? "bestseller" : "new"}`} linkLabel={t.home.viewAll} />
            <ProductRail items={items} locale={locale} t={t.product} />
          </section>
        );
      }
      case "COLLECTION": {
        const manual = await getSectionProducts(sec.id, locale);
        const items = manual.length ? manual : sec.categoryId ? await getByCategory(sec.categoryId, locale, 8) : [];
        if (!items.length) return null;
        const catName = sec.category?.translations.find((x) => x.locale === locale)?.name;
        return (
          <section key={sec.id} className="mx-auto max-w-[1400px] md:px-6">
            <SectionHead title={tr?.title || `${t.home.allFor} ${catName ?? ""}`} subtitle={tr?.subtitle} href={sec.category ? `/${locale}/c/${sec.category.slug}` : `/${locale}/catalog`} linkLabel={t.home.viewAll} />
            <ProductRail items={items} locale={locale} t={t.product} />
          </section>
        );
      }
      case "ADVANTAGES": {
        const items = (tr?.items as { icon: string; title: string; text: string }[] | null) ?? [];
        if (!items.length) return null;
        return <section key={sec.id} className="mx-auto max-w-[1400px] md:px-6"><Advantages items={items} title={tr?.title || t.home.advantagesTitle} /></section>;
      }
      case "REVIEWS": {
        const rows = await db.select({ r: s.reviews, slug: s.products.slug, pname: s.productTranslations.name }).from(s.reviews)
          .leftJoin(s.products, eq(s.products.id, s.reviews.productId))
          .leftJoin(s.productTranslations, and(eq(s.productTranslations.productId, s.reviews.productId), eq(s.productTranslations.locale, locale)))
          .where(and(eq(s.reviews.status, "PUBLISHED"), eq(s.reviews.showOnHome, true))).orderBy(desc(s.reviews.createdAt)).limit(6);
        if (!rows.length) return null;
        return (
          <section key={sec.id} className="mx-auto max-w-[1400px] md:px-6">
            <SectionHead title={tr?.title || t.home.reviewsTitle} subtitle={tr?.subtitle} />
            <ReviewsRail locale={locale} replyLabel={t.product.storeReply} reviews={rows.map(({ r, slug, pname }) => ({ ...r, product: slug ? { slug, name: pname ?? "" } : null }))} />
          </section>
        );
      }
      case "CONTACTS":
        return <section key={sec.id} className="mx-auto max-w-[1400px] md:px-6"><ContactsBlock s={settings} locale={locale} t={t} /></section>;
    }
  }));

  return (
    <div className="space-y-16 pb-4 pt-2 md:space-y-24 md:pt-4">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        "@context": "https://schema.org", "@type": "Store", name: "Varzish TJ", url: `${site}/${locale}`, logo: `${site}/brand/icon-512.png`,
        currenciesAccepted: "TJS", paymentAccepted: "Cash, Bank transfer", address: { "@type": "PostalAddress", addressCountry: "TJ", addressLocality: "Dushanbe" },
        ...(settings.showPhones && settings.phone ? { telephone: settings.phone } : {}),
      }).replace(/</g, "\\u003c") }} />
      {blocks}
    </div>
  );
}
