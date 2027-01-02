import { SiteSwitch } from "@/components/admin/SiteSwitch";
import { getSettings } from "@/lib/queries";
import Link from "next/link";
import Image from "next/image";
import { sql, desc, eq, and, ne } from "drizzle-orm";
import { ShoppingBag, CalendarDays, Wallet, UserPlus, ArrowRight } from "lucide-react";
import { db, schema as s } from "@/db";
import { requirePage, can } from "@/lib/auth";
import { Card, PageHead, Badge, ORDER_STATUS, somoni, dt } from "@/components/admin/ui";
import SalesChart from "@/components/admin/SalesChart";

export const metadata = { title: "Dashboard" };
const TZ = "Asia/Dushanbe";

export default async function Dashboard() {
  const u = await requirePage();
  if (!can(u, "stats.view")) {
    return (
      <>
        <PageHead title={`Здравствуйте, ${u.name}!`} subtitle="Выберите раздел в меню слева." />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {can(u, "orders.manage") && <QuickLink href="/admin/orders" title="Заказы" text="Новые и текущие заказы" />}
          {can(u, "products.view") && <QuickLink href="/admin/products" title="Товары" text="Каталог магазина" />}
          {can(u, "reviews.manage") && <QuickLink href="/admin/reviews" title="Отзывы" text="Модерация отзывов" />}
        </div>
      </>
    );
  }
  const notCancelled = ne(s.orders.status, "CANCELLED");
  const local = sql`(${s.orders.createdAt} at time zone ${TZ})`;
  const [[stats], recent, top, topCats, daily, monthly] = await Promise.all([
    db.select({
      today: sql<number>`count(*) filter (where ${local}::date = (now() at time zone ${TZ})::date)::int`,
      month: sql<number>`count(*) filter (where date_trunc('month', ${local}) = date_trunc('month', now() at time zone ${TZ}))::int`,
      revenue: sql<number>`coalesce(sum(${s.orders.subtotal}) filter (where ${s.orders.status} <> 'CANCELLED'), 0)::bigint`,
      revenueMonth: sql<number>`coalesce(sum(${s.orders.subtotal}) filter (where ${s.orders.status} <> 'CANCELLED' and date_trunc('month', ${local}) = date_trunc('month', now() at time zone ${TZ})), 0)::bigint`,
      newCustomers: sql<number>`(select count(*)::int from ${s.customers} c where date_trunc('month', c.created_at at time zone ${TZ}) = date_trunc('month', now() at time zone ${TZ}))`,
    }).from(s.orders),
    db.select().from(s.orders).orderBy(desc(s.orders.createdAt)).limit(8),
    db.select({ productId: s.orderItems.productId, name: s.orderItems.name, image: sql<string | null>`max(${s.orderItems.imageUrl})`, qty: sql<number>`sum(${s.orderItems.quantity})::int`, total: sql<number>`sum(${s.orderItems.price} * ${s.orderItems.quantity})::bigint` })
      .from(s.orderItems).innerJoin(s.orders, eq(s.orders.id, s.orderItems.orderId)).where(notCancelled)
      .groupBy(s.orderItems.productId, s.orderItems.name).orderBy(sql`4 desc`).limit(6),
    // Counted by the category the customer actually came through (a product can sit in several categories)
    db.select({ name: sql<string>`coalesce(${s.categoryTranslations.name}, 'Поиск, главная или прямая ссылка')`, qty: sql<number>`sum(${s.orderItems.quantity})::int` })
      .from(s.orderItems).innerJoin(s.orders, and(eq(s.orders.id, s.orderItems.orderId), notCancelled))
      .leftJoin(s.categoryTranslations, and(eq(s.categoryTranslations.categoryId, s.orderItems.sourceCategoryId), eq(s.categoryTranslations.locale, "ru")))
      .groupBy(sql`1`).orderBy(sql`2 desc`).limit(7),
    db.execute<{ d: string; total: number; orders: number }>(sql`
      select to_char(g.d, 'DD.MM') d, coalesce(sum(o.subtotal) / 100, 0)::int total, count(o.id)::int orders
      from generate_series((now() at time zone ${TZ})::date - 29, (now() at time zone ${TZ})::date, '1 day') g(d)
      left join ${s.orders} o on (o.created_at at time zone ${TZ})::date = g.d and o.status <> 'CANCELLED'
      group by g.d order by g.d`),
    db.execute<{ d: string; total: number; orders: number }>(sql`
      select to_char(g.d, 'MM.YY') d, coalesce(sum(o.subtotal) / 100, 0)::int total, count(o.id)::int orders
      from generate_series(date_trunc('month', now() at time zone ${TZ}) - interval '11 months', date_trunc('month', now() at time zone ${TZ}), '1 month') g(d)
      left join ${s.orders} o on date_trunc('month', o.created_at at time zone ${TZ}) = g.d and o.status <> 'CANCELLED'
      group by g.d order by g.d`),
  ]);
  const maxCat = Math.max(1, ...topCats.map((c) => c.qty));
  return (
    <>
      <PageHead title="Dashboard" subtitle={new Date().toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long", timeZone: TZ })} />
      {u.isOwner && !(await getSettings()).closed && <SiteSwitch closed={false} />}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi I={ShoppingBag} label="Заказов сегодня" value={String(stats.today)} />
        <Kpi I={CalendarDays} label="Заказов за месяц" value={String(stats.month)} hint={`на ${somoni(Number(stats.revenueMonth))}`} />
        <Kpi I={Wallet} label="Общая сумма продаж" value={somoni(Number(stats.revenue))} hint="только товары, без доставки и отменённых" accent />
        {can(u, "finance.view") && <Link href="/admin/finance" className="col-span-full -mt-1 text-sm font-semibold text-brand sm:col-span-1">Прибыль и доставка → Финансы</Link>}
        <Kpi I={UserPlus} label="Новых покупателей" value={String(stats.newCustomers)} hint="за этот месяц" />
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Card><SalesChart daily={daily.rows.map((r) => ({ label: r.d, total: r.total, orders: r.orders }))} monthly={monthly.rows.map((r) => ({ label: r.d, total: r.total, orders: r.orders }))} /></Card>
        <Card title="Популярные категории" actions={<span className="text-xs text-zinc-400">по категории, через которую пришёл покупатель</span>}>
          {topCats.length === 0 ? <Empty /> : <div className="space-y-3">{topCats.map((c) => (
            <div key={c.name}><div className="mb-1 flex justify-between text-sm"><span>{c.name}</span><b>{c.qty} шт.</b></div><div className="h-2 rounded-full bg-zinc-100"><div className="h-2 rounded-full bg-brand" style={{ width: `${(c.qty / maxCat) * 100}%` }} /></div></div>
          ))}</div>}
        </Card>
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Card title="Последние заказы" actions={<Link href="/admin/orders" className="flex items-center gap-1 text-sm font-semibold text-brand">Все <ArrowRight className="size-4" /></Link>}>
          {recent.length === 0 ? <Empty /> : (
            <div className="-mx-5 overflow-x-auto"><table className="w-full min-w-[560px] text-sm"><tbody>
              {recent.map((o) => (
                <tr key={o.id} className="border-t border-zinc-100 hover:bg-zinc-50">
                  <td className="px-5 py-3">{!o.seenAt && <span className="mr-2 inline-flex animate-pulse rounded-full bg-brand px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">Новый</span>}<Link href={`/admin/orders/${o.id}`} className="font-semibold hover:text-brand">{o.number}</Link><div className="text-xs text-zinc-500">{dt(o.createdAt)}</div></td>
                  <td className="py-3">{o.name}<div className="text-xs text-zinc-500">{o.phone}</div></td>
                  <td className="py-3"><Badge tone={ORDER_STATUS[o.status].tone}>{ORDER_STATUS[o.status].label}</Badge></td>
                  <td className="px-5 py-3 text-right font-semibold">{somoni(o.subtotal + (o.deliveryFee ?? 0))}{o.deliveryFeeStatus === "PENDING" && <div className="text-xs font-normal text-amber-700">+ доставка уточняется</div>}</td>
                </tr>
              ))}
            </tbody></table></div>
          )}
        </Card>
        <Card title="Самые продаваемые товары">
          {top.length === 0 ? <Empty /> : <div className="space-y-3">{top.map((p, i) => (
            <div key={`${p.productId}-${i}`} className="flex items-center gap-3">
              <span className="relative size-11 shrink-0 overflow-hidden rounded-xl bg-zinc-100">{p.image && <Image src={p.image} alt="" fill sizes="44px" className="object-contain p-1" />}</span>
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{p.name}</span><span className="text-xs text-zinc-500">{p.qty} шт.</span></span>
              <b className="text-sm">{somoni(Number(p.total))}</b>
            </div>
          ))}</div>}
        </Card>
      </div>
    </>
  );
}
function Kpi({ I, label, value, hint, accent }: { I: React.ComponentType<{ className?: string }>; label: string; value: string; hint?: string; accent?: boolean }) {
  return (
    <div className={accent ? "rounded-2xl bg-zinc-900 p-5 text-white" : "rounded-2xl border border-zinc-200/70 bg-white p-5"}>
      <div className="flex items-center justify-between"><span className={accent ? "text-sm text-white/60" : "text-sm text-zinc-500"}>{label}</span><span className={accent ? "grid size-9 place-items-center rounded-xl bg-brand" : "grid size-9 place-items-center rounded-xl bg-brand-50 text-brand"}><I className="size-[18px]" /></span></div>
      <p className="mt-3 font-display text-3xl font-extrabold">{value}</p>
      {hint && <p className={accent ? "mt-1 text-xs text-white/50" : "mt-1 text-xs text-zinc-400"}>{hint}</p>}
    </div>
  );
}
function Empty() { return <p className="py-8 text-center text-sm text-zinc-400">Пока нет данных</p>; }
function QuickLink({ href, title, text }: { href: string; title: string; text: string }) {
  return <Link href={href} className="rounded-2xl border border-zinc-200 bg-white p-5 transition hover:border-brand"><b className="text-lg">{title}</b><p className="text-sm text-zinc-500">{text}</p></Link>;
}
