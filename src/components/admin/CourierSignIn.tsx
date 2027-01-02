import { redirect } from "next/navigation";
import { getAdmin } from "@/lib/auth";
import Logo from "@/components/Logo";
import LoginForm from "@/app/admin/login/LoginForm";

/** One sign-in for everybody who has a login. By the owner's wish it speaks only of deliveries and says nothing about managing the shop. */
export async function CourierSignIn() {
  if (await getAdmin()) redirect("/admin");
  return (
    <div className="grid min-h-dvh bg-white lg:grid-cols-[1.1fr_1fr]">
      <div aria-hidden className="relative hidden overflow-hidden bg-[#E9E7E1] lg:block">
        {/* a town map with a route */}
        <svg viewBox="0 0 800 900" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full">
          <g fill="#DDE6D9"><rect x="60" y="90" width="190" height="150" rx="26" /><rect x="560" y="520" width="210" height="190" rx="26" /></g>
          <g fill="#F4F2EE"><rect x="300" y="60" width="180" height="120" rx="18" /><rect x="540" y="110" width="200" height="130" rx="18" /><rect x="60" y="330" width="170" height="160" rx="18" /><rect x="320" y="330" width="170" height="140" rx="18" /><rect x="580" y="330" width="170" height="120" rx="18" /><rect x="70" y="600" width="180" height="200" rx="18" /><rect x="330" y="580" width="160" height="150" rx="18" /><rect x="340" y="800" width="180" height="120" rx="18" /></g>
          <g stroke="#fff" strokeWidth="26" fill="none" strokeLinecap="round"><path d="M-20 285H820M-20 540H820M275-20V920M520-20V920M-20 765H820" /></g>
          <path d="M275 765V540H520V285H650" fill="none" stroke="#D42700" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="2 24" className="route-run" />
          <circle cx="275" cy="765" r="20" fill="#111" /><circle cx="275" cy="765" r="7" fill="#fff" />
          <path d="M650 285c-34-42-52-66-52-92a52 52 0 1 1 104 0c0 26-18 50-52 92z" fill="#D42700" /><circle cx="650" cy="193" r="19" fill="#fff" />
        </svg>
      </div>
      <div className="flex flex-col p-6">
        <div className="grid flex-1 place-items-center">
          <div className="w-full max-w-sm py-10">
            <Logo locale="ru" size={34} />
            <h1 className="mt-10 font-display text-[28px] font-extrabold leading-tight">Вход для доставщиков</h1>
            <p className="mt-2 leading-snug text-zinc-500">Ваши доставки на сегодня, адреса и маршруты.</p>
            <LoginForm />
          </div>
        </div>
        <p className="text-center text-xs text-zinc-400">© {new Date().getFullYear()} VARZISH.TJ. Все права защищены.</p>
      </div>
    </div>
  );
}
