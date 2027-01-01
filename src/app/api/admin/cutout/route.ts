import { NextResponse } from "next/server";
import { requireAction, ForbiddenError } from "@/lib/auth";
import { hit } from "@/lib/ratelimit";
import { MAX_IMAGE_BYTES } from "@/lib/storage";
import { cutoutMask } from "@/lib/cutout";

export const dynamic = "force-dynamic";

/** Photo in → PNG mask out (white, alpha = product). Nothing is stored: the editor saves the final picture itself. */
export async function POST(req: Request) {
  let user;
  try { user = await requireAction("products.media"); } catch (e) {
    if (e instanceof ForbiddenError) return NextResponse.json({ error: "Недостаточно прав" }, { status: 403 });
    throw e;
  }
  if (hit(`cutout:${user.id}`, 30, 60_000)) return NextResponse.json({ error: "Слишком часто. Подождите минуту." }, { status: 429 });
  const fd = await req.formData().catch(() => null);
  const file = fd?.get("file");
  if (!(file instanceof File) || !/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > MAX_IMAGE_BYTES) return NextResponse.json({ error: "Не удалось прочитать фото" }, { status: 400 });
  const v = Number(fd?.get("variant"));
  try {
    const png = await cutoutMask(Buffer.from(await file.arrayBuffer()), v === 1 || v === 2 ? v : 0);
    return new NextResponse(new Uint8Array(png), { headers: { "content-type": "image/png", "cache-control": "no-store" } });
  } catch (e) {
    console.error("[cutout]", e);
    return NextResponse.json({ error: "Не получилось убрать фон. Попробуйте ещё раз или сотрите фон кистью." }, { status: 500 });
  }
}
