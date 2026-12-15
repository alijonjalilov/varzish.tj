import { NextResponse } from "next/server";
import { ipFrom } from "@/lib/ip";
import { hit } from "@/lib/ratelimit";
import { eq } from "drizzle-orm";
import { db, schema as s } from "@/db";

export const dynamic = "force-dynamic";

/** Tiny status "fingerprint" the customer's order page polls to refresh itself instantly when the store changes something. */
export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  // the order page polls once a second; 3/s per IP leaves room for a few open tabs
  if (hit(`ord:${ipFrom(req.headers)}`, 180, 60_000)) return NextResponse.json({ error: "rate" }, { status: 429 });
  const { token } = await params;
  if (!/^[\w-]{20,48}$/.test(token)) return NextResponse.json({ error: "bad" }, { status: 400 });
  const [o] = await db.select({ status: s.orders.status, fee: s.orders.deliveryFee, feeStatus: s.orders.deliveryFeeStatus, updatedAt: s.orders.updatedAt, received: s.orders.customerReceived })
    .from(s.orders).where(eq(s.orders.publicToken, token)).limit(1);
  if (!o) return NextResponse.json({ error: "not found" }, { status: 404 });
  const v = [o.status, o.fee ?? "", o.feeStatus, o.updatedAt.getTime(), o.received ?? ""].join("|");
  return NextResponse.json({ v }, { headers: { "Cache-Control": "no-store" } });
}
