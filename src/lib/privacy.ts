
import { and, eq, inArray, lt, notInArray, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";

const GONE = "Удалено";
const scrub = { name: GONE, phone: "—", recipientName: null, phone2: null, city: "", address: null, mapPoint: null, comment: null, courierNote: null } as const;

/** Erases a customer's personal data on request. Orders stay (amounts are needed for accounting) but without name/phone/address. */
export async function eraseCustomer(customerId: number): Promise<{ ok: boolean; error?: string; orders?: number }> {
  const active = await db.select({ id: s.orders.id }).from(s.orders)
    .where(and(eq(s.orders.customerId, customerId), notInArray(s.orders.status, ["DELIVERED", "CANCELLED"]))).limit(1);
  if (active.length) return { ok: false, error: "У покупателя есть незавершённые заказы. Сначала завершите или отмените их." };
  const done = await db.update(s.orders).set({ ...scrub, customerId: null }).where(eq(s.orders.customerId, customerId)).returning({ id: s.orders.id });
  if (done.length) await db.delete(s.courierNotices).where(inArray(s.courierNotices.orderId, done.map((o) => o.id))); // they may hold the address
  const [gone] = await db.delete(s.customers).where(eq(s.customers.id, customerId)).returning({ phone: s.customers.phone });
  if (gone) await db.delete(s.accounts).where(eq(s.accounts.phone, gone.phone)); // the account goes too
  return { ok: true, orders: done.length };
}

/**
 * Housekeeping, run daily: always drops old login attempts and expired sessions;
 * if DATA_RETENTION_MONTHS is set (e.g. 36), also erases personal data from finished orders older than that.
 */
export async function runRetention() {
  await db.delete(s.loginAttempts).where(lt(s.loginAttempts.createdAt, new Date(Date.now() - 90 * 864e5)));
  await db.delete(s.courierNotices).where(lt(s.courierNotices.createdAt, new Date(Date.now() - 90 * 864e5)));
  await db.delete(s.visits).where(lt(s.visits.lastAt, new Date(Date.now() - 400 * 864e5)));
  await db.delete(s.sessions).where(lt(s.sessions.expiresAt, new Date()));
  await db.delete(s.accountSessions).where(lt(s.accountSessions.expiresAt, new Date()));
  const months = Number(process.env.DATA_RETENTION_MONTHS ?? 24); // owner: keep customer data at most 2 years
  if (!Number.isFinite(months) || months <= 0) return { erased: 0 };
  const cutoff = new Date(); cutoff.setMonth(cutoff.getMonth() - months);
  const old = await db.update(s.orders).set({ ...scrub, customerId: null })
    .where(and(inArray(s.orders.status, ["DELIVERED", "CANCELLED"]), lt(s.orders.updatedAt, cutoff), sql`${s.orders.name} <> ${GONE}`))
    .returning({ id: s.orders.id });
  await db.delete(s.accounts).where(lt(s.accounts.lastSeenAt, cutoff)); // not used for as long
  // customers left without any order → nothing to keep
  await db.execute(sql`delete from ${s.customers} c where not exists (select 1 from ${s.orders} o where o.customer_id = c.id)`);
  return { erased: old.length };
}
