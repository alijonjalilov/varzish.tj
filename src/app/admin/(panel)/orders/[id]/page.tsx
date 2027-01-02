import { CashState } from "@/components/admin/Cash";
import { Back } from "@/components/admin/Back";
import { Solved } from "@/components/admin/Solved";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { desc, eq, sql } from "drizzle-orm";
import { Phone, MapPin, MessageSquare, ExternalLink } from "lucide-react";
import { db, schema as s } from "@/db";
import { requirePage, can } from "@/lib/auth";
import { OrderDetails } from "@/components/admin/OrderDetails";
import { Card, PageHead, Badge, ORDER_STATUS, METHOD, somoni, PayKind, dt } from "@/components/admin/ui";
import { AutoRefresh } from "@/components/admin/AutoRefresh";
import { HistoryButton, OrderSteps } from "@/components/admin/OrderFlow";

export const metadata = { title: "Заказ" };
const TONE = { zinc: "bg-zinc-100 text-zinc-800", green: "bg-emerald-100 text-emerald-800", amber: "bg-amber-100 text-amber-900", red: "bg-red-100 text-red-800", blue: "bg-sky-100 text-sky-800", brand: "bg-brand text-white" };
const EV: Record<string, string> = { CREATED: "Заказ создан", CODE_FAIL: "Доставщик ввёл неверный номер заказа", STATUS: "Статус", FEE: "Стоимость доставки", NOTE: "Комментарий", COURIER: "Доставщик", EDIT: "Изменили", CASH: "Деньги от доставщика", SOLVED: "Вопрос «не получил» решён", RECEIVED: "Ответ покупателя «Получили заказ?»" };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePage("orders.manage");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const o = await db.query.orders.findFirst({ where: eq(s.orders.id, id), with: { items: true, events: { with: { user: true }, orderBy: [desc(s.orderEvents.createdAt)] } } });
  if (!o) notFound();
  const firstView = !o.seenAt;
  if (firstView) await db.update(s.orders).set({ seenAt: new Date() }).where(eq(s.orders.id, o.id));
  const [{ prev }] = await db.select({ prev: sql<number>`count(*)::int` }).from(s.orders).where(eq(s.orders.phone, o.phone));
  const fee = o.deliveryFeeStatus === "PENDING" ? null : o.deliveryFee ?? 0;
  const couriers = await db.select({ id: s.couriers.id, name: s.couriers.name, phone: s.couriers.phone }).from(s.couriers).where(eq(s.couriers.isActive, true)).orderBy(s.couriers.name);
  if (o.courierId && !couriers.some((c) => c.id === o.courierId)) {
    const c = await db.query.couriers.findFirst({ where: eq(s.couriers.id, o.courierId) });
    if (c) couriers.push({ id: c.id, name: `${c.name} (отключён)`, phone: c.phone });
  }
  const task = [
    // no order number here: this text goes to the courier, and the number is what the customer tells him on receipt
    "Доставка",
    ...o.items.map((it) => `• ${it.quantity > 1 ? `${it.quantity} × ` : ""}${it.name}${it.colorName ? `, ${it.colorName}` : ""}${it.size ? `, р. ${it.size}` : ""}`),
    `Покупатель: ${o.name}, ${o.phone}${o.phone2 && !o.recipientName ? `, доп. ${o.phone2}` : ""}`,
    o.recipientName ? `Получатель (звонить первым): ${o.recipientName}, ${o.phone2 ?? ""}` : "",
    `Адрес: ${[o.city, o.address].filter(Boolean).join(", ") || "—"}`,
    o.comment ? `Комментарий покупателя: ${o.comment}` : "",
    o.paymentMethod !== "COD" ? `Оплата: перевод онлайн, денег с покупателя не брать` : "",
    `${o.paymentMethod === "COD" ? "Взять наличными" : "Сумма заказа"}: ${((o.subtotal + (fee ?? 0)) / 100).toLocaleString("ru-RU")} смн${fee == null ? " + доставка (уточняется)" : ""}`,
    fee != null && fee > 0 ? `Ваша оплата за доставку: ${(fee / 100).toLocaleString("ru-RU")} смн` : "",
  ].filter(Boolean).join("\n");
  // delivered for cash: the money is with the courier until he brings it
  const cash = o.status === "DELIVERED" && o.paymentMethod === "COD" && o.deliveryMethod !== "PICKUP" && o.courierId && o.cashTracked ? { courier: couriers.find((c) => c.id === o.courierId)?.name ?? "Доставщик" } : null;
  const st = ORDER_STATUS[o.status];
  const pickup = o.deliveryMethod === "PICKUP";
  const canCustomers = can(me, "customers.view");
  const customerBlock = <>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                {o.recipientName && <div data-testid="recipient" className="mb-3 rounded-xl bg-amber-50 p-3"><p className="text-xs font-semibold text-amber-900">Получит другой человек, звонить ему первым</p><p className="mt-1 font-semibold">{o.recipientName}</p>{o.phone2 && <a href={`tel:${o.phone2}`} className="mt-1 flex items-center gap-2 text-sm text-brand"><Phone className="size-4" />{o.phone2}</a>}</div>}
                {o.customerId && canCustomers ? <Link href={`/admin/customers/${o.customerId}`} className="font-semibold hover:text-brand">{o.name}</Link> : <p className="font-semibold">{o.name}</p>}
                <a href={`tel:${o.phone}`} className="mt-1 flex items-center gap-2 text-sm text-brand"><Phone className="size-4" />{o.phone}</a>
                {o.phone2 && !o.recipientName && <a href={`tel:${o.phone2}`} className="mt-1 flex items-center gap-2 text-sm text-brand"><Phone className="size-4" />{o.phone2} <span className="text-xs text-zinc-500">доп.</span></a>}
              </div>
              <div className="flex items-start gap-2 text-sm"><MapPin className="mt-0.5 size-4 shrink-0 text-zinc-400" /><p>{METHOD[o.deliveryMethod]}{!pickup && <><br /><b className="font-semibold">{[o.city, o.address].filter(Boolean).join(", ")}</b></>}{o.mapPoint && <><br /><a data-testid="map-point" href={`https://www.openstreetmap.org/?mlat=${o.mapPoint.split(",")[0]}&mlon=${o.mapPoint.split(",")[1]}#map=18/${o.mapPoint.replace(",", "/")}`} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand hover:underline">Точка на карте</a></>}</p></div>
            </div>
            {o.comment && <p className="mt-3 flex items-start gap-2 rounded-lg bg-zinc-50 p-2.5 text-sm"><MessageSquare className="mt-0.5 size-4 shrink-0 text-zinc-400" /><span><span className="text-zinc-500">Покупатель пишет: </span>{o.comment}</span></p>}
          </>;
  const late = !!o.deliveryDeadline && o.deliveryDeadline < new Date() && o.status === "SHIPPED";
  return (
    <>
      <AutoRefresh seconds={5} quiet />
      <PageHead back={<Back home="/admin/orders" />} title={`Заказ ${o.number}`} subtitle={`${dt(o.createdAt)} · язык сайта: ${o.locale.toUpperCase()}`} actions={<>
        <Link href={`/${o.locale}/order/${o.publicToken}?from=admin`} target="_blank" aria-label="Страница покупателя" title="Страница покупателя" className="grid size-10 place-items-center rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50"><ExternalLink className="size-[18px]" /></Link>
        <HistoryButton id={o.id}>
            <ol className="space-y-3">
              {o.events.map((e) => (
                <li key={e.id} className="flex gap-3 text-sm">
                  <span className={`mt-1.5 size-2 shrink-0 rounded-full ${e.type === "NOTE" ? "bg-sky-500" : e.type === "FEE" ? "bg-amber-500" : "bg-brand"}`} />
                  <div className="flex-1">
                    <p><b>{EV[e.type] ?? e.type}</b>{e.type === "STATUS" && <>: {ORDER_STATUS[e.fromValue ?? ""]?.label ?? e.fromValue} → {ORDER_STATUS[e.toValue ?? ""]?.label ?? e.toValue}</>}{e.type === "FEE" && <>: {e.fromValue} → {e.toValue} смн</>}{e.type === "COURIER" && <>: {e.toValue}</>}{e.type === "CASH" && <>: {e.toValue === "yes" ? "получены" : "отметка снята"}</>}{e.type === "EDIT" && <>: {e.message?.toLowerCase()}</>}{e.type === "RECEIVED" && <>: {e.toValue === "yes" ? "да" : "нет"}</>}{e.type === "CREATED" && e.message === "oversized" && <> · есть крупногабаритный товар</>}</p>
                    {e.type === "NOTE" && <p className="mt-1 whitespace-pre-line rounded-lg bg-sky-50 p-2">{e.message}</p>}
                    <p className="text-xs text-zinc-400">{dt(e.createdAt)} · {e.user?.name ?? "покупатель"}</p>
                  </div>
                </li>
              ))}
            </ol>
        </HistoryButton>
        <span data-testid="order-state" className={`inline-flex h-10 items-center rounded-xl px-4 text-sm font-bold ${TONE[st.tone]}`}>{pickup && o.status === "SHIPPED" ? "Готов к выдаче" : pickup && o.status === "DELIVERED" ? "Выдан" : st.label}</span>
      </>} />
      <div className="grid items-start gap-4 lg:grid-cols-[1.35fr_1fr]">
        <div className="order-last space-y-4 lg:order-first">
          <Card title="Товары">
            <div className="divide-y divide-zinc-100">
              {o.items.map((it) => (
                <div key={it.id} className="flex items-center gap-3 py-3">
                  <span className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-zinc-100">{it.imageUrl && <Image src={it.imageUrl} alt="" fill sizes="56px" className="object-contain p-1" />}</span>
                  <div className="min-w-0 flex-1">{it.productId ? <Link href={`/admin/products/${it.productId}`} className="font-medium hover:text-brand">{it.name}</Link> : it.name}<div className="text-xs text-zinc-500">{[it.colorName, it.size && `размер ${it.size}`].filter(Boolean).join(" · ")}</div></div>
                  <div className="text-right text-sm"><b>{somoni(it.price * it.quantity)}</b><div className="text-xs text-zinc-500">{it.quantity} × {somoni(it.price)}</div></div>
                </div>
              ))}
            </div>
            <div className="mt-3 space-y-1 border-t border-zinc-100 pt-3 text-sm">
              <div className="flex justify-between"><span className="text-zinc-500">Товары</span><span>{somoni(o.subtotal)}</span></div>
              <div className="flex justify-between"><span className="text-zinc-500">Доставка</span><span>{o.deliveryMethod === "PICKUP" ? "Самовывоз" : fee == null ? <Badge tone="amber">Уточняется</Badge> : fee === 0 ? "Бесплатно" : somoni(fee)}</span></div>
              <div className="flex justify-between"><span className="text-zinc-500">Оплата</span><span className="text-base"><PayKind cod={o.paymentMethod === "COD"} /></span></div>
            <div className="flex justify-between pt-2 text-base"><b>{o.paymentMethod === "COD" ? "Взять у покупателя" : "Покупатель переводит"}</b><b>{somoni(o.subtotal + (fee ?? 0))}{fee == null && " + доставка"}</b></div>
            </div>
            {o.deliveryMethod === "REGIONS" && o.paymentMethod !== "COD" && !["SHIPPED", "DELIVERED", "CANCELLED"].includes(o.status) && <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm font-medium text-amber-900">Другой город: отправляйте только после того, как перевод пришёл.</p>}
            {cash && <CashState id={o.id} courier={cash.courier} total={o.subtotal + (o.deliveryFee ?? 0)} fee={o.deliveryFee ?? 0} gotAt={o.cashReceivedAt ? dt(o.cashReceivedAt) : null} />}
          </Card>
          <Card title={pickup ? "Покупатель" : "Покупатель и доставка"}>
            {["DELIVERED", "CANCELLED"].includes(o.status) ? customerBlock : (
              <OrderDetails id={o.id} pickup={pickup} hasCourier={!!o.courierId} initial={{ recipientName: o.recipientName ?? "", name: o.name, phone: o.phone, phone2: o.phone2 ?? "", city: o.city, address: o.address ?? "", comment: o.comment ?? "" }}>{customerBlock}</OrderDetails>
            )}
            {o.customerReceived != null && <div className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg p-2.5 text-sm font-medium ${o.customerReceived || o.complaintSolvedAt ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900"}`}><span>Покупатель ответил, что {o.customerReceived ? "получил заказ" : "НЕ получил заказ"} · {dt(o.customerReceivedAt!)}{o.complaintSolvedAt && <> · решено {dt(o.complaintSolvedAt)}</>}</span>{o.customerReceived === false && !o.complaintSolvedAt && o.status === "DELIVERED" && <Solved id={o.id} />}</div>}
            <p className="mt-3 text-xs text-zinc-500">Заказов с этого номера: {prev}{o.consentAt && <> · согласие на обработку данных: {dt(o.consentAt)}</>}</p>
          </Card>
        </div>
        <div className="lg:sticky lg:top-20">
          <OrderSteps id={o.id} status={o.status} pickup={pickup} fee={o.deliveryFee} feePending={o.deliveryFeeStatus === "PENDING"} couriers={couriers} task={task} late={late}
            current={{ courierId: o.courierId, deadline: o.deliveryDeadline?.toISOString() ?? null, note: o.courierNote }} />
        </div>
      </div>
    </>
  );
}
