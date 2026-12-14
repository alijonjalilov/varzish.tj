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
        <Suspense><Sidebar items={[{ href: "/admin/courier", label: "Мои доставки", icon: "Truck", group: "Доставка" }]} user={{ name: u.name, email: u.login, isOwner: false, isCourier: true }} /></Suspense>
        <main className="px-4 py-6 transition-[margin] lg:px-8 lg:py-8" style={{ marginLeft: "var(--admin-nav, 0px)" }}><div className="mx-auto max-w-[1280px]">{children}</div></main>
      </div>
    );
  }
  const [[{ newOrders }], [{ pending }]] = await Promise.all([
    db.select({ newOrders: sql<number>`count(*)::int` }).from(s.orders).where(eq(s.orders.status, "NEW")),
    db.select({ pending: sql<number>`count(*)::int` }).from(s.reviews).where(eq(s.reviews.status, "PENDING")),
  ]);
  const all: (NavItem & { perm?: Parameters<typeof can>[1] })[] = [
    { href: "/admin", label: "Dashboard", icon: "LayoutDashboard", group: "Обзор" },
    { href: "/admin/orders", label: "Заказы", icon: "ClipboardList", group: "Продажи", perm: "orders.manage", badge: newOrders },
    { href: "/admin/couriers", label: "Доставщики", icon: "Truck", group: "Продажи", perm: "orders.manage" },
    { href: "/admin/finance", label: "Финансы", icon: "Wallet", group: "Продажи", perm: "finance.view" },
    { href: "/admin/customers", label: "Покупатели", icon: "Users", group: "Продажи", perm: "customers.view" },
    { href: "/admin/reviews", label: "Отзывы", icon: "MessageSquare", group: "Продажи", perm: "reviews.manage", badge: pending },
    { href: "/admin/products", label: "Товары", icon: "Package", group: "Каталог", perm: "products.view" },
    { href: "/admin/products/new", label: "Добавить товар", icon: "PlusCircle", group: "Каталог", perm: "products.create" },
    { href: "/admin/categories", label: "Категории", icon: "FolderTree", group: "Каталог", perm: "categories.manage" },
    { href: "/admin/brands", label: "Бренды", icon: "Tags", group: "Каталог", perm: "categories.manage" },
    { href: "/admin/products?flag=variants", label: "Варианты товаров", icon: "Layers", group: "Каталог", perm: "products.view" },
    { href: "/admin/products?flag=nophoto", label: "Фото и видео", icon: "ImageIcon", group: "Каталог", perm: "products.media" },
    { href: "/admin/products?flag=bestseller", label: "Хиты продаж", icon: "Flame", group: "Подборки", perm: "products.view" },
    { href: "/admin/products?flag=new", label: "Новинки", icon: "Sparkles", group: "Подборки", perm: "products.view" },
    { href: "/admin/products?flag=popular", label: "Популярные", icon: "TrendingUp", group: "Подборки", perm: "products.view" },
    { href: "/admin/products?flag=discount", label: "Скидки", icon: "Percent", group: "Подборки", perm: "products.view" },
    { href: "/admin/homepage", label: "Главная страница", icon: "Home", group: "Сайт", perm: "homepage.manage" },
    { href: "/admin/banners", label: "Рекламные баннеры", icon: "ImageIcon", group: "Сайт", perm: "homepage.manage" },
    { href: "/admin/delivery", label: "Доставка и оплата", icon: "Truck", group: "Сайт", perm: "delivery.manage" },
    { href: "/admin/settings", label: "Настройки магазина", icon: "Settings", group: "Сайт", perm: "owner" },
    { href: "/admin/users", label: "Администраторы и права", icon: "ShieldCheck", group: "Команда", perm: "owner" },
    { href: "/admin/audit", label: "Журнал действий", icon: "ScrollText", group: "Команда", perm: "owner" },
  ];
  const items = all.filter((i) => !i.perm || can(u, i.perm)).map(({ perm: _p, ...i }) => i);
  return (
    <div className="min-h-screen">
      <Suspense><Sidebar items={items} user={{ name: u.name, email: u.login, isOwner: u.isOwner }} /></Suspense>
      <main className="px-4 py-6 transition-[margin] lg:px-8 lg:py-8" style={{ marginLeft: "var(--admin-nav, 0px)" }}><div className="mx-auto max-w-[1280px]">{children}</div></main>
    </div>
  );
}
