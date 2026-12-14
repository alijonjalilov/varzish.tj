"use client";
import { useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import clsx from "clsx";

type Pt = { label: string; total: number; orders: number };
export default function SalesChart({ daily, monthly }: { daily: Pt[]; monthly: Pt[] }) {
  const [mode, setMode] = useState<"day" | "month">("day");
  const data = mode === "day" ? daily : monthly;
  const fmt = (v: number) => new Intl.NumberFormat("ru-RU", { notation: "compact" }).format(v);
  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-base font-semibold">Продажи, смн</h2>
        <div className="flex rounded-xl bg-zinc-100 p-1 text-xs font-semibold">
          {(["day", "month"] as const).map((m) => <button key={m} onClick={() => setMode(m)} className={clsx("rounded-lg px-3 py-1.5", mode === m ? "bg-white shadow-sm" : "text-zinc-500")}>{m === "day" ? "По дням (30)" : "По месяцам (12)"}</button>)}
        </div>
      </div>
      <div className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          {mode === "day" ? (
            <AreaChart data={data} margin={{ left: -10, right: 8, top: 8 }}>
              <defs><linearGradient id="fillB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FF3203" stopOpacity={0.28} /><stop offset="1" stopColor="#FF3203" stopOpacity={0} /></linearGradient></defs>
              <CartesianGrid stroke="#f0f0f0" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#8a8a8a" }} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={18} />
              <YAxis tickFormatter={fmt} tick={{ fontSize: 11, fill: "#8a8a8a" }} tickLine={false} axisLine={false} width={60} />
              <Tooltip formatter={(v, n) => [n === "total" ? `${Number(v).toLocaleString("ru-RU")} смн` : String(v), n === "total" ? "Сумма" : "Заказы"]} contentStyle={{ borderRadius: 12, border: "1px solid #eee" }} />
              <Area isAnimationActive={false} type="monotone" dataKey="total" stroke="#FF3203" strokeWidth={2.5} fill="url(#fillB)" />
            </AreaChart>
          ) : (
            <BarChart data={data} margin={{ left: -10, right: 8, top: 8 }}>
              <CartesianGrid stroke="#f0f0f0" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#8a8a8a" }} tickLine={false} axisLine={false} />
              <YAxis tickFormatter={fmt} tick={{ fontSize: 11, fill: "#8a8a8a" }} tickLine={false} axisLine={false} width={60} />
              <Tooltip formatter={(v) => [`${Number(v).toLocaleString("ru-RU")} смн`, "Сумма"]} contentStyle={{ borderRadius: 12, border: "1px solid #eee" }} cursor={{ fill: "#fafafa" }} />
              <Bar isAnimationActive={false} dataKey="total" fill="#FF3203" radius={[8, 8, 0, 0]} maxBarSize={36} />
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}
