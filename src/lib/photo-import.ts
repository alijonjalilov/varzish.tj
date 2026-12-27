import { readFile } from "fs/promises";
import path from "path";
import { eq, like } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { saveImage } from "@/lib/storage";

/** One-time repair: the Trionda ball photo file was deleted by the old double-save bug — upload it again. */
export async function runPhotoImport() {
  const KEY = "repair_trionda_photo_2026_12";
  if (await db.query.storeSettings.findFirst({ where: eq(s.storeSettings.key, KEY) })) return;
  const buf = await readFile(path.join(process.cwd(), "public/_import/trionda.png")).catch(() => null);
  if (!buf) return;
  const rows = await db.select().from(s.productImages).where(like(s.productImages.url, "%1798373305123-3bc9cc22b0c0%"));
  if (rows.length) {
    const pic = await saveImage(new File([buf], "trionda.png", { type: "image/png" }), "products");
    for (const r of rows) await db.update(s.productImages).set({ url: pic.url, storageKey: pic.key, width: pic.width, height: pic.height }).where(eq(s.productImages.id, r.id));
  }
  await db.insert(s.storeSettings).values({ key: KEY, value: { fixed: rows.length, at: new Date().toISOString() } });
  console.log("[import] Trionda photo restored:", rows.length);
}
