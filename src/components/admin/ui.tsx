import { twMerge } from "tailwind-merge";
import clsx from "clsx";
import Link from "next/link";

export function Card({ className, children, title, actions }: { className?: string; children: React.ReactNode; title?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <section className={clsx("rounded-2xl border border-zinc-200/70 bg-white p-5 shadow-[0_1px_2px_rgb(0_0_0/0.04)]", className)}>
      {(title || actions) && <div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-base font-semibold">{title}</h2>{actions}</div>}
      {children}
    </section>
  );
}
export function PageHead({ title, subtitle, actions, back }: { title: string; subtitle?: React.ReactNode; actions?: React.ReactNode; /** the back arrow in front of the title */ back?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3.5">{back}<div className="min-w-0"><h1 className="break-words font-display text-2xl font-extrabold tracking-tight md:text-3xl">{title}</h1>{subtitle && <p className="mt-1 text-sm text-zinc-500">{subtitle}</p>}</div></div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
const btn = { primary: "bg-brand text-white hover:bg-brand-600", dark: "bg-zinc-900 text-white hover:bg-zinc-800", ghost: "bg-white border border-zinc-200 hover:bg-zinc-50", danger: "bg-red-50 text-red-700 hover:bg-red-100 border border-red-100" };
export function Btn({ variant = "primary", className, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof btn }) {
  return <button {...p} className={twMerge(clsx("inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition disabled:opacity-50", btn[variant], className))} />;
}
export function BtnLink({ variant = "primary", className, ...p }: React.ComponentProps<typeof Link> & { variant?: keyof typeof btn }) {
  return <Link {...p} className={twMerge(clsx("inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition", btn[variant], className))} />;
}
export const inputCls = "h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15";
export function Field({ label, hint, children, className }: { label: React.ReactNode; hint?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return <label className={clsx("block", className)}><span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-zinc-500">{label}</span>{children}{hint && <span className="mt-1 block text-xs text-zinc-400">{hint}</span>}</label>;
}
export function Badge({ tone = "zinc", children }: { tone?: "zinc" | "green" | "amber" | "red" | "blue" | "brand"; children: React.ReactNode }) {
  const c = { zinc: "bg-zinc-100 text-zinc-700", green: "bg-emerald-50 text-emerald-700", amber: "bg-amber-50 text-amber-800", red: "bg-red-50 text-red-700", blue: "bg-sky-50 text-sky-700", brand: "bg-brand-50 text-brand-700" }[tone];
  return <span className={clsx("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold", c)}>{children}</span>;
}
/** How the money comes, to be seen at once: red — the courier (or the shop) takes cash, blue — a transfer. */
export const PayKind = ({ cod }: { cod: boolean }) => <b data-testid="pay-kind" className={cod ? "font-extrabold text-red-600" : "font-extrabold text-sky-700"}>{cod ? "Наличные" : "Перевод"}</b>;
export const ORDER_STATUS: Record<string, { label: string; tone: "zinc" | "green" | "amber" | "red" | "blue" | "brand" }> = {
  NEW: { label: "Новый", tone: "brand" }, CONFIRMED: { label: "Подтверждён", tone: "blue" }, /* no longer set, kept for old orders */ PREPARING: { label: "Подтверждён", tone: "blue" },
  SHIPPED: { label: "Доставляется", tone: "blue" }, DELIVERED: { label: "Доставлен", tone: "green" }, CANCELLED: { label: "Отменён", tone: "red" },
};
export const PRODUCT_STATUS: Record<string, { label: string; tone: "zinc" | "green" | "amber" | "red" }> = {
  PUBLISHED: { label: "Опубликован", tone: "green" }, DRAFT: { label: "Черновик", tone: "zinc" }, HIDDEN: { label: "Скрыт", tone: "amber" }, ARCHIVED: { label: "Архив", tone: "red" },
};
export const METHOD: Record<string, string> = { DUSHANBE: "Доставка до двери", REGIONS: "Доставка до такси", PICKUP: "Самовывоз" };
export function somoni(diram: number | null | undefined) {
  if (diram == null) return "—";
  return new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 }).format(diram / 100) + " смн";
}
export function dt(d: Date | string) {
  return new Date(d).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dushanbe" });
}

/** Switcher between the two "Сотрудники" pages: couriers and office workers. */
export function TeamTabs({ active, showWorkers }: { active: "couriers" | "workers"; showWorkers: boolean }) {
  const tab = (href: string, label: string, on: boolean) => <Link href={href} className={clsx("rounded-xl px-4 py-2 text-sm font-semibold transition", on ? "bg-zinc-900 text-white" : "bg-white text-zinc-600 ring-1 ring-zinc-200 hover:ring-zinc-400")}>{label}</Link>;
  return (
    <div className="mb-5 flex gap-2">
      {showWorkers && tab("/admin/users", "Работники", active === "workers")}
      {tab("/admin/couriers", "Доставщики", active === "couriers")}
    </div>
  );
}
