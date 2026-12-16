import { and, desc, eq, inArray, notInArray, sql, gt } from "drizzle-orm";
import { Phone, MapPin, Clock, MessageSquare, Wallet } from "lucide-react";
import { db, schema as s } from "@/db";
import { requireCourierPage } from "@/lib/auth";
import { courierFeed, courierLedger } from "@/lib/couriers";
import { PageHead, Badge, ORDER_STATUS, somoni, dt } from "@/components/admin/ui";
import { CourierFeed, CourierOrderButtons } from "@/components/admin/CourierPanel";

export const metadata = { title: "Мои доставки" };
export const dynamic = "force-dynamic";

export default async function CourierHome() {
  const me = await requireCourierPage();
  const [active, done, feed, ledger] = await Promise.all([
    db.query.orders.findMany({ where: and(eq(s.orders.courierId, me.courierId), notInArray(s.orders.status, ["DELIVERED", "CANCELLED"])), with: { items: true }, orderBy: [sql`${s.orders.deliveryDeadline} asc nulls last`, desc(s.orders.createdAt)] }),
    db.query.orders.findMany({ where: and(eq(s.orders.courierId, me.courierId), inArray(s.orders.status, ["DELIVERED", "CANCELLED"]), gt(s.orders.updatedAt, new Date(Date.now() - 7 * 864e5))), orderBy: [desc(s.orders.updatedAt)], limit: 30 }),
    courierFeed(me.courierId),
    courierLedger(me.courierId),
  ]);
  const now = Date.now();
  const courier = await db.query.couriers.findFirst({ where: eq(s.couriers.id, me.courierId) });
  const since = courier?.historyClearedAt?.getTime() ?? 0;
  const recent = done.filter((o) => o.updatedAt.getTime() > since);
  const history = ledger.entries.filter((e) => new Date(e.at).getTime() > since);
  return (
    <>
      <PageHead title="Мои доставки" subtitle={`${me.name} · активных заказов: ${active.length}`} actions={<CourierFeed initial={feed} />} />
      <div className="mb-5 grid grid-cols-3 gap-2 sm:max-w-xl">
        <Mini label="Начислено" value={somoni(history.filter((e) => e.kind === "EARN").reduce((x, e) => x + e.amount, 0))} />
        <Mini label="Выплачено" value={somoni(history.filter((e) => e.kind === "PAY").reduce((x, e) => x + e.amount, 0))} />
        <Mini label="Вам должны" value={somoni(ledger.balance)} accent={ledger.balance > 0} />
      </div>
      {active.length === 0 && <p className="rounded-2xl border border-zinc-200 bg-white p-10 text-center text-zinc-400">Сейчас у вас нет заказов. Когда владелец назначит заказ — здесь появится уведомление.</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        {active.map((o) => {
          const fee = o.deliveryFeeStatus === "PENDING" ? null : o.deliveryFee ?? 0;
          const overdue = o.deliveryDeadline && o.deliveryDeadline.getTime() < now;
          return (
            <article key={o.id} id={`o${o.id}`} className={`rounded-2xl border bg-white p-5 ${overdue ? "border-red-300" : "border-zinc-200"}`}>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-xl font-extrabold">№ {o.number}</h2>
                <Badge tone={ORDER_STATUS[o.status].tone}>{ORDER_STATUS[o.status].label}</Badge>
                {o.deliveryDeadline && <span className={`ml-auto flex items-center gap-1 text-sm font-semibold ${overdue ? "text-red-600" : "text-zinc-700"}`}><Clock className="size-4" />до {dt(o.deliveryDeadline)}{overdue && " · просрочено"}</span>}
              </div>
              <ul className="mt-3 space-y-1 text-sm">
                {o.items.map((it) => <li key={it.id}>• {it.name}{it.colorName ? `, ${it.colorName}` : ""}{it.size ? `, р. ${it.size}` : ""} <b>× {it.quantity}</b></li>)}
              </ul>
              <div className="mt-3 space-y-1.5 rounded-xl bg-zinc-50 p-3 text-sm">
                <p className="font-semibold">{o.name}</p>
                <a href={`tel:${o.phone}`} className="flex items-center gap-2 font-semibold text-brand"><Phone className="size-4" />{o.phone}</a>
                {o.phone2 && <a href={`tel:${o.phone2}`} className="flex items-center gap-2 font-semibold text-brand"><Phone className="size-4" />{o.phone2} <span className="text-xs font-normal text-zinc-500">доп.</span></a>}
                <p className="flex items-start gap-2"><MapPin className="mt-0.5 size-4 shrink-0 text-zinc-400" />{[o.city, o.address].filter(Boolean).join(", ") || "—"}{o.deliveryMethod === "REGIONS" && <span className="text-zinc-500"> (до такси/перевозчика)</span>}</p>
                {o.comment && <p className="flex items-start gap-2 text-zinc-600"><MessageSquare className="mt-0.5 size-4 shrink-0 text-zinc-400" />{o.comment}</p>}
              </div>
              {o.courierNote && <p className="mt-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900"><b>От владельца:</b> {o.courierNote}</p>}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="flex items-center gap-2"><Wallet className="size-4 text-zinc-400" />
                  {o.paymentMethod === "COD"
                    ? <>Получить с покупателя: <b>{somoni(o.subtotal + (fee ?? 0))}{fee == null && " + доставка"}</b></>
                    : <>Оплачено онлайн ({o.paymentMethod === "ALIF" ? "Алиф" : "Душанбе Сити"}) — <b>деньги не брать</b></>}
                </span>
                {fee != null && fee > 0 && <span className="text-zinc-500">Ваша оплата: <b className="text-zinc-900">{somoni(fee)}</b></span>}
              </div>
              {courier?.canUpdateStatus ? <CourierOrderButtons id={o.id} status={o.status} /> : <p className="mt-4 text-center text-sm text-zinc-500">Статус заказа меняет владелец</p>}
            </article>
          );
        })}
      </div>
      {recent.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 font-semibold text-zinc-500">За последние 7 дней</h2>
          <div className="divide-y divide-zinc-100 rounded-2xl border border-zinc-200 bg-white">
            {recent.map((o) => <div key={o.id} className="flex items-center justify-between px-4 py-3 text-sm"><span>№ {o.number} · {o.name}</span><span className="flex items-center gap-3"><span className="text-zinc-500">{o.deliveryFee ? somoni(o.deliveryFee) : ""}</span><Badge tone={ORDER_STATUS[o.status].tone}>{ORDER_STATUS[o.status].label}</Badge></span></div>)}
          </div>
        </section>
      )}
      {history.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 font-semibold text-zinc-500">История начислений и выплат</h2>
          <div className="divide-y divide-zinc-100 rounded-2xl border border-zinc-200 bg-white text-sm">
            {history.slice().reverse().slice(0, 50).map((e, i) => (
              <div key={i} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <span className="text-zinc-500">{dt(new Date(e.at))}</span>
                <span className="flex-1">{e.kind === "EARN" ? `Доставка №${e.orderNumber}` : `Выплата ${e.method === "CARD" ? "на карту" : "наличными"}${e.note ? ` · ${e.note}` : ""}`}</span>
                <b className={e.kind === "PAY" ? "text-emerald-700" : ""}>{e.kind === "EARN" ? "+" : "−"}{somoni(e.amount)}</b>
                <span className="w-24 text-right text-zinc-500">долг {somoni(e.balance)}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
function Mini({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return <div className={`rounded-xl p-3 ${accent ? "bg-brand-50" : "bg-white ring-1 ring-zinc-200"}`}><p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">{label}</p><p className={`font-display text-lg font-extrabold ${accent ? "text-brand" : ""}`}>{value}</p></div>;
}
