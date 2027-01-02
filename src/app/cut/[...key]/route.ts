import { cutCopy } from "@/lib/white-bg";

export const dynamic = "force-dynamic";
/** /cut/products/x.webp — the photo /media/products/x.webp without its white background. Only product photos that exist. */
export async function GET(_: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const key = (await params).key.join("/");
  const buf = /^products\/[\w-]{1,80}\.webp$/.test(key) ? await cutCopy(key) : null;
  if (!buf) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(buf), { headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable" } });
}
