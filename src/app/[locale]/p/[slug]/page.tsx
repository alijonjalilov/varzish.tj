import { CheckCircle2, Lock } from "lucide-react";
import { VerifiedBadge } from "@/components/store/VerifiedBadge";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { eq, sql } from "drizzle-orm";
import ProductStage, { VideoBlock } from "@/components/store/ProductStage";
import { PhoneFolds } from "@/components/store/PhoneFolds";
import ReviewForm from "@/components/store/ReviewForm";
import { ProductRail, SectionHead, Stars } from "@/components/store/Sections";
import { getProductPage, getSimilar } from "@/lib/queries";
import { reviewAccess } from "@/lib/review-access";
import { getDict, isLocale, locales, type Locale } from "@/lib/i18n";
import { db, schema as s } from "@/db";

const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
type P = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const p = await getProductPage(slug, locale);
  if (!p) return {};
  const title = p.seoTitle || p.name;
  const description = p.seoDescription || p.description?.slice(0, 160) || p.name;
  // the address changes with the price and the photo, so messengers draw the picture again
  const img = p.images[0] ? `${site}/og/${locale}/${slug}.png?v=${p.price}-${p.images[0].id}` : undefined;
  return {
    title, description,
    alternates: { canonical: `${site}/${locale}/p/${slug}`, languages: Object.fromEntries(locales.map((l) => [l, `${site}/${l}/p/${slug}`])) },
    openGraph: { title, description, url: `${site}/${locale}/p/${slug}`, images: img ? [{ url: img, width: 1200, height: 630, alt: p.name }] : undefined },
    twitter: { card: "summary_large_image", title, description, images: img ? [img] : undefined },
  };
}

