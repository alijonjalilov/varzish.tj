import "server-only";

/**
 * Machine translation RU → TJ / EN, used once when the admin saves content.
 * Results are stored in the database; nothing is translated on page view.
 *
 * Providers (first one configured wins):
 *  - ANTHROPIC_API_KEY            → Claude (best quality for Tajik)
 *  - GOOGLE_TRANSLATE_API_KEY     → Google Cloud Translation v2
 */
export type Target = "tg" | "en";
export function translationProvider(): "anthropic" | "google" | null {
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  if (process.env.GOOGLE_TRANSLATE_API_KEY) return "google";
  return null;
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

/** Translates a batch; empty strings stay empty. Returns null when no provider is configured. */
export async function translateBatch(texts: string[], target: Target): Promise<string[] | null> {
  const p = translationProvider();
  if (!p) return null;
  const idx = texts.map((t, i) => (t.trim() ? i : -1)).filter((i) => i > -1);
  if (!idx.length) return texts.map(() => "");
  const src = idx.map((i) => texts[i]);
  const out: string[] = [];
  for (let i = 0; i < src.length; i += 60) {
    const chunk = src.slice(i, i + 60);
    out.push(...(p === "anthropic" ? await viaAnthropic(chunk, target) : await viaGoogle(chunk, target)));
  }
  const result = texts.map(() => "");
  idx.forEach((i, k) => (result[i] = out[k] ?? ""));
  return result;
}
