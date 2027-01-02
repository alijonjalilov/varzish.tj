import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Percent } from "lucide-react";
import ProductCard from "./ProductCard";
import ScrollHint from "./ScrollHint";
import { shortName } from "@/lib/short-name";
import { SportIcon, AdvIcon } from "@/components/icons";
import type { CategoryDTO, ProductCardDTO } from "@/lib/queries";
import type { Locale } from "@/lib/i18n";
import type { Dict } from "@/lib/i18n";

/* Pieces of the «Витрина» home page: category strip under the hero, product rows of five,
   two promo banners and a slim "why us" strip. */

/** two lines at most, so the white strip is as low as its text */
const stripName = (n: string) => (n.length > 24 ? shortName(n) : n);

export function ShopCategoryStrip({ categories, locale, saleLabel }: { categories: CategoryDTO[]; locale: Locale; saleLabel: string }) {
  return (
    <div className="relative z-10 mx-auto -mt-10 max-w-[1400px] px-6 md:-mt-14 md:px-12">
      <ScrollHint aria-label="Виды спорта" data-ui="shop-cats" className="no-scrollbar flex overflow-x-auto rounded-[22px] bg-white p-1.5 shadow-[0_18px_40px_-22px_rgb(20_17_16/0.45)]">
        {categories.map((c) => (
          <Link key={c.slug} href={`/${locale}/c/${c.slug}`} aria-label={c.name} className="group flex min-w-[76px] flex-1 flex-col items-center gap-1.5 rounded-2xl px-2 py-2 text-center text-[12.5px] font-semibold leading-tight transition hover:bg-sand lg:min-w-[104px] lg:gap-1.5 lg:px-1 lg:py-2">
            <span className="grid size-12 place-items-center rounded-full bg-sand transition group-hover:bg-white group-hover:shadow-soft md:size-[52px]"><SportIcon name={c.icon} className="size-6" /></span>
            <span className="whitespace-nowrap lg:hidden">{shortName(c.name)}</span><span className="line-clamp-2 hidden text-balance lg:block">{stripName(c.name)}</span>
          </Link>
        ))}
        <Link href={`/${locale}/catalog?flag=sale`} className="group flex min-w-[76px] flex-1 flex-col items-center gap-1.5 rounded-2xl px-2 py-2 text-center text-[12.5px] font-semibold leading-tight text-brand transition hover:bg-brand-50 lg:min-w-[104px] lg:gap-1.5 lg:px-1 lg:py-2">
          <span className="grid size-12 place-items-center rounded-full bg-brand-50 md:size-[52px]"><Percent className="size-6" /></span>
          {saleLabel}
        </Link>
      </ScrollHint>
    </div>
  );
}

export function ShopHead({ title, subtitle, href, linkLabel }: { title: string; subtitle?: string | null; href?: string; linkLabel?: string }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-4">
      <div>
        <h2 className="font-display text-xl font-extrabold uppercase tracking-tight md:text-[28px]">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {href && <Link href={href} className="flex shrink-0 items-center gap-1 text-sm font-semibold hover:text-brand">{linkLabel} <ArrowRight className="size-4" /></Link>}
    </div>
  );
}

export function ShopGrid({ items, locale, t }: { items: ProductCardDTO[]; locale: Locale; t: Dict["product"] }) {
  return (
    <div data-ui="shop-grid" className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4 lg:grid-cols-5">
      {items.slice(0, 5).map((p, i) => (
        <div key={p.id} className={i === 4 ? "hidden lg:block" : undefined}><ProductCard p={p} locale={locale} t={t} priority={i < 2} /></div>
      ))}
    </div>
  );
}

/** Product rows of the home page on phones: discounts, new items, bestsellers, then the sports one by one. */
export function PhoneFeed({ rows, locale, t, viewAll }: { rows: { key: string; title: string; href: string; items: ProductCardDTO[] }[]; locale: Locale; t: Dict["product"]; viewAll: string }) {
  if (!rows.length) return null;
  return (
    <div data-ui="phone-feed" className="space-y-10 px-4 md:px-6 lg:hidden">
      {rows.map((r) => (
        <section key={r.key}>
          <div className="mb-3.5 flex items-end justify-between gap-3">
            <h2 className="font-display text-xl font-extrabold tracking-tight">{r.title}</h2>
            <Link href={r.href} className="flex shrink-0 items-center gap-1 py-1 text-[13px] font-semibold">{viewAll} <ArrowRight className="size-3.5" /></Link>
          </div>
          <div data-ui="shop-grid" className="grid grid-cols-2 gap-3 md:grid-cols-3">{r.items.map((p) => <ProductCard key={p.id} p={p} locale={locale} t={t} />)}</div>
        </section>
      ))}
    </div>
  );
}

export function ShopPromos({ locale, t, saleImg, newImg }: { locale: Locale; t: Dict["home"]; saleImg?: string | null; newImg?: string | null }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Link href={`/${locale}/catalog?flag=sale`} className="group relative block h-[180px] overflow-hidden rounded-[24px] bg-brand text-white md:h-[220px]">
        {saleImg && <Image src={saleImg} alt="" width={260} height={260} className="absolute -bottom-6 -right-3 w-[170px] -rotate-12 object-contain drop-shadow-xl transition duration-500 group-hover:rotate-0 md:w-[250px]" />}
        <div className="relative flex max-w-[360px] flex-col gap-2.5 p-6 md:p-9">
          <p className="font-display text-[22px] font-black uppercase italic leading-none md:text-[30px]">{t.saleTitle}</p>
          <p className="max-w-[230px] text-sm leading-relaxed text-white/85 md:max-w-none md:text-[15px]">{t.saleText}</p>
          <span className="mt-1 w-fit rounded-full bg-ink px-5 py-2.5 font-display text-[13px] font-bold">{t.saleBtn}</span>
        </div>
      </Link>
      <Link href={`/${locale}/catalog?flag=new`} className="group relative block h-[180px] overflow-hidden rounded-[24px] bg-[#1D2420] text-white md:h-[220px]">
        {newImg && <Image src={newImg} alt="" width={280} height={280} className="absolute bottom-0 right-2 w-[170px] object-contain drop-shadow-xl transition duration-500 group-hover:-translate-y-1 md:w-[270px]" />}
        <div className="relative flex max-w-[360px] flex-col gap-2.5 p-6 md:p-9">
          <p className="font-display text-[22px] font-black uppercase italic leading-none md:text-[30px]">{t.newTitle}</p>
          <p className="max-w-[230px] text-sm leading-relaxed text-white/75 md:max-w-none md:text-[15px]">{t.newText}</p>
          <span className="mt-1 w-fit rounded-full bg-white px-5 py-2.5 font-display text-[13px] font-bold text-ink">{t.newBtn}</span>
        </div>
      </Link>
    </div>
  );
}

export function ShopAdvantages({ items }: { items: { icon: string; title: string; text: string }[] }) {
  return (
    <div data-ui="shop-adv" className="grid gap-5 rounded-[24px] bg-graphite p-6 text-white sm:grid-cols-2 md:p-8 lg:grid-cols-4">
      {items.slice(0, 4).map((a, i) => (
        <div key={i} className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/10 text-[#FF5A2A]"><AdvIcon name={a.icon} className="size-5" /></span>
          <div><p className="font-display text-[15px] font-extrabold">{a.title}</p><p className="mt-1 text-[13.5px] text-white/65">{a.text}</p></div>
        </div>
      ))}
    </div>
  );
}
