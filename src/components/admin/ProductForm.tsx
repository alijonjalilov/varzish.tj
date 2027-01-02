"use client";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import clsx from "clsx";
import { Wand2, Plus, Trash2, ChevronLeft, ChevronRight, Upload, Loader2, Check, X, Video, Save, ExternalLink, Sparkles, ClipboardPaste, Scissors, ChevronDown, Languages, AlertTriangle } from "lucide-react";
import { saveProduct, deleteProduct, type ProductPayload } from "@/app/admin/actions/products";
import { suggestForName, TEMPLATES, ATTRS } from "@/lib/templates";
import { sortSizes } from "@/lib/sizes";
import { COLOR_PRESETS, nearestColor } from "@/data/colors";
import { categoryForName } from "@/lib/glossary";
import { stageColors, autoStage, BG_PRESETS } from "@/lib/color";
import { Btn, Field, inputCls } from "./ui";
import { saveCls, useLeaveTo, useUnsaved } from "./unsaved";
import PhotoEditor from "./PhotoEditor";

type L3 = { tg: string; ru: string; en: string };
type Color = { key: string; id?: number; nameTg: string; nameRu: string; nameEn: string; hex: string; bgFrom: string | null; bgTo: string | null };
type Img = { id?: number; url: string; storageKey?: string | null; colorKey: string | null; width?: number | null; height?: number | null };
type Attr = { key: string; labelTg: string; labelRu: string; labelEn: string; valueTg: string; valueRu: string; valueEn: string };
export type ProductFormState = Omit<ProductPayload, "price" | "oldPrice" | "costPrice" | "colors" | "images" | "attributes"> & {
  price: string; oldPrice: string; costPrice: string; colors: Color[]; images: Img[]; attributes: Attr[]; bgPreset?: string | null; bgAuto?: string | null;
};
type Cat = { id: number; name: string; slug: string };
type Brand = { id: number; name: string };

const LANGS = [["ru", "RU"], ["tg", "TJ"], ["en", "EN"]] as const;
const SIZE_PRESETS = { "Обувь 36–46": ["36", "37", "38", "39", "40", "41", "42", "43", "44", "45", "46"], "Детская обувь": ["28", "29", "30", "31", "32", "33", "34", "35"], "Одежда XS–XXL": ["XS", "S", "M", "L", "XL", "XXL"], "Перчатки (oz)": ["8 oz", "10 oz", "12 oz", "14 oz", "16 oz"] };
const uid = () => Math.random().toString(36).slice(2, 9);
const toDiram = (s: string) => { const n = Number(s.replace(",", ".").replace(/\s/g, "")); return s.trim() === "" ? null : Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : NaN; };

/** Same idea as the server's dominantColor(): average of opaque, colourful pixels. */
async function photoColor(url: string): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const c = document.createElement("canvas"); c.width = 64; c.height = 64;
        const ctx = c.getContext("2d")!; ctx.drawImage(img, 0, 0, 64, 64);
        const d = ctx.getImageData(0, 0, 64, 64).data;
        let r = 0, g = 0, b = 0, w = 0;
        for (let i = 0; i < d.length; i += 4) {
          const a = d[i + 3] / 255; if (a < 0.6) continue;
          const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
          if (mx > 245 && mn > 235) continue;
          const k = a * (0.25 + (mx ? (mx - mn) / mx : 0)); r += d[i] * k; g += d[i + 1] * k; b += d[i + 2] * k; w += k;
        }
        if (!w) return resolve(null);
        const h = (v: number) => Math.round(v / w).toString(16).padStart(2, "0");
        resolve(`#${h(r)}${h(g)}${h(b)}`);
      } catch { resolve(null); }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/** Photo shrunk in the browser for the "what is this?" check. */
function smallCopy(url: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const k = Math.min(1, 512 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
      const g = c.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      try { c.toBlob((b) => (b ? resolve(b) : reject(new Error("no blob"))), "image/jpeg", 0.9); } catch (e) { reject(e); }
    };
    img.onerror = reject; img.src = url;
  });
}

