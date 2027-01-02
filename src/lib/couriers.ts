import "server-only";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";

export type LedgerEntry = {
  at: string; kind: "EARN" | "KEPT" | "PAY"; amount: number; balance: number;
  orderId?: number; orderNumber?: string; method?: string; note?: string | null; by?: string | null;
};

/** Delivered for cash: the courier holds the whole sum, keeps his delivery fee and owes the store the rest (the goods). `o` is the orders table. */
export const cashOrder = sql`o.payment_method = 'COD' and o.delivery_method <> 'PICKUP' and o.status = 'DELIVERED' and o.courier_id is not null and o.cash_tracked`;
export type CashLine = { id: number; number: string; at: string; total: number; fee: number; owed: number; gotAt: string | null };
/** Cash in couriers' hands, biggest debt first; `open` — not handed over yet, `got` — the latest ones that were. */
export async function courierCash(courierId?: number) {
  const rows = (await db.execute(sql`
    select o.id, o.number, c.id as cid, c.name, coalesce(o.delivered_at, o.updated_at) as at, o.subtotal::int as owed, coalesce(o.delivery_fee, 0)::int as fee, o.cash_received_at as got
    from ${s.orders} o join ${s.couriers} c on c.id = o.courier_id
    where ${cashOrder} ${courierId ? sql`and o.courier_id = ${courierId}` : sql``} and (o.cash_received_at is null or o.cash_received_at > now() - interval '60 days')
    order by at desc`)).rows as { id: number; number: string; cid: number; name: string; at: string | Date; owed: number; fee: number; got: string | Date | null }[];
  const by = new Map<number, { id: number; name: string; owed: number; fees: number; open: CashLine[]; got: CashLine[] }>();
  for (const r of rows) {
    const c = by.get(r.cid) ?? { id: r.cid, name: r.name, owed: 0, fees: 0, open: [], got: [] }; by.set(r.cid, c);
    const line: CashLine = { id: r.id, number: r.number, at: new Date(r.at).toISOString(), total: r.owed + r.fee, fee: r.fee, owed: r.owed, gotAt: r.got ? new Date(r.got).toISOString() : null };
    if (r.got) c.got.push(line); else { c.open.push(line); c.owed += r.owed; c.fees += r.fee; }
  }
  return [...by.values()].map((c) => ({ ...c, got: c.got.slice(0, 50) })).sort((a, b) => b.owed - a.owed || a.name.localeCompare(b.name));
}
export type CourierCash = Awaited<ReturnType<typeof courierCash>>[number];

/** Courier account statement: +fee for each delivered order, −fee he kept from the cash at once, −amount for each payout, with running balance (oldest → newest). */
export async function courierLedger(courierId: number): Promise<{ entries: LedgerEntry[]; earned: number; paid: number; balance: number }> {
  const rows = (await db.execute(sql`
    select * from (
      select 'EARN' as kind, coalesce(o.delivered_at, o.updated_at) as at, coalesce(o.delivery_fee, 0)::int as amount,
        o.id as order_id, o.number as order_number, null::text as method, null::text as note, null::text as by
      from ${s.orders} o where o.courier_id = ${courierId} and o.status = 'DELIVERED' and coalesce(o.delivery_fee, 0) > 0
      union all
      select 'KEPT', coalesce(o.delivered_at, o.updated_at), o.delivery_fee, o.id, o.number, null, null, null
      from ${s.orders} o where o.courier_id = ${courierId} and ${cashOrder} and coalesce(o.delivery_fee, 0) > 0
      union all
      select 'PAY', p.created_at, p.amount, null, null, p.method, p.note, u.name
      from ${s.courierPayouts} p left join ${s.users} u on u.id = p.user_id where p.courier_id = ${courierId}
    ) t order by at asc, kind asc`)).rows as { kind: "EARN" | "KEPT" | "PAY"; at: Date | string; amount: number; order_id: number | null; order_number: string | null; method: string | null; note: string | null; by: string | null }[];
  let bal = 0, earned = 0, paid = 0;
  const entries = rows.map((r) => {
    if (r.kind === "EARN") { bal += r.amount; earned += r.amount; } else { bal -= r.amount; paid += r.amount; }
    return {
      at: new Date(r.at).toISOString(), kind: r.kind, amount: r.amount, balance: bal,
      orderId: r.order_id ?? undefined, orderNumber: r.order_number ?? undefined, method: r.method ?? undefined, note: r.note, by: r.by,
    };
  });
  return { entries, earned, paid, balance: bal };
}

/** Fingerprint of a courier's current orders — the courier panel polls this to notify about changes. */
export async function courierFeed(courierId: number) {
  const rows = (await db.execute(sql`
    select o.id, o.status, o.delivery_deadline, o.courier_note, o.delivery_fee, o.updated_at
    from ${s.orders} o
    where o.courier_id = ${courierId}
      and (o.status not in ('DELIVERED','CANCELLED') or o.updated_at > now() - interval '2 days')
    order by o.id`)).rows as { id: number; status: string; delivery_deadline: Date | null; courier_note: string | null; delivery_fee: number | null; updated_at: Date }[];
  return rows.map((r) => ({
    id: r.id, status: r.status,
    v: [r.status, r.delivery_deadline ? new Date(r.delivery_deadline).getTime() : "", r.courier_note ?? "", r.delivery_fee ?? "", new Date(r.updated_at).getTime()].join("|"),
  }));
}
export type FeedItem = Awaited<ReturnType<typeof courierFeed>>[number];

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
const T = { timeZone: "Asia/Dushanbe" } as const;
export const whenText = (d: Date | null) => (d ? `${d.toLocaleDateString("ru-RU", { ...T, day: "numeric", month: "long" })}, ${d.toLocaleTimeString("ru-RU", { ...T, hour: "2-digit", minute: "2-digit" })}` : "без срока");
/**
 * How an order is called for a courier. Its number is the customer's receipt code: he says it when he has the goods, and the courier types it in.
 * So the number must not reach the courier before that: not in titles, texts, the feed or the page.
 */
export const forCourier = (o: { name: string; recipientName: string | null }) => `Заказ для ${o.recipientName ?? o.name}`;
/** Tells the courier what changed. Never call it for what he did himself. */
export async function tellCourier(tx: Tx, courierId: number | null, orderId: number | null, title: string, text?: string | null) {
  if (courierId) await tx.insert(s.courierNotices).values({ courierId, orderId, title, text: text || null });
}
/** Changes he has not tapped yet, oldest first. */
export const unseenNotices = (courierId: number) => db.select().from(s.courierNotices).where(and(eq(s.courierNotices.courierId, courierId), isNull(s.courierNotices.seenAt))).orderBy(asc(s.courierNotices.id)).limit(50);
