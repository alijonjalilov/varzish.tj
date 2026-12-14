import type { Metadata } from "next";
import "@fontsource-variable/montserrat";
import "@fontsource-variable/inter";
import "../globals.css";

export const metadata: Metadata = {
  title: { default: "Varzish TJ — Админ-панель", template: "%s · Varzish Admin" },
  robots: { index: false, follow: false },
  icons: { icon: "/brand/favicon.png" },
};
export const dynamic = "force-dynamic";

export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body className="bg-zinc-50 text-zinc-900">{children}</body>
    </html>
  );
}
