import type { Metadata } from "next";
import "@fontsource-variable/montserrat";
import "@fontsource-variable/inter";
import "../globals.css";

export const metadata: Metadata = { title: "Вход для доставщиков", robots: { index: false, follow: false }, icons: { icon: "/brand/favicon.png" } };
export const dynamic = "force-dynamic";

export default function DeliveryRoot({ children }: { children: React.ReactNode }) {
  return <html lang="ru"><body className="bg-white text-zinc-900">{children}</body></html>;
}
