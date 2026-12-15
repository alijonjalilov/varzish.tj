import { NextResponse } from "next/server";
import { ipFrom } from "@/lib/ip";
import { hit } from "@/lib/ratelimit";
import { suggest } from "@/lib/queries";
import { isLocale } from "@/lib/i18n/config";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (hit(`suggest:${ipFrom(req.headers)}`, 90, 60_000)) return NextResponse.json({ error: "rate" }, { status: 429 });
  const u = new URL(req.url);
  const q = (u.searchParams.get("q") ?? "").slice(0, 80);
  const l = u.searchParams.get("l");
  if (q.trim().length < 2) return NextResponse.json({ products: [], categories: [], brands: [] });
  const data = await suggest(q, isLocale(l) ? l : "ru");
  return NextResponse.json(data, { headers: { "Cache-Control": "public, max-age=30" } });
}
