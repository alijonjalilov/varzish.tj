import Link from "next/link";
import { Suspense } from "react";
import ProductCard from "./ProductCard";
import { Filters, Toolbar } from "./CatalogControls";
import { searchCatalog, getCategories, type CatalogParams } from "@/lib/queries";
import { getDict, type Locale } from "@/lib/i18n";
import { SearchX } from "lucide-react";

type SP = Record<string, string | string[] | undefined>;
const arr = (v: string | string[] | undefined) => (v == null ? [] : Array.isArray(v) ? v : [v]);
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export function parseParams(sp: SP, category?: string): CatalogParams {
  const num = (v?: string) => (v && /^\d+$/.test(v) ? Number(v) * 100 : undefined);
  const flag = one(sp.flag);
  const attrs: Record<string, string[]> = {};
  for (const k of Object.keys(sp)) if (k.startsWith("a_") && /^a_[a-zA-Z]{1,40}$/.test(k)) attrs[k.slice(2)] = arr(sp[k]).slice(0, 20);
  return {
    q: one(sp.q)?.slice(0, 100), category,
    brands: arr(sp.brand).map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 30),
    min: num(one(sp.min)), max: num(one(sp.max)),
    sizes: arr(sp.size).map((s) => s.slice(0, 32)).slice(0, 30), colors: arr(sp.color).map((s) => s.slice(0, 40)).slice(0, 20),
    inStock: one(sp.stock) === "1",
    flag: flag === "popular" ? "bestseller" : flag && ["bestseller", "new", "sale"].includes(flag) ? (flag as CatalogParams["flag"]) : undefined,
    sort: one(sp.sort), page: Math.min(500, Math.max(1, Number(one(sp.page)) || 1)), attrs,
  };
}

export default async function CatalogView({ locale, sp, category, title, subtitle }: { locale: Locale; sp: SP; category?: string; title: string; subtitle?: string | null }) {
  const t = getDict(locale);
  const params = parseParams(sp, category);
  const [res, cats] = await Promise.all([searchCatalog(params, locale), getCategories(locale)]);
  const view = one(sp.view) === "list" ? "list" : "grid";
  const pageHref = (n: number) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) arr(v).forEach((x) => p.append(k, x));
    p.set("page", String(n));
    return `?${p.toString()}`;
  };
  return (
    <div className="mx-auto max-w-[1400px] px-4 pb-10 pt-4 md:px-6">
      <nav className="mb-4 text-sm text-muted"><Link href={`/${locale}`} className="hover:text-ink">{t.nav.home}</Link> / <Link href={`/${locale}/catalog`} className="hover:text-ink">{t.catalog.title}</Link>{category && <> / <span className="text-ink">{title}</span></>}</nav>
      <h1 className="font-display text-3xl font-extrabold md:text-5xl">{one(sp.vs) ? <>{t.search.byPhoto} <span className="text-brand">«{one(sp.vs)!.slice(0, 60)}»</span></> : params.q ? <>{t.search.resultsFor} <span className="text-brand">«{params.q}»</span></> : title}</h1>
      {subtitle && <p className="mt-2 max-w-2xl text-muted">{subtitle}</p>}
      <div className="mt-5 lg:mt-6 lg:flex lg:gap-8">
        <Suspense>
          <div className="contents">
            <Filters t={t.catalog} facets={res.facets} categories={cats.map(({ slug, name }) => ({ slug, name }))} currentCategory={category} locale={locale}
              flagLabels={{ bestseller: t.product.bestseller, new: t.product.new, popular: t.product.popular, sale: t.product.discount }} />
          </div>
        </Suspense>
        <div className="min-w-0 flex-1">
          <div className="sticky top-16 z-20 -mx-4 mb-5 bg-sand/90 px-4 py-2 backdrop-blur md:top-20 lg:static lg:mx-0 lg:bg-transparent lg:p-0">
            <Suspense><Toolbar t={t.catalog} total={res.total} /></Suspense>
          </div>
          {res.items.length === 0 ? (
            <div className="grid place-items-center rounded-[28px] bg-white px-6 py-20 text-center shadow-soft">
              <SearchX className="size-12 text-muted" strokeWidth={1.4} />
              <p className="mt-4 font-display text-xl font-bold">{params.q ? t.search.noResults : t.catalog.empty}</p>
              <p className="mt-1 text-muted">{t.search.tryAnother}</p>
              <Link href={`/${locale}/catalog`} className="mt-6 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-white">{t.catalog.allProducts}</Link>
            </div>
          ) : view === "list" ? (
            <div className="space-y-3">{res.items.map((p) => <ProductCard key={p.id} p={p} locale={locale} t={t.product} view="list" from={category} />)}</div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">{res.items.map((p, i) => <ProductCard key={p.id} p={p} locale={locale} t={t.product} priority={i < 4} from={category} />)}</div>
          )}
          {res.pages > 1 && (
            <nav className="mt-10 flex flex-wrap items-center justify-center gap-2" aria-label={t.catalog.page}>
              {res.page > 1 && <Link href={pageHref(res.page - 1)} className="rounded-full bg-white px-4 py-2 text-sm font-semibold shadow-soft">{t.catalog.prev}</Link>}
              {Array.from({ length: res.pages }, (_, i) => i + 1).filter((n) => Math.abs(n - res.page) <= 2 || n === 1 || n === res.pages).map((n) => (
                <Link key={n} href={pageHref(n)} className={`grid size-10 place-items-center rounded-full text-sm font-semibold ${n === res.page ? "bg-ink text-white" : "bg-white shadow-soft"}`}>{n}</Link>
              ))}
              {res.page < res.pages && <Link href={pageHref(res.page + 1)} className="rounded-full bg-white px-4 py-2 text-sm font-semibold shadow-soft">{t.catalog.next}</Link>}
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}
