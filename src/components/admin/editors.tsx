"use client";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import clsx from "clsx";
import { PasswordInput } from "@/components/admin/PasswordInput";
import { BulkBar, BulkBox, BulkAll, Switch } from "@/components/admin/OrdersBulk";
import { Loader2, Upload, Trash2, ChevronUp, ChevronDown, Check, X, Plus, Eye, EyeOff, Search, Home, Reply, Pencil, ShieldCheck } from "lucide-react";
import * as A from "@/app/admin/actions/manage";
import { SportIcon, SPORT_ICON_KEYS, AdvIcon, ADV_ICON_KEYS } from "@/components/icons";
import { Btn, Field, inputCls } from "./ui";
import { LangTabs, Toggle } from "./ProductForm";

type L3 = { tg: string; ru: string; en: string };
type Res = { ok: boolean; error?: string };

/** Runs a server action, shows errors, refreshes the page. */
export function useAct() {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const router = useRouter();
  const run = (fn: () => Promise<Res>, onOk?: () => void) => start(async () => {
    setErr(null); setOk(false);
    const r = await fn();
    if (r.ok) { setOk(true); onOk?.(); router.refresh(); setTimeout(() => setOk(false), 1800); } else setErr(r.error ?? "Ошибка");
  });
  return { pending, err, ok, run, setErr };
}
export function Status({ err, ok }: { err: string | null; ok: boolean }) {
  if (err) return <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>;
  if (ok) return <p className="flex items-center gap-1 text-sm font-medium text-emerald-700"><Check className="size-4" />Сохранено</p>;
  return null;
}
export function ActBtn({ fn, children, variant = "ghost", confirmText, className, title }: { fn: () => Promise<Res>; children: React.ReactNode; variant?: "primary" | "dark" | "ghost" | "danger"; confirmText?: string; className?: string; title?: string }) {
  const { pending, err, run } = useAct();
  return (
    <span className="inline-flex flex-col">
      <Btn type="button" title={title} variant={variant} className={className} disabled={pending} onClick={() => { if (!confirmText || confirm(confirmText)) run(fn); }}>{pending ? <Loader2 className="size-4 animate-spin" /> : children}</Btn>
      {err && <span className="mt-1 max-w-xs text-xs text-red-600">{err}</span>}
    </span>
  );
}

export function L3Input({ value, onChange, label, textarea, rows = 3 }: { value: L3; onChange: (v: L3) => void; label: string; textarea?: boolean; rows?: number }) {
  const [lang, setLang] = useState<keyof L3>("ru");
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2"><span className="text-xs font-semibold uppercase tracking-wide text-zinc-500">{label}</span><LangTabs lang={lang} setLang={setLang} filled={(l) => !!value[l]} /></div>
      {textarea ? <textarea rows={rows} value={value[lang]} onChange={(e) => onChange({ ...value, [lang]: e.target.value })} className={inputCls + " h-auto py-2"} />
        : <input value={value[lang]} onChange={(e) => onChange({ ...value, [lang]: e.target.value })} className={inputCls} />}
    </div>
  );
}

export function ImageUpload({ value, onChange, scope, className }: { value: string | null; onChange: (v: string | null) => void; scope: "category" | "banner"; className?: string }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const ref = useRef<HTMLInputElement>(null);
  const up = async (f: File) => {
    setBusy(true); setErr(null);
    const fd = new FormData(); fd.set("scope", scope); fd.append("file", f);
    const r = await fetch("/api/admin/upload", { method: "POST", body: fd });
    const j = await r.json(); setBusy(false);
    if (!r.ok) setErr(j.error); else onChange(j.files[0].url);
  };
  return (
    <div className={className}>
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => ref.current?.click()} className="relative grid size-20 shrink-0 place-items-center overflow-hidden rounded-xl border-2 border-dashed border-zinc-200 bg-zinc-50 hover:border-zinc-400">
          {value ? <Image src={value} alt="" fill sizes="80px" className="object-contain p-1" /> : busy ? <Loader2 className="size-5 animate-spin" /> : <Upload className="size-5 text-zinc-400" />}
        </button>
        <div className="text-xs text-zinc-500">
          <button type="button" onClick={() => ref.current?.click()} className="font-semibold text-zinc-900">{value ? "Заменить" : "Загрузить"}</button>
          {value && <> · <button type="button" onClick={() => onChange(null)} className="text-red-600">Удалить</button></>}
          <p>PNG/WebP с прозрачным фоном смотрится лучше всего</p>
        </div>
      </div>
      {err && <p className="mt-1 text-xs text-red-600">{err}</p>}
      <input ref={ref} type="file" hidden accept="image/png,image/jpeg,image/webp" onChange={(e) => e.target.files?.[0] && up(e.target.files[0])} />
    </div>
  );
}

/* ---------------------------------- Categories ---------------------------------- */
export type CatRow = { id?: number; slug: string; icon: string; color: string; imageUrl: string | null; isActive: boolean; name: L3; description: L3; count?: number };
export function CategoryEditor({ initial, onDone }: { initial: CatRow; onDone?: () => void }) {
  const [c, setC] = useState(initial);
  const { pending, err, ok, run } = useAct();
  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <L3Input label="Название *" value={c.name} onChange={(name) => setC({ ...c, name })} />
        <Field label="Адрес (ЧПУ)" hint="Пусто — из английского названия"><input value={c.slug} onChange={(e) => setC({ ...c, slug: e.target.value })} className={inputCls} /></Field>
      </div>
      <L3Input label="Описание (для SEO и страницы категории)" value={c.description} onChange={(description) => setC({ ...c, description })} textarea rows={2} />
      <div className="grid gap-4 md:grid-cols-[auto_1fr_auto]">
        <Field label="Цвет карточки"><input type="color" value={c.color} onChange={(e) => setC({ ...c, color: e.target.value })} className="h-10 w-16 cursor-pointer rounded-lg" /></Field>
        <Field label="Иконка">
          <div className="flex flex-wrap gap-1">{SPORT_ICON_KEYS.map((k) => <button type="button" key={k} title={k} onClick={() => setC({ ...c, icon: k })} className={clsx("grid size-9 place-items-center rounded-lg", c.icon === k ? "bg-zinc-900 text-white" : "bg-zinc-100 hover:bg-zinc-200")}><SportIcon name={k} className="size-[18px]" /></button>)}</div>
        </Field>
        <Field label="Фото (необязательно)"><ImageUpload value={c.imageUrl} onChange={(imageUrl) => setC({ ...c, imageUrl })} scope="category" /></Field>
      </div>
      <Toggle on={c.isActive} onChange={(isActive) => setC({ ...c, isActive })} label="Показывать на сайте" className="max-w-xs" />
      <div className="flex items-center gap-3">
        <Btn type="button" disabled={pending} onClick={() => run(() => A.saveCategory(c), onDone)}>{pending && <Loader2 className="size-4 animate-spin" />}Сохранить</Btn>
        <Status err={err} ok={ok} />
      </div>
    </div>
  );
}
export function CategoryList({ rows, isOwner }: { rows: CatRow[]; isOwner: boolean }) {
  const [open, setOpen] = useState<number | "new" | null>(null);
  return (
    <div className="space-y-2">
      <Btn type="button" onClick={() => setOpen(open === "new" ? null : "new")}><Plus className="size-4" />Новая категория</Btn>
      {open === "new" && <div className="rounded-2xl border border-brand/30 bg-white p-5"><CategoryEditor initial={{ slug: "", icon: "dumbbell", color: "#FF3203", imageUrl: null, isActive: true, name: { tg: "", ru: "", en: "" }, description: { tg: "", ru: "", en: "" } }} onDone={() => setOpen(null)} /></div>}
      {rows.map((c, i) => (
        <div key={c.id} className="rounded-2xl border border-zinc-200 bg-white">
          <div className="flex items-center gap-3 p-3">
            <span className="grid size-10 place-items-center rounded-xl text-white" style={{ background: c.color }}><SportIcon name={c.icon} className="size-5" /></span>
            <button type="button" onClick={() => setOpen(open === c.id ? null : c.id!)} className="min-w-0 flex-1 text-left">
              <span className="block font-semibold">{c.name.ru} {!c.isActive && <span className="text-xs font-normal text-amber-700">(скрыта)</span>}</span>
              <span className="text-xs text-zinc-500">{c.name.tg} · {c.name.en} · /{c.slug} · {c.count} товаров</span>
            </button>
            <ActBtn fn={() => A.moveCategory(c.id!, -1)} className="size-9 px-0" title="Выше"><ChevronUp className="size-4" /></ActBtn>
            <ActBtn fn={() => A.moveCategory(c.id!, 1)} className="size-9 px-0" title="Ниже"><ChevronDown className="size-4" /></ActBtn>
            {isOwner && i >= 0 && <ActBtn fn={() => A.deleteCategory(c.id!)} variant="danger" className="size-9 px-0" confirmText={`Удалить категорию «${c.name.ru}»?`} title="Удалить"><Trash2 className="size-4" /></ActBtn>}
          </div>
          {open === c.id && <div className="border-t border-zinc-100 p-5"><CategoryEditor initial={c} onDone={() => setOpen(null)} /></div>}
        </div>
      ))}
    </div>
  );
}

