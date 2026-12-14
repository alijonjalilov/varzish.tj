import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { requirePage } from "@/lib/auth";
import { PageHead, Badge, dt } from "@/components/admin/ui";
import { ReviewActions } from "@/components/admin/editors";
import { Stars } from "@/components/store/Sections";

export const metadata = { title: "Отзывы" };
const ST = { PENDING: ["На модерации", "amber"], PUBLISHED: ["Опубликован", "green"], HIDDEN: ["Скрыт", "zinc"] } as const;
export default async function Reviews({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requirePage("reviews.manage");
  const { status = "PENDING" } = await searchParams;
  const st = (status in ST ? status : "PENDING") as keyof typeof ST;
  const rows = await db.select({ r: s.reviews, pname: s.productTranslations.name, slug: s.products.slug }).from(s.reviews)
    .leftJoin(s.products, eq(s.products.id, s.reviews.productId))
    .leftJoin(s.productTranslations, and(eq(s.productTranslations.productId, s.reviews.productId), eq(s.productTranslations.locale, "ru")))
    .where(eq(s.reviews.status, st)).orderBy(desc(s.reviews.createdAt)).limit(200);
  return (
    <>
      <PageHead title="Отзывы" subtitle="Отзывы не публикуются автоматически — только после проверки." />
      <div className="mb-4 flex gap-2">{(Object.keys(ST) as (keyof typeof ST)[]).map((k) => <Link key={k} href={`/admin/reviews?status=${k}`} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${st === k ? "bg-zinc-900 text-white" : "bg-white ring-1 ring-zinc-200"}`}>{ST[k][0]}</Link>)}</div>
      <div className="space-y-3">
        {rows.map(({ r, pname, slug }) => (
          <article key={r.id} className="rounded-2xl border border-zinc-200 bg-white p-5">
            <div className="flex flex-wrap items-center gap-3"><b>{r.name}</b><Stars value={r.rating} /><Badge tone={ST[r.status][1]}>{ST[r.status][0]}</Badge>{r.showOnHome && <Badge tone="brand">на главной</Badge>}{r.orderId && <Badge tone="green">покупка подтверждена</Badge>}<span className="ml-auto text-xs text-zinc-400">{dt(r.createdAt)}</span></div>
            {pname && <p className="mt-1 text-sm text-zinc-500">Товар: <a href={`/ru/p/${slug}`} target="_blank" className="font-medium text-zinc-800 hover:text-brand">{pname}</a></p>}
            <p className="mt-3 whitespace-pre-line">{r.text}</p>
            {r.reply && <p className="mt-3 rounded-xl bg-zinc-50 p-3 text-sm"><b>Ответ магазина:</b> {r.reply}</p>}
            <div className="mt-4"><ReviewActions id={r.id} status={r.status} reply={r.reply} showOnHome={r.showOnHome} /></div>
          </article>
        ))}
        {rows.length === 0 && <p className="rounded-2xl border border-zinc-200 bg-white p-12 text-center text-zinc-400">Здесь пусто</p>}
      </div>
    </>
  );
}
