import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { ArrowLeft, ClipboardList, MapPin, Phone, UserRound, Wallet } from "lucide-react";
import { db, schema as s } from "@/db";
import { requirePage, can } from "@/lib/auth";
import { Badge, METHOD, ORDER_STATUS, somoni, dt } from "@/components/admin/ui";
import { InfoSheet } from "@/components/admin/InfoSheet";
import { ActBtn } from "@/components/admin/editors";
import { eraseCustomerData } from "@/app/admin/actions/manage";

export const metadata = { title: "Покупатель" };
const count = (n: number) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? "заказ" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 > 20) ? "заказа" : "заказов"}`;

export default async function Customer({ params }: { params: Promise<{ id: string }> }) {
  const u = await requirePage("customers.view");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) notFound();
  const c = await db.query.customers.findFirst({ where: eq(s.customers.id, id) });
  if (!c) notFound();
  const [orders, acc] = await Promise.all([
    db.query.orders.findMany({ where: eq(s.orders.customerId, id), with: { items: true }, orderBy: [desc(s.orders.createdAt)], limit: 300 }),
    db.query.accounts.findFirst({ where: eq(s.accounts.phone, c.phone), columns: { createdAt: true, lastSeenAt: true, city: true, address: true } }),
  ]);
  const total = (o: (typeof orders)[number]) => o.subtotal + (o.deliveryFee ?? 0);
  const live = orders.filter((o) => o.status !== "CANCELLED"), paid = live.filter((o) => o.status === "DELIVERED"), wait = live.filter((o) => o.status !== "DELIVERED");
  const sum = (x: typeof orders) => x.reduce((a, o) => a + total(o), 0);
  const places = [...new Set(live.filter((o) => o.deliveryMethod !== "PICKUP").map((o) => [o.city, o.address].filter(Boolean).join(", ")).filter(Boolean))];
  const phones = [...new Set([c.phone, ...orders.flatMap((o) => [o.phone, o.phone2])].filter((x): x is string => !!x && x !== "—"))];
  const open = can(u, "orders.manage");
  const head = (o: (typeof orders)[number]) => (open ? <Link href={`/admin/orders/${o.id}`} className="font-bold hover:text-brand">№ {o.number}</Link> : <b>№ {o.number}</b>);
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/admin/customers" data-testid="back-to-list" className="-ml-1 mb-3 inline-flex h-9 items-center gap-1.5 rounded-lg px-1 text-sm font-semibold text-zinc-500 hover:text-zinc-900"><ArrowLeft className="size-4" />Все покупатели</Link>
      <section className="rounded-[28px] bg-white p-6">
        <div className="flex flex-wrap items-center gap-4">
          <span className="grid size-16 shrink-0 place-items-center rounded-full bg-zinc-900 font-display text-2xl font-extrabold text-white">{c.name.slice(0, 1).toUpperCase()}</span>
          <div className="min-w-0 flex-1"><h1 className="break-words font-display text-2xl font-extrabold">{c.name}</h1><p className="mt-0.5 text-zinc-500">{[c.city, `с ${c.createdAt.toLocaleDateString("ru-RU", { timeZone: "Asia/Dushanbe" })}`].filter(Boolean).join(" · ")}{acc && <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">есть аккаунт</span>}</p></div>
          <a href={`tel:${c.phone}`} className="flex h-12 items-center gap-2 rounded-full bg-zinc-900 px-5 font-semibold text-white"><Phone className="size-4" />{c.phone}</a>
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">{[["Заказов", String(orders.length)], ["Купил на", somoni(sum(paid))], ["Сейчас в работе", String(wait.length)], ["Отменил", String(orders.length - live.length)]].map(([k, v]) => <div key={k} className="rounded-2xl bg-zinc-50 p-4"><dt className="text-sm text-zinc-500">{k}</dt><dd className="mt-0.5 font-display text-xl font-extrabold">{v}</dd></div>)}</dl>
      </section>
      <div className="mt-3 space-y-3">
        <InfoSheet icon={<ClipboardList className="size-5" />} title="История заказов" total={orders.length ? `${count(orders.length)}, последний ${dt(orders[0].createdAt)}` : "Заказов нет"}>
          <ul className="divide-y divide-zinc-100">{orders.map((o) => (
            <li key={o.id} className="py-4">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">{head(o)}<Badge tone={ORDER_STATUS[o.status].tone}>{ORDER_STATUS[o.status].label}</Badge><span className="text-sm text-zinc-500">{dt(o.createdAt)}</span><b className="ml-auto">{somoni(total(o))}</b></div>
              <ul className="mt-2.5 space-y-2">{o.items.map((i) => <li key={i.id} className="flex items-center gap-3 text-sm"><span className="relative size-11 shrink-0 overflow-hidden rounded-xl bg-zinc-100">{i.imageUrl && <Image src={i.imageUrl} alt="" fill sizes="44px" className="object-contain p-0.5" />}</span><span className="min-w-0 flex-1">{i.name}{[i.colorName, i.size].filter(Boolean).map((x) => `, ${x}`).join("")} <b>× {i.quantity}</b></span><span>{somoni(i.price * i.quantity)}</span></li>)}</ul>
              <p className="mt-2 text-sm text-zinc-500">{METHOD[o.deliveryMethod]}{o.deliveryMethod !== "PICKUP" && `: ${[o.city, o.address].filter(Boolean).join(", ")}`}</p>
              {o.comment && <p className="mt-1 text-sm text-zinc-500">Писал: {o.comment}</p>}
            </li>))}{!orders.length && <li className="py-6 text-zinc-500">Пока пусто</li>}</ul>
        </InfoSheet>
        <InfoSheet icon={<Wallet className="size-5" />} title="Оплаты" total={`Оплачено ${somoni(sum(paid))}${wait.length ? `, ждём ${somoni(sum(wait))}` : ""}`}>
          <p className="mb-2 text-sm text-zinc-500">Оплата считается полученной, когда заказ доставлен или выдан. Переводы онлайн проверяйте в приложении банка.</p>
          <ul className="divide-y divide-zinc-100">{live.map((o) => <li key={o.id} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 py-3.5">{head(o)}<span className="text-sm text-zinc-500">{o.paymentMethod === "COD" ? "при получении" : "переводом онлайн"}</span><b className="ml-auto">{somoni(total(o))}</b><span className={`w-full text-sm ${o.status === "DELIVERED" ? "text-emerald-700" : "text-amber-700"}`}>{o.status === "DELIVERED" ? `Оплачен ${dt(o.deliveredAt ?? o.updatedAt)}` : "Ещё не оплачен"}{o.deliveryFeeStatus === "PENDING" && ", цена доставки уточняется"}</span></li>)}{!live.length && <li className="py-6 text-zinc-500">Пока пусто</li>}</ul>
        </InfoSheet>
        <InfoSheet icon={<MapPin className="size-5" />} title="Адреса и телефоны" total={places.length ? `Адресов: ${places.length}` : "Адресов нет"}>
          <ul className="divide-y divide-zinc-100">{phones.map((x) => <li key={x} className="py-3"><a href={`tel:${x}`} className="flex items-center gap-3 font-semibold hover:text-brand"><Phone className="size-4 text-zinc-400" />{x}</a></li>)}{places.map((x) => <li key={x} className="flex items-start gap-3 py-3"><MapPin className="mt-1 size-4 shrink-0 text-zinc-400" />{x}</li>)}</ul>
        </InfoSheet>
        {acc && <InfoSheet icon={<UserRound className="size-5" />} title="Аккаунт на сайте" total={`Заходил ${dt(acc.lastSeenAt)}`}>
          <dl className="divide-y divide-zinc-100">{[["Создан", dt(acc.createdAt)], ["Последний раз заходил", dt(acc.lastSeenAt)], ["Сохранённый адрес", [acc.city, acc.address].filter(Boolean).join(", ") || "нет"]].map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-3"><dt className="text-zinc-500">{k}</dt><dd className="text-right font-medium">{v}</dd></div>)}</dl>
        </InfoSheet>}
      </div>
      {u.isOwner && <div className="mt-6 text-right"><ActBtn to="/admin/customers" fn={eraseCustomerData.bind(null, c.id)} variant="ghost" confirmText={`Удалить личные данные покупателя ${c.name} (${c.phone})? Имя, телефон и адрес будут стёрты из всех его заказов. Суммы заказов останутся для учёта. Отменить нельзя.`}>Удалить его данные</ActBtn></div>}
    </div>
  );
}
