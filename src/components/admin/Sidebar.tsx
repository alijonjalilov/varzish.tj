"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import clsx from "clsx";
import {
  LayoutDashboard, Package, PlusCircle, FolderTree, Tags, ClipboardList, Users, MessageSquare, Flame, Sparkles, TrendingUp, Percent,
  Home, Image as ImageIcon, Truck, Settings, ShieldCheck, ScrollText, Menu, X, LogOut, ExternalLink, ChevronDown, PanelLeftClose, KeyRound, Layers, Wallet, Palette, Smartphone, Activity, ListChecks,
} from "lucide-react";
import { logoutAction } from "@/app/admin/actions/auth";
import Logo from "@/components/Logo";
import { SiteLock, type SiteState } from "./SiteSwitch";

const ICONS = { LayoutDashboard, Package, PlusCircle, FolderTree, Tags, ClipboardList, Users, MessageSquare, Flame, Sparkles, TrendingUp, Percent, Home, ImageIcon, Truck, Settings, ShieldCheck, ScrollText, KeyRound, Layers, Wallet, Palette, Smartphone, Activity, ListChecks };
export type NavItem = { href: string; label: string; icon: keyof typeof ICONS; group: string; badge?: number };

export default function Sidebar({ items, user, site }: { /** for the owner: the lock in the corner */ site?: SiteState; items: NavItem[]; user: { name: string; email: string; isOwner: boolean; isCourier?: boolean } }) {
  const [open, setOpen] = useState(false); // collapsed by default, remembered per browser
  const [ready, setReady] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  useEffect(() => { try { setOpenGroups(JSON.parse(localStorage.getItem("vz_admin_groups") || "{}")); } catch { /* ignore */ } }, []);
  const toggleGroup = (g: string, v: boolean) => setOpenGroups((o) => { const n = { ...o, [g]: v }; try { localStorage.setItem("vz_admin_groups", JSON.stringify(n)); } catch { /* ignore */ } return n; });
  const pathname = usePathname();
  const sp = useSearchParams();
  useEffect(() => {
    try { setOpen(localStorage.getItem("vz_admin_nav") === "open"); } catch { /* private mode */ }
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem("vz_admin_nav", open ? "open" : "closed"); } catch { /* ignore */ }
    const apply = () => document.documentElement.style.setProperty("--admin-nav", open && window.innerWidth >= 1024 ? "16rem" : "0px");
    apply(); window.addEventListener("resize", apply); return () => window.removeEventListener("resize", apply);
  }, [open, ready]);
  const closeOnMobile = () => { if (window.innerWidth < 1024) setOpen(false); };
  const full = pathname + (sp.get("flag") ? `?flag=${sp.get("flag")}` : "");
  const isActive = (href: string) => href === "/admin/users" ? pathname.startsWith("/admin/users") || pathname.startsWith("/admin/couriers") : href === "/admin" ? pathname === "/admin" : href.includes("?") ? full === href : pathname.startsWith(href) && !sp.get("flag") && !(href === "/admin/products" && pathname === "/admin/products/new");
  const groups = [...new Set(items.map((i) => i.group))];
  const current = items.find((i) => isActive(i.href));
  return (
    <>
      {/* top bar — always visible; the menu button opens/closes the side panel */}
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-zinc-200 bg-white/90 px-3 backdrop-blur transition-[margin]" style={{ marginLeft: "var(--admin-nav, 0px)" }}>
        {!open && (
          <button onClick={() => setOpen(true)} className="flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold hover:bg-zinc-100" aria-label="Открыть меню" aria-expanded={false}>
            <Menu className="size-5" /><span className="hidden sm:inline">Меню</span>
          </button>
        )}
        {!open && <Link href="/admin" className="hidden sm:block"><Logo locale="ru" size={26} /></Link>}
        {current && <span className="truncate text-sm text-zinc-500">· {current.label}</span>}
        <span className="ml-auto flex items-center gap-1">
          {!user.isCourier && <Link href="/admin/products/new" className="hidden h-9 items-center gap-1.5 rounded-xl bg-brand px-3 text-sm font-semibold text-white hover:bg-brand-600 sm:flex"><PlusCircle className="size-4" />Товар</Link>}
          <Link href="/ru" target="_blank" className="grid size-9 place-items-center rounded-xl text-zinc-500 hover:bg-zinc-100" title="Открыть сайт"><ExternalLink className="size-4" /></Link>
          {site && <SiteLock {...site} />}
        </span>
      </header>

      {open && <div className="fixed inset-0 z-40 bg-black/30 lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={clsx("fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-zinc-200 bg-white transition-transform duration-300", open ? "translate-x-0" : "-translate-x-full")}>
        <div className="flex items-center justify-between px-5 py-4">
          <Link href="/admin" onClick={closeOnMobile}><Logo locale="ru" size={30} /></Link>
          <button onClick={() => setOpen(false)} data-tip="Свернуть меню" aria-label="Свернуть меню" className="grid size-9 place-items-center rounded-lg text-zinc-500 hover:bg-zinc-100"><PanelLeftClose className="size-5" /></button>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 pb-4">
          {groups.map((g) => {
            const list = items.filter((i) => i.group === g);
            const link = (i: NavItem, sub = false) => {
              const I = ICONS[i.icon];
              const on = isActive(i.href);
              return (
                <Link key={i.href} href={i.href} onClick={closeOnMobile}
                  className={clsx("flex origin-left items-center gap-2.5 rounded-lg transition duration-150", sub ? "px-2.5 py-1.5 text-[13px]" : "px-3 py-2 text-sm font-semibold",
                    on ? "bg-brand text-white" : sub ? "text-zinc-400 hover:scale-[1.04] hover:bg-zinc-100 hover:font-semibold hover:text-zinc-950 hover:shadow-sm" : "text-zinc-800 hover:bg-zinc-100")}>
                  <I className={sub ? "size-4" : "size-[18px]"} /> <span className="flex-1">{i.label}</span>
                  {i.badge ? <span className={clsx("rounded-full px-1.5 text-[11px] font-bold", on ? "bg-white/25" : "bg-brand text-white")}>{i.badge}</span> : null}
                </Link>
              );
            };
            if (list.length === 1 && list[0].group === "Обзор") return <div key={g} className="mb-2">{link(list[0])}</div>;
            return (
              <div key={g} className="group/nav mt-3">
                <p className="px-3 pb-1 text-sm font-semibold text-zinc-800">{g}</p>
                <div className="ml-4 space-y-0.5 border-l border-zinc-200 pl-2">{list.map((i) => link(i, true))}</div>
              </div>
            );
          })}
        </nav>
        <div className="border-t border-zinc-200 p-3">
          <div className="flex items-center gap-3 rounded-xl px-3 py-2">
            <span className="grid size-9 place-items-center rounded-full bg-zinc-900 text-sm font-bold text-white">{user.name.slice(0, 1).toUpperCase()}</span>
            <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{user.name}</span><span className="block truncate text-xs text-zinc-500">{user.isOwner ? "Владелец" : user.isCourier ? "Доставщик" : "Сотрудник"}</span></span>
          </div>
          <form action={logoutAction} className="mt-2" onSubmit={(e) => { if (!confirm("Вы точно хотите выйти из панели управления?")) e.preventDefault(); }}>
            <button className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-600 hover:text-white"><LogOut className="size-4" />Выйти</button>
          </form>
        </div>
      </aside>
    </>
  );
}