/* ---------------------------------- Brands ---------------------------------- */
export function BrandManager({ rows, isOwner }: { rows: { id: number; name: string; count: number }[]; isOwner: boolean }) {
  const [name, setName] = useState("");
  const { pending, err, run } = useAct();
  return (
    <div className="space-y-3">
      <div className="flex gap-2"><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Название бренда" className={inputCls + " max-w-sm"} /><Btn type="button" disabled={pending || !name.trim()} onClick={() => run(() => A.saveBrand({ name }), () => setName(""))}><Plus className="size-4" />Добавить</Btn></div>
      {err && <p className="text-sm text-red-600">{err}</p>}
      <div className="divide-y divide-zinc-100 rounded-2xl border border-zinc-200 bg-white">
        {rows.map((b) => <BrandRow key={b.id} b={b} isOwner={isOwner} />)}
        {rows.length === 0 && <p className="p-6 text-center text-sm text-zinc-400">Брендов пока нет</p>}
      </div>
    </div>
  );
}
function BrandRow({ b, isOwner }: { b: { id: number; name: string; count: number }; isOwner: boolean }) {
  const [v, setV] = useState(b.name);
  const { pending, err, run } = useAct();
  return (
    <div className="flex flex-wrap items-center gap-2 p-3">
      <input value={v} onChange={(e) => setV(e.target.value)} className={inputCls + " max-w-xs"} />
      <span className="text-sm text-zinc-500">{b.count} товаров</span>
      {v !== b.name && <Btn type="button" disabled={pending} onClick={() => run(() => A.saveBrand({ id: b.id, name: v }))}>Сохранить</Btn>}
      {isOwner && <span className="ml-auto"><ActBtn fn={() => A.deleteBrand(b.id)} variant="danger" confirmText={`Удалить бренд «${b.name}»? У товаров бренд будет очищен.`}><Trash2 className="size-4" /></ActBtn></span>}
      {err && <span className="text-xs text-red-600">{err}</span>}
    </div>
  );
}

/* ---------------------------------- Orders ---------------------------------- */
const STATUS_LIST = [["NEW", "Новый"], ["CONFIRMED", "Подтверждён"], ["PREPARING", "Готовится"], ["SHIPPED", "Передан доставке"], ["DELIVERED", "Доставлен"], ["CANCELLED", "Отменён"]] as const;
export function OrderControls({ id, status, fee, feePending, method }: { id: number; status: string; fee: number | null; feePending: boolean; method: string }) {
  const [st, setSt] = useState(status);
  const [f, setF] = useState(fee != null ? String(fee / 100) : "");
  const [note, setNote] = useState("");
  const s1 = useAct(); const s2 = useAct(); const s3 = useAct();
  useEffect(() => setSt(status), [status]);
  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">Статус заказа</p>
        <div className="flex flex-wrap gap-1.5">
          {STATUS_LIST.map(([k, l]) => <button type="button" key={k} onClick={() => setSt(k)} className={clsx("rounded-full border px-3 py-1.5 text-xs font-semibold", st === k ? (k === "CANCELLED" ? "border-red-600 bg-red-600 text-white" : "border-zinc-900 bg-zinc-900 text-white") : "border-zinc-200 hover:border-zinc-400")}>{l}</button>)}
        </div>
        {st !== status && <Btn type="button" className="mt-3" disabled={s1.pending} onClick={() => s1.run(() => A.setOrderStatus(id, st as "NEW"))}>{s1.pending && <Loader2 className="size-4 animate-spin" />}Применить статус</Btn>}
        <div className="mt-2"><Status err={s1.err} ok={s1.ok} /></div>
      </div>
      {method !== "PICKUP" && (
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">Стоимость доставки, смн {feePending && <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 normal-case text-amber-800">Уточняется</span>}</p>
          <div className="flex gap-2"><input inputMode="decimal" value={f} onChange={(e) => setF(e.target.value)} placeholder="например, 50" className={inputCls + " max-w-[160px]"} />
            <Btn type="button" variant="dark" disabled={s2.pending || f.trim() === ""} onClick={() => { const n = Math.round(Number(f.replace(",", ".")) * 100); if (Number.isFinite(n) && n >= 0) s2.run(() => A.setDeliveryFee(id, n)); else s2.setErr("Неверная сумма"); }}>Установить</Btn></div>
          <p className="mt-1 text-xs text-zinc-400">После установки покупатель увидит окончательную сумму на странице заказа.</p>
          <div className="mt-2"><Status err={s2.err} ok={s2.ok} /></div>
        </div>
      )}
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">Внутренний комментарий</p>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className={inputCls + " h-auto py-2"} placeholder="Видят только сотрудники" />
        <Btn type="button" variant="ghost" className="mt-2" disabled={s3.pending || !note.trim()} onClick={() => s3.run(() => A.addOrderNote(id, note), () => setNote(""))}>Добавить комментарий</Btn>
        <Status err={s3.err} ok={false} />
      </div>
    </div>
  );
}

/* ---------------------------------- Reviews ---------------------------------- */
export function ReviewActions({ id, status, reply, showOnHome }: { id: number; status: string; reply: string | null; showOnHome: boolean }) {
  const [open, setOpen] = useState(false);
  const [r, setR] = useState(reply ?? "");
  const a = useAct();
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {status !== "PUBLISHED" && <ActBtn fn={() => A.moderateReview(id, "publish")} variant="primary"><Check className="size-4" />Опубликовать</ActBtn>}
        {status !== "HIDDEN" && <ActBtn fn={() => A.moderateReview(id, "hide")}><EyeOff className="size-4" />Скрыть</ActBtn>}
        <ActBtn fn={() => A.moderateReview(id, showOnHome ? "unhome" : "home")}><Home className="size-4" />{showOnHome ? "Убрать с главной" : "На главную"}</ActBtn>
        <Btn type="button" variant="ghost" onClick={() => setOpen(!open)}><Reply className="size-4" />Ответить</Btn>
        <ActBtn fn={() => A.moderateReview(id, "delete")} variant="danger" confirmText="Удалить отзыв навсегда?"><Trash2 className="size-4" /></ActBtn>
      </div>
      {open && (
        <div className="flex flex-col gap-2">
          <textarea value={r} onChange={(e) => setR(e.target.value)} rows={2} className={inputCls + " h-auto py-2"} placeholder="Ответ магазина (будет виден на сайте)" />
          <div className="flex items-center gap-2"><Btn type="button" disabled={a.pending} onClick={() => a.run(() => A.replyReview(id, r))}>Сохранить ответ</Btn><Status err={a.err} ok={a.ok} /></div>
        </div>
      )}
    </div>
  );
}

