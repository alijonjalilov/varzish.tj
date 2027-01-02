"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Copy, Navigation, X } from "lucide-react";
import clsx from "clsx";

/** Flat, entrance and floor only confuse the map search. */
const forMap = (a: string) => a.replace(/[,;\s]+(кв|квартира|подъезд|под|этаж|эт|домофон|хона|ошёна)\.?\s*№?\s*\d+[а-яa-z]?/gi, "").trim();

/** «Ехать»: asks which map to open. All links are free and open the app when it is on the phone. */
export function RouteButton({ city, address, point, label = "Ехать к покупателю", className }: { /** "lat,lon" the customer set himself: more exact than the words */ point?: string | null; city: string; address: string; label?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const [os, setOs] = useState<"ios" | "android" | "other">("other");
  const [last, setLast] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    const ua = navigator.userAgent;
    setOs(/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? "ios" : /Android/.test(ua) ? "android" : "other");
    try { setLast(localStorage.getItem("vz_map")); } catch { /* private mode */ }
  }, []);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", esc); document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", esc); document.body.style.overflow = ""; };
  }, [open]);
  const place = [forMap(address), city].filter(Boolean).join(", "), q = encodeURIComponent(point ?? `${place}, Таджикистан`), lonLat = point?.split(",").reverse().join(",");
  const maps = [
    // the phone itself lists only the map apps that are installed
    { k: "phone", name: "Карты, которые есть на телефоне", text: "Телефон покажет список", href: point ? `geo:${point}?q=${q}` : `geo:0,0?q=${q}`, on: os === "android", color: "#111111" },
    { k: "apple", name: "Apple Карты", href: `https://maps.apple.com/?daddr=${q}&dirflg=d`, on: os !== "android", color: "#0A7AFF" },
    { k: "google", name: "Google Карты", href: `https://www.google.com/maps/dir/?api=1&destination=${q}&travelmode=driving`, on: true, color: "#1A8F4C" },
    { k: "2gis", name: "2ГИС", href: point ? `https://2gis.ru/geo/${lonLat}` : `https://2gis.ru/search/${q}`, on: true, color: "#4A8A12" },
    { k: "yandex", name: "Яндекс Карты", href: point ? `https://yandex.ru/maps/?rtext=~${q}&rtt=auto` : `https://yandex.ru/maps/?text=${q}`, on: true, color: "#D42700" },
    { k: "waze", name: "Waze", href: point ? `https://waze.com/ul?ll=${q}&navigate=yes` : `https://waze.com/ul?q=${q}&navigate=yes`, on: true, color: "#0B7F9E" },
  ].filter((m) => m.on).sort((a, b) => Number(b.k === last) - Number(a.k === last));
  return (
    <>
      <button type="button" data-testid="route" onClick={() => setOpen(true)} className={className}><Navigation className="size-5" />{label}</button>
      {open && createPortal(
        <div className="anim-fade-in fixed inset-0 z-[80] flex items-end justify-center bg-black/45 sm:items-center sm:p-4" onClick={() => setOpen(false)}>
          <div role="dialog" aria-modal="true" aria-label="Какую карту открыть" data-testid="maps" onClick={(e) => e.stopPropagation()} className="anim-fade-up max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-t-[30px] bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:rounded-[30px]">
            <div className="flex items-start gap-3"><div className="min-w-0 flex-1"><h2 className="font-display text-xl font-bold">Какую карту открыть?</h2><p className="mt-1 break-words text-zinc-600">{place}</p></div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Закрыть" className="grid size-11 shrink-0 place-items-center rounded-full bg-zinc-100"><X className="size-5" /></button></div>
            <ul className="mt-4 space-y-2">
              {maps.map((m) => (
                <li key={m.k}><a href={m.href} target={m.k === "phone" ? undefined : "_blank"} rel="noopener noreferrer" data-map={m.k} onClick={() => { try { localStorage.setItem("vz_map", m.k); } catch { /* private mode */ } setLast(m.k); setOpen(false); }} className="flex min-h-15 items-center gap-3.5 rounded-2xl bg-zinc-100 px-4 py-2.5 transition hover:bg-zinc-200">
                  <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl text-white" style={{ background: m.color }}><Navigation className="size-5" /></span>
                  <span className="flex-1"><b className="block font-semibold">{m.name}</b>{m.text && <span className="text-sm text-zinc-600">{m.text}</span>}</span>{m.k === last && <span className="text-sm text-zinc-600">в прошлый раз</span>}</a></li>
              ))}
            </ul>
            <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(place); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* blocked */ } }} className={clsx("mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full border border-zinc-200 font-semibold")}>{copied ? <Check className="size-4" /> : <Copy className="size-4" />}{copied ? "Адрес скопирован" : "Скопировать адрес"}</button>
          </div>
        </div>, document.body)}
    </>
  );
}
