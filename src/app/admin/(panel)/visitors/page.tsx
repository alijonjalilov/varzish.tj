import { gte, sql } from "drizzle-orm";
import clsx from "clsx";
import { db, schema as s } from "@/db";
import { requirePage } from "@/lib/auth";
import { AutoRefresh } from "@/components/admin/AutoRefresh";
import { PageHead } from "@/components/admin/ui";

export const metadata = { title: "Посетители" };
const V = s.visits;
const SRC: Record<string, string> = { instagram: "Instagram", telegram: "Telegram", google: "Google", yandex: "Яндекс", facebook: "Facebook", tiktok: "TikTok", other: "Другие сайты", direct: "Сами набрали адрес или ссылка без источника" };
const dayOf = (back: number) => new Date(Date.now() - back * 864e5).toLocaleDateString("sv-SE", { timeZone: "Asia/Dushanbe" });
const box = "rounded-[22px] bg-white p-5";

export default async function Visitors() {
  await requirePage("stats.view");
  const from = dayOf(29), n = (w = sql`true`) => sql<number>`(count(*) filter (where ${w}))::int`;
  const [[sum], byDay, bySrc] = await Promise.all([
    db.select({ now: n(sql`${V.lastAt} > now() - interval '5 minutes'`), today: n(sql`${V.day} = ${dayOf(0)}`), all: n(), mobile: n(sql`${V.mobile}`), s1: n(sql`${V.stage} >= 1`), s2: n(sql`${V.stage} >= 2`), s3: n(sql`${V.stage} >= 3`), s4: n(sql`${V.stage} >= 4`) }).from(V).where(gte(V.day, from)),
    db.select({ day: V.day, n: n() }).from(V).where(gte(V.day, dayOf(13))).groupBy(V.day),
    db.select({ source: V.source, n: n() }).from(V).where(gte(V.day, from)).groupBy(V.source).orderBy(sql`2 desc`),
  ]);
  const days = Array.from({ length: 14 }, (_, i) => { const day = dayOf(13 - i); return { day, n: byDay.find((d) => d.day === day)?.n ?? 0 }; });
  const top = Math.max(1, ...days.map((d) => d.n)), part = (x: number) => (sum.all ? Math.round((x / sum.all) * 100) : 0);
  const bar = (label: string, x: number) => <div key={label}><div className="flex justify-between gap-3 text-[15px]"><span>{label}</span><b className="shrink-0 tabular-nums">{x} <span className="font-normal text-zinc-500">· {part(x)}%</span></b></div><div className="mt-1.5 h-2.5 rounded-full bg-zinc-100"><div className="h-full rounded-full bg-brand" style={{ width: `${part(x)}%` }} /></div></div>;
  return (
    <>
      <PageHead title="Посетители" subtitle="Считаются только те, кто нажал «Разрешить» в плашке про cookie, поэтому настоящих посетителей больше. Вы и сотрудники не считаетесь." actions={<AutoRefresh seconds={30} />} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[["Сейчас на сайте", sum.now], ["Сегодня", sum.today], ["За 30 дней", sum.all], ["С телефона", `${part(sum.mobile)}%`]].map(([k, v]) => <div key={k} className={box}><p className="text-sm text-zinc-500">{k}</p><p className="mt-1 font-display text-3xl font-extrabold">{v}</p></div>)}
      </div>
      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <section className={clsx(box, "lg:col-span-2")}>
          <h2 className="font-semibold">По дням, две недели</h2>
          <div className="mt-4 flex h-48 items-end gap-1.5 sm:gap-3">{days.map((d, i) => <div key={d.day} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5"><span className="text-xs font-semibold tabular-nums">{d.n || ""}</span><div className={clsx("w-full max-w-14 rounded-t-lg", i === 13 ? "bg-brand" : "bg-brand/30")} style={{ height: `${Math.max(2, (d.n / top) * 72)}%` }} /><span className={clsx("text-xs text-zinc-500", i % 2 === 0 && "max-sm:invisible")}>{d.day.slice(8)}.{d.day.slice(5, 7)}</span></div>)}</div>
        </section>
        <section className={clsx(box, "space-y-4")}><h2 className="font-semibold">Где люди останавливаются, 30 дней</h2>{bar("Зашли на сайт", sum.all)}{bar("Открыли товар", sum.s1)}{bar("Положили в корзину", sum.s2)}{bar("Начали оформлять", sum.s3)}{bar("Заказали", sum.s4)}</section>
        <section className={clsx(box, "space-y-4")}><h2 className="font-semibold">Откуда пришли, 30 дней</h2>{bySrc.length ? bySrc.map((x) => bar(SRC[x.source] ?? x.source, x.n)) : <p className="text-sm text-zinc-500">Пока никого. Числа появятся, когда зайдут первые покупатели.</p>}</section>
      </div>
    </>
  );
}
