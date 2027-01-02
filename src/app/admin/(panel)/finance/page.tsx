import Link from "next/link";
import { sql } from "drizzle-orm";
import { Info } from "lucide-react";
import { db, schema as s } from "@/db";
import { can, requirePage } from "@/lib/auth";
import { cashOrder, courierCash } from "@/lib/couriers";
import { CashBoard } from "@/components/admin/Cash";
import { Card, PageHead, somoni } from "@/components/admin/ui";

export const metadata = { title: "Финансы" };
export const dynamic = "force-dynamic";

const PERIODS = { today: "Сегодня", "7d": "7 дней", month: "Этот месяц", "30d": "30 дней", all: "Всё время" } as const;
type P = keyof typeof PERIODS;

function since(p: P): Date | null {
  const d = new Date();
  if (p === "today") { d.setHours(0, 0, 0, 0); return d; }
  if (p === "7d") return new Date(Date.now() - 7 * 864e5);
  if (p === "30d") return new Date(Date.now() - 30 * 864e5);
  if (p === "month") { d.setDate(1); d.setHours(0, 0, 0, 0); return d; }
  return null;
}

export default async function Finance({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const u = await requirePage("finance.view");
  const p: P = ((await searchParams).p ?? "month") in PERIODS ? (((await searchParams).p ?? "month") as P) : "month";
  const from = since(p);
  // An order counts once it's delivered (money is collected on delivery). Older rows without delivered_at fall back to updated_at.
  const when = sql`coalesce(o.delivered_at, o.updated_at)`;
  const inPeriod = from ? sql`and ${when} >= ${from.toISOString()}` : sql``;

  const [tot] = (await db.execute(sql`
    select count(*)::int as orders,
      coalesce(sum(o.subtotal),0)::bigint as revenue,
      coalesce(sum(o.delivery_fee),0)::bigint as delivery,
      coalesce(sum(o.delivery_fee) filter (where o.courier_id is not null),0)::bigint as courier_fees
    from ${s.orders} o where o.status = 'DELIVERED' ${inPeriod}`)).rows as { orders: number; revenue: string; delivery: string; courier_fees: string }[];

  const [items] = (await db.execute(sql`
    select coalesce(sum(i.cost_price * i.quantity) filter (where i.cost_price is not null),0)::bigint as cost,
      coalesce(sum(i.price * i.quantity) filter (where i.cost_price is null),0)::bigint as unknown_revenue,
      count(*) filter (where i.cost_price is null)::int as unknown_lines,
      coalesce(sum(i.quantity),0)::int as units
    from ${s.orderItems} i join ${s.orders} o on o.id = i.order_id where o.status = 'DELIVERED' ${inPeriod}`)).rows as { cost: string; unknown_revenue: string; unknown_lines: number; units: number }[];

  const [open] = (await db.execute(sql`
    select count(*)::int as n, coalesce(sum(o.subtotal),0)::bigint as goods, coalesce(sum(o.delivery_fee),0)::bigint as delivery
    from ${s.orders} o where o.status in ('NEW','CONFIRMED','PREPARING','SHIPPED')`)).rows as { n: number; goods: string; delivery: string }[];

  const byCourier = (await db.execute(sql`
    select c.id, c.name, count(o.id)::int as orders, coalesce(sum(o.delivery_fee),0)::bigint as fees,
      (select coalesce(sum(p.amount),0)::bigint from ${s.courierPayouts} p where p.courier_id = c.id ${from ? sql`and p.created_at >= ${from.toISOString()}` : sql``}) + coalesce(sum(o.delivery_fee) filter (where ${cashOrder}), 0)::bigint as paid
    from ${s.couriers} c left join ${s.orders} o on o.courier_id = c.id and o.status = 'DELIVERED' ${inPeriod}
    group by c.id, c.name order by fees desc, c.name`)).rows as { id: number; name: string; orders: number; fees: string; paid: string }[];

  const top = (await db.execute(sql`
    select i.name, sum(i.quantity)::int as qty, sum(i.price * i.quantity)::bigint as revenue,
      sum((i.price - i.cost_price) * i.quantity) filter (where i.cost_price is not null)::bigint as profit
    from ${s.orderItems} i join ${s.orders} o on o.id = i.order_id where o.status = 'DELIVERED' ${inPeriod}
    group by i.name order by revenue desc limit 10`)).rows as { name: string; qty: number; revenue: string; profit: string | null }[];

  const N = (v: string | number | null) => Number(v ?? 0);
  const revenue = N(tot.revenue), cost = N(items.cost), delivery = N(tot.delivery), unknown = N(items.unknown_revenue);
  const profit = revenue - cost;

  return (
    <>
      <PageHead title="Финансы" subtitle="Деньги за товары и деньги за доставку считаются отдельно. Учитываются только доставленные заказы." />
      <CashBoard rows={await courierCash()} can={can(u, "orders.manage")} />
      <div className="mb-5 flex flex-wrap gap-2">
        {(Object.keys(PERIODS) as P[]).map((k) => <Link key={k} href={`/admin/finance?p=${k}`} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${k === p ? "bg-zinc-900 text-white" : "bg-white text-zinc-600 ring-1 ring-zinc-200 hover:ring-zinc-400"}`}>{PERIODS[k]}</Link>)}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card title="Товары">
          <div className="space-y-2 text-sm">
            <Row label={`Выручка за товары (${tot.orders} заказ., ${items.units} шт.)`} value={somoni(revenue)} />
            <Row label="Закупочная стоимость" value={`− ${somoni(cost)}`} muted />
            <div className="flex items-end justify-between rounded-2xl bg-emerald-50 p-4">
              <span className="font-semibold text-emerald-900">Чистая прибыль</span>
              <span className={`font-display text-3xl font-extrabold ${profit >= 0 ? "text-emerald-700" : "text-red-600"}`}>{somoni(profit)}</span>
            </div>
            {revenue > 0 && <p className="text-xs text-zinc-500">Маржа: {Math.round((profit / revenue) * 100)}%</p>}
            {items.unknown_lines > 0 && (
              <p className="flex gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-900"><Info className="size-4 shrink-0" />
                В {items.unknown_lines} позициях не была указана закупочная цена — их выручка ({somoni(unknown)}) вошла в прибыль целиком. Укажите «Закупочную цену» в карточке товара, и новые заказы будут считаться точно.</p>
            )}
          </div>
        </Card>
        <Card title="Доставка — отдельно">
          <div className="space-y-2 text-sm">
            <Row label="Получено за доставку" value={somoni(delivery)} />
            <Row label="Начислено доставщикам" value={somoni(N(tot.courier_fees))} muted />
            {delivery - N(tot.courier_fees) > 0 && <Row label="Без доставщика (не назначен)" value={somoni(delivery - N(tot.courier_fees))} muted />}
            <p className="pt-1 text-xs text-zinc-500">Эти деньги не входят в прибыль — они принадлежат доставщикам.</p>
          </div>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <Kpi label="Всего получено от покупателей" value={somoni(revenue + delivery)} hint="товары + доставка" />
        <Kpi label="Ожидается (заказы в работе)" value={somoni(N(open.goods))} hint={`${open.n} заказ. · ещё ${somoni(N(open.delivery))} доставка`} />
        <Kpi label="Средний чек (товары)" value={tot.orders ? somoni(Math.round(revenue / tot.orders)) : "—"} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Доставщики за период" actions={<Link href="/admin/couriers" className="text-sm font-semibold text-brand">Все доставщики →</Link>}>
          {byCourier.length === 0 ? <p className="text-sm text-zinc-400">Доставщиков пока нет</p> : (
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-zinc-500"><tr><th className="py-2">Имя</th><th>Доставлено</th><th>Начислено</th><th>Выплачено</th></tr></thead>
              <tbody>{byCourier.map((c) => <tr key={c.id} className="border-t border-zinc-100"><td className="py-2 font-medium"><Link href={`/admin/orders?courier=${c.id}`} className="hover:text-brand">{c.name}</Link></td><td>{c.orders}</td><td>{somoni(N(c.fees))}</td><td>{somoni(N(c.paid))}</td></tr>)}</tbody>
            </table>
          )}
        </Card>
        <Card title="Товары за период">
          {top.length === 0 ? <p className="text-sm text-zinc-400">Нет доставленных заказов за этот период</p> : (
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-zinc-500"><tr><th className="py-2">Товар</th><th>Шт.</th><th>Выручка</th><th>Прибыль</th></tr></thead>
              <tbody>{top.map((t) => <tr key={t.name} className="border-t border-zinc-100"><td className="max-w-[220px] truncate py-2">{t.name}</td><td>{t.qty}</td><td>{somoni(N(t.revenue))}</td><td>{t.profit == null ? <span className="text-zinc-400">—</span> : somoni(N(t.profit))}</td></tr>)}</tbody>
            </table>
          )}
        </Card>
      </div>
    </>
  );
}
function Row({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return <div className="flex justify-between gap-3"><span className="text-zinc-500">{label}</span><span className={muted ? "text-zinc-600" : "font-semibold"}>{value}</span></div>;
}
function Kpi({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return <div className="rounded-2xl border border-zinc-200 bg-white p-4"><p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">{label}</p><p className="mt-1 font-display text-2xl font-extrabold">{value}</p>{hint && <p className="text-xs text-zinc-400">{hint}</p>}</div>;
}
