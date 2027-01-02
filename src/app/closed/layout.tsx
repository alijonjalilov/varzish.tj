import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import "@fontsource-variable/montserrat";
import "@fontsource-variable/inter";
import "../globals.css";

export const metadata: Metadata = { title: "VARZISH.TJ", icons: { icon: "/brand/favicon.png" }, robots: { index: false } };
export const viewport: Viewport = { themeColor: "#F4F1EC", width: "device-width", initialScale: 1 };
export default async function ClosedLayout({ children }: { children: React.ReactNode }) {
  return <html lang={(await headers()).get("x-vz-locale") ?? "ru"} data-theme="shop"><body>{children}</body></html>;
}
