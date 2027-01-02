import { asc, desc, ilike, isNotNull, or, sql } from "drizzle-orm";
import { Search } from "lucide-react";
import Link from "next/link";
import { db, schema as s } from "@/db";
import { requirePage } from "@/lib/auth";
import { PageHead, somoni, dt, inputCls } from "@/components/admin/ui";
import { ResetRequest } from "@/components/admin/ResetRequest";
import { ClickRow } from "@/components/admin/ClickRow";
import { ActBtn } from "@/components/admin/editors";
import { eraseCustomerData } from "@/app/admin/actions/manage";

export const metadata = { title: "Покупатели" };
export default async function Customers({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const u = await requirePage("customers.view");
  const { q } = await searchParams;
  const like = q ? `%${q.slice(0, 60)}%` : null;
  const rows = await db.select({
    c: s.customers,
    orders: sql<number>`(select count(*)::int from ${s.orders} o where o.customer_id = ${s.customers.id})`,
    acc: sql<boolean>`exists (select 1 from ${s.accounts} a where a.phone = "customers"."phone")`,
    spent: sql<number>`(select coalesce(sum(o.subtotal + coalesce(o.delivery_fee,0)),0)::bigint from ${s.orders} o where o.customer_id = ${s.customers.id} and o.status <> 'CANCELLED')`,
    last: sql<string | null>`(select max(o.created_at) from ${s.orders} o where o.customer_id = ${s.customers.id})`,
  }).from(s.customers).where(like ? or(ilike(s.customers.name, like), ilike(s.customers.phone, like)) : undefined).orderBy(desc(s.customers.createdAt)).limit(500);
  const resets = await db.select({ id: s.accounts.id, name: s.accounts.name, phone: s.accounts.phone, at: s.accounts.resetAskedAt }).from(s.accounts).where(isNotNull(s.accounts.resetAskedAt)).orderBy(asc(s.accounts.resetAskedAt)).limit(50);
  return (
    <>
      <PageHead title="Покупатели" subtitle="Нажмите на покупателя, чтобы увидеть его заказы и оплаты." />
      {resets.length > 0 && (
        <section className="mb-5 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4">
          <h2 className="font-display text-lg font-bold">Забыли пароль: {resets.length}</h2>
          <p className="mb-1 max-w-2xl text-sm text-zinc-700">Позвоните <b>сами</b> на номер из заявки и назовите код. Так вы точно говорите с владельцем номера. Если звонят вам и просят код, не называйте его: это может быть чужой человек.</p>
          {resets.map((r) => <ResetRequest key={r.id} id={r.id} name={r.name} phone={r.phone} asked={dt(r.at!)} />)}
        </section>
      )}
      <form className="mb-4 flex max-w-md gap-2"><label className="relative flex-1"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" /><input name="q" defaultValue={q} placeholder="Имя или телефон" className={inputCls + " pl-9"} /></label><button className="rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white">Найти</button></form>
      <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-zinc-50 text-left text-xs uppercase tracking-wide text-zinc-500"><tr><th className="px-4 py-3">Покупатель</th><th>Город</th><th>Заказов</th><th>Сумма покупок</th><th>Последний заказ</th><th>Первый визит</th><th /></tr></thead>
          <tbody>
            {rows.map(({ c, acc, orders, spent, last }) => (
              <ClickRow key={c.id} href={`/admin/customers/${c.id}`} className="border-t border-zinc-100">
                <td className="px-4 py-3"><Link href={`/admin/customers/${c.id}`} className="font-bold hover:text-brand">{c.name}</Link>{acc && <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">есть аккаунт</span>}<div className="text-xs text-zinc-500">{c.phone}</div></td>
                <td>{c.city}</td><td>{orders}</td><td className="font-semibold">{somoni(Number(spent))}</td><td className="text-xs">{last ? dt(last) : "—"}</td><td className="text-xs">{dt(c.createdAt)}</td>
                <td className="pr-4 text-right">{u.isOwner && <ActBtn fn={eraseCustomerData.bind(null, c.id)} variant="ghost" confirmText={`Удалить личные данные покупателя ${c.name} (${c.phone})? Имя, телефон и адрес будут стёрты из всех его заказов. Суммы заказов останутся для учёта. Отменить нельзя.`}>Удалить данные</ActBtn>}</td>
              </ClickRow>
            ))}
            {rows.length === 0 && <tr><td colSpan={7} className="py-16 text-center text-zinc-400">Покупателей пока нет</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
