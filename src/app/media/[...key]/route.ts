import { promises as fs } from "fs";
import path from "path";
import { LOCAL_ROOT } from "@/lib/storage";

export const dynamic = "force-dynamic";

/** Serves files saved by the "local" storage driver (development only). */
const TYPES: Record<string, string> = { webp: "image/webp", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", mp4: "video/mp4", webm: "video/webm", mov: "video/quicktime" };
export async function GET(_: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const { key } = await params;
  const rel = key.join("/");
  if (rel.includes("..") || !/^[\w\-/.]+$/.test(rel)) return new Response("Not found", { status: 404 });
  const file = path.join(LOCAL_ROOT, rel);
  if (!file.startsWith(LOCAL_ROOT)) return new Response("Not found", { status: 404 });
  try {
    const buf = await fs.readFile(file);
    const ext = rel.split(".").pop()!.toLowerCase();
    return new Response(new Uint8Array(buf), { headers: { "Content-Type": TYPES[ext] ?? "application/octet-stream", "Cache-Control": "public, max-age=31536000, immutable" } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
