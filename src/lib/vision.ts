import "server-only";
import sharp from "sharp";

export const visualSearchEnabled = () => !!process.env.ANTHROPIC_API_KEY;

export type VisionGuess = { category: string | null; query: string; label: { tg: string; ru: string; en: string } };

/**
 * Looks at a customer's photo and says what kind of sports product it is (generic type, not brand/colour),
 * choosing one of our category slugs. Used only to build a catalog search — the photo is not stored.
 */
export async function identifyProduct(image: Buffer, categories: { slug: string; name: string }[], productNames: string[]): Promise<VisionGuess | null> {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  const jpeg = await sharp(image, { failOn: "error" }).rotate().resize({ width: 768, height: 768, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer();
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: process.env.VISION_MODEL || process.env.TRANSLATE_MODEL || "claude-haiku-5-5",
      max_tokens: 300,
      system:
        "You help customers of a sports store in Tajikistan find products by photo. Identify the GENERIC product type in the photo " +
        "(e.g. football, treadmill, dumbbells, boxing gloves, swimming goggles) — ignore brand, colour and size. " +
        "Pick the best matching category slug from the list (or null). 'query' = the generic product type in Russian, 1–3 words, " +
        "using words a shop listing would contain (prefer words that appear in the product names given). " +
        'Reply with ONLY JSON: {"category": slug|null, "query": "...", "label": {"tg": "...", "ru": "...", "en": "..."}}. ' +
        'If the photo shows no product, reply {"category": null, "query": "", "label": {"tg": "", "ru": "", "en": ""}}.',
      messages: [{
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: "image/jpeg", data: jpeg.toString("base64") } },
          { type: "text", text: `Categories: ${JSON.stringify(categories)}\nSome product names in the store: ${JSON.stringify(productNames.slice(0, 200))}` },
        ],
      }],
    }),
  });
  if (!res.ok) throw new Error(`vision ${res.status}`);
  const data = await res.json();
  const text: string = data.content?.map((c: { text?: string }) => c.text ?? "").join("") ?? "";
  const j = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
  const cat = typeof j.category === "string" && categories.some((c) => c.slug === j.category) ? j.category : null;
  const q = String(j.query ?? "").trim().slice(0, 60);
  const l = j.label ?? {};
  return { category: cat, query: q, label: { tg: String(l.tg ?? q).slice(0, 60), ru: String(l.ru ?? q).slice(0, 60), en: String(l.en ?? q).slice(0, 60) } };
}
