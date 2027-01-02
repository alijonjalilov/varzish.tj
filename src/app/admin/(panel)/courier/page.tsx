import Link from "next/link";
import { and, desc, eq, gt, inArray, notInArray, sql } from "drizzle-orm";
import { Bell, CalendarDays, ChevronLeft, ChevronRight, History, LogOut, Package, PackageCheck } from "lucide-react";
import clsx from "clsx";
import { db, schema as s } from "@/db";
import { requireCourierPage } from "@/lib/auth";
import { courierCash, courierFeed, courierLedger, unseenNotices } from "@/lib/couriers";
import { getSettings } from "@/lib/queries";
import { logoutAction } from "@/app/admin/actions/auth";
import Logo from "@/components/Logo";
import { somoni, dt } from "@/components/admin/ui";
import { AllSeen, CourierFeed, NoticeCard } from "@/components/admin/CourierPanel";
import { DeliveryList, DoneList, type Active, type Done } from "@/components/admin/CourierOrders";

export const metadata = { title: "Мои доставки" };
export const dynamic = "force-dynamic";

const TZ = "Asia/Dushanbe";
const key = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: TZ });
const noon = (k: string) => new Date(`${k}T12:00:00+05:00`);
const shift = (k: string, days: number) => key(new Date(noon(k).getTime() + days * 864e5));
const say = (k: string, o: Intl.DateTimeFormatOptions) => { const x = noon(k).toLocaleDateString("ru-RU", { timeZone: TZ, ...o }); return x.charAt(0).toUpperCase() + x.slice(1); };
const count2 = (n: number) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? "доставка" : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? "доставки" : "доставок"}`;
const clock = (d: Date) => d.toLocaleTimeString("ru-RU", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });

type Row = typeof s.orders.$inferSelect & { items: (typeof s.orderItems.$inferSelect)[] };
/** «2 × Мяч»: how many goes first, and one is not written at all */
const goods = (o: Row) => o.items.map((it) => (it.quantity > 1 ? `${it.quantity} × ` : "") + [it.name, it.colorName, it.size && `р. ${it.size}`].filter(Boolean).join(", "));
/** «раньше на 3 ч», «опоздание 40 мин» */
function inTime(at: Date, due: Date | null): Done["diff"] {
  if (!due) return null;
  const min = Math.round((at.getTime() - due.getTime()) / 60_000), m = Math.abs(min), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60);
  const span = d ? `${d} дн${h ? ` ${h} ч` : ""}` : h ? `${h} ч${m % 60 ? ` ${m % 60} мин` : ""}` : `${m} мин`;
  return min > 0 ? { text: `опоздание ${span}`, late: true } : { text: m < 10 ? "вовремя" : `раньше на ${span}`, late: false };
}
const doneView = (o: Row): Done => {
  const at = o.deliveredAt ?? o.updatedAt, off = o.status === "CANCELLED";
  return {
    id: o.id, off, who: o.recipientName ?? o.name, address: o.address || o.city || "Адрес не указан", place: [o.city, o.address].filter(Boolean).join(", ") || "Не указано",
    at: `${say(key(at), { day: "numeric", month: "long" })}, ${clock(at)}`, diff: off ? null : inTime(at, o.deliveryDeadline), items: goods(o),
    cash: o.paymentMethod === "COD" && !off ? somoni(o.subtotal + (o.deliveryFee ?? 0)) : null, fee: somoni(o.deliveryFee ?? 0), code: o.number, note: o.courierNote,
  };
};

export default async function CourierHome({ searchParams }: { searchParams: Promise<{ tab?: string; day?: string; open?: string }> }) {
  const me = await requireCourierPage();
  const sp = await searchParams;
  const tab = sp.tab === "history" || sp.tab === "changes" ? sp.tab : "day";
  const today = key(new Date()), day = sp.day && /^20\d\d-\d\d-\d\d$/.test(sp.day) && !isNaN(noon(sp.day).getTime()) ? sp.day : today;
  const mine = eq(s.orders.courierId, me.courierId);
  const [active, doneAll, feed, ledger, notices, courier, st, [cash]] = await Promise.all([
    db.query.orders.findMany({ where: and(mine, notInArray(s.orders.status, ["DELIVERED", "CANCELLED"])), with: { items: true }, orderBy: [sql`${s.orders.deliveryDeadline} asc nulls last`, desc(s.orders.createdAt)] }),
    db.query.orders.findMany({ where: and(mine, inArray(s.orders.status, ["DELIVERED", "CANCELLED"]), gt(s.orders.updatedAt, new Date(Date.now() - 60 * 864e5))), with: { items: true }, orderBy: [desc(s.orders.updatedAt)], limit: 200 }),
    courierFeed(me.courierId), courierLedger(me.courierId), unseenNotices(me.courierId),
    db.query.couriers.findFirst({ where: eq(s.couriers.id, me.courierId) }), getSettings(), courierCash(me.courierId),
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
  const activeView = (o: Row): Active => {
    const due = o.deliveryDeadline, second = o.phone2 && { l: o.recipientName ? "Получатель" : "Второй номер", n: o.phone2 }, main = { l: o.recipientName ? "Заказчик" : "Позвонить", n: o.phone };
    return {
      id: o.id, status: o.status, who: o.recipientName ?? o.name, address: o.address ?? "", city: o.city, taxi: o.deliveryMethod === "REGIONS", may: !!courier?.canUpdateStatus, changed: notices.some((n) => n.orderId === o.id),
      till: due ? `${key(due) === day ? "" : `${say(key(due), { day: "numeric", month: "short" })} `}до ${clock(due)}` : "без срока", late: !!due && due.getTime() < Date.now(),
      phones: (o.recipientName ? [second, main] : [main, second]).filter((x): x is { l: string; n: string } => !!x), items: goods(o), comment: o.comment, note: o.courierNote, point: o.mapPoint,
      cash: o.paymentMethod === "COD" ? somoni(o.subtotal + (o.deliveryFee ?? 0)) : null, fee: o.deliveryFee ? somoni(o.deliveryFee) : null,
    };
  };
  const openId = Number(sp.open) || null;
  const dayHref = (k: string) => (k === today ? "/admin/courier" : `/admin/courier?day=${k}`);
  const orderHref = (id: number | null) => { const o = id ? active.find((x) => x.id === id) : undefined; return o ? `/admin/courier?day=${dayOf(o)}&open=${o.id}` : id && done.some((x) => x.id === id) ? "/admin/courier?tab=history" : null; };
  const past = tab === "changes" ? await db.select().from(s.courierNotices).where(and(eq(s.courierNotices.courierId, me.courierId), sql`${s.courierNotices.seenAt} is not null`, gt(s.courierNotices.createdAt, new Date(since)))).orderBy(desc(s.courierNotices.id)).limit(60) : [];
  const tabs = [{ k: "day", href: "/admin/courier", I: CalendarDays, l: "Доставки", n: 0 }, { k: "history", href: "/admin/courier?tab=history", I: History, l: "История", n: 0 }, { k: "changes", href: "/admin/courier?tab=changes", I: Bell, l: "Изменения", n: notices.length }];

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
            {(tab === "day" ? notices.slice(-1) : notices).slice().reverse().map((n) => <NoticeCard key={n.id} id={n.id} title={n.title} text={n.text} at={dt(n.createdAt)} href={orderHref(n.orderId)} />)}
            {tab === "day" && notices.length > 1 && <Link href="/admin/courier?tab=changes" className="block py-2 text-center font-semibold underline underline-offset-4">Ещё изменений: {notices.length - 1}</Link>}
          </section>
        )}

        {tab === "day" && (
          <div className="mt-5 space-y-4">
            {list.length + finished.length === 0 && (
              <div className="rounded-[30px] bg-white px-6 py-14 text-center"><p className="text-lg font-bold">В этот день доставок нет</p><p className="mt-2 text-zinc-600">{nearest ? <>Ближайшая: <Link href={dayHref(nearest)} className="font-semibold text-zinc-950 underline underline-offset-4">{say(nearest, { weekday: "long", day: "numeric", month: "long" })}</Link></> : "Когда владелец назначит заказ, он появится здесь."}</p></div>
            )}
            <DeliveryList orders={list.map(activeView)} openId={openId} today={day === today} manager={st.phone?.replace(/[^\d+]/g, "") || null} />
            {finished.length > 0 && <section data-testid="finished"><DoneList fold orders={finished.map(doneView)} /></section>}
          </div>
        )}

        {tab === "history" && (
          <div className="mt-5 space-y-4">
            <div data-testid="my-money" className="grid grid-cols-2 gap-2 lg:grid-cols-4">{([["Вы заработали", history.filter((e) => e.kind === "EARN").reduce((x, e) => x + e.amount, 0)], ["Вы получили", history.filter((e) => e.kind !== "EARN").reduce((x, e) => x + e.amount, 0)], ["Вам должны", ledger.balance], ["Вы должны магазину", cash?.owed ?? 0]] as [string, number][]).map(([l, v], i) => <div key={l} className={clsx("flex flex-col justify-between rounded-3xl p-4", i === 2 && v > 0 ? "bg-emerald-600 text-white" : i === 3 && v > 0 ? "bg-red-600 text-white" : "bg-white")}><p className="text-sm leading-tight">{l}</p><p className="mt-1 whitespace-nowrap font-display text-xl font-extrabold sm:text-2xl">{somoni(v)}</p></div>)}</div>
            {cash?.owed > 0 && <section data-testid="my-cash" className="rounded-3xl bg-white p-5"><h2 className="text-lg font-bold">Передайте магазину</h2><p className="text-sm text-zinc-600">Ваши деньги за доставку уже вычтены</p>
              <ul className="mt-2 divide-y divide-zinc-100">{cash.open.map((o) => <li key={o.id} className="flex items-baseline justify-between gap-3 py-2.5"><span><b>Заказ №{o.number}</b><span className="block text-sm text-zinc-600">взяли {somoni(o.total)}, себе {somoni(o.fee)}</span></span><b className="whitespace-nowrap text-red-600">{somoni(o.owed)}</b></li>)}</ul></section>}
            <section><h2 className="pt-1 text-lg font-bold">Ваши доставки</h2>{done.length === 0 && <p className="mt-2 text-zinc-600">Пока пусто</p>}
              {[...new Set(done.slice(0, 100).map(doneDay))].map((k) => <div key={k}><h3 className="mb-1.5 mt-3.5 text-sm font-semibold text-zinc-500">{k === today ? "Сегодня" : say(k, { day: "numeric", month: "long" })}</h3><DoneList orders={done.slice(0, 100).filter((o) => doneDay(o) === k).map(doneView)} /></div>)}</section>
            {history.length > 0 && <section className="rounded-[30px] bg-white p-5"><h2 className="text-lg font-bold">Деньги по дням</h2>
              <ul className="mt-1 divide-y divide-zinc-100">{history.slice().reverse().slice(0, 100).map((e, i) => <li key={i} className="flex items-center justify-between gap-3 py-3"><span className="min-w-0"><b className="block">{e.kind === "EARN" ? `Заработали за доставку №${e.orderNumber}` : e.kind === "KEPT" ? `Взяли себе из денег заказа №${e.orderNumber}` : `Вам оплатили ${e.method === "CARD" ? "на карту" : "наличными"}`}</b><span className="text-sm text-zinc-600">{dt(new Date(e.at))}{e.note ? ` · ${e.note}` : ""}</span></span><span className="shrink-0 text-right"><b className={e.kind !== "EARN" ? "text-emerald-700" : ""}>{e.kind === "EARN" ? "+" : "−"}{somoni(e.amount)}</b><span className="block text-sm text-zinc-600">вам должны {somoni(e.balance)}</span></span></li>)}</ul></section>}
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
