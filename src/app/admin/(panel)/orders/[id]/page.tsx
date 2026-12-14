import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { desc, eq, sql } from "drizzle-orm";
import { Phone, MapPin, MessageSquare, ExternalLink } from "lucide-react";
import { db, schema as s } from "@/db";
import { requirePage } from "@/lib/auth";
import { Card, PageHead, Badge, ORDER_STATUS, METHOD, somoni, dt } from "@/components/admin/ui";
import { OrderControls } from "@/components/admin/editors";

export const metadata = { title: "Заказ" };
const EV: Record<string, string> = { CREATED: "Заказ создан", STATUS: "Статус", FEE: "Стоимость доставки", NOTE: "Комментарий" };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePage("orders.manage");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const o = await db.query.orders.findFirst({ where: eq(s.orders.id, id), with: { items: true, events: { with: { user: true }, orderBy: [desc(s.orderEvents.createdAt)] } } });
  if (!o) notFound();
  const [{ prev }] = await db.select({ prev: sql<number>`count(*)::int` }).from(s.orders).where(eq(s.orders.phone, o.phone));
  const fee = o.deliveryFeeStatus === "PENDING" ? null : o.deliveryFee ?? 0;
  return (
    <>
      <PageHead title={`Заказ ${o.number}`} subtitle={`${dt(o.createdAt)} · язык сайта: ${o.locale.toUpperCase()}`} actions={<><Badge tone={ORDER_STATUS[o.status].tone}>{ORDER_STATUS[o.status].label}</Badge><Link href={`/${o.locale}/order/${o.publicToken}`} target="_blank" className="flex items-center gap-1 text-sm font-semibold text-brand"><ExternalLink className="size-4" />Страница покупателя</Link></>} />
      <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-4">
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
              <div className="flex justify-between"><span className="text-zinc-500">Доставка</span><span>{fee == null ? <Badge tone="amber">Уточняется</Badge> : fee === 0 ? "Бесплатно" : somoni(fee)}</span></div>
              <div className="flex justify-between pt-2 text-base"><b>Итого к оплате при получении</b><b>{somoni(o.subtotal + (fee ?? 0))}{fee == null && " + доставка"}</b></div>
            </div>
          </Card>
          <Card title="История заказа">
            <ol className="space-y-3">
              {o.events.map((e) => (
                <li key={e.id} className="flex gap-3 text-sm">
                  <span className={`mt-1.5 size-2 shrink-0 rounded-full ${e.type === "NOTE" ? "bg-sky-500" : e.type === "FEE" ? "bg-amber-500" : "bg-brand"}`} />
                  <div className="flex-1">
                    <p><b>{EV[e.type] ?? e.type}</b>{e.type === "STATUS" && <>: {ORDER_STATUS[e.fromValue ?? ""]?.label ?? e.fromValue} → {ORDER_STATUS[e.toValue ?? ""]?.label ?? e.toValue}</>}{e.type === "FEE" && <>: {e.fromValue} → {e.toValue} смн</>}{e.type === "CREATED" && e.message === "oversized" && <> · есть крупногабаритный товар</>}</p>
                    {e.type === "NOTE" && <p className="mt-1 whitespace-pre-line rounded-lg bg-sky-50 p-2">{e.message}</p>}
                    <p className="text-xs text-zinc-400">{dt(e.createdAt)} · {e.user?.name ?? "покупатель"}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </div>
        <div className="space-y-4">
          <Card title="Покупатель">
            <p className="font-semibold">{o.name}</p>
            <a href={`tel:${o.phone}`} className="mt-1 flex items-center gap-2 text-sm text-brand"><Phone className="size-4" />{o.phone}</a>
            <p className="mt-2 flex items-start gap-2 text-sm"><MapPin className="mt-0.5 size-4 shrink-0 text-zinc-400" />{METHOD[o.deliveryMethod]}<br />{[o.city, o.address].filter(Boolean).join(", ")}</p>
            {o.comment && <p className="mt-2 flex items-start gap-2 rounded-lg bg-zinc-50 p-2 text-sm"><MessageSquare className="mt-0.5 size-4 shrink-0 text-zinc-400" />{o.comment}</p>}
            <p className="mt-3 text-xs text-zinc-500">Заказов с этого номера: {prev}</p>
          </Card>
          <Card title="Управление"><OrderControls id={o.id} status={o.status} fee={o.deliveryFee} feePending={o.deliveryFeeStatus === "PENDING"} method={o.deliveryMethod} /></Card>
        </div>
      </div>
    </>
  );
}
