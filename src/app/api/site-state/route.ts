import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema as s } from "@/db";

export const dynamic = "force-dynamic";
/** Has the owner closed the shop for a while? Read by the middleware and by the "closed" page itself. Public, says nothing else. */
export async function GET() {
  const r = await db.query.storeSettings.findFirst({ where: eq(s.storeSettings.key, "closed") });
  return NextResponse.json({ closed: r?.value === true }, { headers: { "cache-control": "no-store" } });
}
