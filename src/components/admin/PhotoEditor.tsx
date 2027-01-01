"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import { Check, Crop, Eraser, Hand, Loader2, Paintbrush, RefreshCw, RotateCcw, RotateCw, Undo2, Wand2, X, ZoomIn, ZoomOut } from "lucide-react";

/**
 * Photo editor for product pictures: automatic background removal (with other variants to try),
 * manual eraser / restore brush, crop, rotate, and the background to put behind the product.
 * The original pixels are never lost while editing: everything cut lives in a separate mask.
 */
type Tool = "erase" | "restore" | "pan" | "crop";
type Rect = { x: number; y: number; w: number; h: number };
type Snap = { src: HTMLCanvasElement; mask: HTMLCanvasElement };
type Done = { url: string; storageKey: string; width: number; height: number };
const MAX = 1800, UNDO = 10;

function canvas(w: number, h: number) { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
function copy(c: HTMLCanvasElement) { const n = canvas(c.width, c.height); n.getContext("2d")!.drawImage(c, 0, 0); return n; }
function fullMask(w: number, h: number) { const c = canvas(w, h); const x = c.getContext("2d")!; x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); return c; }
function load(src: string) {
  return new Promise<HTMLImageElement>((res, rej) => { const i = new window.Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("Не удалось открыть фото")); i.src = src; });
}
const blobOf = (c: HTMLCanvasElement, type: string, q?: number) => new Promise<Blob>((res, rej) => c.toBlob((b) => b ? res(b) : rej(new Error("Не удалось обработать фото")), type, q));

const BGS = [["none", "Без фона"], ["#FFFFFF", "Белый"], ["#F2F2F0", "Светло-серый"]] as const;

