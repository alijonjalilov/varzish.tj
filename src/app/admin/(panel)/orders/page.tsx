import { Solved } from "@/components/admin/Solved";
import Link from "next/link";
import Image from "next/image";
import { and, asc, desc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { AlertCircle, Bike, CarTaxiFront, MapPin, MessageSquare, PackageCheck, Phone, Store } from "lucide-react";
import clsx from "clsx";
import { db, schema as s } from "@/db";
import { requirePage } from "@/lib/auth";
import { PageHead, METHOD, somoni, PayKind, dt } from "@/components/admin/ui";
import { OrderCard, OrdersFilters } from "@/components/admin/OrdersBoard";
import { AutoRefresh } from "@/components/admin/AutoRefresh";
import { OrdersBulkBar } from "@/components/admin/OrdersBulk";

export const metadata = { title: "Заказы" };
const O = s.orders, TZ = "Asia/Dushanbe";
const active = sql`${O.status} not in ('DELIVERED', 'CANCELLED')`;
/** What the store has to settle itself; the same reasons are written on the card (see `why`). */
const problem = sql`((${active} and (${O.deliveryDeadline} < now() or ${O.deliveryFeeStatus} = 'PENDING' or (${O.status} = 'NEW' and ${O.createdAt} < now() - interval '1 hour')))
  or (${O.customerReceived} = false and ${O.complaintSolvedAt} is null and ${O.status} = 'DELIVERED' and ${O.customerReceivedAt} > now() - interval '7 days'))`;
const TABS: { k: string; label: string; where: SQL }[] = [
  { k: "new", label: "Новые", where: sql`${O.status} = 'NEW'` },
  { k: "solve", label: "Нужно решить", where: problem },
  { k: "courier", label: "Нужен доставщик", where: sql`${O.status} in ('CONFIRMED', 'PREPARING') and ${O.deliveryMethod} <> 'PICKUP' and ${O.courierId} is null` },
  { k: "accepted", label: "Приняты", where: sql`${O.status} in ('CONFIRMED', 'PREPARING')` },
  { k: "way", label: "В пути", where: sql`${O.status} = 'SHIPPED'` },
  { k: "done", label: "Доставлены", where: sql`${O.status} = 'DELIVERED'` },
  { k: "off", label: "Отменены", where: sql`${O.status} = 'CANCELLED'` },
  { k: "all", label: "Все", where: sql`true` },
];
type Row = typeof O.$inferSelect;
function why(o: Row, now: number): string | null {
  if (o.status === "DELIVERED") return o.customerReceived === false && !o.complaintSolvedAt && o.customerReceivedAt && now - o.customerReceivedAt.getTime() < 7 * 864e5 ? "Покупатель пишет: не получил" : null;
  if (o.status === "CANCELLED") return null;
  if (o.deliveryDeadline && o.deliveryDeadline.getTime() < now) return "Срок доставки прошёл";
  if (o.deliveryFeeStatus === "PENDING") return "Назначьте цену доставки";
  return o.status === "NEW" && now - o.createdAt.getTime() > 36e5 ? "Ждёт ответа больше часа" : null;
}
const dayKey = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: TZ });
function dayTitle(d: Date) {
  const name = d.toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long", timeZone: TZ });
  const k = dayKey(d), now = Date.now(), short = d.toLocaleDateString("ru-RU", { day: "numeric", month: "long", timeZone: TZ });
  return k === dayKey(new Date(now)) ? `Сегодня, ${short}` : k === dayKey(new Date(now - 864e5)) ? `Вчера, ${short}` : name.charAt(0).toUpperCase() + name.slice(1);
}
const count = (n: number, a: string, b: string, c: string) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 > 20) ? b : c}`;
const time = (d: Date) => d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit", timeZone: TZ });

export default async function Orders({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requirePage("orders.manage");
  const sp = await searchParams;
  const now = Date.now();
  // search, day and courier narrow every tab, so the numbers always match what is listed
  const base: SQL[] = [];
  if (sp.q) { const like = `%${sp.q.slice(0, 60)}%`, digits = sp.q.replace(/\D/g, ""); base.push(or(ilike(O.number, like), ilike(O.phone, like), ilike(O.name, like), digits.length > 3 ? ilike(O.phone, `%${digits.slice(0, 15)}%`) : undefined)!); }
  if (sp.courier && /^\d{1,9}$/.test(sp.courier)) base.push(eq(O.courierId, Number(sp.courier)));
  if (sp.day && /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(sp.day)) base.push(sql`to_char(${O.createdAt} at time zone ${TZ}, 'YYYY-MM-DD') = ${sp.day}`);
  const filter = base.length ? and(...base) : undefined;
  const [[counts], couriers] = await Promise.all([
    db.select(Object.fromEntries(TABS.map((t) => [t.k, sql<number>`(count(*) filter (where ${t.where}))::int`])) as Record<string, SQL<number>>).from(O).where(filter),
    db.select({ id: s.couriers.id, name: s.couriers.name }).from(s.couriers).orderBy(asc(s.couriers.name)),
  ]);
  const tab = TABS.find((t) => t.k === sp.tab) ?? TABS.find((t) => t.k === (!filter && counts.new ? "new" : "all"))!;
  const rows = await db.select({ o: O, courier: s.couriers.name }).from(O).leftJoin(s.couriers, eq(s.couriers.id, O.courierId)).where(and(tab.where, filter)).orderBy(desc(O.createdAt)).limit(300);
  const items = rows.length ? await db.select().from(s.orderItems).where(inArray(s.orderItems.orderId, rows.map((r) => r.o.id))).orderBy(asc(s.orderItems.id)) : [];
  const days: { key: string; title: string; rows: typeof rows }[] = [];
  for (const r of rows) { const key = dayKey(r.o.createdAt); const last = days[days.length - 1]; if (last?.key === key) last.rows.push(r); else days.push({ key, title: dayTitle(r.o.createdAt), rows: [r] }); }
  const link = (k: string) => { const n = new URLSearchParams(); for (const x of ["q", "day", "courier"]) if (sp[x]) n.set(x, sp[x]!); n.set("tab", k); return `/admin/orders?${n}`; };

  return (
    <>
      <PageHead title="Заказы" actions={<AutoRefresh seconds={15} />} />
      <OrdersFilters couriers={couriers} canSelect={me.isOwner} />
      <nav aria-label="Состояние заказа" className="mt-3 flex gap-1 overflow-x-auto rounded-full bg-white p-1.5 shadow-[0_1px_2px_rgb(0_0_0/0.04)] [scrollbar-width:none] xl:justify-between">
        {TABS.map((t) => {
          const on = t.k === tab.k, n = counts[t.k], red = t.k === "solve" && n > 0;
          return <Link key={t.k} href={link(t.k)} scroll={false} data-tab={t.k} aria-current={on ? "page" : undefined} className={clsx("flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[15px] transition lg:px-5", on ? "bg-zinc-900 text-white" : red ? "bg-red-50 text-red-700 hover:bg-red-100" : "hover:bg-zinc-100")}>{t.label}<span className={clsx("tabular-nums", on ? "opacity-60" : red ? "font-semibold" : "text-zinc-500")}>{n}</span></Link>;
        })}
      </nav>
      <div id="orders" className="mt-5">
        {me.isOwner && <OrdersBulkBar />}
        {days.map((d) => (
          <section key={d.key} className="mb-7">
            <h2 className="mb-3 flex items-baseline gap-3 font-display text-xl font-bold">{d.title}<span className="font-sans text-sm font-normal text-zinc-500">{count(d.rows.length, "заказ", "заказа", "заказов")}</span></h2>
            <div className="grid items-start gap-3 md:grid-cols-2 2xl:grid-cols-3">
              {d.rows.map(({ o, courier }) => {
                const its = items.filter((i) => i.orderId === o.id), pcs = its.reduce((a, i) => a + i.quantity, 0);
                const reason = why(o, now), pickup = o.deliveryMethod === "PICKUP", Where = pickup ? Store : o.deliveryMethod === "REGIONS" ? CarTaxiFront : MapPin;
                const waiting = !pickup && !courier && ["CONFIRMED", "PREPARING"].includes(o.status);
                return (
                  <OrderCard key={o.id} id={o.id} number={o.number} href={`/admin/orders/${o.id}`} more={
                    <div className="space-y-3">
                      <ul className="space-y-1.5">{its.map((i) => <li key={i.id} className="flex justify-between gap-3"><span>{i.name}{[i.colorName, i.size].filter(Boolean).map((x) => `, ${x}`).join("")} <b>× {i.quantity}</b></span><span className="shrink-0 font-semibold">{somoni(i.price * i.quantity)}</span></li>)}</ul>
                      <div className="flex flex-wrap gap-2">{(o.recipientName ? [o.phone2, o.phone] : [o.phone, o.phone2]).filter((x): x is string => !!x).map((x) => <a key={x} href={`tel:${x}`} className="flex h-10 items-center gap-2 rounded-full bg-zinc-100 px-4 font-semibold hover:bg-zinc-200"><Phone className="size-4" />{x}</a>)}</div>
                      {o.recipientName && <p className="text-zinc-600">Получит {o.recipientName}, звонить ему первым</p>}
                      <p className="text-zinc-600">{METHOD[o.deliveryMethod]}{o.deliveryDeadline && ` · до ${dt(o.deliveryDeadline)}`}</p>
                      {o.comment && <p className="flex gap-2 text-zinc-600"><MessageSquare className="mt-0.5 size-4 shrink-0 text-zinc-400" />{o.comment}</p>}
                    </div>
                  }>
                    <div className="flex items-start gap-4">
                      <span className="relative size-16 shrink-0 overflow-hidden rounded-2xl bg-zinc-100">{its[0]?.imageUrl && <Image src={its[0].imageUrl} alt="" fill sizes="64px" className="object-contain p-1" />}{pcs > 1 && <b className="absolute bottom-1 right-1 rounded-full bg-zinc-900 px-1.5 text-[11px] leading-[18px] text-white">{pcs}</b>}</span>
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-2"><Link href={`/admin/orders/${o.id}`} className="font-display text-lg font-extrabold hover:text-brand">№ {o.number}</Link>{!o.seenAt && <span data-testid="unseen" className="animate-pulse rounded-full bg-brand px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">Новый</span>}</p>
                        <p className="truncate font-medium">{o.name}</p>
                        <p className="mt-0.5 flex items-start gap-1.5 text-sm text-zinc-500"><Where className="mt-0.5 size-4 shrink-0" /><span className="line-clamp-2 min-w-0 break-words">{pickup ? "Самовывоз" : [o.city, o.address].filter(Boolean).join(", ")}</span></p>
                      </div>
                      <div className="shrink-0 text-right [[data-select]_&]:pr-8"><p className="text-lg font-bold leading-7">{somoni(o.subtotal + (o.deliveryFee ?? 0))}{o.deliveryFeeStatus === "PENDING" && " +"}</p><p className="text-sm leading-5"><PayKind cod={o.paymentMethod === "COD"} /></p><p className="text-sm text-zinc-500">{time(o.createdAt)}</p></div>
                    </div>
                    <div className="mt-4 flex min-h-8 flex-wrap items-center gap-2 pr-12 text-sm font-semibold">
                      {reason && <span data-testid="reason" className="flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1.5 text-red-700"><AlertCircle className="size-4" />{reason}</span>}
                      {reason && o.status === "DELIVERED" && <Solved id={o.id} />}
                      {courier && <span className="flex items-center gap-1.5 rounded-full bg-amber-300/80 px-3 py-1.5 text-zinc-900"><Bike className="size-4" />{courier}</span>}
                      {waiting && <span className="rounded-full bg-zinc-100 px-3 py-1.5">Нужен доставщик</span>}
                      {o.status === "DELIVERED" ? <span className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-emerald-700"><PackageCheck className="size-4" />{pickup ? "Выдан" : "Доставлен"}</span>
                        : o.status === "CANCELLED" ? <span className="rounded-full bg-zinc-100 px-3 py-1.5 text-zinc-500">Отменён</span>
                        : o.status === "SHIPPED" ? <span className="rounded-full bg-sky-50 px-3 py-1.5 text-sky-700">{pickup ? "Готов к выдаче" : "В пути"}</span>
                        : o.status === "NEW" ? (o.seenAt && !reason && <span className="rounded-full bg-brand-50 px-3 py-1.5 text-brand-700">Ещё не принят</span>) : !waiting && <span className="rounded-full bg-sky-50 px-3 py-1.5 text-sky-700">Принят</span>}
                    </div>
                  </OrderCard>
                );
              })}
            </div>
          </section>
        ))}
        {rows.length === 0 && <p className="rounded-[26px] bg-white py-16 text-center text-zinc-500">{filter ? "Ничего не нашлось" : tab.k === "solve" ? "Всё в порядке, решать нечего" : "Здесь пока пусто"}</p>}
      </div>
    </>
  );
}
