import "server-only";
import { fromGlossary } from "@/lib/glossary";

/**
 * Machine translation RU → TJ / EN, used once when the admin saves content.
 * Results are stored in the database; nothing is translated on page view.
 *
 * Providers (first one configured wins):
 *  - ANTHROPIC_API_KEY            → Claude (best quality for Tajik)
 *  - GOOGLE_TRANSLATE_API_KEY     → Google Cloud Translation v2
 *  - nothing set                  → MyMemory, a free public service (about 5000 characters a day)
 * Known product names, colours and characteristics come from our own dictionary first (src/lib/glossary.ts).
 */
export type Target = "tg" | "en";
export function translationProvider(): "anthropic" | "google" | "free" {
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  if (process.env.GOOGLE_TRANSLATE_API_KEY) return "google";
  return "free";
}

const LANG_NAME: Record<Target, string> = { tg: "Tajik (Cyrillic script, as used in Tajikistan)", en: "English" };

async function viaAnthropic(texts: string[], target: Target): Promise<string[]> {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY!, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: process.env.TRANSLATE_MODEL || "claude-haiku-5-5",
      max_tokens: 8000,
      system:
        `You translate product content for an online sports store in Tajikistan from Russian into ${LANG_NAME[target]}. ` +
        "Keep brand and model names, sizes, numbers and units unchanged. Use natural, concise retail language. " +
        "Reply with ONLY a JSON array of strings, same length and order as the input array, no comments.",
      messages: [{ role: "user", content: JSON.stringify(texts) }],
    }),
  });
  if (!res.ok) throw new Error(`Anthropic ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  const text: string = data.content?.map((c: { text?: string }) => c.text ?? "").join("") ?? "";
  const json = JSON.parse(text.slice(text.indexOf("["), text.lastIndexOf("]") + 1));
  if (!Array.isArray(json) || json.length !== texts.length) throw new Error("Bad translation response");
  return json.map((x: unknown) => String(x ?? ""));
}

async function viaGoogle(texts: string[], target: Target): Promise<string[]> {
  const res = await fetch(`https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(process.env.GOOGLE_TRANSLATE_API_KEY!)}`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ q: texts, source: "ru", target, format: "text" }),
  });
  if (!res.ok) throw new Error(`Google ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  return data.data.translations.map((t: { translatedText: string }) => t.translatedText);
}

/** The free service takes up to 500 bytes at once: cut on line ends, then sentences, then words. */
function pieces(text: string): string[] {
  const out: string[] = [];
  for (const part of text.split(/(\n+|(?<=[.!?…;])\s+)/)) {
    if (Buffer.byteLength(part) <= 480) { out.push(part); continue; }
    let cur = "";
    for (const w of part.split(/(?<=\s)/)) { if (cur && Buffer.byteLength(cur + w) > 480) { out.push(cur); cur = ""; } cur += w; }
    out.push(cur);
  }
  return out;
}
const HTML: Record<string, string> = { "&quot;": '"', "&#39;": "'", "&amp;": "&", "&lt;": "<", "&gt;": ">", "&nbsp;": " " };
async function viaFree(texts: string[], target: Target): Promise<string[]> {
  const one = async (q: string): Promise<string> => {
    if (!/[а-яё]/i.test(q)) return q; // numbers, sizes, brand names, line breaks
    const res = await fetch(`https://api.mymemory.translated.net/get?mt=1&langpair=${encodeURIComponent(`ru|${target}`)}&q=${encodeURIComponent(q.trim())}`, { signal: AbortSignal.timeout(10_000), cache: "no-store" });
    const j = await res.json() as { responseStatus?: number | string; responseData?: { translatedText?: string }; quotaFinished?: boolean; matches?: { translation?: string; "created-by"?: string }[] };
    const t = (j.matches?.find((m) => m["created-by"] === "MT!")?.translation ?? j.responseData?.translatedText ?? "").replace(/&(quot|#39|amp|lt|gt|nbsp);/g, (x) => HTML[x]).trim();
    if (!res.ok || Number(j.responseStatus) !== 200 || j.quotaFinished || !t || /MYMEMORY WARNING|<[a-z/]|https?:/i.test(t)) throw new Error(`Free translator ${res.status}/${j.responseStatus}`);
    return q.match(/^\s*/)![0] + t + (q.match(/\s+$/)?.[0] ?? "");
  };
  const jobs = texts.map(pieces), flat = jobs.flat(), done: string[] = new Array(flat.length);
  let next = 0;
  await Promise.all(Array.from({ length: 3 }, async () => { while (next < flat.length) { const i = next++; done[i] = await one(flat[i]); } }));
  let at = 0;
  return jobs.map((j) => { const r = done.slice(at, at + j.length).join(""); at += j.length; return r; });
}

/** Translates a batch; empty strings stay empty. Throws when the translator does not answer. */
export async function translateBatch(texts: string[], target: Target): Promise<string[]> {
  const p = translationProvider();
  const known = texts.map((t) => (t.trim() ? fromGlossary(t, target) : ""));
  const idx = texts.map((_, i) => (known[i] === null ? i : -1)).filter((i) => i > -1);
  if (!idx.length) return known as string[];
  const src = idx.map((i) => texts[i]);
  const out: string[] = [];
  for (let i = 0; i < src.length; i += 60) {
    const chunk = src.slice(i, i + 60);
    out.push(...(p === "anthropic" ? await viaAnthropic(chunk, target) : p === "google" ? await viaGoogle(chunk, target) : await viaFree(chunk, target)));
  }
  const result = known.map((k) => k ?? "");
  idx.forEach((i, k) => (result[i] = out[k] ?? ""));
  return result;
}

export type Tri = { tg: string; ru: string; en: string };
/**
 * Russian-first editing for any 3-language field:
 * a TJ/EN value is (re)translated from Russian when it is empty, or when the Russian text changed
 * and that translation was left as it was. Translations typed by hand are kept.
 * If the translator fails, the Russian text is copied (and the caller can warn).
 */
export async function autoTranslate(pairs: { next: Tri; prev?: Partial<Tri> | null }[]): Promise<{ values: Tri[]; translated: boolean }> {
  const values = pairs.map((p) => ({ ...p.next }));
  const need: Record<"tg" | "en", number[]> = { tg: [], en: [] };
  pairs.forEach((p, i) => {
    for (const t of ["tg", "en"] as const) {
      const ruChanged = p.prev != null && (p.prev.ru ?? "") !== p.next.ru;
      const untouched = p.prev != null && (p.prev[t] ?? "") === p.next[t];
      if (p.next.ru && (!p.next[t] || (ruChanged && untouched))) need[t].push(i);
    }
  });
  let translated = true;
  for (const t of ["tg", "en"] as const) {
    if (!need[t].length) continue;
    const out = await translateBatch(need[t].map((i) => values[i].ru), t).catch(() => null);
    if (!out) translated = false;
    need[t].forEach((i, k) => { values[i][t] = out?.[k] || values[i].ru; });
  }
  return { values, translated };
}
