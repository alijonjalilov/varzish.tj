"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { SlidersHorizontal, X, LayoutGrid, List, Check, Loader2 } from "lucide-react";
import clsx from "clsx";
import type { Dict } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/config";

export type Facets = {
  brands: { id: number; name: string; n: number }[]; sizes: string[]; colors: { key: string; name: string; hex: string }[];
  price: { min: number | null; max: number | null }; attrs: { key: string; label: string; values: string[] }[];
};
type Cat = { slug: string; name: string };

function useParamsNav() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const update = (fn: (p: URLSearchParams) => void) => {
    const p = new URLSearchParams(sp.toString());
    fn(p); p.delete("page");
    start(() => router.replace(`${pathname}?${p.toString()}`, { scroll: false }));
  };
  return { sp, update, pending, pathname, router };
}

export function Toolbar({ t, total }: { t: Dict["catalog"]; total: number }) {
  const { sp, update, pending } = useParamsNav();
  const view = sp.get("view") === "list" ? "list" : "grid";
  return (
    <div className="flex items-center gap-2">
      <p className="mr-auto flex items-center gap-2 text-sm text-muted">{t.found}: <b className="text-ink">{total}</b>{pending && <Loader2 className="size-4 animate-spin" />}</p>
      <select value={sp.get("sort") ?? ""} onChange={(e) => update((p) => e.target.value ? p.set("sort", e.target.value) : p.delete("sort"))}
        className="h-10 rounded-full border border-line bg-white px-4 text-sm font-medium outline-none focus:border-brand" aria-label={t.sort}>
        <option value="" disabled hidden>{t.sort}</option>
        <option value="price_asc">{t.sortPriceAsc}</option>
        <option value="price_desc">{t.sortPriceDesc}</option>
      </select>
      <div className="hidden rounded-full border border-line bg-white p-1 sm:flex">
        {(["grid", "list"] as const).map((v) => {
          const I = v === "grid" ? LayoutGrid : List;
          return <button key={v} onClick={() => update((p) => v === "grid" ? p.delete("view") : p.set("view", v))} className={clsx("grid size-8 place-items-center rounded-full", view === v ? "bg-ink text-white" : "text-muted")} aria-label={v === "grid" ? t.grid : t.list}><I className="size-4" /></button>;
        })}
      </div>
    </div>
  );
}

