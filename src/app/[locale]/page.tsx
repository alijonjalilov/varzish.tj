import type { Metadata } from "next";
import { notFound } from "next/navigation";
import HeroSlider from "@/components/store/HeroSlider";
import ShopHero from "@/components/store/ShopHero";
import { ShopCategoryStrip, ShopHead, ShopGrid, ShopPromos, ShopAdvantages, PhoneFeed } from "@/components/store/ShopHome";
import { SectionHead, CategoryGrid, ProductRail, Advantages, ReviewsRail, ContactsBlock, SocialLinks } from "@/components/store/Sections";
import { getCategories, getFlagged, getHomepage, getSettings, getByCategory, getPhoneRows, getSectionProducts } from "@/lib/queries";
import { getDict, isLocale, locales, fmt, type Locale } from "@/lib/i18n";
import { discountPercent } from "@/lib/format";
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

  const phone = await getPhoneRows(locale, categories);
  const maxOff = Math.max(0, ...phone.sale.map((p) => discountPercent(p.price, p.oldPrice)));
  const phoneRows = [
    { key: "sale", title: maxOff ? fmt(t.home.phoneSale, { p: maxOff }) : t.nav.sale, href: `/${locale}/catalog?flag=sale`, items: phone.sale },
    { key: "new", title: t.home.newTitle, href: `/${locale}/catalog?flag=new`, items: phone.fresh },
    { key: "hits", title: t.home.bestsellersTitle, href: `/${locale}/catalog?flag=bestseller`, items: phone.hits },
    ...phone.categories.map((c) => ({ key: c.slug, title: c.name, href: `/${locale}/c/${c.slug}`, items: c.items })),
  ].filter((r) => r.items.length);
  const shop = settings.theme === "shop";
  const hasHero = banners.length > 0 && sections.some((x) => x.type === "HERO");
  const hasCats = sections.some((x) => x.type === "CATEGORIES");
  const firstRail = sections.find((x) => ["FEATURED", "BESTSELLERS", "NEW_ARRIVALS", "COLLECTION"].includes(x.type))?.id;
  const promos = shop ? await (async () => {
    const [sale, fresh] = await Promise.all([getFlagged("isDiscount", locale, 1), getFlagged("isNew", locale, 1)]);
    return <ShopPromos locale={locale} t={t.home} saleImg={sale[0]?.image} newImg={fresh[0]?.image} />;
  })() : null;
  /** «Витрина»: product rows of five under an uppercase heading, promo pair after the first row */
  const shopRail = (secId: number, items: Awaited<ReturnType<typeof getFlagged>>, title: string, subtitle: string | null | undefined, href: string) => (
    <section key={secId} className="mx-auto max-w-[1400px] space-y-10 px-4 md:space-y-14 md:px-6">
      <div><ShopHead title={title} subtitle={subtitle} href={href} linkLabel={t.home.viewAll} /><ShopGrid items={items} locale={locale} t={t.product} /></div>
      {secId === firstRail && promos}
    </section>
  );

  const blocks = await Promise.all(sections.map(async (sec) => {
    const tr = sec.translations.find((x) => x.locale === locale);
    if (shop) switch (sec.type) {
      case "HERO":
        return banners.length ? (
          <div key={sec.id}>
            <ShopHero banners={banners} locale={locale} cta={t.home.heroCta} allLabel={t.home.allCatalog} />
            {hasCats && <ShopCategoryStrip categories={categories} locale={locale} saleLabel={t.nav.sale} />}
          </div>
        ) : null;
      case "CATEGORIES":
        return hasHero ? null : <div key={sec.id} className="pt-14"><ShopCategoryStrip categories={categories} locale={locale} saleLabel={t.nav.sale} /></div>;
      case "FEATURED": {
        const manual = await getSectionProducts(sec.id, locale);
        const items = manual.length ? manual : await getFlagged("showOnHome", locale, 5);
        return items.length ? shopRail(sec.id, items, tr?.title || t.home.bestsellersTitle, tr?.subtitle || t.home.bestsellersSub, `/${locale}/catalog`) : null;
      }
      case "BESTSELLERS":
      case "NEW_ARRIVALS": {
        const isB = sec.type === "BESTSELLERS";
        const manual = await getSectionProducts(sec.id, locale);
        const items = manual.length ? manual : await getFlagged(isB ? "isBestseller" : "isNew", locale, 5);
        return items.length ? shopRail(sec.id, items, tr?.title || (isB ? t.home.bestsellersTitle : t.home.newTitle), tr?.subtitle || (isB ? t.home.bestsellersSub : null), `/${locale}/catalog?flag=${isB ? "bestseller" : "new"}`) : null;
      }
      case "COLLECTION": {
        const manual = await getSectionProducts(sec.id, locale);
        const items = manual.length ? manual : sec.categoryId ? await getByCategory(sec.categoryId, locale, 5) : [];
        const catName = sec.category?.translations.find((x) => x.locale === locale)?.name;
        return items.length ? shopRail(sec.id, items, tr?.title || `${t.home.allFor} ${catName ?? ""}`, tr?.subtitle, sec.category ? `/${locale}/c/${sec.category.slug}` : `/${locale}/catalog`) : null;
      }
      case "ADVANTAGES": {
        const items = (tr?.items as { icon: string; title: string; text: string }[] | null) ?? [];
        return items.length ? <section key={sec.id} className="mx-auto max-w-[1400px] px-4 md:px-6"><ShopAdvantages items={items} /></section> : null;
      }
    }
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
    <div className={shop ? "space-y-9 pb-4 pt-3 lg:space-y-12 md:space-y-16 md:pt-6" : "space-y-16 pb-4 pt-2 md:space-y-24 md:pt-4"}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        "@context": "https://schema.org", "@type": "Store", name: "VARZISH.TJ", url: `${site}/${locale}`, logo: `${site}/brand/icon-512.png`,
        currenciesAccepted: "TJS", paymentAccepted: "Cash, Bank transfer", address: { "@type": "PostalAddress", addressCountry: "TJ", addressLocality: "Dushanbe" },
        ...(settings.showPhones && settings.phone ? { telephone: settings.phone } : {}),
      }).replace(/</g, "\\u003c") }} />
      {sections.map((sec, i) => blocks[i] && (
        // phones have their own product rows, and no "why us" / contacts panels
        <div key={sec.id} className={["HERO", "CATEGORIES", "REVIEWS"].includes(sec.type) ? undefined : "max-lg:hidden"}>{blocks[i]}</div>
      )).toSpliced(sections.findIndex((x) => x.type === (sections.some((y) => y.type === "CATEGORIES") ? "CATEGORIES" : "HERO")) + 1, 0,
        <PhoneFeed key="phone" rows={phoneRows} locale={locale} t={t.product} viewAll={t.home.viewAll} />)}
    </div>
  );
}
