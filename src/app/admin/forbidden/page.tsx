import Link from "next/link";
import { ShieldAlert } from "lucide-react";
export default function Forbidden() {
  return (
    <div className="grid min-h-screen place-items-center p-6 text-center">
      <div><ShieldAlert className="mx-auto size-14 text-brand" /><h1 className="mt-4 font-display text-2xl font-extrabold">Нет доступа</h1>
        <p className="mt-2 text-zinc-500">У вашей учётной записи нет прав на этот раздел. Обратитесь к владельцу.</p>
        <Link href="/admin" className="mt-6 inline-block rounded-xl bg-zinc-900 px-5 py-3 text-sm font-semibold text-white">На главную панели</Link></div>
    </div>
  );
}
