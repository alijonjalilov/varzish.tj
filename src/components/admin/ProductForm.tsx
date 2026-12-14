"use client";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition } from "react";
import clsx from "clsx";
import { Wand2, Plus, Trash2, ChevronLeft, ChevronRight, Upload, Loader2, Check, X, Video, Save, ExternalLink, Sparkles, GripVertical } from "lucide-react";
import { saveProduct, deleteProduct, type ProductPayload } from "@/app/admin/actions/products";
import { suggestForName, TEMPLATES, ATTRS } from "@/lib/templates";
import { sortSizes } from "@/lib/sizes";
import { stageColors } from "@/lib/color";
import { Card, Btn, Field, inputCls } from "./ui";

type L3 = { tg: string; ru: string; en: string };
type Color = { key: string; id?: number; nameTg: string; nameRu: string; nameEn: string; hex: string; bgFrom: string | null; bgTo: string | null };
type Img = { id?: number; url: string; storageKey?: string | null; colorKey: string | null; width?: number | null; height?: number | null };
type Attr = { key: string; labelTg: string; labelRu: string; labelEn: string; valueTg: string; valueRu: string; valueEn: string };
export type ProductFormState = Omit<ProductPayload, "price" | "oldPrice" | "colors" | "images" | "attributes"> & {
  price: string; oldPrice: string; colors: Color[]; images: Img[]; attributes: Attr[];
};
type Cat = { id: number; name: string; slug: string };
type Brand = { id: number; name: string };

const LANGS = [["ru", "RU"], ["tg", "TJ"], ["en", "EN"]] as const;
const COLOR_PRESETS: Omit<Color, "key" | "bgFrom" | "bgTo">[] = [
  { nameTg: "Сиёҳ", nameRu: "Чёрный", nameEn: "Black", hex: "#1D1D1F" }, { nameTg: "Сафед", nameRu: "Белый", nameEn: "White", hex: "#F2F2F0" },
  { nameTg: "Норанҷӣ", nameRu: "Оранжевый", nameEn: "Orange", hex: "#FF5A1F" }, { nameTg: "Сурх", nameRu: "Красный", nameEn: "Red", hex: "#D62828" },
  { nameTg: "Кабуд", nameRu: "Синий", nameEn: "Blue", hex: "#1C64F2" }, { nameTg: "Осмонӣ", nameRu: "Голубой", nameEn: "Light blue", hex: "#74C0FC" },
  { nameTg: "Сабз", nameRu: "Зелёный", nameEn: "Green", hex: "#2F9E44" }, { nameTg: "Зард", nameRu: "Жёлтый", nameEn: "Yellow", hex: "#FAB005" },
  { nameTg: "Хокистарӣ", nameRu: "Серый", nameEn: "Grey", hex: "#868E96" }, { nameTg: "Гулобӣ", nameRu: "Розовый", nameEn: "Pink", hex: "#E64980" },
  { nameTg: "Бунафш", nameRu: "Фиолетовый", nameEn: "Purple", hex: "#7B2CBF" }, { nameTg: "Қаҳваранг", nameRu: "Коричневый", nameEn: "Brown", hex: "#7A4B2A" },
];
const SIZE_PRESETS = { "Обувь 36–46": ["36", "37", "38", "39", "40", "41", "42", "43", "44", "45", "46"], "Детская обувь": ["28", "29", "30", "31", "32", "33", "34", "35"], "Одежда XS–XXL": ["XS", "S", "M", "L", "XL", "XXL"], "Перчатки (oz)": ["8 oz", "10 oz", "12 oz", "14 oz", "16 oz"] };
const uid = () => Math.random().toString(36).slice(2, 9);
const toDiram = (s: string) => { const n = Number(s.replace(",", ".").replace(/\s/g, "")); return s.trim() === "" ? null : Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : NaN; };