export default function ProductForm({ initial, categories, brands, canDelete, canMedia }: { initial: ProductFormState; categories: Cat[]; brands: Brand[]; canDelete: boolean; canMedia: boolean }) {
  const [f, setF] = useState<ProductFormState>(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; warn?: string } | null>(null);
  const [more, setMore] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const set = <K extends keyof ProductFormState>(k: K, v: ProductFormState[K]) => setF((x) => ({ ...x, [k]: v }));
  // the section follows the name until the staff pick one by hand
  const autoCat = useRef<number | null>(null);
  const setName = (v: string) => setF((x) => {
    const mine = x.categoryIds.length === 0 || (x.categoryIds.length === 1 && x.categoryIds[0] === autoCat.current);
    const slug = mine ? categoryForName(v) : null, cat = slug ? categories.find((c) => c.slug === slug) : undefined;
    if (mine && (cat || autoCat.current)) { autoCat.current = cat?.id ?? null; return { ...x, name: { ...x.name, ru: v }, categoryIds: cat ? [cat.id] : [] }; }
    return { ...x, name: { ...x.name, ru: v } };
  });
  const setRu = (k: "name" | "description" | "seoTitle" | "seoDescription", v: string) => setF((x) => ({ ...x, [k]: { ...x[k], ru: v } }));

  // smart suggestions from the Russian name — applied only on click
  const sug = useMemo(() => (f.name.ru.trim().length >= 3 ? suggestForName(f.name.ru) : null), [f.name.ru]);
  const sugCats = sug ? categories.filter((c) => sug.categories.includes(c.slug) && !f.categoryIds.includes(c.id)) : [];
  const sugAttrs = sug ? sug.attributes.filter((a) => !f.attributes.some((x) => x.key === a.key)) : [];
  const sugSizes = sug ? sug.sizes.filter((s) => !f.sizes.includes(s)) : [];
  const typeChanged = sug?.template && sug.template.key !== f.productType;

  // automatic background preview from the main photo
  const [autoHex, setAutoHex] = useState<string | null>(initial.bgAuto ?? null);
  const mainImg = f.images[0]?.url;
  useEffect(() => { if (mainImg) photoColor(mainImg).then((c) => c && setAutoHex(c)); else setAutoHex(null); }, [mainImg]);
  // "what is this?" — the site looks at the main photo and offers names
  const [guess, setGuess] = useState<{ url: string; names: string[] | null } | null>(null);
  useEffect(() => {
    if (!mainImg || !canMedia || (initial.id && mainImg === initial.images[0]?.url)) { setGuess(null); return; }
    const stop = new AbortController();
    setGuess({ url: mainImg, names: null });
    smallCopy(mainImg).then(async (b) => {
      const fd = new FormData(); fd.set("file", b, "photo.jpg");
      const r = await fetch("/api/admin/recognize", { method: "POST", body: fd, signal: stop.signal });
      setGuess({ url: mainImg, names: r.ok ? (await r.json()).names : [] });
    }).catch(() => { if (!stop.signal.aborted) setGuess({ url: mainImg, names: [] }); });
    return () => stop.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mainImg]);
  const autoPair = autoHex ? autoStage(autoHex) : f.colors.length === 1 ? stageColors(f.colors[0].hex) : [BG_PRESETS.brand.from, BG_PRESETS.brand.to];

  const price = toDiram(f.price); const old = toDiram(f.oldPrice); const cost = toDiram(f.costPrice);
  const pct = price != null && old != null && !isNaN(price) && !isNaN(old) && old > price ? Math.round((1 - price / old) * 100) : 0;

  const leaveTo = useLeaveTo();
  const saved = useRef<ProductFormState | null>(null);
  /** stay — the caller moves on by itself (answer to "save the changes?") */
  const submit = (statusOverride?: ProductFormState["status"], stay?: boolean): Promise<boolean> => new Promise((done) => {
    setMsg(null); saved.current = null;
    const no = (text: string) => { setMsg({ ok: false, text }); done(false); };
    if (!f.name.ru.trim()) return no("Введите название товара");
    if (price == null || isNaN(price)) return no("Укажите цену");
    if (old != null && isNaN(old)) return no("Старая цена указана неверно");
    if (cost != null && isNaN(cost)) return no("Закупочная цена указана неверно");
    if (!f.categoryIds.length) return no("Выберите хотя бы одну категорию");
    const payload: ProductPayload = { ...f, status: statusOverride ?? f.status, price, oldPrice: old, costPrice: cost, colors: f.colors, images: f.images, attributes: f.attributes, bgPreset: f.bgPreset ?? null };
    start(async () => {
      const r = await saveProduct(payload).catch(() => ({ ok: false as const, error: "Не получилось сохранить. Проверьте интернет и попробуйте ещё раз." }));
      if (!r.ok) return no(r.error);
      // after publishing (or saving a new product) go back to the list, ready for the next one
      if (!f.id || statusOverride === "PUBLISHED") { done(true); if (!stay) leaveTo(`/admin/products?done=${statusOverride === "PUBLISHED" ? "published" : "saved"}&id=${r.id}${r.warning ? "&warn=1" : ""}`); return; }
      setMsg({ ok: true, text: "Сохранено", warn: r.warning });
      const next = { ...f, slug: r.slug, status: statusOverride ?? f.status };
      saved.current = next; setF((x) => ({ ...x, slug: next.slug, status: next.status }));
      done(true); router.refresh();
    });
  });
  const un = useUnsaved<ProductFormState, { publish?: boolean; here?: boolean }>(f, (a) => submit(a?.publish ? "PUBLISHED" : undefined, !a?.here), { after: (v) => saved.current ?? v });

  return (
    <div className="mx-auto max-w-4xl pb-28">
      <div className="space-y-4">
        <Step n={1} title="Фотографии" hint="Первое фото — главное. Если фон не нравится, его можно убрать прямо здесь.">
          {!canMedia && <p className="mb-3 text-xs text-amber-700">У вас нет права «Управление фотографиями».</p>}
          <MediaEditor images={f.images} colors={f.colors} disabled={!canMedia} onImages={(v) => set("images", v)} />
        </Step>

        <Step n={2} title="Название и описание" hint="Пишите только на русском — таджикский и английский переводятся автоматически при сохранении.">
          {guess && (guess.names === null || guess.names.length > 0) && (
            <div data-testid="guess" aria-live="polite" className="mb-4 rounded-2xl bg-zinc-50 p-4">
              {guess.names === null ? <p className="flex items-center gap-2 text-sm text-zinc-600"><Loader2 className="size-4 animate-spin text-brand" />Смотрю на фото, что это за товар…</p> : (
                <>
                  <p className="flex items-center gap-2 text-sm font-semibold"><Sparkles className="size-4 text-brand" />Скорее всего, это:</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {guess.names.map((n, i) => {
                      const on = f.name.ru.trim() === n;
                      return <button type="button" key={n} aria-pressed={on} onClick={() => setName(n)} className={clsx("flex min-h-11 items-center gap-1.5 rounded-xl border px-4 text-sm font-semibold transition", on ? "border-zinc-900 bg-zinc-900 text-white" : i === 0 ? "border-brand bg-white text-brand-700 hover:bg-brand-50" : "border-zinc-200 bg-white hover:border-zinc-400")}>{on && <Check className="size-4" />}{n}</button>;
                    })}
                  </div>
                  <p className="mt-2 text-xs text-zinc-500">Нажмите, и название с категорией заполнятся сами. Потом можно дописать бренд или модель.</p>
                </>
              )}
            </div>
          )}
          <Field label="Название *">
            <input value={f.name.ru} onChange={(e) => setName(e.target.value)} className={inputCls + " h-12 text-base"} placeholder="Например: Беговая дорожка Home Pro или Боксёрские перчатки 12 oz" />
          </Field>
          {sug && (typeChanged || sugCats.length || sugAttrs.length || sugSizes.length || (sug.oversized && !f.isOversized)) ? (
            <div className="mt-3 rounded-2xl border border-brand/20 bg-gradient-to-br from-brand-50 to-white p-4">
              <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-brand-700"><Wand2 className="size-4" />Подсказки {sug.template && <span className="rounded-full bg-white px-2 py-0.5 text-xs text-zinc-700 shadow-sm">похоже на: {sug.template.label.ru}</span>}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {typeChanged && <SugBtn onClick={() => set("productType", sug.template!.key)}>Тип: {sug.template!.label.ru}</SugBtn>}
                {sugCats.map((c) => <SugBtn key={c.id} onClick={() => set("categoryIds", [...f.categoryIds, c.id])}>+ {c.name}</SugBtn>)}
                {sugAttrs.length > 0 && <SugBtn onClick={() => set("attributes", [...f.attributes, ...sugAttrs.map((a) => ({ key: a.key, labelTg: a.tg, labelRu: a.ru, labelEn: a.en, valueTg: "", valueRu: "", valueEn: "" }))])}>+ Характеристики: {sugAttrs.map((a) => a.ru).join(", ")}</SugBtn>}
                {sugSizes.length > 0 && <SugBtn onClick={() => set("sizes", sortSizes([...f.sizes, ...sugSizes]))}>+ Размеры {sugSizes[0]}–{sugSizes[sugSizes.length - 1]}</SugBtn>}
                {sug.oversized && !f.isOversized && <SugBtn onClick={() => set("isOversized", true)}>Крупногабаритный</SugBtn>}
              </div>
            </div>
          ) : null}
          <Field label="Описание" className="mt-4">
            <textarea value={f.description.ru} onChange={(e) => setRu("description", e.target.value)} rows={5} className={inputCls + " h-auto py-3"} placeholder="Чем хорош товар, для кого, из чего сделан" />
          </Field>
        </Step>

        <Step n={3} title="Цена, сомони">
          <div className="grid max-w-xl grid-cols-3 gap-3">
            <Field label="Цена *"><input inputMode="decimal" value={f.price} onChange={(e) => set("price", e.target.value)} className={inputCls + " h-12 text-lg font-bold"} /></Field>
            <Field label="Старая цена" hint="Если есть скидка"><input inputMode="decimal" value={f.oldPrice} onChange={(e) => set("oldPrice", e.target.value)} className={inputCls + " h-12"} /></Field>
            <Field label="Закупочная цена" hint="Видна только в админке — для расчёта прибыли"><input inputMode="decimal" value={f.costPrice} onChange={(e) => set("costPrice", e.target.value)} className={inputCls + " h-12"} /></Field>
          </div>
          {price != null && cost != null && !isNaN(price) && !isNaN(cost) && cost > 0 && <p className="mt-2 text-sm text-zinc-600">Прибыль с одной штуки: <b className={price - cost >= 0 ? "text-emerald-700" : "text-red-600"}>{((price - cost) / 100).toLocaleString("ru-RU")} смн</b> ({Math.round(((price - cost) / price) * 100)}%)</p>}
          {pct > 0 && <p className="mt-2 text-sm font-semibold text-brand">Скидка −{pct}% — метка «Скидка» включится сама</p>}
        </Step>

        <Step n={4} title="Категория *" hint="Можно выбрать несколько — товар появится в каждой.">
          <div data-testid="cats" className="grid grid-cols-2 gap-2 lg:grid-flow-col lg:grid-cols-none lg:[grid-auto-columns:minmax(0,1fr)] lg:[grid-template-rows:repeat(var(--rows),auto)]" style={{ "--rows": Math.ceil(categories.length / 4) } as React.CSSProperties}>
            {categories.map((c) => {
              const on = f.categoryIds.includes(c.id);
              return (
                <button type="button" key={c.id} aria-pressed={on} onClick={() => { autoCat.current = null; set("categoryIds", on ? f.categoryIds.filter((x) => x !== c.id) : [...f.categoryIds, c.id]); }}
                  className={clsx("flex min-h-12 items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left text-[13px] font-medium sm:px-3 sm:text-sm leading-tight transition", on ? "border-brand bg-brand-50 font-semibold text-brand-700" : "border-zinc-200 bg-white hover:border-zinc-400")}>
                  <span className={clsx("grid size-5 shrink-0 place-items-center rounded-md border", on ? "border-brand bg-brand text-white" : "border-zinc-300")}>{on && <Check className="size-3.5" strokeWidth={3} />}</span>
                  <span lang="ru" className="min-w-0 hyphens-auto break-words">{c.name}</span>
                </button>
              );
            })}
          </div>
        </Step>

        <Step n={5} title="Цвета и размеры" hint="Если у товара один цвет и нет размеров — шаг можно пропустить.">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">Цвета</p>
          <ColorPicker colors={f.colors} onAdd={(c) => set("colors", [...f.colors, c])} onRemove={(k) => { set("colors", f.colors.filter((x) => x.key !== k)); set("images", f.images.map((im) => im.colorKey === k ? { ...im, colorKey: null } : im)); }} />
          {f.colors.length > 1 && <p className="mt-2 text-xs text-zinc-500">На сайте появится переключатель цветов. Под каждым фото в шаге 1 отметьте, какого цвета товар на нём.</p>}

          <p className="mb-2 mt-6 text-xs font-semibold uppercase tracking-wide text-zinc-500">Размеры</p>
          <SizeEditor sizes={f.sizes} onChange={(v) => set("sizes", v)} />
        </Step>

        <Step n={6} title="Характеристики" hint="Только то, что точно знаете. Пустые строки на сайте не показываются.">
          <div className="space-y-2">
            {f.attributes.map((a, i) => (
              <div key={a.key + i} className="grid gap-2 sm:grid-cols-[1fr_1.4fr_auto]">
                <input value={a.labelRu} onChange={(e) => set("attributes", f.attributes.map((x, j) => j === i ? { ...x, labelRu: e.target.value, labelTg: "", labelEn: "" } : x))} className={inputCls + " font-semibold"} placeholder="Например: Материал" />
                <input value={a.valueRu} onChange={(e) => set("attributes", f.attributes.map((x, j) => j === i ? { ...x, valueRu: e.target.value } : x))} className={inputCls} placeholder="Значение" />
                <IconBtn onClick={() => set("attributes", f.attributes.filter((_, j) => j !== i))}><Trash2 className="size-4 text-red-600" /></IconBtn>
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <select onChange={(e) => { const d = ATTRS[e.target.value]; if (d) set("attributes", [...f.attributes, { key: d.key, labelTg: d.tg, labelRu: d.ru, labelEn: d.en, valueTg: "", valueRu: "", valueEn: "" }]); e.target.value = ""; }} className={inputCls.replace("w-full ", "") + " w-auto"} defaultValue="">
              <option value="" disabled>+ Добавить из списка…</option>
              {Object.values(ATTRS).filter((d) => !f.attributes.some((a) => a.key === d.key)).map((d) => <option key={d.key} value={d.key}>{d.ru}</option>)}
            </select>
            <Btn type="button" variant="ghost" onClick={() => set("attributes", [...f.attributes, { key: `custom_${uid()}`, labelTg: "", labelRu: "", labelEn: "", valueTg: "", valueRu: "", valueEn: "" }])}><Plus className="size-4" />Своя характеристика</Btn>
          </div>
        </Step>

        <Step n={7} title="Фон на странице товара" hint="Подбирается автоматически по фото. Если не нравится — выберите другой.">
          <BgPicker image={mainImg} value={f.bgPreset ?? null} auto={autoPair as [string, string]} onChange={(v) => set("bgPreset", v)} multiColor={f.colors.length > 1} />
        </Step>

        <Step n={8} title="Метки">
          <div className="flex flex-wrap gap-2">
            {([["isBestseller", "Хит продаж"], ["isNew", "Новинка"], ["isDiscount", "Скидка"], ["showOnHome", "На главной"], ["isOversized", "Крупногабаритный"]] as const).map(([k, l]) => (
              <button type="button" key={k} onClick={() => set(k, !f[k])} className={clsx("rounded-full border px-3 py-1.5 text-sm font-semibold", f[k] ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-200 bg-white")}>{f[k] && "✓ "}{l}</button>
            ))}
          </div>
        </Step>

        <section className="rounded-2xl border border-zinc-200 bg-white">
          <button type="button" onClick={() => setMore((v) => !v)} className="flex w-full items-center justify-between p-5 text-left">
            <span><span className="block font-semibold">Дополнительно</span><span className="text-sm text-zinc-500">Бренд, артикул, видео, переводы, SEO</span></span>
            <ChevronDown className={clsx("size-5 transition", more && "rotate-180")} />
          </button>
          {more && (
            <div className="space-y-5 border-t border-zinc-100 p-5">
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Бренд"><select value={f.brandId ?? ""} onChange={(e) => set("brandId", e.target.value ? Number(e.target.value) : null)} className={inputCls}><option value="">— Без бренда —</option>{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>
                <Field label="Артикул"><input value={f.sku} onChange={(e) => set("sku", e.target.value)} className={inputCls} /></Field>
                <Field label="Тип товара"><select value={f.productType ?? ""} onChange={(e) => set("productType", e.target.value || null)} className={inputCls}><option value="">—</option>{TEMPLATES.map((t) => <option key={t.key} value={t.key}>{t.label.ru}</option>)}</select></Field>
              </div>
              <VideoEditor videos={f.videos ?? []} onChange={(v) => set("videos", v)} disabled={!canMedia} />
              <div className="grid gap-3">
                <Field label="SEO-заголовок" hint="Если пусто — используется название"><input value={f.seoTitle.ru} onChange={(e) => setRu("seoTitle", e.target.value)} className={inputCls} maxLength={120} /></Field>
                <Field label="SEO-описание"><textarea value={f.seoDescription.ru} onChange={(e) => setRu("seoDescription", e.target.value)} rows={2} maxLength={300} className={inputCls + " h-auto py-2"} /></Field>
                <Field label="Адрес страницы" hint="Создаётся автоматически"><input value={f.slug} onChange={(e) => set("slug", e.target.value)} className={inputCls} /></Field>
              </div>
              {f.id && <TranslationsReview f={f} setF={setF} />}
            </div>
          )}
        </section>
      </div>

      {/* sticky action bar */}
      <div className="fixed bottom-0 right-0 z-20 border-t border-zinc-200 bg-white/95 backdrop-blur transition-[left]" style={{ left: "var(--admin-nav, 0px)" }}>
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-2 px-4 py-3">
          <select value={f.status} onChange={(e) => set("status", e.target.value as ProductFormState["status"])} className={inputCls.replace("w-full ", "") + " w-auto"} title="Статус">
            <option value="DRAFT">Черновик</option><option value="PUBLISHED">Опубликован</option><option value="HIDDEN">Скрыт</option><option value="ARCHIVED">Архив</option>
          </select>
          {msg && <span className={clsx("flex max-w-md items-center gap-1 text-sm font-medium", msg.ok ? "text-emerald-700" : "text-red-600")}>{msg.ok ? <Check className="size-4 shrink-0" /> : <X className="size-4 shrink-0" />}{msg.text}</span>}
          <span className="ml-auto flex gap-2">
            {f.id && f.status === "PUBLISHED" && <a href={`/ru/p/${f.slug}`} target="_blank" className="hidden items-center gap-1 px-2 text-sm font-semibold text-brand sm:flex"><ExternalLink className="size-4" />На сайте</a>}
            {f.id && canDelete && <Btn type="button" variant="danger" onClick={() => { if (confirm("Удалить товар навсегда?")) start(async () => { const r = await deleteProduct(f.id!); if (r.ok) leaveTo("/admin/products"); else setMsg({ ok: false, text: r.error ?? "Ошибка" }); }); }}><Trash2 className="size-4" /></Btn>}
            <Btn type="button" variant="ghost" className={saveCls(un.dirty)} data-testid="save" onClick={() => un.save({ here: true })} disabled={pending}>{pending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}Сохранить</Btn>
            {f.status !== "PUBLISHED" && <Btn type="button" onClick={() => un.save({ publish: true, here: true })} disabled={pending}>Опубликовать</Btn>}
          </span>
        </div>
        {msg?.warn && <p className="mx-auto flex max-w-4xl items-start gap-2 px-4 pb-3 text-xs text-amber-800"><AlertTriangle className="size-4 shrink-0" />{msg.warn}</p>}
      </div>
    </div>
  );
}

function Step({ n, title, hint, children }: { n: number; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-5">
      <div className="mb-4 flex items-start gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-zinc-900 text-sm font-bold text-white">{n}</span>
        <div><h2 className="font-semibold leading-8">{title}</h2>{hint && <p className="text-sm text-zinc-500">{hint}</p>}</div>
      </div>
      {children}
    </section>
  );
}

function BgPicker({ image, value, auto, onChange, multiColor }: { image?: string; value: string | null; auto: [string, string]; onChange: (v: string | null) => void; multiColor: boolean }) {
  const opts: { key: string | null; label: string; from: string; to: string }[] = [{ key: null, label: "Авто", from: auto[0], to: auto[1] }, ...Object.entries(BG_PRESETS).map(([key, p]) => ({ key, ...p }))];
  return (
    <div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {opts.map((o) => (
          <button type="button" key={o.key ?? "auto"} onClick={() => onChange(o.key)} className={clsx("group overflow-hidden rounded-2xl border-2 text-left transition", value === o.key ? "border-brand shadow-lg" : "border-transparent hover:border-zinc-300")}>
            <span className="relative block aspect-square" style={{ background: `radial-gradient(120% 90% at 50% 45%, ${o.from} 0%, ${o.from} 30%, ${o.to} 100%)` }}>
              {image && <Image src={image} alt="" fill sizes="160px" className="object-contain p-3 drop-shadow-xl" />}
            </span>
            <span className="flex items-center gap-1 px-2 py-1.5 text-xs font-semibold">{value === o.key && <Check className="size-3.5 text-brand" />}{o.label}{o.key === null && <Sparkles className="size-3 text-brand" />}</span>
          </button>
        ))}
      </div>
      {multiColor && value === null && <p className="mt-2 text-xs text-zinc-500">У товара несколько цветов: в режиме «Авто» фон меняется вместе с выбранным цветом.</p>}
    </div>
  );
}

function TranslationsReview({ f, setF }: { f: ProductFormState; setF: React.Dispatch<React.SetStateAction<ProductFormState>> }) {
  const [lang, setLang] = useState<"tg" | "en">("tg");
  return (
    <div className="rounded-2xl bg-zinc-50 p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-semibold"><Languages className="size-4" />Проверить переводы (необязательно)</p>
        <div className="flex rounded-lg bg-white p-1 text-xs font-bold">{(["tg", "en"] as const).map((l) => <button type="button" key={l} onClick={() => setLang(l)} className={clsx("rounded-md px-3 py-1", lang === l ? "bg-zinc-900 text-white" : "")}>{l === "tg" ? "TJ" : "EN"}</button>)}</div>
      </div>
      <p className="mb-3 text-xs text-zinc-500">Переводы обновляются сами при изменении русского текста. Правьте здесь, только если хотите исправить формулировку.</p>
      <div className="grid gap-2">
        <input value={f.name[lang]} onChange={(e) => setF((x) => ({ ...x, name: { ...x.name, [lang]: e.target.value } }))} className={inputCls} placeholder="Название" />
        <textarea value={f.description[lang]} onChange={(e) => setF((x) => ({ ...x, description: { ...x.description, [lang]: e.target.value } }))} rows={4} className={inputCls + " h-auto py-2"} placeholder="Описание" />
      </div>
    </div>
  );
}

function move<T>(arr: T[], i: number, d: number) { const a = [...arr]; const j = i + d; if (j < 0 || j >= a.length) return a; [a[i], a[j]] = [a[j], a[i]]; return a; }
function SugBtn({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} className="flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 shadow-sm ring-1 ring-brand/20 hover:bg-brand hover:text-white"><Sparkles className="size-3" />{children}</button>;
}
function IconBtn(p: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...p} className="grid size-10 place-items-center rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 disabled:opacity-30" />;
}
/**
 * Russian-first language switch: normally only "RU · авто-перевод" is shown; TJ/EN are translated automatically on save.
 * The small globe opens TJ/EN tabs for the rare case you want to type an exact translation yourself.
 */
export function LangTabs({ lang, setLang }: { lang: keyof L3; setLang: (l: keyof L3) => void; filled?: (l: keyof L3) => boolean }) {
  const [open, setOpen] = useState(lang !== "ru");
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} data-tip="Свой перевод TJ / EN (необязательно)" aria-label="Открыть таджикский и английский перевод"
        className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700">
        <Languages className="size-3.5" />авто TJ · EN
      </button>
    );
  }
  return (
    <div className="flex items-center gap-1 rounded-lg bg-zinc-100 p-0.5 text-[11px] font-bold">
      {LANGS.map(([l, label]) => (
        <button type="button" key={l} onClick={() => setLang(l)} className={clsx("rounded-md px-2 py-1", lang === l ? "bg-white shadow-sm" : "text-zinc-500")}>{label}</button>
      ))}
      <button type="button" onClick={() => { setLang("ru"); setOpen(false); }} aria-label="Скрыть переводы" className="rounded-md px-1.5 py-1 text-zinc-400 hover:text-zinc-700">✕</button>
    </div>
  );
}
export function Toggle({ on, onChange, label, hint, className }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string; className?: string }) {
  return (
    <button type="button" onClick={() => onChange(!on)} className={clsx("flex w-full items-center justify-between gap-3 text-left", className)}>
      <span><span className="block text-sm font-medium">{label}</span>{hint && <span className="block text-xs text-zinc-400">{hint}</span>}</span>
      <span className={clsx("relative h-6 w-11 shrink-0 rounded-full transition", on ? "bg-brand" : "bg-zinc-300")}><span className={clsx("absolute top-0.5 size-5 rounded-full bg-white shadow transition-all", on ? "left-[22px]" : "left-0.5")} /></span>
    </button>
  );
}