export function Filters({ t, facets, categories, currentCategory, locale, flagLabels }: { flagLabels: Record<"bestseller" | "new" | "popular" | "sale", string>; t: Dict["catalog"]; facets: Facets; categories: Cat[]; currentCategory?: string; locale: Locale }) {
  const [open, setOpen] = useState(false);
  const { sp, update, router } = useParamsNav();
  const list = (k: string) => sp.getAll(k);
  const toggle = (k: string, v: string) => update((p) => {
    const cur = p.getAll(k); p.delete(k);
    (cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]).forEach((x) => p.append(k, x));
  });
  const [min, setMin] = useState(sp.get("min") ?? "");
  const [max, setMax] = useState(sp.get("max") ?? "");
  const applyPrice = () => update((p) => { min ? p.set("min", min) : p.delete("min"); max ? p.set("max", max) : p.delete("max"); });
  const activeCount = ["brand", "size", "color", "min", "max", "stock", "flag"].reduce((a, k) => a + list(k).length, 0) + [...sp.keys()].filter((k) => k.startsWith("a_")).length;

  const body = (withCats: boolean) => (
    <div className="space-y-7">
      {withCats && categories.length > 0 && (
        <Group title={t.category}>
          <div className="flex flex-col gap-0.5">
            <a href={`/${locale}/catalog${sp.get("q") ? `?q=${encodeURIComponent(sp.get("q")!)}` : ""}`} className={clsx("rounded-xl px-3 py-2 text-sm", !currentCategory ? "bg-ink font-semibold text-white" : "hover:bg-white")}>{t.allProducts}</a>
            {categories.map((c) => (
              <button key={c.slug} onClick={() => router.push(`/${locale}/c/${c.slug}${sp.toString() ? `?${sp.toString()}` : ""}`)} className={clsx("rounded-xl px-3 py-2 text-left text-sm", currentCategory === c.slug ? "bg-ink font-semibold text-white" : "hover:bg-white")}>{c.name}</button>
            ))}
          </div>
        </Group>
      )}
      {!withCats && (
        <Group title={t.sort}>
          <div className="flex flex-wrap gap-2">
            {([["price_asc", t.sortPriceAsc], ["price_desc", t.sortPriceDesc]] as const).map(([k, l]) => (
              <Chip key={k} on={sp.get("sort") === k} onClick={() => update((p) => p.get("sort") === k ? p.delete("sort") : p.set("sort", k))}>{l}</Chip>
            ))}
          </div>
        </Group>
      )}
      <Group title={t.flags}>
        <div className="flex flex-wrap gap-2">
          {(["bestseller", "new", "sale"] as const).map((k) => (
            <Chip key={k} on={sp.get("flag") === k} onClick={() => update((p) => p.get("flag") === k ? p.delete("flag") : p.set("flag", k))}>{flagLabels[k]}</Chip>
          ))}
        </div>
      </Group>
      <Group title={t.price}>
        <div className="flex items-center gap-2">
          <input inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value.replace(/\D/g, ""))} onBlur={applyPrice} onKeyDown={(e) => e.key === "Enter" && applyPrice()}
            placeholder={`${t.from} ${facets.price.min != null ? Math.floor(facets.price.min / 100) : ""}`} className="h-11 w-full rounded-xl border border-line bg-white px-3 text-sm outline-none focus:border-brand" />
          <span className="text-muted">—</span>
          <input inputMode="numeric" value={max} onChange={(e) => setMax(e.target.value.replace(/\D/g, ""))} onBlur={applyPrice} onKeyDown={(e) => e.key === "Enter" && applyPrice()}
            placeholder={`${t.to} ${facets.price.max != null ? Math.ceil(facets.price.max / 100) : ""}`} className="h-11 w-full rounded-xl border border-line bg-white px-3 text-sm outline-none focus:border-brand" />
        </div>
      </Group>
      {facets.brands.length > 0 && (
        <Group title={t.brand}>
          <div className="space-y-1">{facets.brands.map((b) => <Check1 key={b.id} on={list("brand").includes(String(b.id))} onClick={() => toggle("brand", String(b.id))}>{b.name} <span className="text-muted">({b.n})</span></Check1>)}</div>
        </Group>
      )}
      {facets.sizes.length > 0 && (
        <Group title={t.size}>
          <div className="flex flex-wrap gap-2">{facets.sizes.map((s) => <Chip key={s} on={list("size").includes(s)} onClick={() => toggle("size", s)}>{s}</Chip>)}</div>
        </Group>
      )}
      {facets.colors.length > 0 && (
        <Group title={t.color}>
          <div className="flex flex-wrap gap-2">
            {facets.colors.map((c) => (
              <button key={c.key} onClick={() => toggle("color", c.key)} title={c.name} className={clsx("flex items-center gap-2 rounded-full border bg-white py-1 pl-1 pr-3 text-sm", list("color").includes(c.key) ? "border-ink" : "border-line")}>
                <span className="size-6 rounded-full ring-1 ring-black/10" style={{ background: c.hex }} /> {c.name}
              </button>
            ))}
          </div>
        </Group>
      )}
      {facets.attrs.map((a) => (
        <Group key={a.key} title={a.label}>
          <div className="space-y-1">{a.values.map((v) => <Check1 key={v} on={list(`a_${a.key}`).includes(v)} onClick={() => toggle(`a_${a.key}`, v)}>{v}</Check1>)}</div>
        </Group>
      ))}
      {activeCount > 0 && (
        <button onClick={() => update((p) => { ["brand", "size", "color", "min", "max", "stock", "flag"].forEach((k) => p.delete(k)); [...p.keys()].filter((k) => k.startsWith("a_")).forEach((k) => p.delete(k)); setMin(""); setMax(""); })}
          className="w-full rounded-full border border-ink/15 py-2.5 text-sm font-semibold hover:border-brand hover:text-brand">{t.reset}</button>
      )}
    </div>
  );

  return (
    <>
      {/* phones: the filter icon stands still in front, the categories swipe after it */}
      <div className="mb-4 flex items-center gap-2 lg:hidden">
        <button onClick={() => setOpen(true)} aria-label={t.filters} data-testid="filters" className="relative grid size-11 shrink-0 place-items-center rounded-full bg-ink text-white active:scale-95">
          <SlidersHorizontal className="size-[18px]" />{activeCount > 0 && <span className="absolute -right-0.5 -top-0.5 grid size-5 place-items-center rounded-full bg-brand text-[11px] font-semibold">{activeCount}</span>}
        </button>
        {categories.length > 0 && (
          <div className="no-scrollbar -mr-4 flex min-w-0 flex-1 gap-2 overflow-x-auto pr-4">
            <a href={`/${locale}/catalog`} className={clsx("flex h-11 shrink-0 items-center rounded-full border px-4 text-sm font-medium", !currentCategory ? "border-ink bg-ink text-white" : "border-line bg-white")}>{t.allProducts}</a>
            {categories.map((c) => (
              <a key={c.slug} href={`/${locale}/c/${c.slug}`} className={clsx("flex h-11 shrink-0 items-center rounded-full border px-4 text-sm font-medium", currentCategory === c.slug ? "border-ink bg-ink text-white" : "border-line bg-white")}>{c.name}</a>
            ))}
          </div>
        )}
      </div>
      <aside className="hidden w-64 shrink-0 lg:block">{body(true)}</aside>
      <div className={clsx("fixed inset-0 z-50 lg:hidden", open ? "visible" : "invisible")}>
        <div className={clsx("absolute inset-0 bg-black/40 transition", open ? "opacity-100" : "opacity-0")} onClick={() => setOpen(false)} />
        <div className={clsx("absolute inset-x-0 bottom-0 flex max-h-[88vh] flex-col rounded-t-[28px] bg-sand transition-transform duration-500 ease-[var(--ease-out-expo)]", open ? "translate-y-0" : "translate-y-full")}>
          <div className="flex items-center justify-between p-4"><h2 className="font-display text-xl font-bold">{t.filters}</h2><button onClick={() => setOpen(false)} className="grid size-10 place-items-center rounded-full bg-white"><X className="size-5" /></button></div>
          <div className="flex-1 overflow-y-auto px-4 pb-4">{body(false)}</div>
          <div className="border-t border-line bg-white p-4"><button onClick={() => setOpen(false)} className="h-12 w-full rounded-full bg-brand font-semibold text-white">{t.apply}</button></div>
        </div>
      </div>
    </>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return <div><h3 className="mb-3 text-xs font-bold uppercase tracking-widest text-muted">{title}</h3>{children}</div>;
}
function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button onClick={onClick} className={clsx("min-w-11 rounded-full border px-3 py-1.5 text-sm font-semibold transition", on ? "border-ink bg-ink text-white" : "border-line bg-white hover:border-ink/40")}>{children}</button>;
}
function Check1({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className="flex w-full items-center gap-3 rounded-lg py-1 text-left text-sm">
      <span className={clsx("grid size-5 shrink-0 place-items-center rounded-md border transition", on ? "border-brand bg-brand text-white" : "border-zinc-300 bg-white")}>{on && <Check className="size-3.5" strokeWidth={3} />}</span>
      <span>{children}</span>
    </button>
  );
}
