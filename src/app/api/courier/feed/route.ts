import { NextResponse } from "next/server";
import { getAdmin } from "@/lib/auth";
import { courierFeed } from "@/lib/couriers";

export const dynamic = "force-dynamic";

export async function GET() {
  const u = await getAdmin();
  if (!u || u.role !== "COURIER" || !u.courierId) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  return NextResponse.json({ items: await courierFeed(u.courierId) }, { headers: { "Cache-Control": "no-store" } });
}