/** Only swatches: tap to add, tap again to remove. Names for the site are filled in by themselves. */
function ColorPicker({ colors, onAdd, onRemove }: { colors: Color[]; onAdd: (c: Color) => void; onRemove: (key: string) => void }) {
  const [own, setOwn] = useState("#888888");
  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
  const all = [...COLOR_PRESETS.map((p) => ({ ...p, sel: colors.find((c) => same(c.hex, p.hex)) })), ...colors.filter((c) => !COLOR_PRESETS.some((p) => same(p.hex, c.hex))).map((c) => ({ nameTg: c.nameTg, nameRu: c.nameRu, nameEn: c.nameEn, hex: c.hex, sel: c as Color | undefined }))];
  const light = (h: string) => parseInt(h.slice(1, 3), 16) * 0.3 + parseInt(h.slice(3, 5), 16) * 0.59 + parseInt(h.slice(5, 7), 16) * 0.11 > 150;
  const input = useRef<HTMLInputElement>(null);
  const add = useRef(onAdd); add.current = onAdd;
  // native "change" fires once, when the system colour window is closed (React's onChange fires on every move)
  useEffect(() => {
    const el = input.current; if (!el) return;
    const done = () => { const n = nearestColor(el.value); add.current({ nameTg: n.nameTg, nameRu: n.nameRu, nameEn: n.nameEn, hex: el.value, key: uid(), bgFrom: null, bgTo: null }); };
    el.addEventListener("change", done); return () => el.removeEventListener("change", done);
  }, []);
  return (
    <div data-testid="colors" className="flex flex-wrap gap-2.5">
      {all.map((c) => (
        <button type="button" key={c.sel?.key ?? c.hex} aria-pressed={!!c.sel} aria-label={c.nameRu} title={c.nameRu}
          onClick={() => c.sel ? onRemove(c.sel.key) : onAdd({ nameTg: c.nameTg, nameRu: c.nameRu, nameEn: c.nameEn, hex: c.hex, key: uid(), bgFrom: null, bgTo: null })}
          className={clsx("grid size-10 place-items-center rounded-full ring-1 ring-black/15 transition hover:scale-105", c.sel && "outline-2 outline-offset-2 outline-zinc-900")} style={{ background: c.hex }}>
          {c.sel && <Check className={clsx("size-5", light(c.hex) ? "text-zinc-900" : "text-white")} strokeWidth={3} />}
        </button>
      ))}
      <label title="Другой оттенок" className="relative grid size-10 cursor-pointer place-items-center rounded-full border-2 border-dashed border-zinc-300 text-zinc-500 hover:border-zinc-500">
        <Plus className="size-5" /><input ref={input} type="color" aria-label="Другой оттенок" value={own} onChange={(e) => setOwn(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
      </label>
    </div>
  );
}

function SizeEditor({ sizes, onChange }: { sizes: string[]; onChange: (v: string[]) => void }) {
  const [v, setV] = useState("");
  const add = () => { const parts = v.split(/[,;]+/).map((x) => x.trim()).filter(Boolean); if (parts.length) onChange(sortSizes([...sizes, ...parts])); setV(""); };
  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        {sizes.map((s) => <span key={s} className="flex items-center gap-1 rounded-full bg-zinc-900 py-1 pl-3 pr-1 text-xs font-bold text-white">{s}<button type="button" onClick={() => onChange(sizes.filter((x) => x !== s))} className="grid size-5 place-items-center rounded-full hover:bg-white/20"><X className="size-3" /></button></span>)}
        {sizes.length === 0 && <span className="text-sm text-zinc-400">Без размеров</span>}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <input value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} placeholder="42 или XL, через запятую" className={inputCls + " max-w-[220px]"} />
        <Btn type="button" variant="ghost" onClick={add}><Plus className="size-4" /></Btn>
        {Object.entries(SIZE_PRESETS).map(([k, arr]) => <Btn type="button" variant="ghost" key={k} onClick={() => onChange(sortSizes([...sizes, ...arr]))}>{k}</Btn>)}
      </div>
    </div>
  );
}

