import Link from "next/link";
import { LangSwitch } from "./Header";
import Image from "next/image";
import { ArrowUpRight, ArrowRight, Star, Phone, Mail, MapPin, Clock } from "lucide-react";
import { SportIcon, AdvIcon, Social } from "@/components/icons";
import Logo from "@/components/Logo";
import ProductCard, { type CardT } from "./ProductCard";
import type { CategoryDTO, ProductCardDTO, StoreSettings } from "@/lib/queries";
import { pick, type Locale } from "@/lib/i18n/config";
import type { Dict } from "@/lib/i18n";

export function SectionHead({ title, subtitle, href, linkLabel }: { title: string; subtitle?: string | null; href?: string; linkLabel?: string }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4 px-4 md:mb-8 md:px-0">
      <div>
        <h2 className="font-display text-2xl font-extrabold md:text-4xl">{title}</h2>
        {subtitle && <p className="mt-2 max-w-xl text-muted">{subtitle}</p>}
      </div>
      {href && (
        <Link href={href} className="group hidden shrink-0 items-center gap-2 rounded-full border border-ink/10 bg-white px-4 py-2 text-sm font-semibold transition hover:border-brand hover:text-brand sm:flex">
          {linkLabel} <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  );
}

export function CategoryGrid({ categories, locale, allLabel }: { categories: CategoryDTO[]; locale: Locale; allLabel: string }) {
  return (
    <div data-ui="cat-grid" className="grid grid-cols-2 gap-3 px-4 sm:grid-cols-3 md:px-0 lg:grid-cols-5">
      {categories.map((c, i) => (
        <Link key={c.slug} href={`/${locale}/c/${c.slug}`} data-ui="cat-tile"
          className={`group relative flex aspect-[5/4] flex-col justify-between overflow-hidden rounded-[26px] p-4 text-white shadow-soft transition duration-500 hover:-translate-y-1 hover:shadow-lift md:p-5 ${i === 0 ? "col-span-2 aspect-[5/3] sm:aspect-auto lg:row-span-2" : ""}`}
          style={{ background: `radial-gradient(120% 120% at 100% 0%, color-mix(in oklab, ${c.color} 70%, white) 0%, ${c.color} 45%, color-mix(in oklab, ${c.color} 55%, black) 100%)` }}>
          {c.imageUrl && <Image src={c.imageUrl} alt="" fill sizes="(max-width:768px) 50vw, 20vw" className="object-cover opacity-60 mix-blend-luminosity transition duration-700 group-hover:scale-105" />}
          <SportIcon data-ui="cat-watermark" name={c.icon} strokeWidth={1.2} className={`pointer-events-none absolute -bottom-4 -right-4 text-white/15 transition duration-700 group-hover:rotate-12 group-hover:scale-110 ${i === 0 ? "size-56" : "size-28 md:size-32"}`} />
          <span data-ui="cat-icon" className="relative grid size-11 place-items-center rounded-2xl bg-white/20 backdrop-blur"><SportIcon name={c.icon} className="size-6" /></span>
          <span className="relative flex items-end justify-between gap-2">
            <span className={`font-display font-bold leading-tight ${i === 0 ? "text-2xl md:text-4xl" : "text-[15px] md:text-lg"}`}>{c.name}</span>
            <ArrowUpRight className="size-5 shrink-0 opacity-0 transition group-hover:opacity-100" />
          </span>
        </Link>
      ))}
      <Link data-ui="cat-all" href={`/${locale}/catalog`} className="group col-span-2 flex items-center justify-between gap-4 rounded-[26px] bg-ink p-5 text-white shadow-soft transition hover:-translate-y-1 hover:bg-graphite-2 lg:col-span-3 md:p-6">
        <span className="font-display text-xl font-extrabold md:text-3xl">{allLabel}</span>
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-brand transition group-hover:rotate-45"><ArrowUpRight className="size-6" /></span>
      </Link>
    </div>
  );
}

export function ProductRail({ items, locale, t }: { items: ProductCardDTO[]; locale: Locale; t: CardT }) {
  return (
    <div className="no-scrollbar -my-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 py-4 md:mx-0 md:grid md:grid-cols-3 md:gap-5 md:overflow-visible md:px-0 lg:grid-cols-4">
      {items.map((p, i) => (
        <div key={p.id} className="w-[62%] shrink-0 snap-start sm:w-[42%] md:w-auto">
          <ProductCard p={p} locale={locale} t={t} priority={i < 2} />
        </div>
      ))}
    </div>
  );
}

export function Advantages({ items, title }: { items: { icon: string; title: string; text: string }[]; title: string }) {
  return (
    <div data-ui="adv" className="mx-4 rounded-[var(--radius-panel)] bg-graphite p-6 text-white md:mx-0 md:p-10">
      <h2 className="font-display text-2xl font-extrabold md:text-4xl">{title}</h2>
      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((a, i) => (
          <div key={i} className="group">
            <span className="grid size-14 place-items-center rounded-2xl bg-brand text-white transition group-hover:-rotate-6 group-hover:scale-110"><AdvIcon name={a.icon} className="size-7" /></span>
            <h3 className="mt-4 font-display text-lg font-bold">{a.title}</h3>
            <p className="mt-1 text-sm text-white/60">{a.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Stars({ value, className = "size-4" }: { value: number; className?: string }) {
  return (
    <span className="flex gap-0.5" aria-label={`${value}/5`}>
      {[1, 2, 3, 4, 5].map((i) => <Star key={i} className={`${className} ${i <= Math.round(value) ? "fill-amber-400 text-amber-400" : "fill-zinc-200 text-zinc-200"}`} />)}
    </span>
  );
}

export function ReviewsRail({ reviews, locale, replyLabel }: { reviews: { id: number; name: string; rating: number; text: string; photoUrl: string | null; reply: string | null; product?: { slug: string; name: string } | null }[]; locale: Locale; replyLabel: string }) {
  return (
    <div className="no-scrollbar flex snap-x gap-4 overflow-x-auto px-4 pb-2 md:grid md:grid-cols-3 md:overflow-visible md:px-0">
      {reviews.map((r) => (
        <figure key={r.id} className="flex w-[85%] shrink-0 snap-start flex-col rounded-[26px] bg-white p-6 shadow-soft md:w-auto">
          <Stars value={r.rating} />
          <blockquote className="mt-4 line-clamp-6 flex-1 text-[15px] leading-relaxed">“{r.text}”</blockquote>
          {r.photoUrl && <div className="relative mt-4 h-32 overflow-hidden rounded-2xl"><Image src={r.photoUrl} alt="" fill sizes="300px" className="object-cover" /></div>}
          {r.reply && <p className="mt-4 rounded-2xl bg-sand p-3 text-sm"><b>{replyLabel}:</b> {r.reply}</p>}
          <figcaption className="mt-5 flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-full bg-brand font-display font-bold text-white">{r.name.slice(0, 1).toUpperCase()}</span>
            <span className="min-w-0">
              <span className="block font-semibold">{r.name}</span>
              {r.product && <Link href={`/${locale}/p/${r.product.slug}`} className="block truncate text-xs text-muted hover:text-brand">{r.product.name}</Link>}
            </span>
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

export function SocialLinks({ socials, className = "" }: { socials: Record<string, string>; className?: string }) {
  const entries = Object.entries(socials ?? {}).filter(([k, v]) => v && k in Social);
  if (!entries.length) return null;
  return (
    <div className={`flex gap-2 ${className}`}>
      {entries.map(([k, v]) => {
        const I = Social[k as keyof typeof Social];
        const href = k === "whatsapp" && !v.startsWith("http") ? `https://wa.me/${v.replace(/\D/g, "")}` : k === "telegram" && !v.startsWith("http") ? `https://t.me/${v.replace("@", "")}` : v;
        return <a key={k} href={href} target="_blank" rel="noopener noreferrer" aria-label={k} className="grid size-10 place-items-center rounded-full bg-white/10 transition hover:bg-brand"><I className="size-[18px]" /></a>;
      })}
    </div>
  );
}

export function ContactsBlock({ s, locale, t }: { s: StoreSettings; locale: Locale; t: Dict }) {
  const rows = [
    s.showPhones && s.phone && { I: Phone, v: s.phone, href: `tel:${s.phone.replace(/\s/g, "")}` },
    s.showPhones && s.phone2 && { I: Phone, v: s.phone2, href: `tel:${s.phone2.replace(/\s/g, "")}` },
    s.email && { I: Mail, v: s.email, href: `mailto:${s.email}` },
    pick(s.address, locale) && { I: MapPin, v: pick(s.address, locale) },
    pick(s.workingHours, locale) && { I: Clock, v: pick(s.workingHours, locale) },
  ].filter(Boolean) as { I: typeof Phone; v: string; href?: string }[];
  return (
    <div data-ui="contact" className="stage stage-noise relative mx-4 overflow-hidden rounded-[var(--radius-panel)] p-6 text-white md:mx-0 md:p-12" style={{ ["--g-from" as string]: "#FF5A1F", ["--g-to" as string]: "#A82300" }}>
      <Image data-ui="watermark" src="/brand/mark-white.png" alt="" width={400} height={485} className="pointer-events-none absolute -bottom-16 -right-10 w-72 opacity-10" />
      <div className="relative grid gap-8 md:grid-cols-2">
        <div>
          <h2 className="font-display text-3xl font-extrabold md:text-5xl">{t.home.contactsTitle}</h2>
          <p className="mt-3 max-w-md opacity-85">{pick(s.about, locale).split(".")[0]}.</p>
          <SocialLinks socials={s.showPhones ? s.socials : { ...s.socials, whatsapp: "" }} className="mt-6" />
        </div>
        <div className="space-y-3">
          {rows.map((r, i) => {
            const inner = <><span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-white/15"><r.I className="size-5" /></span><span className="font-semibold">{r.v}</span></>;
            return r.href ? <a key={i} href={r.href} className="flex items-center gap-3 rounded-2xl bg-black/10 p-2 pr-4 transition hover:bg-black/20">{inner}</a>
              : <div key={i} className="flex items-center gap-3 rounded-2xl bg-black/10 p-2 pr-4">{inner}</div>;
          })}
          <Link href={`/${locale}/info/delivery`} className="inline-flex items-center gap-2 pt-2 text-sm font-semibold underline-offset-4 hover:underline">{t.footer.delivery} <ArrowRight className="size-4" /></Link>
        </div>
      </div>
    </div>
  );
}

export function Footer({ s, locale, t, categories }: { s: StoreSettings; locale: Locale; t: Dict; categories: CategoryDTO[] }) {
  return (
    <footer data-ui="footer" className="mt-12 bg-graphite lg:mt-20 pb-24 text-white lg:pb-0">
      <div className="mx-auto grid max-w-[1400px] gap-8 px-4 py-10 lg:gap-10 lg:py-14 md:grid-cols-2 md:px-6 lg:grid-cols-[1.3fr_1fr_1fr_1fr]">
        <div>
          <span data-ui="logo-on-dark"><Logo locale={locale} white size={42} /></span><span data-ui="logo-on-light" className="hidden"><Logo locale={locale} size={42} /></span>
          <p className="mt-4 max-w-xs text-sm text-white/60">{t.footer.about}</p>
          <SocialLinks socials={s.showPhones ? s.socials : { ...s.socials, whatsapp: "" }} className="mt-6" />
        </div>
        <Link href={`/${locale}/catalog`} className="flex h-13 items-center justify-between rounded-2xl bg-white/10 px-5 font-semibold lg:hidden">{t.nav.catalog} <ArrowRight className="size-4" /></Link>
        <div className="hidden lg:block">
          <h3 className="mb-4 text-xs font-bold uppercase tracking-widest text-white/40">{t.footer.shop}</h3>
          <ul className="space-y-2 text-sm text-white/80">
            {categories.slice(0, 8).map((c) => <li key={c.slug}><Link href={`/${locale}/c/${c.slug}`} className="hover:text-brand">{c.name}</Link></li>)}
            <li><Link href={`/${locale}/catalog`} className="font-semibold text-white hover:text-brand">{t.nav.allProducts} →</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="mb-4 text-xs font-bold uppercase tracking-widest text-white/40">{t.footer.info}</h3>
          <ul className="space-y-2 text-sm text-white/80">
            <li><Link href={`/${locale}/info/delivery`} className="hover:text-brand">{t.footer.delivery}</Link></li>
            <li><Link href={`/${locale}/info/about`} className="hover:text-brand">{t.nav.about}</Link></li>
            <li><Link href={`/${locale}/info/privacy`} className="hover:text-brand">{t.footer.privacy}</Link></li>
            <li><Link href={`/${locale}/info/terms`} className="hover:text-brand">{t.footer.terms}</Link></li>
            {s.returns?.[locale] && <li><Link href={`/${locale}/info/returns`} className="hover:text-brand">{t.footer.returns}</Link></li>}
            <li><Link href={`/${locale}/favorites`} className="hover:text-brand">{t.nav.favorites}</Link></li>
            <li className="max-lg:hidden"><a href="/admin" className="hover:text-brand">{t.nav.staffSignIn}</a></li>
          </ul>
        </div>
        <div>
          <h3 className="mb-4 text-xs font-bold uppercase tracking-widest text-white/40">{t.footer.contacts}</h3>
          <ul className="space-y-2 text-sm text-white/80">
            {s.showPhones && s.phone && <li><a href={`tel:${s.phone.replace(/\s/g, "")}`} className="hover:text-brand">{s.phone}</a></li>}
            {s.showPhones && s.phone2 && <li><a href={`tel:${s.phone2.replace(/\s/g, "")}`} className="hover:text-brand">{s.phone2}</a></li>}
            {s.email && <li><a href={`mailto:${s.email}`} className="hover:text-brand">{s.email}</a></li>}
            {pick(s.address, locale) && <li>{pick(s.address, locale)}</li>}
            {pick(s.workingHours, locale) && <li className="text-white/50">{pick(s.workingHours, locale)}</li>}
          </ul>
          <LangSwitch locale={locale} label={t.nav.language} up className="mt-6 w-fit lg:hidden" />
          <div className="mt-6 hidden gap-2 text-xs font-semibold lg:flex">
            {(["tg", "ru", "en"] as const).map((l) => <a key={l} href={`/${l}`} hrefLang={l} className={`rounded-full px-3 py-1.5 ${l === locale ? "bg-brand" : "bg-white/10 hover:bg-white/20"}`}>{l.toUpperCase()}</a>)}
          </div>
        </div>
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-[1400px] px-4 py-6 text-xs text-white/40 md:px-6">© {new Date().getFullYear()} VARZISH.TJ. {t.footer.rights}{s.seller?.[locale] && <span data-seller><br />{t.footer.seller}: {s.seller[locale]}</span>}</p>
      </div>
    </footer>
  );
}
