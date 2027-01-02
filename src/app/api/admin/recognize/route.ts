import { NextResponse } from "next/server";
import { requireAction, ForbiddenError } from "@/lib/auth";
import { hit } from "@/lib/ratelimit";
import { recognizeProduct } from "@/lib/recognize";

export const dynamic = "force-dynamic";

/** Small copy of the product photo in → probable names out. The photo is not stored and never leaves the server. */
export async function POST(req: Request) {
  let user;
  try { user = await requireAction("products.media"); } catch (e) {
    if (e instanceof ForbiddenError) return NextResponse.json({ error: "Недостаточно прав" }, { status: 403 });
    throw e;
  }
  if (hit(`recognize:${user.id}`, 30, 60_000)) return NextResponse.json({ error: "Слишком часто. Подождите минуту." }, { status: 429 });
  const file = (await req.formData().catch(() => null))?.get("file");
  if (!(file instanceof File) || !/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 2 * 1024 * 1024) return NextResponse.json({ error: "Не удалось прочитать фото" }, { status: 400 });
  try {
    return NextResponse.json({ names: await recognizeProduct(Buffer.from(await file.arrayBuffer())) }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error("[recognize]", e);
    return NextResponse.json({ error: "Не получилось узнать товар" }, { status: 500 });
  }
}
