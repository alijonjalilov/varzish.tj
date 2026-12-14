import { asc, eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { requirePage } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { PageHead } from "@/components/admin/ui";
import { UsersManager } from "@/components/admin/editors";

export const metadata = { title: "Администраторы и права" };
export default async function Users() {
  const me = await requirePage("owner");
  const rows = await db.query.users.findMany({ orderBy: [asc(s.users.id)], with: { role: true, permissions: { with: { permission: true } } } });
  void eq;
  return (<><PageHead title="Администраторы и права" subtitle="Вход — по логину и паролю (пароль от 5 символов). Права сотрудников включаются галочками и действуют сразу. Логин, имя и пароль любого аккаунта (и своего) можно изменить кнопкой «Изменить». Входы для доставщиков создаются в разделе «Доставщики»." />
    <UsersManager meId={me.id} permissions={PERMISSIONS} users={rows.map((u) => ({ id: u.id, login: u.login, name: u.name, isOwner: u.role.key === "OWNER", isCourier: u.role.key === "COURIER", isActive: u.isActive, lastLoginAt: u.lastLoginAt?.toISOString() ?? null, perms: u.permissions.map((p) => p.permission.key) }))} /></>);
}
