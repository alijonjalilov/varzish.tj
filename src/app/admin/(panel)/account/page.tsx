import { requirePage } from "@/lib/auth";
import { PageHead } from "@/components/admin/ui";
import PasswordForm from "./PasswordForm";

export const metadata = { title: "Мой аккаунт" };
export default async function Account() {
  const u = await requirePage(undefined, { courier: true });
  return (<><PageHead title="Мой аккаунт" subtitle={`${u.name} · ${u.login}`} /><PasswordForm /></>);
}
