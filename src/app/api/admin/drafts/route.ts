import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { randomBytes } from "crypto";
import { db, schema as s } from "@/db";
import { requireAction, ForbiddenError, audit } from "@/lib/auth";
import { saveImage } from "@/lib/storage";
import { dominantColor } from "@/lib/image-color";

export const dynamic = "force-dynamic";

/**
 * Creates an UNPUBLISHED draft product from prepared photos (multipart: file[], optional name).
 * Used to drop ready product photos straight into the admin; the owner fills in the rest and publishes.
 * Same-origin + admin session + products.create & products.media permissions required.
 */
export async function POST(req: Request) {
  let user;
  try { user = await requireAction("products.create"); await requireAction("products.media"); } catch (e) {
    if (e instanceof ForbiddenError) return NextResponse.json({ error: "Недостаточно прав" }, { status: 403 });
    throw e;
  }
  const fd = await req.formData().catch(() => null);
  const files = (fd?.getAll("file") ?? []).filter((f): f is File => f instanceof File).slice(0, 10);
  if (!files.length) return NextResponse.json({ error: "Нет фото" }, { status: 400 });
  const name = String(fd?.get("name") ?? "").trim().slice(0, 160) || `Новый товар — фото от ${new Date().toLocaleDateString("ru-RU")}`;
  try {
    const imgs: Awaited<ReturnType<typeof saveImage>>[] = [];
    for (const f of files) imgs.push(await saveImage(f, "products"));
    const bgAuto = await dominantColor(imgs[0].url).catch(() => null);
    const id = await db.transaction(async (tx) => {
      const [p] = await tx.insert(s.products).values({
        slug: `draft-${Date.now().toString(36)}-${randomBytes(3).toString("hex")}`, price: 0, status: "DRAFT", bgAuto,
      }).returning({ id: s.products.id });
      await tx.insert(s.productTranslations).values((["ru", "tg", "en"] as const).map((locale) => ({ productId: p.id, locale, name })));
      await tx.insert(s.productImages).values(imgs.map((im, i) => ({ productId: p.id, url: im.url, storageKey: im.key, width: im.width, height: im.height, sortOrder: i })));
      return p.id;
    });
    await audit(user.id, "product.draft_from_photos", "product", id, { photos: imgs.length });
    revalidatePath("/admin/products");
    return NextResponse.json({ id, editUrl: `/admin/products/${id}` });
  } catch (e) {
    console.error("drafts", e);
    return NextResponse.json({ error: "Не удалось обработать фото" }, { status: 400 });
  }
}