export default function ProductForm({ initial, categories, brands, canDelete, canMedia }: { initial: ProductFormState; categories: Cat[]; brands: Brand[]; canDelete: boolean; canMedia: boolean }) {
  const [f, setF] = useState<ProductFormState>(initial);
  const [lang, setLang] = useState<keyof L3>("ru");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const set = <K extends keyof ProductFormState>(k: K, v: ProductFormState[K]) => setF((x) => ({ ...x, [k]: v }));
  const setL = (k: "name" | "description" | "seoTitle" | "seoDescription", l: keyof L3, v: string) => setF((x) => ({ ...x, [k]: { ...x[k], [l]: v } }));

  // smart suggestions — computed from any filled name, applied only on click
  const nameForAI = f.name.ru || f.name.en || f.name.tg;
  const sug = useMemo(() => (nameForAI.trim().length >= 3 ? suggestForName(nameForAI) : null), [nameForAI]);
  const sugCats = sug ? categories.filter((c) => sug.categories.includes(c.slug) && !f.categoryIds.includes(c.id)) : [];
  const sugAttrs = sug ? sug.attributes.filter((a) => !f.attributes.some((x) => x.key === a.key)) : [];
  const sugSizes = sug ? sug.sizes.filter((s) => !f.sizes.includes(s)) : [];
  const typeChanged = sug?.template && sug.template.key !== f.productType;

  const price = toDiram(f.price); const old = toDiram(f.oldPrice);
  const pct = price != null && old != null && !isNaN(price) && !isNaN(old) && old > price ? Math.round((1 - price / old) * 100) : 0;

  const submit = (statusOverride?: ProductFormState["status"]) => {
    setMsg(null);
    if (price == null || isNaN(price)) { setMsg({ ok: false, text: "Укажите корректную цену" }); return; }
    if (old != null && isNaN(old)) { setMsg({ ok: false, text: "Старая цена указана неверно" }); return; }
    const payload: ProductPayload = { ...f, status: statusOverride ?? f.status, price, oldPrice: old, colors: f.colors, images: f.images, attributes: f.attributes };
    start(async () => {
      const r = await saveProduct(payload);
      if (!r.ok) { setMsg({ ok: false, text: r.error }); window.scrollTo({ top: 0, behavior: "smooth" }); return; }
      setMsg({ ok: true, text: "Сохранено" });
      if (!f.id) router.replace(`/admin/products/${r.id}`); else { set("slug", r.slug); if (statusOverride) set("status", statusOverride); router.refresh(); }
    });
  };

  return (
    <div className="pb-24">
      {msg && <div className={clsx("mb-4 flex items-center gap-2 rounded-xl p-3 text-sm font-medium", msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700")}>{msg.ok ? <Check className="size-4" /> : <X className="size-4" />}{msg.text}</div>}
      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <Card title="Название и описание" actions={<LangTabs lang={lang} setLang={setLang} filled={(l) => !!f.name[l]} />}>
            <Field label={`Название (${lang.toUpperCase()}) *`} hint="Введите название — система предложит тип товара, категорию и характеристики.">
              <input value={f.name[lang]} onChange={(e) => setL("name", lang, e.target.value)} className={inputCls + " h-12 text-base"} placeholder={lang === "ru" ? "Например: Nike Football Boots или Беговая дорожка" : ""} />
            </Field>
            {sug && (sug.template || sugCats.length > 0) && (typeChanged || sugCats.length || sugAttrs.length || sugSizes.length) ? (
              <div className="mt-3 rounded-2xl border border-brand/20 bg-gradient-to-br from-brand-50 to-white p-4">
                <p className="flex items-center gap-2 text-sm font-semibold text-brand-700"><Wand2 className="size-4" />Умные подсказки {sug.template && <span className="rounded-full bg-white px-2 py-0.5 text-xs text-zinc-700 shadow-sm">тип: {sug.template.label.ru}</span>}</p>
                <p className="mt-1 text-xs text-zinc-500">Ничего не применяется автоматически — выберите, что добавить.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {typeChanged && <SugBtn onClick={() => set("productType", sug.template!.key)}>Тип: {sug.template!.label.ru}</SugBtn>}
                  {sugCats.map((c) => <SugBtn key={c.id} onClick={() => set("categoryIds", [...f.categoryIds, c.id])}>+ {c.name}</SugBtn>)}
                  {sugAttrs.length > 0 && <SugBtn onClick={() => set("attributes", [...f.attributes, ...sugAttrs.map((a) => ({ key: a.key, labelTg: a.tg, labelRu: a.ru, labelEn: a.en, valueTg: "", valueRu: "", valueEn: "" }))])}>+ Характеристики: {sugAttrs.map((a) => a.ru).join(", ")}</SugBtn>}
                  {sugSizes.length > 0 && <SugBtn onClick={() => set("sizes", sortSizes([...f.sizes, ...sugSizes]))}>+ Размеры {sugSizes[0]}–{sugSizes[sugSizes.length - 1]}</SugBtn>}
                  {sug.oversized && !f.isOversized && <SugBtn onClick={() => set("isOversized", true)}>Крупногабаритный (доставка договорная)</SugBtn>}
                </div>
              </div>
            ) : null}
            <Field label={`Описание (${lang.toUpperCase()})`} className="mt-4">
              <textarea value={f.description[lang]} onChange={(e) => setL("description", lang, e.target.value)} rows={6} className={inputCls + " h-auto py-3"} />
            </Field>
          </Card>

          <Card title="Цвета" actions={<span className="text-xs text-zinc-400">Переключатель цветов показывается, только если цветов 2 и больше</span>}>
            <div className="space-y-3">
              {f.colors.map((c, i) => {
                const [bf, bt] = stageColors(c.hex, c.bgFrom, c.bgTo);
                return (
                  <div key={c.key} className="grid items-end gap-3 rounded-2xl border border-zinc-200 p-3 md:grid-cols-[auto_1fr_1fr_1fr_auto_auto]">
                    <label className="relative size-12 cursor-pointer overflow-hidden rounded-xl ring-1 ring-black/10" style={{ background: c.hex }} title="Цвет товара">
                      <input type="color" value={c.hex} onChange={(e) => set("colors", f.colors.map((x) => x.key === c.key ? { ...x, hex: e.target.value } : x))} className="absolute inset-0 opacity-0" />
                    </label>
                    {(["nameRu", "nameTg", "nameEn"] as const).map((k) => (
                      <Field key={k} label={k.slice(-2).toUpperCase().replace("TG", "TJ")}><input value={c[k]} onChange={(e) => set("colors", f.colors.map((x) => x.key === c.key ? { ...x, [k]: e.target.value } : x))} className={inputCls} /></Field>
                    ))}
                    <Field label="Фон презентации">
                      <div className="flex items-center gap-1">
                        <span className="h-10 w-14 rounded-lg" style={{ background: `linear-gradient(135deg, ${bf}, ${bt})` }} />
                        <input type="color" value={c.bgFrom ?? bf} onChange={(e) => set("colors", f.colors.map((x) => x.key === c.key ? { ...x, bgFrom: e.target.value, bgTo: x.bgTo ?? bt } : x))} className="h-10 w-8 cursor-pointer rounded" title="Светлый" />
                        <input type="color" value={c.bgTo ?? bt} onChange={(e) => set("colors", f.colors.map((x) => x.key === c.key ? { ...x, bgTo: e.target.value, bgFrom: x.bgFrom ?? bf } : x))} className="h-10 w-8 cursor-pointer rounded" title="Тёмный" />
                        {c.bgFrom && <button type="button" onClick={() => set("colors", f.colors.map((x) => x.key === c.key ? { ...x, bgFrom: null, bgTo: null } : x))} className="text-xs text-zinc-500 underline">авто</button>}
                      </div>
                    </Field>
                    <div className="flex gap-1">
                      <IconBtn disabled={i === 0} onClick={() => set("colors", move(f.colors, i, -1))}><ChevronLeft className="size-4" /></IconBtn>
                      <IconBtn onClick={() => { set("colors", f.colors.filter((x) => x.key !== c.key)); set("images", f.images.map((im) => im.colorKey === c.key ? { ...im, colorKey: null } : im)); }}><Trash2 className="size-4 text-red-600" /></IconBtn>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {COLOR_PRESETS.filter((p) => !f.colors.some((c) => c.hex.toLowerCase() === p.hex.toLowerCase())).map((p) => (
                <button type="button" key={p.hex} onClick={() => set("colors", [...f.colors, { ...p, key: uid(), bgFrom: null, bgTo: null }])} className="flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white py-1 pl-1 pr-3 text-xs font-medium hover:border-zinc-400">
                  <span className="size-5 rounded-full ring-1 ring-black/10" style={{ background: p.hex }} />{p.nameRu}
                </button>
              ))}
              <button type="button" onClick={() => set("colors", [...f.colors, { key: uid(), nameTg: "", nameRu: "", nameEn: "", hex: "#888888", bgFrom: null, bgTo: null }])} className="flex items-center gap-1 rounded-full bg-zinc-900 px-3 py-1 text-xs font-semibold text-white"><Plus className="size-3.5" />Свой цвет</button>
            </div>
          </Card>

          <Card title="Размеры и наличие вариантов">
            <SizeEditor sizes={f.sizes} onChange={(v) => set("sizes", v)} />
            {(f.colors.length > 0 || f.sizes.length > 0) && (
              <div className="mt-4 overflow-x-auto">
                <p className="mb-2 text-xs text-zinc-500">Нажмите на ячейку, чтобы отметить «Нет в наличии» для конкретного варианта.</p>
                <table className="text-sm">
                  <thead><tr><th />{(f.sizes.length ? f.sizes : ["—"]).map((s) => <th key={s} className="px-1 pb-2 font-semibold">{s}</th>)}</tr></thead>
                  <tbody>
                    {(f.colors.length ? f.colors : [{ key: "-", nameRu: "Без цвета", hex: "#ddd" } as Color]).map((c) => (
                      <tr key={c.key}>
                        <td className="whitespace-nowrap pr-3"><span className="mr-2 inline-block size-3 rounded-full align-middle ring-1 ring-black/10" style={{ background: c.hex }} />{c.nameRu || "—"}</td>
                        {(f.sizes.length ? f.sizes : ["-"]).map((s) => {
                          const k = `${c.key}|${s}`; const on = f.availability[k] ?? true;
                          return <td key={s} className="p-0.5"><button type="button" onClick={() => set("availability", { ...f.availability, [k]: !on })} className={clsx("grid h-9 min-w-12 place-items-center rounded-lg px-2 text-xs font-bold", on ? "bg-emerald-50 text-emerald-700" : "bg-zinc-100 text-zinc-400 line-through")}>{on ? "✓" : "нет"}</button></td>;
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card title="Фотографии и видео" actions={!canMedia && <span className="text-xs text-amber-700">Нет права «Управление фотографиями»</span>}>
            <MediaEditor images={f.images} colors={f.colors} disabled={!canMedia} onImages={(v) => set("images", v)} videos={f.videos ?? []} onVideos={(v) => set("videos", v)} />
          </Card>

          <Card title="Характеристики" actions={<span className="text-xs text-zinc-400">Пустые значения не показываются покупателям</span>}>
            <div className="space-y-2">
              {f.attributes.map((a, i) => (
                <div key={a.key + i} className="grid gap-2 rounded-xl border border-zinc-200 p-2 md:grid-cols-[auto_1fr_1fr_1fr_1fr_auto]">
                  <GripVertical className="hidden size-4 self-center text-zinc-300 md:block" />
                  <input value={a.labelRu} onChange={(e) => set("attributes", f.attributes.map((x, j) => j === i ? { ...x, labelRu: e.target.value } : x))} className={inputCls + " font-semibold"} placeholder="Название (RU)" />
                  <input value={a.valueRu} onChange={(e) => set("attributes", f.attributes.map((x, j) => j === i ? { ...x, valueRu: e.target.value } : x))} className={inputCls} placeholder="Значение RU" />
                  <input value={a.valueTg} onChange={(e) => set("attributes", f.attributes.map((x, j) => j === i ? { ...x, valueTg: e.target.value } : x))} className={inputCls} placeholder="Значение TJ" />
                  <input value={a.valueEn} onChange={(e) => set("attributes", f.attributes.map((x, j) => j === i ? { ...x, valueEn: e.target.value } : x))} className={inputCls} placeholder="Value EN" />
                  <div className="flex gap-1"><IconBtn disabled={i === 0} onClick={() => set("attributes", move(f.attributes, i, -1))}><ChevronLeft className="size-4 rotate-90" /></IconBtn><IconBtn onClick={() => set("attributes", f.attributes.filter((_, j) => j !== i))}><Trash2 className="size-4 text-red-600" /></IconBtn></div>
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <select onChange={(e) => { const d = ATTRS[e.target.value]; if (d) set("attributes", [...f.attributes, { key: d.key, labelTg: d.tg, labelRu: d.ru, labelEn: d.en, valueTg: "", valueRu: "", valueEn: "" }]); e.target.value = ""; }} className={inputCls + " w-auto"} defaultValue="">
                <option value="" disabled>+ Из справочника…</option>
                {Object.values(ATTRS).filter((d) => !f.attributes.some((a) => a.key === d.key)).map((d) => <option key={d.key} value={d.key}>{d.ru}</option>)}
              </select>
              <Btn type="button" variant="ghost" onClick={() => set("attributes", [...f.attributes, { key: `custom_${uid()}`, labelTg: "", labelRu: "", labelEn: "", valueTg: "", valueRu: "", valueEn: "" }])}><Plus className="size-4" />Своя характеристика</Btn>
            </div>
          </Card>

          <Card title="SEO" actions={<LangTabs lang={lang} setLang={setLang} filled={(l) => !!f.seoTitle[l]} />}>
            <div className="grid gap-3">
              <Field label={`SEO-заголовок (${lang.toUpperCase()})`} hint="Если пусто — используется название"><input value={f.seoTitle[lang]} onChange={(e) => setL("seoTitle", lang, e.target.value)} className={inputCls} maxLength={120} /></Field>
              <Field label={`Meta description (${lang.toUpperCase()})`}><textarea value={f.seoDescription[lang]} onChange={(e) => setL("seoDescription", lang, e.target.value)} rows={2} maxLength={300} className={inputCls + " h-auto py-2"} /></Field>
              <Field label="Адрес (ЧПУ)" hint="Латиница, цифры и дефис. Пусто — создаётся из названия."><input value={f.slug} onChange={(e) => set("slug", e.target.value)} className={inputCls} /></Field>
            </div>
          </Card>
        </div>

        <div className="space-y-4 xl:sticky xl:top-6 xl:self-start">
          <Card title="Публикация">
            <Field label="Статус">
              <select value={f.status} onChange={(e) => set("status", e.target.value as ProductFormState["status"])} className={inputCls}>
                <option value="DRAFT">Черновик</option><option value="PUBLISHED">Опубликован</option><option value="HIDDEN">Скрыт</option><option value="ARCHIVED">Архив</option>
              </select>
            </Field>
            <Toggle className="mt-3" on={f.inStock} onChange={(v) => set("inStock", v)} label="В наличии" hint="Общий статус товара" />
            <div className="mt-4 flex flex-wrap gap-2">
              <Btn type="button" onClick={() => submit()} disabled={pending} className="flex-1">{pending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}Сохранить</Btn>
              {f.status !== "PUBLISHED" && <Btn type="button" variant="dark" onClick={() => submit("PUBLISHED")} disabled={pending}>Опубликовать</Btn>}
            </div>
            {f.id && f.status === "PUBLISHED" && <a href={`/ru/p/${f.slug}`} target="_blank" className="mt-3 flex items-center gap-1 text-sm font-semibold text-brand"><ExternalLink className="size-4" />Открыть на сайте</a>}
          </Card>
          <Card title="Цена, сомони">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Новая цена *"><input inputMode="decimal" value={f.price} onChange={(e) => set("price", e.target.value)} className={inputCls + " text-lg font-bold"} /></Field>
              <Field label="Старая цена"><input inputMode="decimal" value={f.oldPrice} onChange={(e) => set("oldPrice", e.target.value)} className={inputCls} /></Field>
            </div>
            {pct > 0 && <p className="mt-2 text-sm font-semibold text-brand">Скидка −{pct}% (метка «Скидка» включится автоматически)</p>}
          </Card>
          <Card title="Категории *">
            <div className="flex flex-wrap gap-1.5">
              {categories.map((c) => {
                const on = f.categoryIds.includes(c.id);
                return <button type="button" key={c.id} onClick={() => set("categoryIds", on ? f.categoryIds.filter((x) => x !== c.id) : [...f.categoryIds, c.id])} className={clsx("rounded-full border px-3 py-1.5 text-xs font-semibold transition", on ? "border-brand bg-brand text-white" : "border-zinc-200 bg-white hover:border-zinc-400")}>{on && "✓ "}{c.name}</button>;
              })}
            </div>
            <p className="mt-2 text-xs text-zinc-400">Товар может находиться в нескольких категориях.</p>
          </Card>
          <Card title="Детали">
            <div className="grid gap-3">
              <Field label="Бренд"><select value={f.brandId ?? ""} onChange={(e) => set("brandId", e.target.value ? Number(e.target.value) : null)} className={inputCls}><option value="">— Без бренда —</option>{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>
              <Field label="Артикул (SKU)"><input value={f.sku} onChange={(e) => set("sku", e.target.value)} className={inputCls} /></Field>
              <Field label="Тип товара (шаблон характеристик)"><select value={f.productType ?? ""} onChange={(e) => set("productType", e.target.value || null)} className={inputCls}><option value="">— Не выбран —</option>{TEMPLATES.map((t) => <option key={t.key} value={t.key}>{t.label.ru}</option>)}</select></Field>
            </div>
          </Card>
          <Card title="Метки">
            <div className="space-y-3">
              <Toggle on={f.isBestseller} onChange={(v) => set("isBestseller", v)} label="Хит продаж" />
              <Toggle on={f.isNew} onChange={(v) => set("isNew", v)} label="Новинка" />
              <Toggle on={f.isPopular} onChange={(v) => set("isPopular", v)} label="Популярное" />
              <Toggle on={f.isDiscount} onChange={(v) => set("isDiscount", v)} label="Скидка" />
              <Toggle on={f.showOnHome} onChange={(v) => set("showOnHome", v)} label="Показывать на главной" />
              <Toggle on={f.isOversized} onChange={(v) => set("isOversized", v)} label="Крупногабаритный" hint="Доставка договорная (от 50 смн)" />
            </div>
          </Card>
          {f.id && canDelete && (
            <Btn type="button" variant="danger" className="w-full" onClick={() => { if (confirm("Удалить товар навсегда? Это действие нельзя отменить.")) start(async () => { const r = await deleteProduct(f.id!); if (r.ok) router.replace("/admin/products"); else setMsg({ ok: false, text: r.error ?? "Ошибка" }); }); }}><Trash2 className="size-4" />Удалить товар</Btn>
          )}
        </div>
      </div>
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-zinc-200 bg-white/90 p-3 backdrop-blur lg:left-64">
        <div className="mx-auto flex max-w-[1280px] items-center gap-3">
          <span className="truncate text-sm text-zinc-500">{f.name.ru || "Новый товар"}</span>
          <Btn type="button" onClick={() => submit()} disabled={pending} className="ml-auto">{pending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}Сохранить</Btn>
        </div>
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
export function LangTabs({ lang, setLang, filled }: { lang: keyof L3; setLang: (l: keyof L3) => void; filled: (l: keyof L3) => boolean }) {
  return (
    <div className="flex rounded-xl bg-zinc-100 p-1 text-xs font-bold">
      {LANGS.map(([l, label]) => (
        <button type="button" key={l} onClick={() => setLang(l)} className={clsx("flex items-center gap-1.5 rounded-lg px-3 py-1.5", lang === l ? "bg-white shadow-sm" : "text-zinc-500")}>
          {label}<span className={clsx("size-1.5 rounded-full", filled(l) ? "bg-emerald-500" : "bg-red-400")} />
        </button>
      ))}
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

function SizeEditor({ sizes, onChange }: { sizes: string[]; onChange: (v: string[]) => void }) {
  const [v, setV] = useState("");
  const add = () => { const parts = v.split(/[,;]+/).map((x) => x.trim()).filter(Boolean); if (parts.length) onChange(sortSizes([...sizes, ...parts])); setV(""); };
  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        {sizes.map((s) => <span key={s} className="flex items-center gap-1 rounded-full bg-zinc-900 py-1 pl-3 pr-1 text-xs font-bold text-white">{s}<button type="button" onClick={() => onChange(sizes.filter((x) => x !== s))} className="grid size-5 place-items-center rounded-full hover:bg-white/20"><X className="size-3" /></button></span>)}
        {sizes.length === 0 && <span className="text-sm text-zinc-400">Без размеров — переключатель размеров не будет показан.</span>}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <input value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} placeholder="Размер, напр. 42 или XL (через запятую)" className={inputCls + " max-w-xs"} />
        <Btn type="button" variant="ghost" onClick={add}><Plus className="size-4" />Добавить</Btn>
        {Object.entries(SIZE_PRESETS).map(([k, arr]) => <Btn type="button" variant="ghost" key={k} onClick={() => onChange(sortSizes([...sizes, ...arr]))}>{k}</Btn>)}
        {sizes.length > 0 && <Btn type="button" variant="ghost" onClick={() => onChange([])}>Очистить</Btn>}
      </div>
    </div>
  );
}

function MediaEditor({ images, colors, onImages, videos, onVideos, disabled }: { images: Img[]; colors: Color[]; onImages: (v: Img[]) => void; videos: { id?: number; url: string; storageKey?: string | null }[]; onVideos: (v: { id?: number; url: string; storageKey?: string | null }[]) => void; disabled: boolean }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const [yt, setYt] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const vinput = useRef<HTMLInputElement>(null);
  const [targetColor, setTargetColor] = useState<string | null>(colors[0]?.key ?? null);

  const upload = async (files: FileList | File[], kind: "image" | "video") => {
    if (disabled) return;
    setBusy(true); setErr(null);
    const fd = new FormData(); fd.set("scope", "product");
    [...files].forEach((f) => fd.append("file", f));
    try {
      const r = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "Ошибка загрузки");
      if (kind === "image") onImages([...images, ...j.files.filter((x: { kind: string }) => x.kind === "image").map((x: { url: string; key: string; width: number; height: number }) => ({ url: x.url, storageKey: x.key, width: x.width, height: x.height, colorKey: targetColor }))]);
      else onVideos([...videos, ...j.files.filter((x: { kind: string }) => x.kind === "video").map((x: { url: string; key: string }) => ({ url: x.url, storageKey: x.key }))]);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <div className={clsx(disabled && "pointer-events-none opacity-60")}>
      {colors.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-zinc-500">Загружать для цвета:</span>
          <button type="button" onClick={() => setTargetColor(null)} className={clsx("rounded-full border px-3 py-1 text-xs font-semibold", targetColor === null ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-200")}>Все цвета</button>
          {colors.map((c) => <button type="button" key={c.key} onClick={() => setTargetColor(c.key)} className={clsx("flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold", targetColor === c.key ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-200")}><span className="size-3 rounded-full ring-1 ring-black/10" style={{ background: c.hex }} />{c.nameRu || "—"}</button>)}
        </div>
      )}
      <div onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); upload(e.dataTransfer.files, "image"); }}
        onClick={() => input.current?.click()} className={clsx("grid cursor-pointer place-items-center rounded-2xl border-2 border-dashed p-6 text-center transition", drag ? "border-brand bg-brand-50" : "border-zinc-200 hover:border-zinc-400")}>
        {busy ? <Loader2 className="size-6 animate-spin text-brand" /> : <Upload className="size-6 text-zinc-400" />}
        <p className="mt-2 text-sm font-medium">Перетащите фото или нажмите, чтобы выбрать</p>
        <p className="text-xs text-zinc-400">JPG, PNG, WebP до 15 МБ. Сжимаются автоматически. Лучше всего — PNG/WebP с прозрачным фоном.</p>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple hidden onChange={(e) => e.target.files && upload(e.target.files, "image")} />
      </div>
      {err && <p className="mt-2 text-sm text-red-600">{err}</p>}
      {images.length > 0 && (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {images.map((im, i) => {
            const col = colors.find((c) => c.key === im.colorKey);
            return (
              <div key={im.url} className="group rounded-2xl border border-zinc-200 bg-white p-2">
                <div className="relative aspect-square overflow-hidden rounded-xl" style={{ background: col ? `linear-gradient(135deg, ${stageColors(col.hex, col.bgFrom, col.bgTo).join(",")})` : "#f4f4f5" }}>
                  <Image src={im.url} alt="" fill sizes="200px" className="object-contain p-2" />
                  {i === 0 && <span className="absolute left-2 top-2 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold">ГЛАВНОЕ</span>}
                </div>
                <select value={im.colorKey ?? ""} onChange={(e) => onImages(images.map((x, j) => j === i ? { ...x, colorKey: e.target.value || null } : x))} className={inputCls + " mt-2 h-8 text-xs"}>
                  <option value="">Все цвета</option>{colors.map((c) => <option key={c.key} value={c.key}>{c.nameRu || c.hex}</option>)}
                </select>
                <div className="mt-2 flex justify-between">
                  <div className="flex gap-1"><IconBtn disabled={i === 0} onClick={() => onImages(move(images, i, -1))}><ChevronLeft className="size-4" /></IconBtn><IconBtn disabled={i === images.length - 1} onClick={() => onImages(move(images, i, 1))}><ChevronRight className="size-4" /></IconBtn></div>
                  <IconBtn onClick={() => onImages(images.filter((_, j) => j !== i))}><Trash2 className="size-4 text-red-600" /></IconBtn>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <div className="mt-6 border-t border-zinc-100 pt-4">
        <p className="mb-2 flex items-center gap-2 text-sm font-semibold"><Video className="size-4" />Видео</p>
        {videos.map((v, i) => <div key={v.url} className="mb-2 flex items-center gap-2 text-sm"><span className="flex-1 truncate rounded-lg bg-zinc-50 px-3 py-2">{v.url}</span><IconBtn onClick={() => onVideos(videos.filter((_, j) => j !== i))}><Trash2 className="size-4 text-red-600" /></IconBtn></div>)}
        <div className="flex flex-wrap gap-2">
          <input value={yt} onChange={(e) => setYt(e.target.value)} placeholder="Ссылка YouTube" className={inputCls + " max-w-sm"} />
          <Btn type="button" variant="ghost" onClick={() => { if (/^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//.test(yt)) { onVideos([...videos, { url: yt }]); setYt(""); } else setErr("Вставьте ссылку YouTube вида https://youtu.be/…"); }}>Добавить</Btn>
          <Btn type="button" variant="ghost" onClick={() => vinput.current?.click()}><Upload className="size-4" />Загрузить MP4</Btn>
          <input ref={vinput} type="file" accept="video/mp4,video/webm,video/quicktime" hidden onChange={(e) => e.target.files && upload(e.target.files, "video")} />
        </div>
      </div>
    </div>
  );
}
