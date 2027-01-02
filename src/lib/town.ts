import type { Locale } from "@/lib/i18n/config";

/** Small town helpers used on every checkout and on the server (the long lists of towns and streets are in places.ts). */
const LAT: Record<string, string> = { а: "a", б: "b", в: "v", г: "g", ғ: "gh", д: "d", е: "e", ё: "yo", ж: "zh", з: "z", и: "i", ӣ: "i", й: "y", к: "k", қ: "q", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ӯ: "u", ф: "f", х: "kh", ҳ: "h", ц: "ts", ч: "ch", ҷ: "j", ш: "sh", щ: "sh", ъ: "", ы: "i", ь: "", э: "e", ю: "yu", я: "ya" };
export const latin = (x: string) => [...x].map((c) => { const l = LAT[c.toLowerCase()]; return l === undefined ? c : c === c.toLowerCase() ? l : l.charAt(0).toUpperCase() + l.slice(1); }).join("");
/** one spelling for Russian, Tajik and Latin letters: «Ҳисор», «Хисор», «Hisor» are the same */
export const plain = (x: string) => latin(x.toLowerCase().replace(/дж/g, "ҷ")).replace(/kh/g, "h").replace(/gh/g, "g").replace(/q/g, "k").replace(/dzh/g, "j").replace(/yo/g, "e").replace(/y(?![aeu])/g, "i").replace(/[^a-z0-9]+/g, " ").trim();

/** The four districts of Dushanbe: ru | tg | other spellings. Rudaki is NOT one of them: it is a district around the city (see TOWNS in places.ts). */
export const DUSHANBE_DISTRICTS = [
  ["Сино", "Сино", "Абуали Сино"],
  ["Фирдавси", "Фирдавсӣ", "Фирдоуси,Фирдауси"],
  ["Шохмансур", "Шоҳмансур", "Шахмансур,Шомансур"],
  ["Исмоили Сомони", "Исмоили Сомонӣ", "Исмоил Сомони,И Сомони,Сомони,Исмаила Самани"],
] as const;
export const districtName = (i: number, l: Locale) => { const [ru, tg] = DUSHANBE_DISTRICTS[i]; return l === "ru" ? `Душанбе, район ${ru}` : l === "tg" ? `Душанбе, ноҳияи ${tg}` : `Dushanbe, ${latin(tg)} district`; };

const words = (x: string) => new Set(x.split(" ").map(plain));
const CITY = words("Душанбе Дюшанбе Душамбе Dushanbe"), FILL = words("г гор город ш шаҳр шаҳри шахри city"), AREA = words("район р-н рн ноҳия ноҳияи нохия нохияи district");
AREA.add("r n");
const DIST = DUSHANBE_DISTRICTS.map(([ru, tg, o]) => new Set([ru, tg, ...o.split(",")].map(plain)));

function read(text: string) {
  const all = plain(text).replace(/\br n\b/g, plain("район")).split(" ").filter(Boolean);
  const rest = all.filter((w) => !CITY.has(w) && !FILL.has(w) && !AREA.has(w)).join(" ");
  return { city: all.some((w) => CITY.has(w)), area: all.some((w) => AREA.has(w)), rest, district: rest ? DIST.findIndex((d) => d.has(rest)) : -1 };
}
/** «Душанбе, район Рудаки» was offered here before; «Душанбе, Рудаки» without «район» may be the avenue, so it stays in the city */
const isRudaki = (r: ReturnType<typeof read>) => r.area && r.rest === "rudaki";
/** Dushanbe itself or one of its districts: the courier goes to the door. Anything else — to the taxi. */
export const isDushanbe = (text: string) => { const r = read(text); return !isRudaki(r) && (r.city || r.district >= 0); };

/** Towns that took in the district around them: «Гиссарский район» is part of Гиссар. */
const INSIDE = "Гиссар Гиссарский,Вахдат Вахдатский,Турсунзаде Турсунзадевский,Куляб Кулябский,Исфара Исфаринский,Канибадам Канибадамский,Пенджикент Пенджикентский,Истаравшан Истаравшанский,Рогун Рогунский,Нурек Нурекский".split(",").map((x) => x.split(" "));

/** Town first, then the district: «район Сино» → «Душанбе, район Сино», «Гиссарский район» → «Гиссар, Гиссарский район». */
export function fixTown(text: string, l: Locale): string {
  const t = text.trim().replace(/\s+/g, " ");
  const r = read(t);
  if (r.district >= 0) return districtName(r.district, l);
  if (isRudaki(r)) return l === "ru" ? "район Рудаки" : l === "tg" ? "ноҳияи Рӯдакӣ" : "Rudaki district";
  const parts = t.split(/\s*,\s*/).filter(Boolean);
  if (parts.length === 2 && read(parts[0]).area && !read(parts[1]).area) return `${parts[1]}, ${parts[0]}`;
  if (r.area && parts.length === 1) { const c = INSIDE.find(([, adj]) => plain(adj) === r.rest); if (c) return `${c[0]}, ${c[1]} район`; }
  return t;
}

/** Town and district of the pick-up point in the customer's language: shown large, so nobody from another town picks it by mistake. */
export function pickupPlace(city: string, district: string, l: Locale): { city: string; district: string } {
  const c = city.trim() || "Душанбе", i = DUSHANBE_DISTRICTS.findIndex(([ru]) => ru === district.trim());
  const name = (ru: string, tg: string) => (l === "ru" ? `район ${ru}` : l === "tg" ? `ноҳияи ${tg}` : `${latin(tg)} district`);
  const d = district.trim();
  return { city: l === "en" ? (isDushanbe(c) ? "Dushanbe" : latin(c)) : c, district: i >= 0 ? name(DUSHANBE_DISTRICTS[i][0], DUSHANBE_DISTRICTS[i][1]) : d ? name(d, d) : "" };
}
