import { NextResponse } from "next/server";
import { ipFrom } from "@/lib/ip";
import { hit } from "@/lib/ratelimit";
import { eq } from "drizzle-orm";
import { db, schema as s } from "@/db";

export const dynamic = "force-dynamic";

/** Tiny status "fingerprint" the customer's order page polls to refresh itself instantly when the store changes something. */
export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[\w-]{20,48}$/.test(token)) return NextResponse.json({ error: "bad" }, { status: 400 });
  // the order page polls once a second. Many customers share one mobile operator's IP, so the tight limit is per order
  if (hit(`ord:${token}`, 240, 60_000) || hit(`ord:${ipFrom(req.headers)}`, 1500, 60_000)) return NextResponse.json({ error: "rate" }, { status: 429 });
  const [o] = await db.select({ status: s.orders.status, fee: s.orders.deliveryFee, feeStatus: s.orders.deliveryFeeStatus, updatedAt: s.orders.updatedAt, received: s.orders.customerReceived })
    .from(s.orders).where(eq(s.orders.publicToken, token)).limit(1);
  if (!o) return NextResponse.json({ error: "not found" }, { status: 404 });
  const v = [o.status, o.fee ?? "", o.feeStatus, o.updatedAt.getTime(), o.received ?? ""].join("|");
  return NextResponse.json({ v }, { headers: { "Cache-Control": "no-store" } });
}
