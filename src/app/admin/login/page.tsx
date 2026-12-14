import Image from "next/image";
import { redirect } from "next/navigation";
import { getAdmin } from "@/lib/auth";
import LoginForm from "./LoginForm";
import Logo from "@/components/Logo";

export const metadata = { title: "Вход" };
export default async function LoginPage() {
  if (await getAdmin()) redirect("/admin");
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="stage stage-noise relative hidden overflow-hidden lg:block" style={{ ["--g-from" as string]: "#FF5A1F", ["--g-to" as string]: "#8F1D00" }}>
        <Image src="/brand/mark-white.png" alt="" width={400} height={485} className="absolute -bottom-20 -right-16 w-[520px] opacity-15" />
        <div className="relative flex h-full flex-col justify-between p-12 text-white">
          <Logo locale="ru" white size={44} className="self-start brightness-0 invert" />
          <div><h1 className="font-display text-5xl font-extrabold leading-tight">Панель управления<br />магазином</h1><p className="mt-4 max-w-md text-white/80">Товары, заказы, главная страница и команда — в одном месте.</p></div>
        </div>
      </div>
      <div className="grid place-items-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-10"><Logo locale="ru" size={38} /></div>
          <h2 className="font-display text-2xl font-extrabold">Вход в админ-панель</h2>
          <p className="mt-1 text-sm text-zinc-500">Только для сотрудников Varzish TJ.</p>
          <LoginForm />
        </div>
      </div>
    </div>
  );
}
