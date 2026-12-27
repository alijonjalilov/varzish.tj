import { readFile } from "fs/promises";
import path from "path";
import { and, eq, ilike, or } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { saveImage } from "@/lib/storage";

/** One-time: the owner's photo of the black-and-gold Trionda goes to the «Чёрный» colour he already created. */
export async function runPhotoImport() {
  const KEY = "import_trionda_gold_2026_12";
  if (await db.query.storeSettings.findFirst({ where: eq(s.storeSettings.key, KEY) })) return;
  const buf = await readFile(path.join(process.cwd(), "public/_import/trionda-gold.png")).catch(() => null);
  if (!buf) return;
  const p = await db.query.products.findFirst({ where: eq(s.products.slug, "adidas-trionda-pro-world-cup-2026") });
  if (!p) return console.log("[import] Trionda product not found");
  const color = await db.query.productColors.findFirst({
    where: and(eq(s.productColors.productId, p.id), or(ilike(s.productColors.nameRu, "%чёрн%"), ilike(s.productColors.nameRu, "%черн%"))),
  });
  if (!color) return console.log("[import] black colour not found");
  const pic = await saveImage(new File([new Uint8Array(buf)], "trionda-gold.png", { type: "image/png" }), "products");
  await db.transaction(async (tx) => {
    const imgs = await tx.select().from(s.productImages).where(eq(s.productImages.productId, p.id));
    await tx.update(s.productColors).set({ nameRu: "Чёрно-золотой", nameTg: "Сиёҳу тиллоӣ", nameEn: "Black / gold" }).where(eq(s.productColors.id, color.id));
    await tx.insert(s.productImages).values({
      productId: p.id, colorId: color.id, url: pic.url, storageKey: pic.key, width: pic.width, height: pic.height,
      sortOrder: Math.max(-1, ...imgs.map((i) => i.sortOrder)) + 1,
    });
    await tx.insert(s.storeSettings).values({ key: KEY, value: { product: p.id, at: new Date().toISOString() } });
  });
  console.log("[import] black-gold Trionda photo attached");
}
