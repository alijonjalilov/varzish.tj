import { readFile } from "fs/promises";
import path from "path";
import { randomBytes } from "crypto";
import { eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { saveImage } from "@/lib/storage";
import { dominantColor } from "@/lib/image-color";

/**
 * One-time import of a photo the owner sent in chat (no admin login needed):
 * public/_import/velosport.jpg → cover of «Велоспорт» + one DRAFT product in that category.
 * Runs once (marker in store_settings); deleting the photo or the product later never brings it back.
 */
export async function runPhotoImport() {
  const KEY = "import_velosport_2026_12";
  const done = await db.query.storeSettings.findFirst({ where: eq(s.storeSettings.key, KEY) });
  if (done) return;
  const buf = await readFile(path.join(process.cwd(), "public/_import/velosport.jpg")).catch(() => null);
  if (!buf) return;
  const cat = await db.query.categories.findFirst({ where: eq(s.categories.slug, "cycling") });
  if (!cat) return;
  const file = () => new File([buf], "velosport.jpg", { type: "image/jpeg" });
  const cover = await saveImage(file(), "categorys");
  const pic = await saveImage(file(), "products");
  const bgAuto = await dominantColor(pic.url).catch(() => null);
  await db.transaction(async (tx) => {
    await tx.update(s.categories).set({ imageUrl: cover.url }).where(eq(s.categories.id, cat.id));
    const [p] = await tx.insert(s.products).values({
      slug: `draft-${Date.now().toString(36)}-${randomBytes(3).toString("hex")}`, price: 0, status: "DRAFT", bgAuto,
    }).returning({ id: s.products.id });
    await tx.insert(s.productTranslations).values((["ru", "tg", "en"] as const).map((locale) => ({ productId: p.id, locale, name: "Велоспорт — новый товар (заполните данные)" })));
    await tx.insert(s.productImages).values({ productId: p.id, url: pic.url, storageKey: pic.key, width: pic.width, height: pic.height, sortOrder: 0 });
    await tx.insert(s.productCategories).values({ productId: p.id, categoryId: cat.id });
    await tx.insert(s.storeSettings).values({ key: KEY, value: { product: p.id, at: new Date().toISOString() } });
  });
  console.log("[import] velosport photo → category cover + draft product");
}
