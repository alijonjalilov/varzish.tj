import { sceneKey } from "@/lib/closed-scenes";
import { instagramLink } from "@/lib/links";
import { getSettings } from "@/lib/queries";
import { UnsavedGuard } from "@/components/admin/unsaved";
import { Suspense } from "react";
import { eq, sql } from "drizzle-orm";
import Sidebar, { type NavItem } from "@/components/admin/Sidebar";
import { requirePage, can } from "@/lib/auth";
import { db, schema as s } from "@/db";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const u = await requirePage(undefined, { courier: true });
  if (u.role === "COURIER") {
    return (
      <div className="min-h-screen">
        {children}
      </div>
    );
  }
  const [[{ newOrders }], [{ pending }], [{ resets }]] = await Promise.all([
    db.select({ newOrders: sql<number>`count(*)::int` }).from(s.orders).where(sql`${s.orders.seenAt} is null`),
    db.select({ pending: sql<number>`count(*)::int` }).from(s.reviews).where(eq(s.reviews.status, "PENDING")),
    db.select({ resets: sql<number>`count(*)::int` }).from(s.accounts).where(sql`${s.accounts.resetAskedAt} is not null`),
  ]);
  const all: (NavItem & { perm?: Parameters<typeof can>[1] })[] = [
    { href: "/admin", label: "Dashboard", icon: "LayoutDashboard", group: "Обзор" },
    { href: "/admin/visitors", label: "Посетители", icon: "Activity", group: "Обзор", perm: "stats.view" },
    { href: "/admin/check", label: "Проверка сайта", icon: "ListChecks", group: "Обзор", perm: "owner" },
    { href: "/admin/orders", label: "Заказы", icon: "ClipboardList", group: "Продажи", perm: "orders.manage", badge: newOrders },
    { href: "/admin/customers", label: "Покупатели", icon: "Users", group: "Продажи", perm: "customers.view", badge: resets },
    { href: "/admin/reviews", label: "Отзывы", icon: "MessageSquare", group: "Продажи", perm: "reviews.manage", badge: pending },
    { href: "/admin/finance", label: "Финансы", icon: "Wallet", group: "Продажи", perm: "finance.view" },
    { href: "/admin/products", label: "Товары", icon: "Package", group: "Каталог", perm: "products.view" },
    { href: "/admin/products/new", label: "Добавить товар", icon: "PlusCircle", group: "Каталог", perm: "products.create" },
    { href: "/admin/categories", label: "Категории", icon: "FolderTree", group: "Каталог", perm: "categories.manage" },
    { href: "/admin/brands", label: "Бренды", icon: "Tags", group: "Каталог", perm: "categories.manage" },
    { href: "/admin/products?flag=bestseller", label: "Хиты продаж", icon: "Flame", group: "Подборки", perm: "products.view" },
    { href: "/admin/products?flag=new", label: "Новинки", icon: "Sparkles", group: "Подборки", perm: "products.view" },
    { href: "/admin/products?flag=discount", label: "Скидки", icon: "Percent", group: "Подборки", perm: "products.view" },
    { href: "/admin/design", label: "Дизайн сайта", icon: "Palette", group: "Сайт", perm: "owner" },
    { href: "/phone", label: "Телефон и компьютер", icon: "Smartphone", group: "Сайт", perm: "owner" },
    { href: "/admin/homepage", label: "Главная страница", icon: "Home", group: "Сайт", perm: "homepage.manage" },
    { href: "/admin/banners", label: "Рекламные баннеры", icon: "ImageIcon", group: "Сайт", perm: "homepage.manage" },
    { href: "/admin/delivery", label: "Доставка и оплата", icon: "Truck", group: "Сайт", perm: "delivery.manage" },
    { href: "/admin/settings", label: "Настройки магазина", icon: "Settings", group: "Сайт", perm: "owner" },
    // owner: one entry with two tabs (workers / couriers); staff with orders access: couriers only
    ...(u.isOwner ? [] : [{ href: "/admin/couriers", label: "Доставщики", icon: "Truck" as const, group: "Сотрудники", perm: "orders.manage" as const }]),
    { href: "/admin/users", label: "Работники и права", icon: "ShieldCheck", group: "Сотрудники", perm: "owner" },
    { href: "/admin/audit", label: "Журнал действий", icon: "ScrollText", group: "Сотрудники", perm: "owner" },
  ];
  const items = all.filter((i) => !i.perm || can(u, i.perm)).map(({ perm: _p, ...i }) => i);
  const st = u.isOwner ? await getSettings() : null;
  return (
    <div className="min-h-screen">
      <UnsavedGuard />
      <Suspense><Sidebar items={items} user={{ name: u.name, email: u.login, isOwner: u.isOwner }} site={st ? { closed: st.closed, msg: st.closedMsg, scene: sceneKey(st.closedScene), insta: instagramLink(st.socials) } : undefined} /></Suspense>
      <main className="px-4 py-6 transition-[margin] lg:px-8 lg:py-8" style={{ marginLeft: "var(--admin-nav, 0px)" }}><div className="mx-auto max-w-[1280px]">{children}</div></main>
    </div>
  );
}
