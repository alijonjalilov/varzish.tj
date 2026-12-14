import { sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { requirePage, can } from "@/lib/auth";
import { PageHead } from "@/components/admin/ui";
import { CouriersManager, type CourierRow } from "@/components/admin/editors";

export const metadata = { title: "Доставщики" };
export const dynamic = "force-dynamic";

export default async function Couriers() {
  const u = await requirePage("orders.manage");
  const rows = await db.select({
    id: s.couriers.id, name: s.couriers.name, phone: s.couriers.phone, telegram: s.couriers.telegram, note: s.couriers.note, isActive: s.couriers.isActive,
    active: sql<number>`(select count(*)::int from ${s.orders} o where o.courier_id = "couriers"."id" and o.status not in ('DELIVERED','CANCELLED'))`,
    delivered: sql<number>`(select count(*)::int from ${s.orders} o where o.courier_id = "couriers"."id" and o.status = 'DELIVERED')`,
    earned: sql<number>`(select coalesce(sum(o.delivery_fee),0)::int from ${s.orders} o where o.courier_id = "couriers"."id" and o.status = 'DELIVERED')`,
    paid: sql<number>`(select coalesce(sum(p.amount),0)::int from ${s.courierPayouts} p where p.courier_id = "couriers"."id")`,
  }).from(s.couriers).orderBy(sql`${s.couriers.isActive} desc, ${s.couriers.name}`);
  const canPay = can(u, "finance.view");
  return (
    <>
      <PageHead title="Доставщики" subtitle="Люди, которые развозят заказы. Плата за доставку доставленного заказа начисляется назначенному доставщику." />
      <CouriersManager rows={rows as CourierRow[]} canPay={canPay} />
      <p className="mt-6 text-xs text-zinc-400">Отправка заданий в Telegram будет подключена позже — поле Telegram уже сохраняется. Сейчас задание можно скопировать на странице заказа.</p>
    </>
  );
}
