import Link from "next/link";
import { and, eq, isNull, ne, or, sql } from "drizzle-orm";
import { AlertCircle, CircleCheck, RotateCw } from "lucide-react";
import { db, schema as s } from "@/db";
import { requirePage } from "@/lib/auth";
import { getDelivery, getSettings } from "@/lib/queries";
import { DEFAULT_SETTINGS } from "@/data/defaults";
import { PageHead } from "@/components/admin/ui";

export const metadata = { title: "Проверка сайта" };
export const dynamic = "force-dynamic";
type Item = { ok: boolean; good: string; bad: string; href?: string; act?: string };

/** Opens a page of our own site the way a visitor does (the cookie lets the check pass while the shop is closed). */
async function open(path: string) {
  const t = Date.now();
  try { const r = await fetch(`http://127.0.0.1:${process.env.PORT || 3000}${path}`, { cache: "no-store", headers: { cookie: "vz_admin=check; vz_locale=ru" }, signal: AbortSignal.timeout(8000) }); await r.arrayBuffer(); return { ok: r.ok, ms: Date.now() - t }; }
  catch { return { ok: false, ms: Date.now() - t }; }
}
const many = (n: number, a: string, b: string) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? a : b}`;

export default async function Check() {
  await requirePage("owner");
  const live = eq(s.products.status, "PUBLISHED"), ru = eq(s.productTranslations.locale, "ru");
  const [st, d, products, noText, noPhoto, sizes] = await Promise.all([
    getSettings(), getDelivery(),
    db.select({ id: s.products.id, slug: s.products.slug }).from(s.products).where(live),
    db.select({ id: s.products.id }).from(s.products).innerJoin(s.productTranslations, and(eq(s.productTranslations.productId, s.products.id), ru)).where(and(live, or(isNull(s.productTranslations.description), sql`length(trim(${s.productTranslations.description})) < 20`))),
    db.select({ id: s.products.id }).from(s.products).where(and(live, sql`not exists (select 1 from ${s.productImages} i where i.product_id = ${s.products.id})`)),
    db.select({ id: s.products.id }).from(s.products).innerJoin(s.productTranslations, and(eq(s.productTranslations.productId, s.products.id), ne(s.productTranslations.locale, "ru"))).where(and(live, sql`exists (select 1 from ${s.productTranslations} r where r.product_id = ${s.products.id} and r.locale = 'ru' and r.description = ${s.productTranslations.description} and r.description ~ '[а-яА-Я]')`)),
  ]);
  const home = await open("/ru"); // alone first: the speed must not be spoiled by the other checks
  const paths = ["/ru/catalog", "/tg", "/en", "/ru/info/privacy", "/ru/info/terms", "/ru/info/contacts", "/ru/info/delivery", "/sitemap.xml", "/robots.txt", ...products.slice(0, 40).map((p) => `/ru/p/${p.slug}`)];
  const broken: string[] = [];
  for (let i = 0; i < paths.length; i += 5) { const part = paths.slice(i, i + 5), r = await Promise.all(part.map(open)); r.forEach((x, k) => { if (!x.ok) broken.push(part[k]); }); }
  const text = (v: unknown) => ((v as Record<string, string>)?.ru ?? "").trim(), def = text(DEFAULT_SETTINGS.address);
  const set = "/admin/settings", first = (x: { id: number }[]) => (x.length === 1 ? `/admin/products/${x[0].id}` : "/admin/products");
  const items: Item[] = [
    { ok: !!text(st.address) && text(st.address) !== def, good: "Адрес магазина указан", bad: "Нет точного адреса магазина, сейчас только город", href: set, act: "Указать" },
    { ok: !!st.mapPoint, good: "Магазин есть на карте", bad: "Магазин не отмечен на карте", href: set, act: "Отметить" },
    { ok: !!(st.showPhones && st.phone), good: "Телефон виден покупателям", bad: st.phone ? "Телефон записан, но на сайте не показывается" : "Нет телефона магазина", href: set, act: st.phone ? "Показать" : "Добавить" },
    { ok: !!(st.socials?.instagram || st.socials?.telegram), good: "Есть ссылка на соцсети", bad: "Нет ссылки на Instagram или Telegram", href: set, act: "Добавить" },
    { ok: !d.onlinePayEnabled || !!(d.payNumber || d.payQr), good: d.onlinePayEnabled ? "Для онлайн-оплаты есть номер или QR-код" : "Онлайн-оплата выключена", bad: "Онлайн-оплата включена, но номера для перевода нет", href: "/admin/delivery", act: "Добавить" },
    { ok: !d.pickupEnabled || !!text(d.pickupAddress), good: d.pickupEnabled ? "Адрес самовывоза указан" : "Самовывоз выключен", bad: "Самовывоз включён, но адреса нет", href: "/admin/delivery", act: "Указать" },
    { ok: !d.pickupEnabled || !!d.pickupDistrict, good: d.pickupEnabled ? "Район самовывоза указан" : "Самовывоз выключен, район не нужен", bad: "Не выбран район самовывоза", href: "/admin/delivery", act: "Выбрать" },
    { ok: !!text(st.returns), good: "Правила возврата написаны", bad: "Нет правил возврата товара", href: set, act: "Написать" },
    { ok: !!text(st.seller), good: "Сведения о продавце указаны", bad: "Нет сведений о продавце (ИП, ИНН)", href: set, act: "Указать" },
    { ok: products.length > 0, good: `На сайте ${many(products.length, "товар", "товаров")}`, bad: "На сайте нет ни одного товара", href: "/admin/products/new", act: "Добавить" },
    { ok: !noPhoto.length, good: "У всех товаров есть фото", bad: `Без фото: ${many(noPhoto.length, "товар", "товаров")}`, href: first(noPhoto), act: "Открыть" },
    { ok: !noText.length, good: "У всех товаров есть описание", bad: `Без описания: ${many(noText.length, "товар", "товаров")}`, href: first(noText), act: "Открыть" },
    { ok: !sizes.length, good: "Товары переведены", bad: "Часть описаний ещё не переведена, сайт допереведёт сам" },
    { ok: !st.closed, good: "Сайт открыт для покупателей", bad: "Сайт закрыт для покупателей", href: "/admin?lock=1", act: "Открыть" },
    { ok: home.ok && home.ms < 1500, good: "Главная страница открывается быстро", bad: home.ok ? `Главная отвечает медленно: ${(home.ms / 1000).toFixed(1)} с` : "Главная страница не открывается" },
    { ok: !broken.length, good: `Все страницы открываются, проверено ${paths.length}`, bad: `Не открываются: ${broken.slice(0, 3).join(", ")}${broken.length > 3 ? ` и ещё ${broken.length - 3}` : ""}` },
  ];
  const todo = items.filter((x) => !x.ok);
  return (
    <div className="mx-auto max-w-3xl">
      {/* a plain link: the page is checked again from the start */}
      <PageHead title="Проверка сайта" actions={<a href="/admin/check" className="flex h-11 items-center gap-2 rounded-full bg-zinc-900 px-5 text-sm font-semibold text-white"><RotateCw className="size-4" />Проверить снова</a>} />
      <section data-testid="check" className="rounded-[24px] bg-white px-5 py-2 sm:px-6">
        <p className="py-3 text-lg font-bold">{todo.length ? `Осталось дел: ${todo.length}` : "Всё готово"} <span className="text-sm font-normal text-zinc-500">из {items.length}</span></p>
        {[...todo, ...items.filter((x) => x.ok)].map((x) => (
          <div key={x.good + x.bad} className="flex min-h-13 items-center gap-3.5 border-t border-zinc-100 py-2.5">
            {x.ok ? <CircleCheck className="size-6 shrink-0 text-emerald-600" /> : <AlertCircle className="size-6 shrink-0 text-amber-600" />}
            <span className="min-w-0 flex-1 break-words font-medium">{x.ok ? x.good : x.bad}</span>
            {!x.ok && x.href && <Link href={x.href} className="shrink-0 rounded-full bg-zinc-100 px-4 py-2 text-sm font-semibold hover:bg-zinc-200">{x.act}</Link>}
          </div>
        ))}
      </section>
    </div>
  );
}
