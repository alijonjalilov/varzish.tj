import { NextResponse } from "next/server";
import { requireAction, ForbiddenError, audit } from "@/lib/auth";
import { saveImage, saveVideo } from "@/lib/storage";

export const dynamic = "force-dynamic";

/** Multipart upload for admin media. Permission depends on the target scope. */
const SCOPES = { product: "products.media", category: "categories.manage", banner: "homepage.manage", review: "reviews.manage", delivery: "delivery.manage" } as const;

export async function POST(req: Request) {
  const fd = await req.formData().catch(() => null);
  const scope = String(fd?.get("scope") ?? "product") as keyof typeof SCOPES;
  if (!(scope in SCOPES)) return NextResponse.json({ error: "bad scope" }, { status: 400 });
  let user;
  try { user = await requireAction(SCOPES[scope]); } catch (e) {
    if (e instanceof ForbiddenError) return NextResponse.json({ error: "Недостаточно прав" }, { status: 403 });
    throw e;
  }
  const files = (fd?.getAll("file") ?? []).filter((f): f is File => f instanceof File).slice(0, 20);
  if (!files.length) return NextResponse.json({ error: "Нет файлов" }, { status: 400 });
  try {
    const out = [];
    for (const f of files) {
      if (f.type.startsWith("video/")) out.push({ kind: "video", ...(await saveVideo(f, `${scope}s/videos`)) });
      else out.push({ kind: "image", ...(await saveImage(f, `${scope}s`)) });
    }
    await audit(user.id, "media.upload", scope, undefined, { count: out.length });
    return NextResponse.json({ files: out });
  } catch (e) {
    console.error("upload", e);
    const m = (e as Error).message;
    const known = /Unsupported|too large|не поддерж|слишком/i.test(m);
    return NextResponse.json({ error: known ? m : "Не удалось загрузить файл" }, { status: 400 });
  }
}
