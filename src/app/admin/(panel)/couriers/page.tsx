import { sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { requirePage, can } from "@/lib/auth";
import { cashOrder, courierLedger } from "@/lib/couriers";
import { PageHead, TeamTabs } from "@/components/admin/ui";
import { CouriersManager, type CourierRow } from "@/components/admin/editors";

export const metadata = { title: "Доставщики" };
export const dynamic = "force-dynamic";

export default async function Couriers() {
  const u = await requirePage("orders.manage");
  const rows = await db.select({
    id: s.couriers.id, name: s.couriers.name, phone: s.couriers.phone, telegram: s.couriers.telegram, note: s.couriers.note, isActive: s.couriers.isActive, canUpdateStatus: s.couriers.canUpdateStatus, historyClearedAt: s.couriers.historyClearedAt,
    active: sql<number>`(select count(*)::int from ${s.orders} o where o.courier_id = "couriers"."id" and o.status not in ('DELIVERED','CANCELLED'))`,
    delivered: sql<number>`(select count(*)::int from ${s.orders} o where o.courier_id = "couriers"."id" and o.status = 'DELIVERED')`,
    earned: sql<number>`(select coalesce(sum(o.delivery_fee),0)::int from ${s.orders} o where o.courier_id = "couriers"."id" and o.status = 'DELIVERED')`,
    paid: sql<number>`(select coalesce(sum(p.amount),0)::int from ${s.courierPayouts} p where p.courier_id = "couriers"."id") + (select coalesce(sum(o.delivery_fee),0)::int from ${s.orders} o where o.courier_id = "couriers"."id" and ${cashOrder})`,
  }).from(s.couriers).orderBy(sql`${s.couriers.isActive} desc, ${s.couriers.name}`);
  const canPay = can(u, "finance.view");
  const logins = await db.select({ courierId: s.users.courierId, login: s.users.login, lastLoginAt: s.users.lastLoginAt }).from(s.users).where(sql`${s.users.courierId} is not null`);
  const full = await Promise.all(rows.map(async (r) => {
    const l = await courierLedger(r.id);
    const acc = logins.find((x) => x.courierId === r.id);
    return { ...r, historyClearedAt: r.historyClearedAt ? new Date(r.historyClearedAt).toISOString() : null, ledger: canPay ? l.entries.slice().reverse() : [], login: acc?.login ?? null, lastLoginAt: acc?.lastLoginAt?.toISOString() ?? null };
  }));
  return (
    <>
      <PageHead title="Сотрудники" subtitle="Доставщики видят только свои заказы: номер, товары, адрес, телефон, срок и комментарий. Плата за доставку начисляется назначенному доставщику." />
      <TeamTabs active="couriers" showWorkers={u.isOwner} />
      <CouriersManager rows={full as CourierRow[]} canPay={canPay} canLogin={u.isOwner} />
      <p className="mt-6 text-xs text-zinc-400">Доставщик входит по своему логину и видит только свои заказы; при любом изменении заказа у него появляется уведомление. Отправка в Telegram будет подключена позже — поле Telegram уже сохраняется.</p>
    </>
  );
}
