import Link from "next/link";
import { and, desc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { Search } from "lucide-react";
import { db, schema as s } from "@/db";
import { requirePage } from "@/lib/auth";
import { PageHead, Badge, ORDER_STATUS, METHOD, somoni, dt, inputCls } from "@/components/admin/ui";
import { OrderRow } from "@/components/admin/OrderFlow";
import { AutoRefresh } from "@/components/admin/AutoRefresh";
import { OrdersBulkBar, BulkAll, BulkBox } from "@/components/admin/OrdersBulk";

export const metadata = { title: "Заказы" };
export default async function Orders({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requirePage("orders.manage");
  const owner = me.isOwner;
  const sp = await searchParams;
  const now = new Date();
  const where: SQL[] = [];
  if (sp.status && sp.status in ORDER_STATUS) where.push(inArray(s.orders.status, sp.status === "CONFIRMED" ? ["CONFIRMED", "PREPARING"] : [sp.status as "NEW"]));
  if (sp.fee === "pending") where.push(eq(s.orders.deliveryFeeStatus, "PENDING"));
  if (sp.q) { const like = `%${sp.q.slice(0, 60)}%`; where.push(or(ilike(s.orders.number, like), ilike(s.orders.phone, like), ilike(s.orders.name, like))!); }
  if (sp.courier && /^\d+$/.test(sp.courier)) where.push(eq(s.orders.courierId, Number(sp.courier)));
  const rows = await db.select({ o: s.orders, courier: s.couriers.name, items: sql<number>`(select coalesce(sum(quantity),0)::int from ${s.orderItems} i where i.order_id = ${s.orders.id})` })
    .from(s.orders).leftJoin(s.couriers, eq(s.couriers.id, s.orders.courierId)).where(where.length ? and(...where) : undefined).orderBy(desc(s.orders.createdAt)).limit(300);
  const [{ unseen }] = await db.select({ unseen: sql<number>`count(*)::int` }).from(s.orders).where(sql`${s.orders.seenAt} is null`);
  const counts = await db.select({ status: s.orders.status, n: sql<number>`count(*)::int` }).from(s.orders).groupBy(s.orders.status);
  const tab = (href: string, label: string, active: boolean, n?: number) => <Link href={href} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${active ? "bg-zinc-900 text-white" : "bg-white text-zinc-600 ring-1 ring-zinc-200 hover:ring-zinc-400"}`}>{label}{n != null && <span className="ml-1 opacity-60">{n}</span>}</Link>;
  return (
    <>
      <PageHead title="Заказы" subtitle={unseen ? `Новых, ещё не открытых заказов: ${unseen}. Они отмечены оранжевым — пометка исчезнет, когда вы откроете заказ.` : "Новые заказы появятся здесь с оранжевой пометкой «Новый»."} actions={<AutoRefresh seconds={15} />} />
      <div className="mb-3 flex flex-wrap gap-2">
        {tab("/admin/orders", "Все", !sp.status && !sp.fee)}
        {Object.entries(ORDER_STATUS).filter(([k]) => k !== "PREPARING").map(([k, v]) => tab(`/admin/orders?status=${k}`, v.label, sp.status === k, counts.filter((c) => c.status === k || (k === "CONFIRMED" && c.status === "PREPARING")).reduce((a, c) => a + c.n, 0)))}
        {tab("/admin/orders?fee=pending", "Доставка уточняется", sp.fee === "pending")}
      </div>
      <form className="mb-4 flex max-w-md gap-2"><label className="relative flex-1"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" /><input name="q" defaultValue={sp.q} placeholder="Номер, телефон или имя" className={inputCls + " pl-9"} /></label><button className="rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white">Найти</button></form>
      {owner && <OrdersBulkBar />}
      <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
        <table className="w-full min-w-[1010px] text-sm">
          <thead className="bg-zinc-50 text-left text-xs uppercase tracking-wide text-zinc-500"><tr>{owner && <th className="w-10 pl-4"><BulkAll scope="orders" /></th>}<th className="px-4 py-3">Заказ</th><th>Покупатель</th><th>Получение</th><th>Товаров</th><th>Сумма</th><th>Доставщик</th><th>Статус</th></tr></thead>
          <tbody>
            {rows.map(({ o, items, courier }) => (
              <OrderRow key={o.id} href={`/admin/orders/${o.id}`} className={`border-t border-zinc-100 ${!o.seenAt ? "bg-brand-50/70 hover:bg-brand-50" : "hover:bg-zinc-50/60"}`}>
                {owner && <td data-nolink className="cursor-default pl-4"><BulkBox scope="orders" id={o.id} label={`Выбрать заказ ${o.number}`} /></td>}
                <td className="px-4 py-3">{!o.seenAt && <span className="mr-2 inline-flex animate-pulse items-center rounded-full bg-brand px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">Новый</span>}<Link href={`/admin/orders/${o.id}`} className="font-bold hover:text-brand">{o.number}</Link><div className="text-xs text-zinc-500">{dt(o.createdAt)}</div></td>
                <td>{o.name}<div className="text-xs text-zinc-500">{o.phone}</div></td>
                <td>{METHOD[o.deliveryMethod]}<div className="text-xs text-zinc-500">{o.city}</div></td>
                <td>{items}</td>
                <td className="font-semibold">{somoni(o.subtotal + (o.deliveryFee ?? 0))}{o.deliveryFeeStatus === "PENDING" && <div><Badge tone="amber">доставка уточняется</Badge></div>}{o.paymentMethod !== "COD" && <div><Badge tone="blue">онлайн · {o.paymentMethod === "ALIF" ? "Алиф" : "ДС"}</Badge></div>}</td>
                <td>{courier ?? (o.deliveryMethod === "PICKUP" ? <span className="text-zinc-400">—</span> : <span className="text-xs text-zinc-400">не назначен</span>)}
                  {o.deliveryDeadline && <div className={`text-xs ${o.deliveryDeadline < now && !["DELIVERED", "CANCELLED"].includes(o.status) ? "font-semibold text-red-600" : "text-zinc-500"}`}>до {dt(o.deliveryDeadline)}{o.deliveryDeadline < now && !["DELIVERED", "CANCELLED"].includes(o.status) && " · просрочено"}</div>}</td>
                <td><Badge tone={ORDER_STATUS[o.status].tone}>{ORDER_STATUS[o.status].label}</Badge></td>
              </OrderRow>
            ))}
            {rows.length === 0 && <tr><td colSpan={owner ? 8 : 7} className="py-16 text-center text-zinc-400">Заказов пока нет</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
