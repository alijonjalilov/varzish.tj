import Link from "next/link";
import { and, desc, eq, gt, inArray, notInArray, sql } from "drizzle-orm";
import { Bell, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, History, LogOut, MessageSquare, Package, PackageCheck, Phone } from "lucide-react";
import clsx from "clsx";
import { db, schema as s } from "@/db";
import { requireCourierPage } from "@/lib/auth";
import { courierFeed, courierLedger, unseenNotices } from "@/lib/couriers";
import { pickupPlace } from "@/lib/town";
import { getDelivery } from "@/lib/queries";
import { logoutAction } from "@/app/admin/actions/auth";
import Logo from "@/components/Logo";
import { ORDER_STATUS, somoni, dt } from "@/components/admin/ui";
import { AllSeen, CourierFeed, CourierOrderButtons, NoticeCard } from "@/components/admin/CourierPanel";
import { RouteButton } from "@/components/admin/RouteSheet";

export const metadata = { title: "Мои доставки" };
export const dynamic = "force-dynamic";

const TZ = "Asia/Dushanbe";
const key = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: TZ });
const noon = (k: string) => new Date(`${k}T12:00:00+05:00`);
const shift = (k: string, days: number) => key(new Date(noon(k).getTime() + days * 864e5));
const say = (k: string, o: Intl.DateTimeFormatOptions) => { const x = noon(k).toLocaleDateString("ru-RU", { timeZone: TZ, ...o }); return x.charAt(0).toUpperCase() + x.slice(1); };
const count2 = (n: number) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? "доставка" : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? "доставки" : "доставок"}`;
const clock = (d: Date) => d.toLocaleTimeString("ru-RU", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });

type Done = typeof s.orders.$inferSelect & { items: (typeof s.orderItems.$inferSelect)[] };
/** A finished delivery: grey, opens to show where, when and what. Nothing can be changed in it, and the phones are gone. */
function Finished({ o, date }: { o: Done; date?: boolean }) {
  const off = o.status === "CANCELLED", at = o.deliveredAt ?? o.updatedAt, row = (l: string, v: React.ReactNode) => <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-4"><dt className="shrink-0 text-sm text-zinc-500 sm:w-36">{l}</dt><dd className="min-w-0 break-words">{v}</dd></div>;
  return (
    <details data-testid="finished-order" className="group rounded-[26px] bg-white/60 text-zinc-500 open:bg-white open:text-zinc-700">
      <summary className="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1"><b className="block truncate">{o.recipientName ?? o.name}</b><span className="block truncate text-sm">{o.address || o.city || "Адрес не указан"}</span></span>
        <span className="shrink-0 text-right text-sm">{off ? <b className="block">Отменён</b> : <b className="block text-base">{o.deliveryFee ? `+${somoni(o.deliveryFee)}` : "0 смн"}</b>}{date ? dt(at) : clock(at)}</span>
        <ChevronDown className="size-5 shrink-0 transition-transform group-open:rotate-180" />
      </summary>
      <dl className="space-y-3 border-t border-zinc-200 px-4 pb-5 pt-4">
        {row("Куда", [o.city, o.address].filter(Boolean).join(", ") || "Не указано")}
        {o.recipientName && row("Кто заказал", o.name)}
        {row(off ? "Отменён" : "Доставлено", dt(at))}
        {o.deliveryDeadline && row("Нужно было до", dt(o.deliveryDeadline))}
        {row("Что везли", <ul className="space-y-1">{o.items.map((it) => <li key={it.id}>{it.name}{it.colorName ? `, ${it.colorName}` : ""}{it.size ? `, р. ${it.size}` : ""} × {it.quantity}</li>)}</ul>)}
        {row("Оплата заказа", o.paymentMethod === "COD" ? `Наличными, ${somoni(o.subtotal + (o.deliveryFee ?? 0))}` : "Онлайн")}
        {!off && row("Вы заработали", o.deliveryFee ? somoni(o.deliveryFee) : "0 смн")}
        {!off && row("Номер заказа", o.number)}
        {o.courierNote && row("От владельца", o.courierNote)}
      </dl>
    </details>
  );
}

export default async function CourierHome({ searchParams }: { searchParams: Promise<{ tab?: string; day?: string }> }) {
  const me = await requireCourierPage();
  const sp = await searchParams;
  const tab = sp.tab === "history" || sp.tab === "changes" ? sp.tab : "day";
  const today = key(new Date()), day = sp.day && /^20\d\d-\d\d-\d\d$/.test(sp.day) && !isNaN(noon(sp.day).getTime()) ? sp.day : today;
  const mine = eq(s.orders.courierId, me.courierId);
  const [active, doneAll, feed, ledger, notices, courier, del] = await Promise.all([
    db.query.orders.findMany({ where: and(mine, notInArray(s.orders.status, ["DELIVERED", "CANCELLED"])), with: { items: true }, orderBy: [sql`${s.orders.deliveryDeadline} asc nulls last`, desc(s.orders.createdAt)] }),
    db.query.orders.findMany({ where: and(mine, inArray(s.orders.status, ["DELIVERED", "CANCELLED"]), gt(s.orders.updatedAt, new Date(Date.now() - 60 * 864e5))), with: { items: true }, orderBy: [desc(s.orders.updatedAt)], limit: 200 }),
    courierFeed(me.courierId), courierLedger(me.courierId), unseenNotices(me.courierId),
    db.query.couriers.findFirst({ where: eq(s.couriers.id, me.courierId) }), getDelivery(),
  ]);
  const since = courier?.historyClearedAt?.getTime() ?? 0;
  const done = doneAll.filter((o) => o.updatedAt.getTime() > since);
  const history = ledger.entries.filter((e) => new Date(e.at).getTime() > since);
  // a delivery stands on the day of its deadline; late ones and those without a deadline are today's business
  const dayOf = (o: (typeof active)[number]) => { const k = o.deliveryDeadline ? key(o.deliveryDeadline) : today; return k < today ? today : k; };
  const doneDay = (o: (typeof done)[number]) => key(o.deliveredAt ?? o.updatedAt);
  const list = active.filter((o) => dayOf(o) === day), finished = done.filter((o) => o.status === "DELIVERED" && doneDay(o) === day);
  const todo = (k: string) => active.filter((o) => dayOf(o) === k).length, count = (k: string) => todo(k) + done.filter((o) => o.status === "DELIVERED" && doneDay(o) === k).length;
  const monday = shift(day, -((noon(day).getUTCDay() + 6) % 7)), week = Array.from({ length: 7 }, (_, i) => shift(monday, i));
  const nearest = active.map(dayOf).filter((k) => k > day).sort()[0];
  const shopAt = ((del.pickupAddress as Record<string, string>)?.ru ?? "").trim(), at = pickupPlace(del.pickupCity, del.pickupDistrict, "ru");
  const shop = shopAt && [at.city, at.district, shopAt].filter(Boolean).join(", ");
  const dayHref = (k: string) => (k === today ? "/admin/courier" : `/admin/courier?day=${k}`);
  const orderHref = (id: number | null) => { const o = id ? active.find((x) => x.id === id) : undefined; return o ? `${dayHref(dayOf(o))}#o${o.id}` : id && done.some((x) => x.id === id) ? "/admin/courier?tab=history" : null; };
  const past = tab === "changes" ? await db.select().from(s.courierNotices).where(and(eq(s.courierNotices.courierId, me.courierId), sql`${s.courierNotices.seenAt} is not null`, gt(s.courierNotices.createdAt, new Date(since)))).orderBy(desc(s.courierNotices.id)).limit(60) : [];
  const tabs = [{ k: "day", href: "/admin/courier", I: CalendarDays, l: "Доставки", n: 0 }, { k: "history", href: "/admin/courier?tab=history", I: History, l: "История", n: 0 }, { k: "changes", href: "/admin/courier?tab=changes", I: Bell, l: "Изменения", n: notices.length }];
  const chip = "rounded-full px-3.5 py-1.5 text-sm font-semibold";

  return (
    <main className="min-h-dvh bg-[#F3F3EF] pb-16 text-zinc-950">
      <header className="sticky top-0 z-30 bg-[#F3F3EF]/95 px-4 pb-2 pt-3 backdrop-blur lg:static lg:px-10 lg:pt-6">
        <div className="mx-auto grid max-w-[1280px] grid-cols-[1fr_auto] items-center gap-3 lg:grid-cols-[1fr_auto_1fr]">
          <Logo locale="ru" size={30} />
          <nav aria-label="Разделы" className="order-last col-span-2 flex rounded-full bg-white p-1.5 lg:order-none lg:col-span-1">
            {tabs.map((t) => <Link key={t.k} href={t.href} aria-current={tab === t.k ? "page" : undefined} className={clsx("flex h-12 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-1 text-[15px] font-semibold lg:gap-2 lg:px-6", tab === t.k ? "bg-zinc-950 text-white" : "hover:bg-zinc-100")}><t.I className="size-[18px] max-lg:hidden" />{t.l}{t.n > 0 && <span data-testid="changes-count" className="grid min-w-6 place-items-center rounded-full bg-brand px-1.5 text-xs font-bold leading-6 text-white">{t.n}</span>}</Link>)}
          </nav>
          <div className="flex items-center justify-end gap-3"><p className="min-w-0 text-right leading-tight"><b className="block max-w-40 truncate text-[15px]">{me.name}</b><span className="text-sm text-zinc-600">Доставщик</span></p>
            <form action={logoutAction}><button aria-label="Выйти" title="Выйти" className="grid size-11 place-items-center rounded-full bg-white hover:bg-zinc-100"><LogOut className="size-5" /></button></form></div>
        </div>
      </header>

      <div className="mx-auto max-w-[720px] px-4">
        <CourierFeed items={feed.map(({ id, v }) => ({ id, v }))} notices={notices.map((n) => n.id)} />

        {tab === "day" && (
          <nav aria-label="Дни" className="mt-4 flex items-center gap-1">
            <Link href={dayHref(shift(monday, -7))} aria-label="Прошлая неделя" className="grid h-16 w-8 shrink-0 place-items-center"><ChevronLeft className="size-5" /></Link>
            <ol className="grid flex-1 grid-cols-7 gap-1 sm:gap-1.5">
              {week.map((k) => { const n = count(k); return (
                <li key={k}><Link href={dayHref(k)} aria-current={k === day ? "date" : undefined} className={clsx("flex h-[76px] flex-col items-center rounded-2xl pt-2 leading-tight sm:rounded-3xl", k === day ? "bg-zinc-950 text-white" : "bg-white hover:bg-zinc-50", k === today && k !== day && "ring-2 ring-inset ring-zinc-950")}>
                  <span className="text-[13px]">{say(k, { weekday: "short" })}</span><b className="text-lg">{Number(k.slice(8))}</b>{n > 0 && <span className={clsx("text-sm font-bold", todo(k) ? "rounded-full bg-brand px-2 leading-5 text-white" : k === day ? "text-white/50" : "text-zinc-400")}>{n}</span>}</Link></li>); })}
            </ol>
            <Link href={dayHref(shift(monday, 7))} aria-label="Следующая неделя" className="grid h-16 w-8 shrink-0 place-items-center"><ChevronRight className="size-5" /></Link>
          </nav>
        )}

        <div className="mt-6 flex items-center justify-between gap-4">
          <div><h1 className="font-display text-[32px] font-extrabold leading-none tracking-tight sm:text-5xl">{tab === "history" ? "История" : tab === "changes" ? "Изменения" : day === today ? "Сегодня" : say(day, { day: "numeric", month: "long" })}</h1>
            {tab === "day" && <p className="mt-2 text-zinc-600">{day === today ? say(day, { weekday: "long", day: "numeric", month: "long" }) : <>{say(day, { weekday: "long" })} · <Link href="/admin/courier" className="font-semibold text-zinc-950 underline underline-offset-4">Сегодня</Link></>}</p>}</div>
          {tab === "day" && (list.length > 0 ? <span data-testid="todo" className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-brand px-4 py-2.5 text-lg font-extrabold text-white"><Package className="size-6" />{count2(list.length)}</span>
            : finished.length > 0 && <span data-testid="todo" className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-zinc-200 px-4 py-2.5 font-bold text-zinc-600"><PackageCheck className="size-5" />Всё доставлено</span>)}
          {tab === "changes" && notices.length > 1 && <AllSeen />}
        </div>

        {(tab === "day" || tab === "changes") && notices.length > 0 && (
          <section aria-label="Новые изменения" aria-live="polite" className="mt-5 space-y-2.5">
            {(tab === "day" ? notices.slice(-3) : notices).slice().reverse().map((n) => <NoticeCard key={n.id} id={n.id} title={n.title} text={n.text} at={dt(n.createdAt)} href={orderHref(n.orderId)} />)}
            {tab === "day" && notices.length > 3 && <Link href="/admin/courier?tab=changes" className="block py-2 text-center font-semibold underline underline-offset-4">Ещё изменений: {notices.length - 3}</Link>}
          </section>
        )}

        {tab === "day" && (
          <div className="mt-5 space-y-4">
            {list.length + finished.length === 0 && (
              <div className="rounded-[30px] bg-white px-6 py-14 text-center"><p className="text-lg font-bold">В этот день доставок нет</p><p className="mt-2 text-zinc-600">{nearest ? <>Ближайшая: <Link href={dayHref(nearest)} className="font-semibold text-zinc-950 underline underline-offset-4">{say(nearest, { weekday: "long", day: "numeric", month: "long" })}</Link></> : "Когда владелец назначит заказ, он появится здесь."}</p></div>
            )}
            {list.map((o) => {
              const fee = o.deliveryFeeStatus === "PENDING" ? null : o.deliveryFee ?? 0, overdue = !!o.deliveryDeadline && o.deliveryDeadline.getTime() < Date.now(), taxi = o.deliveryMethod === "REGIONS", changed = notices.some((n) => n.orderId === o.id);
              return (
                <article key={o.id} id={`o${o.id}`} data-testid="delivery" className={clsx("scroll-mt-36 rounded-[30px] bg-white p-3 target:ring-2 target:ring-zinc-950", changed && "ring-2 ring-brand")}>
                  <div className="flex items-start justify-between gap-3 px-3 pb-3 pt-2"><h2 className="break-words text-xl font-bold">{o.recipientName ?? o.name}{o.recipientName && <span className="mt-0.5 block text-sm font-normal text-zinc-600">Заказал {o.name}. Сначала звоните получателю.</span>}</h2></div>
                  <div className="rounded-[24px] bg-[#F3F3EF] p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2"><span className="flex flex-wrap gap-1.5"><span className={clsx(chip, "bg-white")}>{ORDER_STATUS[o.status].label}</span>{overdue && <span className={clsx(chip, "bg-red-600 text-white")}>Просрочено</span>}</span>
                      <b className={clsx("text-xl", overdue && "text-red-700")}>{o.deliveryDeadline ? <>{key(o.deliveryDeadline) !== day && `${say(key(o.deliveryDeadline), { day: "numeric", month: "short" })}, `}до {clock(o.deliveryDeadline)}</> : "Без срока"}</b></div>
                    <ol className="mt-4 space-y-3.5">
                      {shop && <li className="flex gap-3.5"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-zinc-950 text-sm font-bold text-white">А</span><span><b className="block">Магазин</b><span className="text-zinc-600">{shop}</span></span></li>}
                      <li className="flex gap-3.5"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand text-sm font-bold text-white">{shop ? "Б" : <Package className="size-4" />}</span><span className="min-w-0"><b className="block break-words">{o.address || "Адрес не указан"}</b><span className="text-zinc-600">{o.city}</span>{taxi && <span className="mt-1 block rounded-xl bg-white px-3 py-2 text-sm font-medium">Довезите до такси, которое едет в этот город или район. Где оно стоит, спросите у покупателя.</span>}</span></li>
                    </ol>
                    <ul className="mt-4 space-y-1 border-t border-zinc-300/60 pt-3.5">{o.items.map((it) => <li key={it.id} className="flex justify-between gap-3"><span>{it.name}{it.colorName ? `, ${it.colorName}` : ""}{it.size ? `, р. ${it.size}` : ""}</span><b className="shrink-0">× {it.quantity}</b></li>)}</ul>
                    {o.comment && <p className="mt-3 flex gap-2 text-zinc-700"><MessageSquare className="mt-0.5 size-4 shrink-0" />{o.comment}</p>}
                    {o.courierNote && <p className="mt-3 rounded-2xl bg-amber-100 p-3.5"><b>От владельца:</b> {o.courierNote}</p>}
                    <div className="mt-3.5 flex flex-wrap justify-between gap-x-4 gap-y-1 border-t border-zinc-300/60 pt-3.5"><span>{o.paymentMethod === "COD" ? <>Взять с покупателя: <b>{somoni(o.subtotal + (fee ?? 0))}{fee == null && " + доставка"}</b></> : <>Оплачено онлайн, <b>деньги не брать</b></>}</span>{fee != null && fee > 0 && <span className="text-zinc-600">Ваша оплата: <b className="text-zinc-950">{somoni(fee)}</b></span>}</div>
                    <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                      {o.address && !taxi && <RouteButton city={o.city} address={o.address} className="flex h-14 items-center justify-center gap-2 rounded-full bg-zinc-950 font-bold text-white transition active:scale-[.99]" />}
                      {(o.recipientName ? [o.phone2, o.phone] : [o.phone, o.phone2]).filter((x): x is string => !!x).map((x, i) => <a key={x} href={`tel:${x}`} className={clsx("flex h-14 items-center justify-center gap-2 rounded-full bg-white font-bold transition active:scale-[.99]", i === 1 && "sm:col-span-2")}><Phone className="size-5" />{i ? `${o.recipientName ? "Кто заказал" : "Второй номер"}: ${x}` : x}</a>)}
                    </div>
                    {courier?.canUpdateStatus ? <CourierOrderButtons id={o.id} status={o.status} taxi={taxi} /> : <p className="mt-4 text-center text-sm text-zinc-600">Статус заказа меняет владелец</p>}
                  </div>
                </article>
              );
            })}
            {finished.length > 0 && <section data-testid="finished" className="space-y-2.5 pt-2"><h2 className="font-bold text-zinc-500">Уже доставлено</h2>{finished.map((o) => <Finished key={o.id} o={o} />)}</section>}
          </div>
        )}

        {tab === "history" && (
          <div className="mt-5 space-y-4">
            <div className="grid grid-cols-3 gap-2">{[["Вы заработали", history.filter((e) => e.kind === "EARN").reduce((x, e) => x + e.amount, 0)], ["Оплачено", history.filter((e) => e.kind === "PAY").reduce((x, e) => x + e.amount, 0)], ["Вам должны", ledger.balance]].map(([l, v], i) => <div key={l} className={clsx("flex flex-col justify-between rounded-3xl p-4 max-sm:px-3", i === 2 && Number(v) > 0 ? "bg-brand text-white" : "bg-white")}><p className="text-sm leading-tight opacity-80">{l}</p><p className="mt-1 whitespace-nowrap font-display text-base font-extrabold sm:text-2xl">{somoni(Number(v))}</p></div>)}</div>
            <section className="space-y-2.5"><h2 className="pt-1 text-lg font-bold">Ваши доставки</h2>{done.length === 0 && <p className="text-zinc-600">Пока пусто</p>}
              {done.slice(0, 100).map((o) => <Finished key={o.id} o={o} date />)}</section>
            {history.length > 0 && <section className="rounded-[30px] bg-white p-5"><h2 className="text-lg font-bold">Деньги по дням</h2>
              <ul className="mt-1 divide-y divide-zinc-100">{history.slice().reverse().slice(0, 100).map((e, i) => <li key={i} className="flex items-center justify-between gap-3 py-3"><span className="min-w-0"><b className="block">{e.kind === "EARN" ? `Заработали за доставку №${e.orderNumber}` : `Вам оплатили ${e.method === "CARD" ? "на карту" : "наличными"}`}</b><span className="text-sm text-zinc-600">{dt(new Date(e.at))}{e.note ? ` · ${e.note}` : ""}</span></span><span className="shrink-0 text-right"><b className={e.kind === "PAY" ? "text-emerald-700" : ""}>{e.kind === "EARN" ? "+" : "−"}{somoni(e.amount)}</b><span className="block text-sm text-zinc-600">вам должны {somoni(e.balance)}</span></span></li>)}</ul></section>}
          </div>
        )}

        {tab === "changes" && (
          <div className="mt-5 space-y-2.5">
            {notices.length + past.length === 0 && <p className="rounded-[30px] bg-white px-6 py-14 text-center text-zinc-600">Если изменится адрес, время или что-то ещё, это появится здесь.</p>}
            {past.length > 0 && <h2 className="pt-3 font-bold text-zinc-600">Прочитанные</h2>}
            {past.map((n) => <NoticeCard key={n.id} plain id={n.id} title={n.title} text={n.text} at={dt(n.createdAt)} href={orderHref(n.orderId)} />)}
          </div>
        )}
      </div>
    </main>
  );
}