/* ---------------------------------- Delivery ---------------------------------- */
export function DeliveryForm({ initial }: { initial: { dushanbeFee: number; oversizedFromFee: number; dushanbeEnabled: boolean; regionsEnabled: boolean; pickupEnabled: boolean; pickupAddress: L3; pickupHours: L3; onlinePayEnabled: boolean; alifNumber: string; dcNumber: string } }) {
  const [d, setD] = useState({ ...initial, dushanbeFeeS: String(initial.dushanbeFee / 100), oversizedS: String(initial.oversizedFromFee / 100) });
  const { pending, err, ok, run } = useAct();
  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-zinc-200 p-4">
          <Toggle on={d.dushanbeEnabled} onChange={(v) => setD({ ...d, dushanbeEnabled: v })} label="Доставка по Душанбе" />
          <Field label="Стоимость, смн"><input inputMode="decimal" value={d.dushanbeFeeS} onChange={(e) => setD({ ...d, dushanbeFeeS: e.target.value })} className={inputCls} /></Field>
        </div>
        <div className="space-y-3 rounded-2xl border border-zinc-200 p-4">
          <Toggle on={d.regionsEnabled} onChange={(v) => setD({ ...d, regionsEnabled: v })} label="Доставка в другие города и районы" hint="Доставляем до такси/перевозчика — цена как по Душанбе" />
          <Field label="Крупногабаритные товары: «ориентировочно от», смн"><input inputMode="decimal" value={d.oversizedS} onChange={(e) => setD({ ...d, oversizedS: e.target.value })} className={inputCls} /></Field>
        </div>
      </div>
      <div className="space-y-3 rounded-2xl border border-zinc-200 p-4">
        <Toggle on={d.pickupEnabled} onChange={(v) => setD({ ...d, pickupEnabled: v })} label="Самовывоз (бесплатно)" className="max-w-md" />
        <L3Input label="Адрес пункта самовывоза" value={d.pickupAddress} onChange={(pickupAddress) => setD({ ...d, pickupAddress })} />
        <L3Input label="Часы работы пункта" value={d.pickupHours} onChange={(pickupHours) => setD({ ...d, pickupHours })} />
        {!d.pickupAddress.ru && <p className="text-xs text-amber-700">Пока адрес пустой, покупатели увидят: «Адрес уточнит менеджер после подтверждения».</p>}
      </div>
      <div className="space-y-3 rounded-2xl border border-zinc-200 p-4">
        <Toggle on={d.onlinePayEnabled} onChange={(v) => setD({ ...d, onlinePayEnabled: v })} label="Оплата онлайн (Алиф, Душанбе Сити)" hint="Покупатель видит номер и переводит сам. Поступление денег проверяйте в приложении банка." className="max-w-xl" />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Номер Алиф для перевода"><input value={d.alifNumber} onChange={(e) => setD({ ...d, alifNumber: e.target.value })} placeholder="Пока пусто" className={inputCls} /></Field>
          <Field label="Номер Душанбе Сити для перевода"><input value={d.dcNumber} onChange={(e) => setD({ ...d, dcNumber: e.target.value })} placeholder="Пока пусто" className={inputCls} /></Field>
        </div>
        {(!d.alifNumber || !d.dcNumber) && <p className="text-xs text-amber-700">Пока номер пустой, покупатель увидит: «Номер для перевода сообщим при подтверждении заказа».</p>}
      </div>
      <div className="flex items-center gap-3">
        <Btn type="button" disabled={pending} onClick={() => run(() => A.saveDelivery({ ...d, dushanbeFee: Math.round(Number(d.dushanbeFeeS.replace(",", ".")) * 100), oversizedFromFee: Math.round(Number(d.oversizedS.replace(",", ".")) * 100) }))}>{pending && <Loader2 className="size-4 animate-spin" />}Сохранить</Btn>
        <Status err={err} ok={ok} />
      </div>
    </div>
  );
}

/* ---------------------------------- Settings ---------------------------------- */
type SettingsT = Parameters<typeof A.saveSettings>[0];
export function SettingsForm({ initial }: { initial: SettingsT }) {
  const [d, setD] = useState(initial);
  const { pending, err, ok, run } = useAct();
  const L = (k: keyof SettingsT, label: string, textarea?: boolean, rows?: number) => <L3Input label={label} value={d[k] as L3} onChange={(v) => setD({ ...d, [k]: v })} textarea={textarea} rows={rows} />;
  return (
    <div className="space-y-6">
      <section className="grid gap-4 rounded-2xl border border-zinc-200 bg-white p-5 md:grid-cols-2">
        <h2 className="font-semibold md:col-span-2">Контакты</h2>
        <Field label="Название магазина"><input value={d.storeName} onChange={(e) => setD({ ...d, storeName: e.target.value })} className={inputCls} /></Field>
        <Field label="Email"><input value={d.email} onChange={(e) => setD({ ...d, email: e.target.value })} className={inputCls} /></Field>
        <Field label="Телефон"><input value={d.phone} onChange={(e) => setD({ ...d, phone: e.target.value })} placeholder="+992 …" className={inputCls} /></Field>
        <Field label="Телефон 2"><input value={d.phone2} onChange={(e) => setD({ ...d, phone2: e.target.value })} className={inputCls} /></Field>
        <Toggle on={!!d.showPhones} onChange={(v) => setD({ ...d, showPhones: v })} label="Показывать телефоны на сайте" hint="Пока выключено — номера и WhatsApp нигде на сайте не видны" className="md:col-span-2 max-w-xl" />
        {L("address", "Адрес")}
        {L("workingHours", "Часы работы")}
      </section>
      <section className="grid gap-4 rounded-2xl border border-zinc-200 bg-white p-5 md:grid-cols-3">
        <h2 className="font-semibold md:col-span-3">Социальные сети</h2>
        {(["instagram", "telegram", "whatsapp", "facebook", "tiktok"] as const).map((k) => (
          <Field key={k} label={k} hint={k === "whatsapp" ? "номер или ссылка" : k === "telegram" ? "@username или ссылка" : "ссылка https://"}><input value={d.socials[k]} onChange={(e) => setD({ ...d, socials: { ...d.socials, [k]: e.target.value } })} className={inputCls} /></Field>
        ))}
      </section>
      <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5">
        <h2 className="font-semibold">Информационные страницы</h2>
        {L("about", "О магазине", true, 4)}
        {L("deliveryInfo", "Доставка и оплата (каждый абзац с новой строки)", true, 6)}
        {L("privacy", "Политика конфиденциальности", true, 6)}
        {L("terms", "Условия использования", true, 6)}
        {L("returns", "Возврат и обмен (если пусто — ссылка на сайте не показывается)", true, 6)}
        {L("seller", "Сведения о продавце: ИП/ООО, ИНН, адрес (показываются внизу сайта)", false, 1)}
      </section>
      <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5">
        <h2 className="font-semibold">SEO главной страницы</h2>
        <p className="text-sm text-zinc-500">Это то, что люди видят в Google и Яндексе: заголовок — синяя строка в поиске и название вкладки, описание — 1–2 предложения под ней. Пишите по-русски, перевод сделается сам.</p>
        {L("seoTitle", "Заголовок (title)")}
        {L("seoDescription", "Описание (meta description)", true, 2)}
      </section>
      <div className="sticky bottom-0 flex items-center gap-3 border-t border-zinc-200 bg-zinc-50/90 py-3 backdrop-blur">
        <Btn type="button" disabled={pending} onClick={() => run(() => A.saveSettings(d))}>{pending && <Loader2 className="size-4 animate-spin" />}Сохранить настройки</Btn>
        <Status err={err} ok={ok} />
      </div>
    </div>
  );
}

