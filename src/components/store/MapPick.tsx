"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "leaflet/dist/leaflet.css";
import type { Map as LMap } from "leaflet";
import { Check, Loader2, MapPin, Minus, Plus, X } from "lucide-react";
import clsx from "clsx";
import type { Dict } from "@/lib/i18n";

const CENTER: [number, number] = [38.5737, 68.7864]; // Dushanbe
const parse = (p: string | null) => { const [a, b] = (p ?? "").split(",").map(Number); return p && Number.isFinite(a) && Number.isFinite(b) ? ([a, b] as [number, number]) : null; };

/** A line under the address: the customer sees where his address is on the map and may move the point. Free map: OpenStreetMap. */
export function MapPick({ address, point, onPoint, t, close }: { address: string; point: string | null; onPoint: (p: string | null) => void; t: Dict["checkout"]; close: string }) {
  const [open, setOpen] = useState(false);
  const ready = address.trim().length > 2;
  return (
    <>
      <button type="button" data-testid="show-map" disabled={!ready} onClick={() => setOpen(true)} className={clsx("flex min-h-13 w-full items-center gap-3 rounded-2xl px-4 py-3 text-left text-sm font-semibold transition disabled:opacity-50", point ? "bg-emerald-50 text-emerald-800" : "bg-sand hover:bg-line")}>
        {point ? <Check className="size-5 shrink-0" strokeWidth={3} /> : <MapPin className="size-5 shrink-0 text-brand" />}
        <span className="flex-1">{point ? t.mapDone : t.mapShow}</span>{point && <span className="text-[13px] underline underline-offset-4">{t.change}</span>}
      </button>
      {open && <Sheet address={address} point={point} t={t} closeLabel={close} done={(p) => { onPoint(p); setOpen(false); }} close={() => setOpen(false)} />}
    </>
  );
}

function Sheet({ address, point, t, closeLabel, done, close }: { address: string; point: string | null; t: Dict["checkout"]; closeLabel: string; done: (p: string) => void; close: () => void }) {
  const box = useRef<HTMLDivElement>(null), map = useRef<LMap | null>(null);
  const [state, setState] = useState<"wait" | "exact" | "street" | "none">("wait");
  const [moving, setMoving] = useState(false);
  useEffect(() => {
    let off = false;
    document.body.style.overflow = "hidden";
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") close(); }; document.addEventListener("keydown", esc);
    (async () => {
      const L = (await import("leaflet")).default;
      if (off || !box.current) return;
      const old = parse(point);
      const m = L.map(box.current, { center: old ?? CENTER, zoom: old ? 18 : 13, minZoom: 11, maxZoom: 19, zoomControl: false, attributionControl: true });
      map.current = m; m.attributionControl.setPrefix(false);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(m);
      m.on("movestart", () => setMoving(true)); m.on("moveend", () => setMoving(false));
      m.on("click", (e) => m.panTo(e.latlng));
      if (old) { setState("exact"); return; }
      let f: { lat: number; lon: number; exact: boolean } | null = null;
      try { f = (await (await fetch("/api/geo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ address }) })).json()).found ?? null; } catch { /* offline: he puts the point himself */ }
      if (off) return;
      if (f) m.setView([f.lat, f.lon], f.exact ? 18 : 16, { animate: false });
      setState(f ? (f.exact ? "exact" : "street") : "none");
    })();
    return () => { off = true; map.current?.remove(); map.current = null; document.body.style.overflow = ""; document.removeEventListener("keydown", esc); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const save = () => { const c = map.current?.getCenter(); if (c) done(`${c.lat.toFixed(6)},${c.lng.toFixed(6)}`); };
  const round = "grid size-12 place-items-center rounded-full bg-white shadow-lg active:scale-95";
  return createPortal(
    <div className="anim-fade-in fixed inset-0 z-[75] bg-black/45 lg:grid lg:place-items-center lg:p-6" onClick={close}>
      <div role="dialog" aria-modal="true" aria-label={t.mapShow} data-testid="map-sheet" data-state={state} onClick={(e) => e.stopPropagation()} className="flex size-full flex-col overflow-hidden bg-white lg:h-[min(720px,90dvh)] lg:max-w-3xl lg:rounded-[30px]">
        <div className="flex items-center gap-3 px-4 pb-3 pt-[max(12px,env(safe-area-inset-top))] lg:px-6 lg:pt-5">
          <p className="line-clamp-2 min-w-0 flex-1 break-words font-semibold leading-snug">{address}</p>
          <button type="button" onClick={close} aria-label={closeLabel} className="grid size-11 shrink-0 place-items-center rounded-full bg-sand"><X className="size-5" /></button>
        </div>
        <div className="relative isolate min-h-0 flex-1 bg-sand">
          <div ref={box} data-testid="map" className="absolute inset-0 z-0" />
          {/* the pin stands in the middle, the map moves under it: easy with one finger */}
          <span aria-hidden className={clsx("pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 transition-transform duration-200", moving ? "-translate-y-[calc(100%+10px)]" : "-translate-y-full")}><svg width="46" height="58" viewBox="0 0 46 58"><path d="M23 57C9 39 2 32 2 22.500a21 21 0 1 1 42 0C44 32 37 39 23 57z" fill="#D42700" stroke="#fff" strokeWidth="2.500" /><circle cx="23" cy="22" r="8" fill="#fff" /></svg></span>
          <span aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 z-[5] h-1.5 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/35 blur-[1px]" />
          <div className="absolute right-3 top-3 z-10 space-y-2"><button type="button" aria-label="+" onClick={() => map.current?.zoomIn()} className={round}><Plus className="size-5" /></button><button type="button" aria-label="−" onClick={() => map.current?.zoomOut()} className={round}><Minus className="size-5" /></button></div>
          {state === "wait" && <span className="absolute left-1/2 top-4 z-10 flex -translate-x-1/2 items-center gap-2 rounded-full bg-white px-4 py-2.5 text-sm font-semibold shadow-lg"><Loader2 className="size-4 animate-spin" />{t.mapWait}</span>}
        </div>
        <div className="px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3.5 lg:flex lg:items-center lg:gap-6 lg:px-6 lg:pb-5">
          <p aria-live="polite" className="text-center text-sm leading-snug text-ink/80 lg:flex-1 lg:text-left">{state === "none" ? t.mapNone : state === "street" ? t.mapStreet : t.mapMove}</p>
          <button type="button" data-testid="map-save" disabled={state === "wait"} onClick={save} className="mt-3 flex h-14 w-full items-center justify-center gap-2 rounded-full bg-brand px-8 font-bold text-white transition hover:bg-brand-600 active:scale-[.99] disabled:opacity-50 lg:mt-0 lg:w-auto"><Check className="size-5" strokeWidth={3} />{t.mapSave}</button>
        </div>
      </div>
    </div>, document.body);
}
