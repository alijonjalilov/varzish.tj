import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, ClipboardList, Heart, UserRound } from "lucide-react";
import { getDict, isLocale } from "@/lib/i18n";

type P = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  return isLocale(locale) ? { title: getDict(locale).nav.account, robots: { index: false } } : {};
}
/** Customer accounts aren't built yet: the page says so and leads to what already works. */
export default async function AccountPage({ params }: P) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDict(locale).nav;
  return (
    <div data-plain className="mx-auto max-w-2xl px-4 pb-24 pt-3 md:px-6 lg:pb-10">
      <h1 className="mb-4 font-display text-2xl font-extrabold lg:text-3xl">{t.account}</h1>
      <div className="flex items-center gap-4 rounded-[24px] bg-white p-5 shadow-soft">
        <span className="grid size-14 shrink-0 place-items-center rounded-full bg-sand text-muted"><UserRound className="size-6" /></span>
        <p className="text-[15px] leading-snug">{t.accountSoon}</p>
      </div>
      <ul className="mt-3 divide-y divide-line rounded-[24px] bg-white px-5 shadow-soft">
        {[{ href: "orders", I: ClipboardList, l: t.myOrders }, { href: "favorites", I: Heart, l: t.favorites }].map((x) => (
          <li key={x.href}><Link href={`/${locale}/${x.href}`} className="flex h-14 items-center gap-3 font-semibold"><x.I className="size-5 text-muted" /><span className="flex-1">{x.l}</span><ChevronRight className="size-5 text-muted" /></Link></li>
        ))}
      </ul>
    </div>
  );
}