/* ---------------------------------- Product picker ---------------------------------- */
type PP = { id: number; name: string; price: number; image: string | null };
export function ProductPicker({ value, onChange, max = 24, single }: { value: PP[]; onChange: (v: PP[]) => void; max?: number; single?: boolean }) {
  const [q, setQ] = useState("");
  const [res, setRes] = useState<PP[]>([]);
  useEffect(() => {
    if (q.trim().length < 2) { setRes([]); return; }
    const t = setTimeout(() => A.findProducts(q).then(setRes), 250);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {value.map((p, i) => (
          <span key={p.id} className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-white py-1 pl-1 pr-2 text-xs">
            <span className="relative size-8 overflow-hidden rounded-lg bg-zinc-100">{p.image && <Image src={p.image} alt="" fill sizes="32px" className="object-contain" />}</span>
            <span className="max-w-[160px] truncate font-medium">{p.name}</span>
            {!single && i > 0 && <button type="button" onClick={() => { const a = [...value]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; onChange(a); }} title="Левее">←</button>}
            <button type="button" onClick={() => onChange(value.filter((x) => x.id !== p.id))}><X className="size-3.5 text-zinc-400 hover:text-red-600" /></button>
          </span>
        ))}
      </div>
      {(!single || value.length === 0) && value.length < max && (
        <div className="relative mt-2 max-w-md">
          <Search className="absolute left-3 top-2.5 size-4 text-zinc-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Найти опубликованный товар…" className={inputCls + " pl-9"} />
          {res.length > 0 && (
            <div className="absolute z-10 mt-1 max-h-72 w-full overflow-y-auto rounded-xl border border-zinc-200 bg-white p-1 shadow-xl">
              {res.filter((r) => !value.some((v) => v.id === r.id)).map((r) => (
                <button type="button" key={r.id} onClick={() => { onChange(single ? [r] : [...value, r]); setQ(""); setRes([]); }} className="flex w-full items-center gap-2 rounded-lg p-1.5 text-left text-sm hover:bg-zinc-50">
                  <span className="relative size-9 shrink-0 overflow-hidden rounded-lg bg-zinc-100">{r.image && <Image src={r.image} alt="" fill sizes="36px" className="object-contain" />}</span>
                  <span className="flex-1 truncate">{r.name}</span><span className="text-xs text-zinc-500">{r.price / 100} смн</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------------------------------- Homepage sections ---------------------------------- */
const TYPE_LABEL: Record<string, string> = { HERO: "Рекламный экран (баннеры)", CATEGORIES: "Категории спорта", FEATURED: "Выбор магазина (товары «На главной»)", BESTSELLERS: "Хиты продаж", NEW_ARRIVALS: "Новинки", COLLECTION: "Подборка по виду спорта", ADVANTAGES: "Преимущества", REVIEWS: "Отзывы покупателей", CONTACTS: "Контакты" };
type Sec = { id: number; type: string; isVisible: boolean; categoryId: number | null; t: Record<"tg" | "ru" | "en", { title: string; subtitle: string; items?: { icon: string; title: string; text: string }[] }>; products: PP[] };
export function SectionsManager({ sections, categories }: { sections: Sec[]; categories: { id: number; name: string }[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const [newCat, setNewCat] = useState<number | "">("");
  return (
    <div className="space-y-2">
      {sections.map((s, i) => (
        <div key={s.id} className={clsx("rounded-2xl border bg-white", s.isVisible ? "border-zinc-200" : "border-dashed border-zinc-300 opacity-70")}>
          <div className="flex items-center gap-3 p-3">
            <span className="grid size-8 place-items-center rounded-lg bg-zinc-100 text-xs font-bold">{i + 1}</span>
            <button type="button" onClick={() => setOpen(open === s.id ? null : s.id)} className="min-w-0 flex-1 text-left">
              <span className="block font-semibold">{TYPE_LABEL[s.type]}{s.type === "COLLECTION" && `: ${categories.find((c) => c.id === s.categoryId)?.name ?? "—"}`}</span>
              <span className="block truncate text-xs text-zinc-500">{s.t.ru.title || "заголовок по умолчанию"}{s.products.length ? ` · выбрано товаров: ${s.products.length}` : ""}</span>
            </button>
            <ActBtn fn={() => A.saveSection({ id: s.id, isVisible: !s.isVisible, categoryId: s.categoryId, t: s.t, productIds: s.products.map((p) => p.id) })} className="size-9 px-0" title={s.isVisible ? "Скрыть" : "Показать"}>{s.isVisible ? <Eye className="size-4" /> : <EyeOff className="size-4" />}</ActBtn>
            <ActBtn fn={() => A.moveSection(s.id, -1)} className="size-9 px-0" title="Выше"><ChevronUp className="size-4" /></ActBtn>
            <ActBtn fn={() => A.moveSection(s.id, 1)} className="size-9 px-0" title="Ниже"><ChevronDown className="size-4" /></ActBtn>
            {s.type === "COLLECTION" && <ActBtn fn={() => A.deleteSection(s.id)} variant="danger" className="size-9 px-0" confirmText="Удалить подборку?"><Trash2 className="size-4" /></ActBtn>}
          </div>
          {open === s.id && <div className="border-t border-zinc-100 p-5"><SectionEditor s={s} categories={categories} /></div>}
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-dashed border-zinc-300 p-3">
        <span className="text-sm font-medium">Новая подборка «Всё для…»:</span>
        <select value={newCat} onChange={(e) => setNewCat(e.target.value ? Number(e.target.value) : "")} className={inputCls.replace("w-full ", "") + " w-auto"}><option value="">Выберите вид спорта</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <ActBtn fn={() => newCat ? A.addCollection(newCat) : Promise.resolve({ ok: false, error: "Выберите категорию" })} variant="dark"><Plus className="size-4" />Добавить</ActBtn>
      </div>
    </div>
  );
}
function SectionEditor({ s, categories }: { s: Sec; categories: { id: number; name: string }[] }) {
  const [d, setD] = useState(s);
  const { pending, err, ok, run } = useAct();
  const T = (k: "title" | "subtitle"): L3 => ({ tg: d.t.tg[k], ru: d.t.ru[k], en: d.t.en[k] });
  const setT = (k: "title" | "subtitle", v: L3) => setD({ ...d, t: { tg: { ...d.t.tg, [k]: v.tg }, ru: { ...d.t.ru, [k]: v.ru }, en: { ...d.t.en, [k]: v.en } } });
  const [lang, setLang] = useState<keyof L3>("ru");
  const items = d.t[lang].items ?? [];
  const setItems = (v: typeof items) => setD({ ...d, t: { ...d.t, [lang]: { ...d.t[lang], items: v } } });
  return (
    <div className="space-y-4">
      {d.type !== "HERO" && <div className="grid gap-4 md:grid-cols-2"><L3Input label="Заголовок (пусто — по умолчанию)" value={T("title")} onChange={(v) => setT("title", v)} /><L3Input label="Подзаголовок" value={T("subtitle")} onChange={(v) => setT("subtitle", v)} /></div>}
      {d.type === "HERO" && <p className="text-sm text-zinc-500">Содержимое рекламного экрана редактируется в разделе <a href="/admin/banners" className="font-semibold text-brand">Рекламные баннеры</a>.</p>}
      {d.type === "COLLECTION" && <Field label="Вид спорта (категория)"><select value={d.categoryId ?? ""} onChange={(e) => setD({ ...d, categoryId: e.target.value ? Number(e.target.value) : null })} className={inputCls + " max-w-sm"}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>}
      {["FEATURED", "BESTSELLERS", "NEW_ARRIVALS", "COLLECTION"].includes(d.type) && (
        <Field label="Товары вручную (необязательно)" hint="Если не выбрано — товары подбираются автоматически по меткам / категории.">
          <ProductPicker value={d.products} onChange={(products) => setD({ ...d, products })} />
        </Field>
      )}
      {d.type === "ADVANTAGES" && (
        <div>
          <div className="mb-2 flex items-center justify-between"><span className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Преимущества</span><LangTabs lang={lang} setLang={setLang} filled={(l) => (d.t[l].items ?? []).length > 0} /></div>
          <div className="space-y-2">
            {items.map((it, i) => (
              <div key={i} className="grid gap-2 rounded-xl border border-zinc-200 p-2 md:grid-cols-[auto_1fr_2fr_auto]">
                <select value={it.icon} onChange={(e) => setItems(items.map((x, j) => j === i ? { ...x, icon: e.target.value } : x))} className={inputCls.replace("w-full ", "") + " w-auto"}>{ADV_ICON_KEYS.map((k) => <option key={k}>{k}</option>)}</select>
                <input value={it.title} onChange={(e) => setItems(items.map((x, j) => j === i ? { ...x, title: e.target.value } : x))} className={inputCls} placeholder="Заголовок" />
                <input value={it.text} onChange={(e) => setItems(items.map((x, j) => j === i ? { ...x, text: e.target.value } : x))} className={inputCls} placeholder="Текст" />
                <Btn type="button" variant="danger" onClick={() => setItems(items.filter((_, j) => j !== i))}><Trash2 className="size-4" /></Btn>
              </div>
            ))}
            <div className="flex items-center gap-3">
              <Btn type="button" variant="ghost" onClick={() => setItems([...items, { icon: "sparkles", title: "", text: "" }])}><Plus className="size-4" />Пункт</Btn>
              <span className="flex gap-1 text-zinc-400">{ADV_ICON_KEYS.map((k) => <span key={k} title={k}><AdvIcon name={k} className="size-4" /></span>)}</span>
            </div>
          </div>
        </div>
      )}
      <div className="flex items-center gap-3">
        <Btn type="button" disabled={pending} onClick={() => run(() => A.saveSection({ id: d.id, isVisible: d.isVisible, categoryId: d.categoryId, t: d.t, productIds: d.products.map((p) => p.id) }))}>{pending && <Loader2 className="size-4 animate-spin" />}Сохранить блок</Btn>
        <Status err={err} ok={ok} />
      </div>
    </div>
  );
}

/* ---------------------------------- Banners ---------------------------------- */
export type BannerT = { id?: number; imageUrl: string | null; link: string | null; product: PP | null; bgFrom: string; bgTo: string; isPhoto?: boolean; isActive: boolean; t: Record<"tg" | "ru" | "en", { title: string; subtitle: string; buttonText: string }> };
export function BannerEditor({ initial, onDone }: { initial: BannerT; onDone?: () => void }) {
  const [b, setB] = useState(initial);
  const { pending, err, ok, run } = useAct();
  const L = (k: "title" | "subtitle" | "buttonText"): L3 => ({ tg: b.t.tg[k], ru: b.t.ru[k], en: b.t.en[k] });
  const setL = (k: "title" | "subtitle" | "buttonText", v: L3) => setB({ ...b, t: { tg: { ...b.t.tg, [k]: v.tg }, ru: { ...b.t.ru, [k]: v.ru }, en: { ...b.t.en, [k]: v.en } } });
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
      <div className="space-y-4">
        <L3Input label="Заголовок *" value={L("title")} onChange={(v) => setL("title", v)} />
        <L3Input label="Подзаголовок" value={L("subtitle")} onChange={(v) => setL("subtitle", v)} textarea rows={2} />
        <L3Input label="Текст кнопки" value={L("buttonText")} onChange={(v) => setL("buttonText", v)} />
        <Field label="Ссылка кнопки" hint="Например /catalog, /c/football, /p/slug-tovara. Пусто — на выбранный товар или в каталог."><input value={b.link ?? ""} onChange={(e) => setB({ ...b, link: e.target.value })} className={inputCls} /></Field>
        <Field label="Товар на главном экране (необязательно)" hint="Покажется крупно с ценой. Замените — и сайт обновится автоматически.">
          <ProductPicker single value={b.product ? [b.product] : []} onChange={(v) => setB({ ...b, product: v[0] ?? null })} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Изображение (вместо товара)"><ImageUpload value={b.imageUrl} onChange={(imageUrl) => setB({ ...b, imageUrl })} scope="banner" /></Field>
          <Field label="Цвета фона"><div className="flex items-center gap-2"><input type="color" value={b.bgFrom} onChange={(e) => setB({ ...b, bgFrom: e.target.value })} className="h-10 w-12 rounded" /><input type="color" value={b.bgTo} onChange={(e) => setB({ ...b, bgTo: e.target.value })} className="h-10 w-12 rounded" />
            <button type="button" onClick={() => setB({ ...b, bgFrom: "#FF5A1F", bgTo: "#A82300" })} className="text-xs underline">фирменный</button></div></Field>
        </div>
        <Toggle on={!!b.isPhoto} onChange={(isPhoto) => setB({ ...b, isPhoto })} label="Фото на весь баннер (а не вырезанный товар)" className="max-w-md" />
        <Toggle on={b.isActive} onChange={(isActive) => setB({ ...b, isActive })} label="Показывать на сайте" className="max-w-xs" />
        <div className="flex items-center gap-3">
          <Btn type="button" disabled={pending} onClick={() => run(() => A.saveBanner({ id: b.id, imageUrl: b.imageUrl, link: b.link, productId: b.product?.id ?? null, bgFrom: b.bgFrom, bgTo: b.bgTo, isPhoto: !!b.isPhoto, isActive: b.isActive, t: b.t }), onDone)}>{pending && <Loader2 className="size-4 animate-spin" />}Сохранить баннер</Btn>
          <Status err={err} ok={ok} />
        </div>
      </div>
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">Предпросмотр (RU)</p>
        <div className="stage relative aspect-[4/3] overflow-hidden rounded-3xl p-5 text-white" style={{ ["--g-from" as string]: b.bgFrom, ["--g-to" as string]: b.bgTo }}>
          <p className="max-w-[60%] font-display text-xl font-extrabold leading-tight">{b.t.ru.title || "Заголовок"}</p>
          <p className="mt-2 line-clamp-3 max-w-[60%] text-xs opacity-85">{b.t.ru.subtitle}</p>
          <span className="mt-3 inline-block rounded-full bg-white px-3 py-1.5 text-xs font-bold text-zinc-900">{b.t.ru.buttonText || "В каталог"}</span>
          {(b.imageUrl || b.product?.image) && <Image src={(b.imageUrl || b.product?.image)!} alt="" width={200} height={200} className="absolute bottom-3 right-3 size-36 object-contain drop-shadow-xl" />}
        </div>
      </div>
    </div>
  );
}
export function BannerList({ rows }: { rows: BannerT[] }) {
  const [open, setOpen] = useState<number | "new" | null>(null);
  const empty: BannerT = { imageUrl: null, link: "/catalog", product: null, bgFrom: "#FF5A1F", bgTo: "#A82300", isActive: true, t: { tg: { title: "", subtitle: "", buttonText: "" }, ru: { title: "", subtitle: "", buttonText: "" }, en: { title: "", subtitle: "", buttonText: "" } } };
  return (
    <div className="space-y-2">
      <Btn type="button" onClick={() => setOpen(open === "new" ? null : "new")}><Plus className="size-4" />Новый баннер</Btn>
      {open === "new" && <div className="rounded-2xl border border-brand/30 bg-white p-5"><BannerEditor initial={empty} onDone={() => setOpen(null)} /></div>}
      {rows.map((b) => (
        <div key={b.id} className={clsx("rounded-2xl border bg-white", b.isActive ? "border-zinc-200" : "border-dashed border-zinc-300 opacity-70")}>
          <div className="flex items-center gap-3 p-3">
            <span className="relative grid h-14 w-20 shrink-0 place-items-center overflow-hidden rounded-xl" style={{ background: `linear-gradient(135deg, ${b.bgFrom}, ${b.bgTo})` }}>{(b.imageUrl || b.product?.image) && <Image src={(b.imageUrl || b.product?.image)!} alt="" fill sizes="80px" className="object-contain p-1" />}</span>
            <button type="button" onClick={() => setOpen(open === b.id ? null : b.id!)} className="min-w-0 flex-1 text-left"><span className="block truncate font-semibold">{b.t.ru.title}</span><span className="block truncate text-xs text-zinc-500">{b.product ? `Товар: ${b.product.name}` : b.link}{!b.isActive && " · скрыт"}</span></button>
            <ActBtn fn={() => A.moveBanner(b.id!, -1)} className="size-9 px-0"><ChevronUp className="size-4" /></ActBtn>
            <ActBtn fn={() => A.moveBanner(b.id!, 1)} className="size-9 px-0"><ChevronDown className="size-4" /></ActBtn>
            <ActBtn fn={() => A.deleteBanner(b.id!)} variant="danger" className="size-9 px-0" confirmText="Удалить баннер?"><Trash2 className="size-4" /></ActBtn>
          </div>
          {open === b.id && <div className="border-t border-zinc-100 p-5"><BannerEditor initial={b} onDone={() => setOpen(null)} /></div>}
        </div>
      ))}
    </div>
  );
}

/* ---------------------------------- Users ---------------------------------- */
type UserRow = { id: number; login: string; name: string; isOwner: boolean; isCourier?: boolean; isActive: boolean; lastLoginAt: string | null; perms: string[] };
export function UsersManager({ users, permissions, meId }: { users: UserRow[]; permissions: readonly { key: string; ru: string }[]; meId: number }) {
  const [nu, setNu] = useState({ login: "", name: "", password: "" });
  const create = useAct();
  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-zinc-200 bg-white p-5">
        <h2 className="mb-3 font-semibold">Новый сотрудник</h2>
        <div className="grid gap-3 md:grid-cols-[1fr_1fr_1fr_auto]">
          <input value={nu.name} onChange={(e) => setNu({ ...nu, name: e.target.value })} placeholder="Имя" className={inputCls} />
          <input value={nu.login} onChange={(e) => setNu({ ...nu, login: e.target.value })} placeholder="Логин" autoCapitalize="none" className={inputCls} />
          <PasswordInput value={nu.password} onChange={(e) => setNu({ ...nu, password: e.target.value })} placeholder="Временный пароль (5+ символов)" className={inputCls} />
          <Btn type="button" disabled={create.pending} onClick={() => create.run(() => A.createStaff(nu), () => setNu({ login: "", name: "", password: "" }))}><Plus className="size-4" />Создать</Btn>
        </div>
        <p className="mt-2 text-xs text-zinc-400">Публичной регистрации администраторов нет — сотрудников создаёт только владелец. По умолчанию: просмотр товаров и управление заказами.</p>
        <div className="mt-2"><Status err={create.err} ok={create.ok} /></div>
      </section>
      {users.some((u) => !u.isOwner && u.id !== meId) && <>
        <BulkBar scope="staff" action={A.deleteStaffMany} what="работников" warn="Они больше не смогут войти в панель." />
        <label className="flex items-center gap-2 px-1 text-sm text-zinc-500"><BulkAll scope="staff" />Выбрать всех</label>
      </>}
      {users.map((u) => <UserCard key={u.id} u={u} permissions={permissions} me={u.id === meId} />)}
    </div>
  );
}
function UserCard({ u, permissions, me }: { u: UserRow; permissions: readonly { key: string; ru: string }[]; me: boolean }) {
  const [panel, setPanel] = useState<null | "edit" | "perms">(null);
  const [ed, setEd] = useState({ name: u.name, login: u.login, password: "" });
  const [active, setActive] = useState(u.isActive);
  useEffect(() => setActive(u.isActive), [u.isActive]);
  const a = useAct();
  const worker = !u.isOwner && !u.isCourier;
  const toggle = (p: "edit" | "perms") => setPanel((x) => (x === p ? null : p));
  const iconBtn = (on: boolean) => clsx("flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-sm font-semibold transition", on ? "bg-zinc-900 text-white" : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900");
  return (
    <section className={clsx("rounded-2xl border bg-white", active || u.isOwner ? "border-zinc-200" : "border-dashed border-zinc-300")}>
      <div className="flex items-center gap-3 px-4 py-3">
        {!u.isOwner && !me ? <BulkBox scope="staff" id={u.id} label={`Выбрать: ${u.name}`} /> : <span className="w-4 shrink-0" />}
        <span className={clsx("grid size-9 shrink-0 place-items-center rounded-full text-sm font-bold text-white", u.isOwner ? "bg-brand" : active ? "bg-zinc-900" : "bg-zinc-300")}>{u.name.slice(0, 1).toUpperCase()}</span>
        <div className={clsx("min-w-0 flex-1", !active && !u.isOwner && "opacity-60")}>
          <p className="truncate font-semibold">{u.name} {me && <span className="text-xs font-normal text-zinc-400">(вы)</span>}</p>
          <p className="truncate text-xs text-zinc-500">{u.login} · {u.isOwner ? "владелец, полный доступ" : u.isCourier ? "доставщик" : `сотрудник · прав: ${u.perms.length}`}</p>
        </div>
        {worker && <span className="flex shrink-0 items-center gap-2 text-xs text-zinc-500"><span className="hidden md:inline">{active ? "Может входить" : "Отключён"}</span><Switch checked={active} label={`${u.name}: ${active ? "отключить" : "включить"}`} onChange={(v) => { setActive(v); a.run(() => A.setUserActive(u.id, v)); }} /></span>}
        {worker && <button type="button" onClick={() => toggle("perms")} aria-expanded={panel === "perms"} data-tip="Что сотрудник может делать" className={iconBtn(panel === "perms")}><ShieldCheck className="size-4" /><span className="hidden sm:inline">Права</span></button>}
        <button type="button" onClick={() => toggle("edit")} aria-expanded={panel === "edit"} aria-label="Изменить данные профиля" data-tip="Изменить имя, логин, пароль" className={iconBtn(panel === "edit")}><Pencil className="size-4" /></button>
        {!u.isOwner && <ActBtn fn={() => A.deleteStaff(u.id)} variant="danger" confirmText={`Удалить сотрудника ${u.login}?`} title="Удалить"><Trash2 className="size-4" /></ActBtn>}
      </div>
      {panel === "edit" && (
        <div className="grid gap-2 border-t border-zinc-100 px-5 py-4 sm:grid-cols-[1fr_1fr_1fr_auto]">
          <Field label="Имя"><input value={ed.name} onChange={(e) => setEd({ ...ed, name: e.target.value })} className={inputCls} /></Field>
          <Field label="Логин"><input value={ed.login} onChange={(e) => setEd({ ...ed, login: e.target.value })} autoCapitalize="none" className={inputCls} /></Field>
          <Field label="Новый пароль" hint="Пусто — оставить прежний"><PasswordInput value={ed.password} onChange={(e) => setEd({ ...ed, password: e.target.value })} placeholder="5+ символов" className={inputCls} /></Field>
          <div className="flex items-end gap-2 pb-6"><Btn type="button" disabled={a.pending} onClick={() => a.run(() => A.updateAccount(u.id, { name: ed.name, login: ed.login, password: ed.password || undefined }), () => { setEd({ ...ed, password: "" }); setPanel(null); })}>Сохранить</Btn></div>
          <p className="text-xs text-zinc-400 sm:col-span-4">Последний вход: {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString("ru-RU") : "—"}</p>
          <div className="sm:col-span-4"><Status err={a.err} ok={a.ok} /></div>
        </div>
      )}
      {panel === "perms" && worker && (
        <div className="border-t border-zinc-100 px-5 py-4">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {permissions.map((p) => <PermToggle key={p.key} userId={u.id} k={p.key} label={p.ru} on={u.perms.includes(p.key)} />)}
          </div>
          <p className="mt-3 text-xs text-zinc-400">Изменения действуют сразу. Сотрудники, дизайн, настройки магазина и журнал доступны только владельцу.</p>
        </div>
      )}
    </section>
  );
}
function PermToggle({ userId, k, label, on }: { userId: number; k: string; label: string; on: boolean }) {
  const { pending, err, run } = useAct();
  return (
    <label className={clsx("flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm transition", on ? "border-brand/40 bg-brand-50" : "border-zinc-200")}>
      <input type="checkbox" checked={on} disabled={pending} onChange={() => run(() => A.setPermission(userId, k, !on))} className="size-4 accent-[var(--color-brand)]" />
      <span className="flex-1">{label}</span>{pending && <Loader2 className="size-3.5 animate-spin" />}{err && <span className="text-xs text-red-600">!</span>}
    </label>
  );
}

/* ---------------------------------- Courier assignment on an order ---------------------------------- */
type CourierOpt = { id: number; name: string; phone: string | null };
export function CourierAssign({ orderId, couriers, current, task }: {
  orderId: number; couriers: CourierOpt[];
  current: { courierId: number | null; deadline: string | null; note: string | null };
  task: string;
}) {
  const toLocal = (iso: string | null) => { if (!iso) return ""; const d = new Date(iso); const p = (n: number) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
  const [courierId, setCourierId] = useState<number | "">(current.courierId ?? "");
  const [deadline, setDeadline] = useState(toLocal(current.deadline));
  const [note, setNote] = useState(current.note ?? "");
  const [copied, setCopied] = useState(false);
  const a = useAct();
  const c = couriers.find((x) => x.id === courierId);
  const fullTask = `${task}${deadline ? `\nДоставить до: ${new Date(deadline).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}` : ""}${note ? `\nКомментарий: ${note}` : ""}`;
  return (
    <div className="space-y-3">
      {couriers.length === 0 ? (
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Доставщиков пока нет. <a href="/admin/couriers" className="font-semibold underline">Добавьте доставщика</a>, чтобы назначать заказы.</p>
      ) : (
        <Field label="Доставщик">
          <select value={courierId} onChange={(e) => setCourierId(e.target.value ? Number(e.target.value) : "")} className={inputCls}>
            <option value="">— Не назначен —</option>
            {couriers.map((x) => <option key={x.id} value={x.id}>{x.name}{x.phone ? ` · ${x.phone}` : ""}</option>)}
          </select>
        </Field>
      )}
      <Field label="Доставить до" hint="Дедлайн для доставщика"><input type="datetime-local" value={deadline} onChange={(e) => setDeadline(e.target.value)} className={inputCls} /></Field>
      <Field label="Комментарий для доставщика"><textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className={inputCls + " h-auto py-2"} placeholder="Например: позвонить за 30 минут, подъезд со двора" /></Field>
      <div className="flex flex-wrap items-center gap-2">
        <Btn type="button" disabled={a.pending} onClick={() => a.run(() => A.assignCourier(orderId, { courierId: courierId || null, deadline: deadline ? new Date(deadline).toISOString() : null, note }))}>{a.pending && <Loader2 className="size-4 animate-spin" />}Сохранить</Btn>
        <Btn type="button" variant="ghost" onClick={async () => { try { await navigator.clipboard.writeText(fullTask); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* clipboard blocked */ } }}>{copied ? <><Check className="size-4" />Скопировано</> : "Скопировать задание"}</Btn>
        {c?.phone && <a href={`tel:${c.phone}`} className="text-sm font-semibold text-brand">Позвонить {c.name}</a>}
      </div>
      <Status err={a.err} ok={a.ok} />
      <p className="text-xs text-zinc-400">Плата за доставку по этому заказу начисляется выбранному доставщику. Задание можно скопировать и отправить ему в мессенджер — позже подключим отправку в Telegram автоматически.</p>
    </div>
  );
}

/* ---------------------------------- Couriers list ---------------------------------- */
export type LedgerRow = { at: string; kind: "EARN" | "PAY"; amount: number; balance: number; orderId?: number; orderNumber?: string; method?: string; note?: string | null; by?: string | null };
export type CourierRow = { id: number; name: string; phone: string | null; telegram: string | null; note: string | null; isActive: boolean; canUpdateStatus: boolean; historyClearedAt: string | null; active: number; delivered: number; earned: number; paid: number; ledger: LedgerRow[]; login: string | null; lastLoginAt: string | null };
export function CouriersManager({ rows, canPay, canLogin }: { rows: CourierRow[]; canPay: boolean; canLogin: boolean }) {
  const [n, setN] = useState({ name: "", phone: "", telegram: "" });
  const a = useAct();
  const som = (d: number) => `${(d / 100).toLocaleString("ru-RU")} смн`;
  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-zinc-200 bg-white p-5">
        <h2 className="mb-3 font-semibold">Новый доставщик</h2>
        <div className="grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
          <input value={n.name} onChange={(e) => setN({ ...n, name: e.target.value })} placeholder="Имя" className={inputCls} />
          <input value={n.phone} onChange={(e) => setN({ ...n, phone: e.target.value })} placeholder="Телефон" className={inputCls} />
          <input value={n.telegram} onChange={(e) => setN({ ...n, telegram: e.target.value })} placeholder="Telegram @username (необязательно)" className={inputCls} />
          <Btn type="button" disabled={a.pending || n.name.trim().length < 2} onClick={() => a.run(() => A.saveCourier(n), () => setN({ name: "", phone: "", telegram: "" }))}><Plus className="size-4" />Добавить</Btn>
        </div>
        <Status err={a.err} ok={false} />
      </section>
      {rows.length === 0 && <p className="rounded-2xl border border-zinc-200 bg-white p-10 text-center text-zinc-400">Доставщиков пока нет</p>}
      {canLogin && rows.length > 0 && <>
        <BulkBar scope="couriers" action={A.deleteCouriers} what="доставщиков" warn="Вместе с ними удалятся их входы и история выплат; заказы останутся без доставщика." />
        <label className="flex items-center gap-2 px-4 text-sm text-zinc-500"><BulkAll scope="couriers" />Выбрать всех</label>
      </>}
      <div className="space-y-2">{rows.map((r) => <CourierCard key={r.id} r={r} canPay={canPay} canLogin={canLogin} som={som} />)}</div>
    </div>
  );
}
function CourierCard({ r, canPay, canLogin, som }: { r: CourierRow; canPay: boolean; canLogin: boolean; som: (d: number) => string }) {
  const [open, setOpen] = useState(false);
  const [on, setOn] = useState(r.isActive);
  useEffect(() => setOn(r.isActive), [r.isActive]);
  const [hist, setHist] = useState(false);
  const [method, setMethod] = useState<"CASH" | "CARD">("CASH");
  const [lg, setLg] = useState({ open: false, login: r.login ?? "", password: "" });
  const s3 = useAct();
  const [edit, setEdit] = useState(false);
  const [d, setD] = useState({ name: r.name, phone: r.phone ?? "", telegram: r.telegram ?? "", note: r.note ?? "" });
  const [pay, setPay] = useState("");
  const [payNote, setPayNote] = useState("");
  const s1 = useAct(); const s2 = useAct();
  const balance = r.earned - r.paid;
  return (
    <section className={clsx("rounded-2xl border bg-white", r.isActive ? "border-zinc-200" : "border-dashed border-zinc-300")}>
      <div className="flex items-center gap-3 px-4 py-3">
        {canLogin && <BulkBox scope="couriers" id={r.id} label={`Выбрать: ${r.name}`} />}
        <span className={clsx("grid size-9 shrink-0 place-items-center rounded-full text-sm font-bold text-white", r.isActive ? "bg-zinc-900" : "bg-zinc-300")}>{r.name.slice(0, 1).toUpperCase()}</span>
        <div className={clsx("min-w-0 flex-1", !r.isActive && "opacity-60")}>
          <p className="truncate font-semibold">{r.name} {!r.isActive && <span className="text-xs font-normal text-zinc-400">выключен</span>}</p>
          <p className="truncate text-xs text-zinc-500">{r.phone || "—"} · в работе: {r.active}</p>
        </div>
        {balance > 0 && <span className="hidden rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand sm:inline">к выплате {som(balance)}</span>}
        <span className="flex shrink-0 items-center gap-2 text-xs text-zinc-500"><span className="hidden md:inline">{on ? "Принимает заказы" : "Выключен"}</span>
          <Switch checked={on} label={`${r.name}: ${on ? "выключить" : "включить"}`} onChange={(v) => { setOn(v); s1.run(() => A.saveCourier({ id: r.id, name: r.name, phone: r.phone ?? "", telegram: r.telegram ?? "", note: r.note ?? "", isActive: v })); }} /></span>
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex shrink-0 items-center gap-1 rounded-xl px-3 py-2 text-sm font-semibold text-brand hover:bg-brand-50">
          {open ? "Свернуть" : "Подробнее"}<ChevronDown className={clsx("size-4 transition-transform", open && "rotate-180")} />
        </button>
      </div>
      {open && <div className="border-t border-zinc-100 px-5 pb-5">
      <div className="flex justify-end pt-3"><button type="button" onClick={() => setEdit(!edit)} aria-expanded={edit} className={clsx("flex h-9 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold transition", edit ? "bg-zinc-900 text-white" : "text-zinc-600 hover:bg-zinc-100")}><Pencil className="size-4" />Данные доставщика</button></div>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
        <Stat label="В работе" value={String(r.active)} />
        <Stat label="Доставлено" value={String(r.delivered)} />
        <Stat label="Начислено за доставку" value={som(r.earned)} />
        <Stat label="Выплачено" value={som(r.paid)} />
        <Stat label="К выплате" value={som(balance)} accent={balance > 0} />
      </div>
      {edit && (
        <div className="mt-4 grid gap-2 border-t border-zinc-100 pt-4 sm:grid-cols-2">
          <input value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} className={inputCls} placeholder="Имя" />
          <input value={d.phone} onChange={(e) => setD({ ...d, phone: e.target.value })} className={inputCls} placeholder="Телефон" />
          <input value={d.telegram} onChange={(e) => setD({ ...d, telegram: e.target.value })} className={inputCls} placeholder="Telegram" />
          <input value={d.note} onChange={(e) => setD({ ...d, note: e.target.value })} className={inputCls} placeholder="Заметка (машина, районы)" />
          <div className="flex items-center gap-2"><Btn type="button" disabled={s1.pending} onClick={() => s1.run(() => A.saveCourier({ id: r.id, ...d, isActive: r.isActive }), () => setEdit(false))}>Сохранить</Btn><Status err={s1.err} ok={s1.ok} /></div>
        </div>
      )}
      {canPay && balance > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-4">
          <span className="text-sm font-medium">Отметить выплату:</span>
          <input inputMode="decimal" value={pay} onChange={(e) => setPay(e.target.value)} placeholder={String(balance / 100)} className={inputCls.replace("w-full ", "") + " w-28"} />
          <select value={method} onChange={(e) => setMethod(e.target.value as "CASH")} className={inputCls.replace("w-full ", "") + " w-36"}><option value="CASH">Наличными</option><option value="CARD">На карту</option></select>
          <input value={payNote} onChange={(e) => setPayNote(e.target.value)} placeholder="Комментарий" className={inputCls.replace("w-full ", "") + " w-48"} />
          <Btn type="button" variant="dark" disabled={s2.pending} onClick={() => { const v = Math.round(Number((pay || String(balance / 100)).replace(",", ".")) * 100); if (v > 0) s2.run(() => A.recordPayout(r.id, v, payNote, method), () => { setPay(""); setPayNote(""); }); }}>Выплачено</Btn>
          <span className="w-full text-xs text-zinc-400">Можно выплатить часть — остаток останется в долге и будет виден в истории.</span>
          <Status err={s2.err} ok={s2.ok} />
        </div>
      )}
      <div className="mt-4 rounded-xl bg-zinc-50 p-3 text-sm">
        <p className="mb-2 font-semibold">Права доставщика</p>
        <label className="flex cursor-pointer items-center gap-2">
          <input type="checkbox" checked={r.canUpdateStatus} disabled={s1.pending} onChange={(e) => s1.run(() => A.saveCourier({ id: r.id, name: r.name, phone: r.phone ?? "", telegram: r.telegram ?? "", note: r.note ?? "", isActive: r.isActive, canUpdateStatus: e.target.checked }))} className="size-4 accent-[var(--color-brand)]" />
          Может сам отмечать «Забрал заказ» и «Доставлен»
        </label>
      </div>
      {canPay && (
        <div className="mt-4 border-t border-zinc-100 pt-3">
          <button type="button" onClick={() => setHist(!hist)} className="text-sm font-semibold text-brand">{hist ? "Скрыть историю" : `История начислений и выплат (${r.ledger.length})`}</button>
          {hist && (r.ledger.length === 0 ? <p className="mt-2 text-sm text-zinc-400">Пока пусто</p> : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead className="text-left text-xs uppercase tracking-wide text-zinc-500"><tr><th className="py-2">Дата</th><th>Операция</th><th className="text-right">Сумма</th><th className="text-right">Остаток долга</th></tr></thead>
                <tbody>
                  {r.ledger.map((e, i) => (
                    <tr key={i} className="border-t border-zinc-100">
                      <td className="py-2 text-zinc-500">{new Date(e.at).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" })}</td>
                      <td>{e.kind === "EARN" ? <>Доставка заказа <a href={`/admin/orders/${e.orderId}`} className="font-semibold hover:text-brand">№{e.orderNumber}</a></> : <>Выплата · {e.method === "CARD" ? "на карту" : "наличными"}{e.note && <span className="text-zinc-500"> · {e.note}</span>}{e.by && <span className="text-zinc-400"> · {e.by}</span>}</>}</td>
                      <td className={clsx("text-right font-semibold", e.kind === "EARN" ? "text-zinc-900" : "text-emerald-700")}>{e.kind === "EARN" ? "+" : "−"}{som(e.amount)}</td>
                      <td className={clsx("text-right", e.balance > 0 ? "text-brand" : "text-zinc-500")}>{som(e.balance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}
      {canLogin && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3 text-sm">
          <span className="text-zinc-500">История в панели доставщика{r.historyClearedAt ? ` очищена ${new Date(r.historyClearedAt).toLocaleDateString("ru-RU")}` : ""}.</span>
          <ActBtn fn={() => A.clearCourierHistory(r.id)} variant="ghost" confirmText={`Очистить историю в профиле доставщика ${r.name}? Он больше не увидит старые доставки и выплаты. У вас вся история и суммы останутся.`}>Очистить его историю</ActBtn>
        </div>
      )}
      {canLogin && (
        <div className="mt-3 border-t border-zinc-100 pt-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-zinc-500">Вход в панель доставщика:</span>
            {r.login ? <b>{r.login}</b> : <span className="text-zinc-400">не создан</span>}
            {r.lastLoginAt && <span className="text-xs text-zinc-400">· был {new Date(r.lastLoginAt).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</span>}
            <button type="button" onClick={() => setLg({ ...lg, open: !lg.open })} className="font-semibold text-brand">{r.login ? "Изменить логин / пароль" : "Создать вход"}</button>
            {r.login && <ActBtn fn={() => A.removeCourierLogin(r.id)} variant="ghost" confirmText={`Удалить вход «${r.login}»?`}>Удалить вход</ActBtn>}
          </div>
          {lg.open && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <input value={lg.login} onChange={(e) => setLg({ ...lg, login: e.target.value })} placeholder="Логин" autoCapitalize="none" className={inputCls.replace("w-full ", "") + " w-44"} />
              <PasswordInput value={lg.password} onChange={(e) => setLg({ ...lg, password: e.target.value })} placeholder={r.login ? "Новый пароль (необязательно)" : "Пароль (5+ символов)"} className={inputCls.replace("w-full ", "") + " w-56"} />
              <Btn type="button" disabled={s3.pending} onClick={() => s3.run(() => A.saveCourierLogin(r.id, lg.login, lg.password), () => setLg({ ...lg, open: false, password: "" }))}>Сохранить</Btn>
              <Status err={s3.err} ok={s3.ok} />
            </div>
          )}
        </div>
      )}
      </div>}
    </section>
  );
}
function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return <div className={clsx("rounded-xl p-3", accent ? "bg-brand-50" : "bg-zinc-50")}><p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">{label}</p><p className={clsx("mt-0.5 font-display text-lg font-extrabold", accent && "text-brand")}>{value}</p></div>;
}
