import { Clock, Mail, MapPin, Phone, type LucideIcon } from "lucide-react";
import type { StoreSettings } from "@/lib/queries";
import { pick, type Dict, type Locale } from "@/lib/i18n";

const url = (v: string | undefined, host: string, re: RegExp) => { const x = (v ?? "").trim(); return !x ? null : re.test(x) ? x : /^@?[\w.]{3,40}$/.test(x) ? `https://${host}/${x.replace("@", "")}` : null; };
/** Map (free OpenStreetMap, no key), address, hours and big buttons. Empty things are not shown. */
export function ContactsPage({ s, locale, t }: { s: StoreSettings; locale: Locale; t: Dict["contacts"] }) {
  const [lat, lon] = (s.mapPoint || "").split(",").map(Number), point = s.mapPoint && Number.isFinite(lat) && Number.isFinite(lon);
  const phones = s.showPhones ? [s.phone, s.phone2].filter(Boolean) : [], tel = (x: string) => `tel:${x.replace(/[^\d+]/g, "")}`;
  const insta = url(s.socials?.instagram, "instagram.com", /^https:\/\/(www\.)?instagram\.com\//), tg = url(s.socials?.telegram, "t.me", /^https:\/\/t\.me\//);
  const rows = [
    { I: MapPin, k: t.address, v: pick(s.address, locale) },
    { I: Clock, k: t.hours, v: pick(s.workingHours, locale) },
    ...phones.map((x) => ({ I: Phone, k: t.phone, v: x, href: tel(x) })),
    { I: Mail, k: t.email, v: s.email, href: `mailto:${s.email}` },
  ].filter((r) => r.v) as { I: LucideIcon; k: string; v: string; href?: string }[];
  const btn = "flex h-14 shrink-0 items-center md:flex-1 justify-center whitespace-nowrap rounded-full px-6 font-semibold transition active:scale-[.98]";
  return (
    <div data-testid="contacts">
      <div className="overflow-hidden rounded-[28px] bg-white shadow-soft">
        {point && <iframe title={t.map} loading="lazy" referrerPolicy="no-referrer" className="block h-64 w-full border-0 md:h-96" src={`https://www.openstreetmap.org/export/embed.html?bbox=${lon - 0.006},${lat - 0.0035},${lon + 0.006},${lat + 0.0035}&layer=mapnik&marker=${lat},${lon}`} />}
        <ul className="divide-y divide-line px-5 py-1 md:px-8">
          {rows.map((r, i) => <li key={i} className="flex items-center gap-4 py-4"><span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-50 text-brand"><r.I className="size-5" /></span><span className="min-w-0"><span className="block text-sm text-muted">{r.k}</span>{r.href ? <a href={r.href} className="block break-words text-[17px] font-semibold hover:text-brand">{r.v}</a> : <span className="block break-words text-[17px] font-semibold">{r.v}</span>}</span></li>)}
        </ul>
      </div>
      <div className="mt-4 flex flex-col gap-2.5 md:flex-row">
        {phones[0] && <a href={tel(phones[0])} className={`${btn} bg-brand text-white`}>{t.call}</a>}
        {point && <a href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=17/${lat}/${lon}`} target="_blank" rel="noopener noreferrer" className={`${btn} bg-ink text-white`}>{t.route}</a>}
        {insta && <a href={insta} target="_blank" rel="noopener noreferrer" className={`${btn} bg-white shadow-soft`}>{t.insta}</a>}
        {tg && <a href={tg} target="_blank" rel="noopener noreferrer" className={`${btn} bg-white shadow-soft`}>{t.telegram}</a>}
      </div>
    </div>
  );
}
