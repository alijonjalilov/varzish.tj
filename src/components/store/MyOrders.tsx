"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronRight, ClipboardList } from "lucide-react";
import clsx from "clsx";
import { useMyOrders } from "@/lib/client-store";
import { getMyOrders } from "@/app/actions/store";
import { formatPrice } from "@/lib/format";
import type { Dict } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/config";

type Row = NonNullable<Awaited<ReturnType<typeof getMyOrders>>>[number];

export function MyOrders({ locale, t }: { locale: Locale; t: Dict }) {
  const tokens = useMyOrders();
  const key = tokens.join();
  const [rows, setRows] = useState<Row[] | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => { if (document.visibilityState === "visible") getMyOrders(key ? key.split(",") : []).then((r) => { if (alive && r) setRows(r); }).catch(() => {}); };
    load();
    const id = setInterval(load, 10_000); // statuses change while the page is open
    return () => { alive = false; clearInterval(id); };
  }, [key]);

  if (!rows) return <div className="space-y-3">{[0, 1].map((i) => <div key={i} className="skeleton h-28 rounded-[24px]" />)}</div>;
  if (!rows.length) return (
    <div className="grid place-items-center rounded-[28px] bg-white px-6 py-14 text-center shadow-soft">
      <span className="grid size-16 place-items-center rounded-full bg-brand-50 text-brand"><ClipboardList className="size-7" /></span>
      <h2 className="mt-4 font-display text-xl font-bold">{t.nav.noOrders}</h2>
      <p className="mt-1.5 max-w-xs text-sm text-muted">{t.nav.noOrdersText}</p>
      <Link href={`/${locale}/catalog`} className="mt-5 rounded-full bg-ink px-6 py-3 font-semibold text-white">{t.nav.catalog}</Link>
    </div>
  );
  const label = (o: Row) => o.pickup && o.status === "SHIPPED" ? t.order.pickupReady : o.pickup && o.status === "DELIVERED" ? t.order.pickupTaken : t.order.statuses[o.status === "PREPARING" ? "CONFIRMED" : o.status];
  return (
    <ul className="space-y-3" data-testid="my-orders">
      {rows.map((o) => {
        const done = o.status === "DELIVERED", off = o.status === "CANCELLED";
        return (
          <li key={o.token}>
            <Link href={`/${locale}/order/${o.token}`} data-over={done || off || undefined} className={clsx("flex items-center gap-3 rounded-[24px] bg-white p-3.5 transition active:scale-[.99]", done || off ? "opacity-55 hover:opacity-100" : "shadow-soft hover:shadow-lift")}>
              <span className="relative size-16 shrink-0 overflow-hidden rounded-2xl bg-sand">{o.images[0] && <Image src={o.images[0]} alt="" fill sizes="64px" className="object-contain p-1" />}</span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2"><b>№ {o.number}</b><span className={clsx("rounded-full px-2 py-0.5 text-xs font-semibold", off ? "bg-zinc-100 text-zinc-600" : done ? "bg-emerald-50 text-emerald-700" : "bg-brand-50 text-brand")}>{label(o)}</span></span>
                <span className="mt-0.5 block truncate text-sm">{o.name}{o.more > 0 && ` +${o.more}`}</span>
                <span className="mt-0.5 flex justify-between gap-2 text-sm"><span className="text-muted">{new Date(o.date).toLocaleDateString(locale === "en" ? "en-GB" : "ru-RU")}</span><b>{formatPrice(o.total, locale)}{o.pending && " +"}</b></span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-muted" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