function MediaEditor({ images, colors, onImages, disabled }: { images: Img[]; colors: Color[]; onImages: (v: Img[]) => void; disabled: boolean }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const editInput = useRef<HTMLInputElement>(null);
  /** photo open in the editor: one already in the list (index) or a new file from the device */
  const [edit, setEdit] = useState<{ src: string; url?: string; auto: boolean } | null>(null);
  const closeEdit = () => { if (edit?.src.startsWith("blob:")) URL.revokeObjectURL(edit.src); setEdit(null); };
  const applyEdit = (n: { url: string; storageKey: string; width: number; height: number }) => {
    onImages(edit?.url ? images.map((x) => x.url === edit.url ? { ...n, colorKey: x.colorKey } : x) : [...images, { ...n, colorKey: null }]);
    closeEdit();
  };
  const upload = async (files: FileList | File[]) => {
    if (disabled) return;
    setBusy(true); setErr(null);
    const fd = new FormData(); fd.set("scope", "product");
    [...files].forEach((f) => fd.append("file", f));
    try {
      const r = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "Ошибка загрузки");
      onImages([...images, ...j.files.filter((x: { kind: string }) => x.kind === "image").map((x: { url: string; key: string; width: number; height: number }) => ({ url: x.url, storageKey: x.key, width: x.width, height: x.height, colorKey: null }))]);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  // Cmd+V / Ctrl+V anywhere on this step: a screenshot or a copied picture goes straight to the photos
  const pasteRef = useRef<(f: File[]) => void>(() => {});
  useEffect(() => { pasteRef.current = (f) => {
    if (edit) return;
    if (busy) setTimeout(() => pasteRef.current(f), 250); // another photo is still uploading: wait for it
    else upload(f);
  }; });
  useEffect(() => {
    if (disabled) return;
    const on = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.files ?? [])].filter((f) => f.type.startsWith("image/"));
      if (!files.length) return;
      // text copied together with a picture (Word, Excel) still goes into the text field
      if ((e.target as Element | null)?.closest?.("input, textarea") && e.clipboardData?.getData("text/plain")) return;
      e.preventDefault(); pasteRef.current(files);
    };
    document.addEventListener("paste", on); return () => document.removeEventListener("paste", on);
  }, [disabled]);
  const pasteByButton = async () => {
    setErr(null);
    try {
      const files: File[] = [];
      for (const it of await navigator.clipboard.read()) { const t = it.types.find((x) => x.startsWith("image/")); if (t) files.push(new File([await it.getType(t)], `paste.${t.split("/")[1]}`, { type: t })); }
      if (files.length) upload(files); else setErr("В буфере нет картинки. Сначала скопируйте фото или сделайте скриншот.");
    } catch { setErr("Браузер не дал доступ к буферу. Нажмите Cmd+V (Mac) или Ctrl+V (Windows)."); }
  };
  return (
    <div className={clsx(disabled && "pointer-events-none opacity-60")}>
      <div onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); upload(e.dataTransfer.files); }}
        onClick={() => input.current?.click()} className={clsx("grid cursor-pointer place-items-center rounded-2xl border-2 border-dashed p-8 text-center transition", drag ? "border-brand bg-brand-50" : "border-zinc-200 hover:border-zinc-400")}>
        {busy ? <Loader2 className="size-7 animate-spin text-brand" /> : <Upload className="size-7 text-zinc-400" />}
        <p className="mt-2 font-medium">Перетащите фото сюда, нажмите или вставьте <kbd className="rounded-md bg-zinc-100 px-1.5 py-0.5 font-sans text-sm">Cmd+V</kbd></p>
        <p className="text-xs text-zinc-400">JPG, PNG, WebP до 15 МБ · можно сразу несколько · на Windows Ctrl+V</p>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple hidden onChange={(e) => e.target.files && upload(e.target.files)} />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
        <Btn type="button" variant="ghost" disabled={busy} onClick={pasteByButton}><ClipboardPaste className="size-4" /> Вставить скопированное</Btn>
        <Btn type="button" variant="dark" onClick={() => editInput.current?.click()}><Scissors className="size-4" /> Добавить фото и убрать фон</Btn>
        <span className="text-xs text-zinc-500">Откроется редактор: фон уберётся сам, результат можно поправить вручную</span>
        <input ref={editInput} type="file" accept="image/jpeg,image/png,image/webp,image/avif" hidden data-testid="edit-file"
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) setEdit({ src: URL.createObjectURL(f), auto: true }); }} />
      </div>
      {edit && <PhotoEditor src={edit.src} auto={edit.auto} onCancel={closeEdit} onDone={applyEdit} />}
      {err && <p className="mt-2 text-sm text-red-600">{err}</p>}
      {images.length > 0 && (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {images.map((im, i) => (
            <div key={im.url} className="rounded-2xl border border-zinc-200 bg-white p-2">
              <div className="relative aspect-square overflow-hidden rounded-xl bg-zinc-100">
                <Image src={im.url} alt="" fill sizes="200px" className="object-contain p-2" />
                {i === 0 && <span className="absolute left-2 top-2 rounded-full bg-zinc-900 px-2 py-0.5 text-[10px] font-bold text-white">ГЛАВНОЕ</span>}
              </div>
              <button type="button" onClick={() => setEdit({ src: im.url, url: im.url, auto: false })} className="mt-2 flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-zinc-100 text-xs font-semibold hover:bg-zinc-200"><Scissors className="size-3.5" /> Редактировать</button>
              {colors.length > 1 && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5" role="group" aria-label="Цвет на фото">
                  <button type="button" aria-pressed={!im.colorKey} onClick={() => onImages(images.map((x, j) => j === i ? { ...x, colorKey: null } : x))} className={clsx("h-7 rounded-full border px-2.5 text-xs font-semibold", im.colorKey ? "border-zinc-200 text-zinc-500" : "border-zinc-900 bg-zinc-900 text-white")}>Все</button>
                  {colors.map((c) => <button type="button" key={c.key} aria-pressed={im.colorKey === c.key} aria-label={c.nameRu} title={c.nameRu} onClick={() => onImages(images.map((x, j) => j === i ? { ...x, colorKey: c.key } : x))} className={clsx("size-7 rounded-full ring-1 ring-black/15", im.colorKey === c.key && "outline-2 outline-offset-2 outline-zinc-900")} style={{ background: c.hex }} />)}
                </div>
              )}
              <div className="mt-2 flex justify-between">
                <div className="flex gap-1"><IconBtn disabled={i === 0} onClick={() => onImages(move(images, i, -1))}><ChevronLeft className="size-4" /></IconBtn><IconBtn disabled={i === images.length - 1} onClick={() => onImages(move(images, i, 1))}><ChevronRight className="size-4" /></IconBtn></div>
                <IconBtn onClick={() => onImages(images.filter((_, j) => j !== i))}><Trash2 className="size-4 text-red-600" /></IconBtn>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function VideoEditor({ videos, onChange, disabled }: { videos: { id?: number; url: string; storageKey?: string | null }[]; onChange: (v: { id?: number; url: string; storageKey?: string | null }[]) => void; disabled: boolean }) {
  const [yt, setYt] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const up = async (file: File) => {
    setBusy(true); setErr(null);
    const fd = new FormData(); fd.set("scope", "product"); fd.append("file", file);
    const r = await fetch("/api/admin/upload", { method: "POST", body: fd }); const j = await r.json(); setBusy(false);
    if (!r.ok) setErr(j.error); else onChange([...videos, { url: j.files[0].url, storageKey: j.files[0].key }]);
  };
  return (
    <div className={clsx(disabled && "pointer-events-none opacity-60")}>
      <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-zinc-500"><Video className="size-4" />Видео</p>
      {videos.map((v, i) => <div key={v.url} className="mb-2 flex items-center gap-2 text-sm"><span className="flex-1 truncate rounded-lg bg-zinc-50 px-3 py-2">{v.url}</span><IconBtn onClick={() => onChange(videos.filter((_, j) => j !== i))}><Trash2 className="size-4 text-red-600" /></IconBtn></div>)}
      <div className="flex flex-wrap gap-2">
        <input value={yt} onChange={(e) => setYt(e.target.value)} placeholder="Ссылка YouTube" className={inputCls + " max-w-sm"} />
        <Btn type="button" variant="ghost" onClick={() => { if (/^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//.test(yt)) { onChange([...videos, { url: yt }]); setYt(""); } else setErr("Вставьте ссылку вида https://youtu.be/…"); }}>Добавить</Btn>
        <Btn type="button" variant="ghost" onClick={() => ref.current?.click()}>{busy ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}MP4</Btn>
        <input ref={ref} type="file" accept="video/mp4,video/webm,video/quicktime" hidden onChange={(e) => e.target.files?.[0] && up(e.target.files[0])} />
      </div>
      {err && <p className="mt-1 text-xs text-red-600">{err}</p>}
    </div>
  );
}
