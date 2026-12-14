import { desc, eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { requirePage } from "@/lib/auth";
import { PageHead, dt } from "@/components/admin/ui";

export const metadata = { title: "Журнал действий" };
export default async function Audit() {
  await requirePage("owner");
  const rows = await db.select({ a: s.auditLogs, name: s.users.name }).from(s.auditLogs).leftJoin(s.users, eq(s.users.id, s.auditLogs.userId)).orderBy(desc(s.auditLogs.createdAt)).limit(300);
  return (
    <>
      <PageHead title="Журнал действий" subtitle="Последние 300 действий администраторов." />
      <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="bg-zinc-50 text-left text-xs uppercase tracking-wide text-zinc-500"><tr><th className="px-4 py-3">Когда</th><th>Кто</th><th>Действие</th><th>Объект</th><th>Детали</th><th>IP</th></tr></thead>
          <tbody>{rows.map(({ a, name }) => (
            <tr key={a.id} className="border-t border-zinc-100 align-top"><td className="whitespace-nowrap px-4 py-2 text-xs">{dt(a.createdAt)}</td><td>{name ?? "—"}</td><td className="font-mono text-xs">{a.action}</td><td className="text-xs">{a.entity} {a.entityId}</td>
              <td className="max-w-xs truncate font-mono text-[11px] text-zinc-500">{a.data ? JSON.stringify(a.data) : ""}</td><td className="text-xs text-zinc-400">{a.ip}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </>
  );
}
