import { Eye } from "lucide-react";

/** Staff looking at the shop as a customer (cookie vz_guest, src/app/admin/guest): what it is and the way back. */
export function GuestBar({ closed }: { closed?: boolean }) {
  return (
    <div data-testid="guest-bar" className="fixed inset-x-3 bottom-20 z-[80] lg:bottom-5 mx-auto flex max-w-md items-center gap-3 rounded-full bg-ink py-1.5 pl-4 pr-1.5 text-sm text-white shadow-lift">
      <Eye className="size-4 shrink-0" /><span className="min-w-0 flex-1 truncate">{closed ? "Так видят покупатели: сайт закрыт" : "Так видят покупатели"}</span>
      <a href="/admin/guest?off=1" className="flex h-9 shrink-0 items-center rounded-full bg-white px-4 font-semibold text-ink">Вернуться</a>
    </div>
  );
}
