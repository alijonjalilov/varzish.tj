import { PRODUCT_NAMES } from "@/data/product-names";
import { COLOR_PRESETS } from "@/data/colors";
import { ATTRS, TEMPLATES, suggestForName } from "@/lib/templates";

const norm = (s: string) => s.trim().toLowerCase().replace(/ё/g, "е").replace(/\s+/g, " ");
const DICT = new Map<string, { tg: string; en: string }>();
for (const x of [...PRODUCT_NAMES, ...Object.values(ATTRS), ...TEMPLATES.map((t) => t.label), ...COLOR_PRESETS.map((c) => ({ ru: c.nameRu, tg: c.nameTg, en: c.nameEn }))]) if (!DICT.has(norm(x.ru))) DICT.set(norm(x.ru), { tg: x.tg, en: x.en });
const byLength = [...PRODUCT_NAMES].sort((a, b) => b.ru.length - a.ru.length);

/** Checked translation for a known name («Футбольный мяч», «Футбольный мяч Adidas Pro 5»); null when the text is not in our dictionary. */
export function fromGlossary(ru: string, target: "tg" | "en"): string | null {
  const text = ru.trim(), n = norm(text);
  const exact = DICT.get(n);
  if (exact) return exact[target];
  const hit = byLength.find((x) => n.startsWith(norm(x.ru) + " "));
  if (!hit) return null;
  const rest = text.replace(/\s+/g, " ").slice(hit.ru.length);
  return /[а-яёӣӯқғҳҷ]/i.test(rest) ? null : hit[target] + rest; // brand, model, size — stays as is
}

/** The section a product belongs to, judged by its name. */
export function categoryForName(ru: string): string | null {
  const n = norm(ru);
  if (n.length < 3) return null;
  return (byLength.find((x) => n.includes(norm(x.ru)))?.cats ?? suggestForName(ru).categories)[0] ?? null;
}
