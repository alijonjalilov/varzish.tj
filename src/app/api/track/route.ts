import { NextResponse, type NextRequest } from "next/server";
import { randomBytes } from "crypto";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { ipFrom } from "@/lib/ip";
import { hit } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";
const In = z.object({ stage: z.number().int().min(0).max(4), view: z.boolean(), source: z.enum(["instagram", "telegram", "google", "yandex", "facebook", "tiktok", "other", "direct"]), mobile: z.boolean() });

/** Our own visitor counter: only after «Разрешить» in the cookie bar, never for the staff. Nothing goes to other companies. */
export async function POST(req: NextRequest) {
  const empty = new NextResponse(null, { status: 204 });
  if (req.cookies.get("vz_ck")?.value !== "1" || req.cookies.has("vz_admin")) return empty;
  if (hit(`track:${ipFrom(req.headers)}`, 240, 60_000)) return empty;
  const r = In.safeParse(await req.json().catch(() => null));
  if (!r.success) return new NextResponse(null, { status: 400 });
  let id = req.cookies.get("vz_vid")?.value ?? "";
  if (!/^[a-f0-9]{24}$/.test(id)) {
    // a new visitor: far fewer of these are allowed from one address than page views
    if (hit(`track:new:${ipFrom(req.headers)}`, 60, 60 * 60_000)) return empty;
    id = randomBytes(12).toString("hex");
    empty.cookies.set("vz_vid", id, { path: "/", maxAge: 60 * 60 * 24 * 180, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
  }
  const d = r.data, day = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Dushanbe" });
  await db.insert(s.visits).values({ visitor: id, day, source: d.source, mobile: d.mobile, stage: d.stage }).onConflictDoUpdate({
    target: [s.visits.visitor, s.visits.day],
    set: { stage: sql`greatest(${s.visits.stage}, ${d.stage})`, pages: sql`${s.visits.pages} + ${d.view ? 1 : 0}`, lastAt: new Date() },
  }).catch((e) => console.error("[track]", e));
  return empty;
}