export default async function ProductPage({ params, searchParams }: P & { searchParams: Promise<{ c?: string; review?: string }> }) {
  const { locale: l, slug } = await params;
  const { c: cParam, review } = await searchParams;
  const reviewToken = review && /^[\w-]{20,48}$/.test(review) ? review : null;
  if (!isLocale(l)) notFound();
  const locale = l as Locale;
  const p = await getProductPage(slug, locale);
  if (!p) notFound();
  const t = getDict(locale);
  // the form is shown only to someone who came from the page of a delivered order with this product
  const reviewState = reviewToken ? await reviewAccess(reviewToken, p.id) : "buyers";
  const similar = await getSimilar(p.id, p.categories.map((c) => c.id), locale);
  if (!(await cookies()).has("vz_admin")) db.update(s.products).set({ viewCount: sql`${s.products.viewCount} + 1` }).where(eq(s.products.id, p.id)).catch(() => {});

  const from = cParam ? p.categories.find((c) => c.slug === cParam) : undefined;
  const crumb = from ?? p.categories[0];
  const abs = (u: string) => (u.startsWith("http") ? u : `${site}${u}`);
  const jsonLd = {
    "@context": "https://schema.org", "@type": "Product", name: p.name, description: p.description || undefined, sku: p.sku || undefined,
    image: p.images.slice(0, 6).map((i) => abs(i.url)), brand: p.brand ? { "@type": "Brand", name: p.brand } : undefined,
    offers: { "@type": "Offer", priceCurrency: "TJS", price: (p.price / 100).toFixed(2), url: `${site}/${locale}/p/${p.slug}`,
      availability: p.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock", itemCondition: "https://schema.org/NewCondition" },
    aggregateRating: p.rating ? { "@type": "AggregateRating", ratingValue: p.rating, reviewCount: p.reviews.length } : undefined,
  };

  return (
    <div className="pb-24 pt-2 md:pt-4 lg:pb-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav data-pt-fade className="mx-auto mb-3 hidden max-w-[1400px] truncate px-4 text-sm text-muted md:px-6 lg:block">
        <Link href={`/${locale}`} className="hover:text-ink">{t.nav.home}</Link> / {crumb && <><Link href={`/${locale}/c/${crumb.slug}`} className="hover:text-ink">{crumb.name}</Link> / </>}<span className="text-ink">{p.name}</span>
      </nav>
      <ProductStage p={p} locale={locale} t={t.product} tCart={t.cart} fromCategory={from?.slug ?? null} backLabel={t.common.back} backHref={crumb ? `/${locale}/c/${crumb.slug}` : `/${locale}/catalog`} />

      {/* computers: description, reviews and the note on the left, specifications on the right */}
      <div className="lg:mx-auto lg:mt-10 lg:grid lg:max-w-[1400px] lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:items-start lg:gap-6 lg:px-6">
      <PhoneFolds className="mx-auto mt-3 grid gap-2 px-4 md:px-6 lg:contents" items={[
        ...(p.description || p.categories.length > 0 ? [{ key: "description", className: "lg:col-start-1", label: t.product.description, node: (
        <section className="rounded-[28px] bg-white p-5 shadow-soft md:p-8">
          <h2 className="max-lg:hidden font-display text-2xl font-extrabold">{t.product.description}</h2>
          <div className="whitespace-pre-line leading-relaxed text-ink/80 lg:mt-4">{p.description}</div>
          {p.categories.length > 0 && (
            <div className="mt-6 flex flex-wrap gap-2">
              {p.categories.map((c) => <Link key={c.id} href={`/${locale}/c/${c.slug}`} className="rounded-full bg-sand px-3 py-1.5 text-sm hover:bg-brand-50 hover:text-brand">{c.name}</Link>)}
            </div>
          )}
        </section>) }] : []),
        ...((p.attributes.length > 0 || p.brand) ? [{ key: "specs", className: "lg:col-start-2 lg:row-start-1 lg:row-span-2", label: t.product.specs, node: (
          <section className="rounded-[28px] bg-white p-5 shadow-soft md:p-8">
            <h2 className="max-lg:hidden font-display text-2xl font-extrabold">{t.product.specs}</h2>
            <dl className="divide-y divide-line lg:mt-4">
              {p.brand && <Row k={t.product.brand} v={p.brand} />}
              {p.attributes.map((a) => <Row key={a.key} k={a.label} v={a.value} />)}
              {p.colors.length > 0 && <Row k={t.product.color} v={p.colors.map((c) => c.name).join(", ")} />}
            </dl>
          </section>) }] : []),
      ]} />

      <div id="reviews" className="scroll-mt-20 lg:col-start-1">
        <PhoneFolds initial={reviewToken ? "reviews" : null} className="mx-auto mt-2 grid gap-2 px-4 md:px-6 lg:mt-0 lg:px-0" items={[{ key: "reviews",
          label: <>{t.product.reviews}{p.rating && <span className="flex items-center gap-1 text-sm font-medium opacity-70"><Stars value={p.rating} /> {p.rating} ({p.reviews.length})</span>}</>, node: (
      <section className="grid gap-3">
        <div>
          <div className="mb-4 mt-4 flex items-center gap-4 max-lg:hidden">
            <h2 className="font-display text-2xl font-extrabold md:text-3xl">{t.product.reviews}</h2>
            {p.rating && <span className="flex items-center gap-2 rounded-full bg-white px-3 py-1.5 shadow-soft"><Stars value={p.rating} /> <b>{p.rating}</b> <span className="text-sm text-muted">({p.reviews.length})</span></span>}
          </div>
          {p.reviews.length === 0 ? <p className="rounded-[24px] bg-white p-5 text-muted shadow-soft">{t.product.noReviews}</p> : (
            <div className="space-y-3">
              {p.reviews.map((r) => (
                <article key={r.id} className="rounded-[24px] bg-white p-5 shadow-soft">
                  <div className="flex items-center justify-between gap-2"><span className="flex min-w-0 items-center gap-1.5"><b className="truncate">{r.name}</b>{r.verified && <VerifiedBadge title={t.order.verified} text={t.product.verifiedText} />}</span><Stars value={r.rating} /></div>
                  <p className="mt-0.5 text-[13px] text-muted">{new Date(r.createdAt).toLocaleDateString(locale === "en" ? "en-GB" : "ru-RU")}</p>
                  <p className="mt-2 whitespace-pre-line text-ink/80">{r.text}</p>
                  {r.reply && <p className="mt-3 rounded-2xl bg-sand p-3 text-sm"><b className="text-brand">{t.product.storeReply}:</b> {r.reply}</p>}
                </article>
              ))}
            </div>
          )}
        </div>
        <div>{reviewState === "open" ? <ReviewForm productId={p.id} t={t.product} tc={t.checkout} locale={locale} orderToken={reviewToken} /> : (
          <p data-testid="buyers-only" className="flex items-start gap-2.5 rounded-[24px] bg-white p-5 text-sm leading-snug text-muted shadow-soft">
            {reviewState === "sent" ? <><CheckCircle2 className="size-5 shrink-0 text-emerald-600" />{t.product.reviewGot}</> : <><Lock className="size-5 shrink-0" />{t.product.buyersOnly}</>}
          </p>
        )}</div>
      </section>) }]} />
      </div>
      </div>

      {p.videos.length > 0 && (
        <section data-pt-fade className="mx-auto mt-6 max-w-[1400px] px-4 md:px-6">
          <h2 className="mb-4 font-display text-2xl font-extrabold">{t.product.video}</h2>
          <div className="grid gap-4 md:grid-cols-2">{p.videos.map((v) => <VideoBlock key={v.id} url={v.url} />)}</div>
        </section>
      )}

      {similar.length > 0 && (
        <section data-pt-fade className="mx-auto mt-8 max-w-[1400px] md:px-6 lg:mt-16">
          <SectionHead title={t.product.similar} />
          <ProductRail items={similar} locale={locale} t={t.product} />
        </section>
      )}
    </div>
  );
}
function Row({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between gap-4 py-3 text-sm"><dt className="text-muted">{k}</dt><dd className="text-right font-medium">{v}</dd></div>;
}
