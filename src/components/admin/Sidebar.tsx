"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import clsx from "clsx";
import {
  LayoutDashboard, Package, PlusCircle, FolderTree, Tags, ClipboardList, Users, MessageSquare, Flame, Sparkles, TrendingUp, Percent,
  Home, Image as ImageIcon, Truck, Settings, ShieldCheck, ScrollText, Menu, X, LogOut, ExternalLink, KeyRound, Layers,
} from "lucide-react";
import { logoutAction } from "@/app/admin/actions/auth";

const ICONS = { LayoutDashboard, Package, PlusCircle, FolderTree, Tags, ClipboardList, Users, MessageSquare, Flame, Sparkles, TrendingUp, Percent, Home, ImageIcon, Truck, Settings, ShieldCheck, ScrollText, KeyRound, Layers };
export type NavItem = { href: string; label: string; icon: keyof typeof ICONS; group: string; badge?: number };

export default function Sidebar({ items, user }: { items: NavItem[]; user: { name: string; email: string; isOwner: boolean } }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const sp = useSearchParams();
  const full = pathname + (sp.get("flag") ? `?flag=${sp.get("flag")}` : "");
  const isActive = (href: string) => href === "/admin" ? pathname === "/admin" : href.includes("?") ? full === href : pathname.startsWith(href) && !sp.get("flag") && !(href === "/admin/products" && pathname === "/admin/products/new");
  const groups = [...new Set(items.map((i) => i.group))];
  const nav = (
    <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4">
      {groups.map((g) => (
        <div key={g}>
          <p className="mb-1 px-3 text-[11px] font-bold uppercase tracking-widest text-zinc-400">{g}</p>
          {items.filter((i) => i.group === g).map((i) => {
            const I = ICONS[i.icon];
            return (
              <Link key={i.href} href={i.href} onClick={() => setOpen(false)} className={clsx("flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition", isActive(i.href) ? "bg-brand text-white shadow-sm" : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900")}>
                <I className="size-[18px]" /> <span className="flex-1">{i.label}</span>
                {i.badge ? <span className={clsx("rounded-full px-1.5 text-[11px] font-bold", isActive(i.href) ? "bg-white/25" : "bg-brand text-white")}>{i.badge}</span> : null}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
  const shell = (
    <>
      <div className="flex items-center justify-between px-6 py-5">
        <Link href="/admin"><Image src="/brand/logo.png" alt="Varzish" width={900} height={262} className="h-7 w-auto" /></Link>
        <span className="rounded-md bg-zinc-900 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">Admin</span>
      </div>
      {nav}
      <div className="border-t border-zinc-200 p-3">
        <div className="flex items-center gap-3 rounded-xl px-3 py-2">
          <span className="grid size-9 place-items-center rounded-full bg-zinc-900 text-sm font-bold text-white">{user.name.slice(0, 1).toUpperCase()}</span>
          <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{user.name}</span><span className="block truncate text-xs text-zinc-500">{user.isOwner ? "Владелец" : "Сотрудник"}</span></span>
        </div>
        <div className="mt-1 grid grid-cols-3 gap-1">
          <Link href="/ru" target="_blank" className="grid place-items-center rounded-lg py-2 text-zinc-500 hover:bg-zinc-100" title="Открыть сайт"><ExternalLink className="size-4" /></Link>
          <Link href="/admin/account" className="grid place-items-center rounded-lg py-2 text-zinc-500 hover:bg-zinc-100" title="Сменить пароль"><KeyRound className="size-4" /></Link>
          <form action={logoutAction}><button className="grid w-full place-items-center rounded-lg py-2 text-zinc-500 hover:bg-red-50 hover:text-red-600" title="Выйти"><LogOut className="size-4" /></button></form>
        </div>
      </div>
    </>
  );
  return (
    <>
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-zinc-200 bg-white lg:flex">{shell}</aside>
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-zinc-200 bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
        <button onClick={() => setOpen(true)} className="grid size-10 place-items-center rounded-xl hover:bg-zinc-100"><Menu className="size-5" /></button>
        <Image src="/brand/logo.png" alt="Varzish" width={900} height={262} className="h-6 w-auto" />
        <span className="size-10" />
      </header>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col bg-white">
            <button onClick={() => setOpen(false)} className="absolute right-3 top-4 grid size-9 place-items-center rounded-lg hover:bg-zinc-100"><X className="size-5" /></button>
            {shell}
          </aside>
        </div>
      )}
    </>
  );
}
