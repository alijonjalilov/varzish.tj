import { NextResponse } from "next/server";
import { getAdmin } from "@/lib/auth";
import { courierFeed, unseenNotices } from "@/lib/couriers";

export const dynamic = "force-dynamic";

export async function GET() {
  const u = await getAdmin();
  if (!u || u.role !== "COURIER" || !u.courierId) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  return NextResponse.json({ items: await courierFeed(u.courierId), notices: (await unseenNotices(u.courierId)).map(({ id, title, text }) => ({ id, title, text })) }, { headers: { "Cache-Control": "no-store" } });
}
