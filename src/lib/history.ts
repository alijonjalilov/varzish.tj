import "server-only";
import { sql } from "drizzle-orm";
import { db, schema as s } from "@/db";

/** What «Очистить историю» would delete. */
export async function historySize() {
  const [r] = (await db.execute(sql`select
    (select count(*)::int from ${s.orders}) as orders,
    (select count(*)::int from ${s.orders} where status not in ('DELIVERED', 'CANCELLED')) as active,
    (select count(*)::int from (select phone from ${s.customers} union select phone from ${s.accounts}) x) as people,
    (select count(*)::int from ${s.reviews}) as reviews,
    (select count(*)::int from ${s.courierPayouts}) as payouts,
    (select count(*)::int from ${s.visits}) as visits`)).rows as { orders: number; active: number; people: number; reviews: number; payouts: number; visits: number }[];
  return r;
}
export type HistorySize = Awaited<ReturnType<typeof historySize>>;

/** Orders, customers and everything that grew out of them, in one go or not at all. The catalogue, the settings, the staff and the couriers stay. */
export async function wipeHistory() {
  return db.transaction(async (tx) => {
    await tx.delete(s.reviews);
    await tx.delete(s.courierNotices);
    await tx.delete(s.courierPayouts);
    const gone = await tx.delete(s.orders).returning({ id: s.orders.id }); // goods and events go with them
    await tx.delete(s.accounts); // sessions go with them
    await tx.delete(s.customers);
    await tx.delete(s.visits);
    return gone.length;
  });
}