export default function PhotoEditor({ src, auto, onCancel, onDone }: { src: string; auto: boolean; onCancel: () => void; onDone: (r: Done) => void }) {
  const view = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const cur = useRef<Snap | null>(null);
  const first = useRef<Snap | null>(null);
  const undo = useRef<Snap[]>([]);
  const nextVariant = useRef(0);
  const beforeCut = useRef<HTMLCanvasElement | null>(null);

  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [fit, setFit] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [off, setOff] = useState({ x: 0, y: 0 });
  const [tool, setTool] = useState<Tool>("erase");
  const [brush, setBrush] = useState(40);
  const [crop, setCrop] = useState<Rect | null>(null);
  const [bg, setBg] = useState<string>("none");
  const [trim, setTrim] = useState(true);
  const [busy, setBusy] = useState<"load" | "cut" | "save" | null>("load");
  const [cutDone, setCutDone] = useState(0);
  const [undoN, setUndoN] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);

  const draw = useCallback(() => {
    const v = view.current, c = cur.current; if (!v || !c) return;
    if (v.width !== c.src.width || v.height !== c.src.height) { v.width = c.src.width; v.height = c.src.height; }
    const x = v.getContext("2d")!;
    x.globalCompositeOperation = "copy"; x.drawImage(c.src, 0, 0);
    x.globalCompositeOperation = "destination-in"; x.drawImage(c.mask, 0, 0);
    x.globalCompositeOperation = "source-over";
  }, []);
  const resetView = useCallback(() => {
    const c = cur.current, s = stage.current; if (!c || !s) return;
    setSize({ w: c.src.width, h: c.src.height });
    setFit(Math.min((s.clientWidth - 32) / c.src.width, (s.clientHeight - 32) / c.src.height));
    setZoom(1); setOff({ x: 0, y: 0 });
  }, []);
  const remember = () => { if (!cur.current) return; undo.current.push({ src: cur.current.src, mask: copy(cur.current.mask) }); if (undo.current.length > UNDO) undo.current.shift(); setUndoN(undo.current.length); };

  const cut = useCallback(async () => {
    const c = cur.current; if (!c) return;
    setBusy("cut"); setErr(null);
    try {
      // the model looks at the photo as it is now (after crop/rotate), on white, 1400 px at most
      const k = Math.min(1, 1400 / Math.max(c.src.width, c.src.height));
      const small = canvas(c.src.width * k, c.src.height * k), x = small.getContext("2d")!;
      x.fillStyle = "#fff"; x.fillRect(0, 0, small.width, small.height); x.drawImage(c.src, 0, 0, small.width, small.height);
      const fd = new FormData();
      fd.append("file", await blobOf(small, "image/jpeg", 0.92), "photo.jpg"); fd.append("variant", String(nextVariant.current % 3));
      const r = await fetch("/api/admin/cutout", { method: "POST", body: fd });
      if (!r.ok) throw new Error((await r.json().catch(() => null))?.error ?? "Не получилось убрать фон");
      const url = URL.createObjectURL(await r.blob());
      const m = await load(url).finally(() => URL.revokeObjectURL(url));
      if (cur.current !== c) return;
      const mask = canvas(c.src.width, c.src.height), mx = mask.getContext("2d")!;
      // parts already cut away by hand before the first attempt stay cut
      if (!beforeCut.current) beforeCut.current = copy(c.mask);
      mx.imageSmoothingQuality = "high"; mx.drawImage(m, 0, 0, mask.width, mask.height);
      mx.globalCompositeOperation = "destination-in"; mx.drawImage(beforeCut.current, 0, 0);
      remember(); cur.current = { src: c.src, mask };
      nextVariant.current++; setCutDone((n) => n + 1); draw();
    } catch (e) { setErr(e instanceof TypeError ? "Нет связи с сайтом. Проверьте интернет и повторите." : (e as Error).message); } finally { setBusy(null); }
  }, [draw]);

  useEffect(() => {
    let off = false;
    (async () => {
      try {
        // photos kept on another host (R2) are read through the site itself, otherwise the browser won't let us edit them
        const i = await load(src.startsWith("http") ? `/_next/image?url=${encodeURIComponent(src)}&w=1920&q=75` : src);
        if (off) return;
        const k = Math.min(1, MAX / Math.max(i.naturalWidth, i.naturalHeight));
        const s = canvas(i.naturalWidth * k, i.naturalHeight * k); s.getContext("2d")!.drawImage(i, 0, 0, s.width, s.height);
        const mask = fullMask(s.width, s.height);
        cur.current = { src: s, mask }; first.current = { src: s, mask: copy(mask) };
        setBrush(Math.round(Math.max(s.width, s.height) / 22));
        draw(); resetView(); setBusy(null);
        if (auto) cut();
      } catch (e) { if (!off) { setErr((e as Error).message); setBusy(null); } }
    })();
    return () => { off = true; };
  }, [src, auto, cut, draw, resetView]);

  useEffect(() => {
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    window.addEventListener("resize", resetView);
    return () => { document.body.style.overflow = prev; window.removeEventListener("resize", resetView); };
  }, [resetView]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape" && !busy) onCancel(); if ((e.ctrlKey || e.metaKey) && e.code === "KeyZ") { e.preventDefault(); if (!busy) back(); } };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  });

  const back = () => {
    const s = undo.current.pop(); if (!s) return;
    const resized = s.src !== cur.current?.src; cur.current = s; setUndoN(undo.current.length);
    if (resized) { beforeCut.current = null; setCrop(null); resetView(); }
    draw();
  };
  const startOver = () => {
    if (!first.current) return; remember();
    cur.current = { src: first.current.src, mask: copy(first.current.mask) };
    beforeCut.current = null; nextVariant.current = 0; setCutDone(0); setCrop(null); draw(); resetView();
  };
  const reshape = (w: number, h: number, paint: (x: CanvasRenderingContext2D, c: HTMLCanvasElement) => void) => {
    const c = cur.current; if (!c) return; remember();
    const src2 = canvas(w, h), mask2 = canvas(w, h);
    paint(src2.getContext("2d")!, c.src); paint(mask2.getContext("2d")!, c.mask);
    cur.current = { src: src2, mask: mask2 }; beforeCut.current = null; draw(); resetView();
  };
  const rotate = () => { const c = cur.current; if (!c) return; setCrop(null); if (tool === "crop") setTool("erase"); reshape(c.src.height, c.src.width, (x, im) => { x.translate(im.height, 0); x.rotate(Math.PI / 2); x.drawImage(im, 0, 0); }); };
  const applyCrop = () => { if (!crop) return; const r = crop; setCrop(null); setTool("erase"); reshape(r.w, r.h, (x, im) => x.drawImage(im, -Math.round(r.x), -Math.round(r.y))); };
  const pick = (t: Tool) => { setTool(t); setCrop(t === "crop" && size ? { x: size.w * 0.06, y: size.h * 0.06, w: size.w * 0.88, h: size.h * 0.88 } : null); };

  // pointer → photo pixels
  const scale = fit * zoom;
  const at = (e: React.PointerEvent) => { const b = view.current!.getBoundingClientRect(); return { x: (e.clientX - b.left) / scale, y: (e.clientY - b.top) / scale }; };
  const act = useRef<{ kind: "brush" | "pan" | "crop"; x: number; y: number; ox: number; oy: number; edge?: string; r?: Rect } | null>(null);
  const stroke = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const c = cur.current; if (!c) return; const x = c.mask.getContext("2d")!;
    x.globalCompositeOperation = tool === "erase" ? "destination-out" : "source-over";
    x.strokeStyle = "#fff"; x.lineWidth = brush; x.lineCap = "round"; x.lineJoin = "round";
    x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x + 0.01, b.y); x.stroke(); x.globalCompositeOperation = "source-over"; draw();
  };
  const down = (e: React.PointerEvent) => {
    if (busy || !cur.current || act.current || e.button > 1) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = at(e), edge = (e.target as HTMLElement).dataset.edge;
    if (edge && crop) act.current = { kind: "crop", x: p.x, y: p.y, ox: 0, oy: 0, edge, r: crop };
    else if (tool === "pan" || e.button === 1) act.current = { kind: "pan", x: e.clientX, y: e.clientY, ox: off.x, oy: off.y };
    else if (tool !== "crop") { remember(); act.current = { kind: "brush", x: p.x, y: p.y, ox: 0, oy: 0 }; stroke(p, p); }
  };
  const moveP = (e: React.PointerEvent) => {
    const s = stage.current!.getBoundingClientRect(); setCursor({ x: e.clientX - s.left, y: e.clientY - s.top });
    const a = act.current; if (!a || !size) return;
    if (a.kind === "pan") return setOff({ x: a.ox + e.clientX - a.x, y: a.oy + e.clientY - a.y });
    const p = at(e);
    if (a.kind === "brush") { stroke(a, p); a.x = p.x; a.y = p.y; return; }
    const r = a.r!, dx = p.x - a.x, dy = p.y - a.y, min = 24, cl = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
    if (a.edge === "move") return setCrop({ ...r, x: cl(r.x + dx, 0, size.w - r.w), y: cl(r.y + dy, 0, size.h - r.h) });
    let x1 = r.x, y1 = r.y, x2 = r.x + r.w, y2 = r.y + r.h;
    if (a.edge!.includes("w")) x1 = cl(x1 + dx, 0, x2 - min); if (a.edge!.includes("e")) x2 = cl(x2 + dx, x1 + min, size.w);
    if (a.edge!.includes("n")) y1 = cl(y1 + dy, 0, y2 - min); if (a.edge!.includes("s")) y2 = cl(y2 + dy, y1 + min, size.h);
    setCrop({ x: x1, y: y1, w: x2 - x1, h: y2 - y1 });
  };
  const up = () => { act.current = null; };
  const zoomTo = (z: number) => { const n = Math.min(8, Math.max(1, z)); setOff((o) => n === 1 ? { x: 0, y: 0 } : { x: o.x * n / zoom, y: o.y * n / zoom }); setZoom(n); };

  const save = async () => {
    const v = view.current; if (!v || !cur.current) return;
    setBusy("save"); setErr(null);
    try {
      draw();
      let r: Rect = { x: 0, y: 0, w: v.width, h: v.height };
      const d = v.getContext("2d")!.getImageData(0, 0, v.width, v.height).data;
      let x1 = v.width, y1 = v.height, x2 = -1, y2 = -1;
      for (let y = 0; y < v.height; y++) for (let x = 0; x < v.width; x++) if (d[(y * v.width + x) * 4 + 3] > 24) { if (x < x1) x1 = x; if (x > x2) x2 = x; if (y < y1) y1 = y; if (y > y2) y2 = y; }
      if (x2 < 0) throw new Error("На фото ничего не осталось. Нажмите «Отменить шаг» или «Сначала».");
      if (trim) { const pad = Math.round(Math.max(x2 - x1, y2 - y1) * 0.03); r = { x: x1 - pad, y: y1 - pad, w: x2 - x1 + 1 + pad * 2, h: y2 - y1 + 1 + pad * 2 }; if (x1 === 0 && y1 === 0 && x2 === v.width - 1 && y2 === v.height - 1) r = { x: 0, y: 0, w: v.width, h: v.height }; }
      const out = canvas(r.w, r.h), x = out.getContext("2d")!;
      if (bg !== "none") { x.fillStyle = bg; x.fillRect(0, 0, out.width, out.height); }
      x.drawImage(v, -r.x, -r.y);
      const fd = new FormData(); fd.set("scope", "product");
      fd.append("file", await blobOf(out, "image/png"), "photo.png");
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const j = await res.json().catch(() => null);
      if (!res.ok || !j?.files?.[0]) throw new Error(j?.error ?? "Не удалось сохранить фото");
      const f = j.files[0]; onDone({ url: f.url, storageKey: f.key, width: f.width, height: f.height });
    } catch (e) { setErr(e instanceof TypeError ? "Нет связи с сайтом. Проверьте интернет и повторите." : (e as Error).message); setBusy(null); }
  };

  const T = ({ id, icon, label }: { id: Tool; icon: React.ReactNode; label: string }) => (
    <button type="button" disabled={!!busy} aria-pressed={tool === id} onClick={() => pick(id)} className={clsx("flex h-11 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 text-[13px] font-semibold transition disabled:opacity-50", tool === id ? "bg-zinc-900 text-white" : "bg-zinc-100 hover:bg-zinc-200")}>{icon}{label}</button>
  );
  const small = "flex h-10 items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-[13px] font-semibold hover:bg-zinc-50 disabled:opacity-40";
  const brushing = tool === "erase" || tool === "restore";

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Редактор фото" className="fixed inset-0 z-[100] flex flex-col bg-zinc-100 text-zinc-900 lg:flex-row">
      <div ref={stage} onPointerDown={down} onPointerMove={moveP} onPointerUp={up} onPointerCancel={up} onPointerLeave={() => setCursor(null)} onWheel={(e) => zoomTo(zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15))}
        className={clsx("relative min-h-0 flex-1 touch-none select-none overflow-hidden", tool === "pan" ? "cursor-grab" : brushing ? "cursor-none" : "")}>
        <div className="absolute left-1/2 top-1/2" style={{ width: (size?.w ?? 0) * scale, height: (size?.h ?? 0) * scale, transform: `translate(calc(-50% + ${off.x}px), calc(-50% + ${off.y}px))`, background: bg === "none" ? "repeating-conic-gradient(#d9d9de 0 25%, #fff 0 50%) 0 0/20px 20px" : bg, boxShadow: "0 0 0 1px rgb(0 0 0/.08)" }}>
          <canvas ref={view} data-testid="photo-canvas" className="block size-full" />
          {crop && size && (
            <div data-edge="move" className="absolute cursor-move outline outline-2 outline-white" style={{ left: `${crop.x / size.w * 100}%`, top: `${crop.y / size.h * 100}%`, width: `${crop.w / size.w * 100}%`, height: `${crop.h / size.h * 100}%`, boxShadow: "0 0 0 9999px rgb(0 0 0/.5)" }}>
              {(["nw", "ne", "sw", "se"] as const).map((k) => (
                <span key={k} data-edge={k} className={clsx("absolute grid size-11 place-items-center", k.includes("n") ? "-top-[22px]" : "-bottom-[22px]", k.includes("w") ? "-left-[22px]" : "-right-[22px]", k === "nw" || k === "se" ? "cursor-nwse-resize" : "cursor-nesw-resize")}><span className="pointer-events-none size-5 rounded-full border-2 border-zinc-900 bg-white" /></span>
              ))}
            </div>
          )}
        </div>
        {brushing && cursor && !busy && <span aria-hidden className="pointer-events-none absolute rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/.6)]" style={{ width: brush * scale, height: brush * scale, left: cursor.x - brush * scale / 2, top: cursor.y - brush * scale / 2 }} />}
        {busy && <div role="status" className="absolute inset-0 grid place-items-center bg-white/60"><span className="flex items-center gap-2 rounded-full bg-zinc-900 px-5 py-3 text-sm font-semibold text-white"><Loader2 className="size-4 animate-spin" />{busy === "cut" ? "Убираю фон…" : busy === "save" ? "Сохраняю…" : "Открываю фото…"}</span></div>}
        <div className="absolute bottom-3 right-3 flex gap-1" onPointerDown={(e) => e.stopPropagation()}>
          <button type="button" aria-label="Уменьшить" className={small} onClick={() => zoomTo(zoom / 1.5)}><ZoomOut className="size-4" /></button>
          <button type="button" aria-label="Увеличить" className={small} onClick={() => zoomTo(zoom * 1.5)}><ZoomIn className="size-4" /></button>
        </div>
      </div>

      <div className="flex max-h-[56dvh] shrink-0 flex-col border-t border-zinc-200 bg-white lg:h-full lg:max-h-none lg:w-[360px] lg:border-l lg:border-t-0">
        <div className="flex items-center justify-between px-4 pt-3 lg:px-5 lg:pt-5">
          <h2 className="text-base font-bold">Редактор фото</h2>
          <button type="button" onClick={onCancel} disabled={busy === "save"} aria-label="Закрыть" className="grid size-10 place-items-center rounded-full hover:bg-zinc-100"><X className="size-5" /></button>
        </div>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-3 pt-1 lg:px-5">
          <div>
            <button type="button" disabled={!!busy} onClick={cut} className={clsx("flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold transition disabled:opacity-50", cutDone ? "border border-zinc-300 bg-white hover:bg-zinc-50" : "bg-zinc-900 text-white hover:bg-zinc-800")}>
              {cutDone ? <><RefreshCw className="size-4" /> Ещё вариант</> : <><Wand2 className="size-4" /> Убрать фон автоматически</>}
            </button>
            {cutDone > 0 && <p className="mt-1.5 text-xs text-zinc-500">Вариант {(cutDone - 1) % 3 + 1} из 3. Нравится — нажмите «Принять». Нет — попробуйте ещё или поправьте кистью.</p>}
          </div>
          <div>
            <p className="mb-1.5 text-xs font-semibold text-zinc-500">Поправить вручную</p>
            <div className="grid grid-cols-2 gap-1.5">
              <T id="erase" icon={<Eraser className="size-4" />} label="Стереть" />
              <T id="restore" icon={<Paintbrush className="size-4" />} label="Вернуть" />
              <T id="crop" icon={<Crop className="size-4" />} label="Обрезать" />
              <T id="pan" icon={<Hand className="size-4" />} label="Двигать" />
            </div>
            {brushing && size && (
              <label className="mt-2.5 flex items-center gap-3 text-[13px] font-medium">Кисть
                <input type="range" min={4} max={Math.round(Math.max(size.w, size.h) / 5)} value={brush} onChange={(e) => setBrush(Number(e.target.value))} className="h-8 flex-1 accent-zinc-900" />
              </label>
            )}
            {tool === "crop" && crop && <button type="button" onClick={applyCrop} className="mt-2.5 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 text-sm font-bold text-white"><Crop className="size-4" /> Обрезать по рамке</button>}
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button type="button" className={small} disabled={!undoN || !!busy} onClick={back}><Undo2 className="size-4" /> Отменить шаг</button>
              <button type="button" className={small} disabled={!!busy} onClick={rotate}><RotateCw className="size-4" /> Повернуть</button>
              <button type="button" className={small} disabled={!undoN || !!busy} onClick={startOver}><RotateCcw className="size-4" /> Сначала</button>
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-xs font-semibold text-zinc-500">Фон за товаром</p>
            <div className="flex flex-wrap items-center gap-1.5">
              {BGS.map(([v, l]) => <button key={v} type="button" aria-pressed={bg === v} onClick={() => setBg(v)} className={clsx("h-10 rounded-xl border px-3 text-[13px] font-semibold", bg === v ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-200 bg-white hover:bg-zinc-50")}>{l}</button>)}
              <label className={clsx("flex h-10 cursor-pointer items-center gap-2 rounded-xl border px-3 text-[13px] font-semibold", BGS.every(([v]) => v !== bg) ? "border-zinc-900" : "border-zinc-200")}>Свой цвет
                <input type="color" value={bg === "none" ? "#dfe7ef" : bg} onChange={(e) => setBg(e.target.value)} className="size-6 cursor-pointer rounded border-0 bg-transparent p-0" />
              </label>
            </div>
            <label className="mt-2.5 flex min-h-9 cursor-pointer items-center gap-2 text-[13px]"><input type="checkbox" checked={trim} onChange={(e) => setTrim(e.target.checked)} className="size-4 accent-zinc-900" /> Убрать пустые края вокруг товара</label>
          </div>
        </div>
        <div className="border-t border-zinc-200 p-3 lg:p-5">
          {err && <p role="alert" className="mb-2 text-sm text-red-600">{err}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={onCancel} disabled={busy === "save"} className="h-12 flex-1 rounded-xl border border-zinc-200 text-sm font-semibold hover:bg-zinc-50">Отмена</button>
            <button type="button" onClick={save} disabled={!!busy || !size} className="flex h-12 flex-[1.4] items-center justify-center gap-2 rounded-xl bg-brand text-sm font-bold text-white hover:bg-brand-600 disabled:opacity-50"><Check className="size-4" /> Принять</button>
          </div>
        </div>
      </div>
    </div>, document.body);
}
