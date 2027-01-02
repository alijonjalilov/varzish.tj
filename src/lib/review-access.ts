import "server-only";
import { and, eq } from "drizzle-orm";
import { db, schema as s } from "@/db";

/** Reviews come only from buyers: the secret order link must belong to a delivered order with this product, one review each. */
export async function reviewOrder(token: string, productId: number) {
  const o = await db.query.orders.findFirst({ where: and(eq(s.orders.publicToken, token), eq(s.orders.status, "DELIVERED")), with: { items: true } });
  if (!o || !o.items.some((i) => i.productId === productId)) return null;
  const had = await db.query.reviews.findFirst({ where: and(eq(s.reviews.orderId, o.id), eq(s.reviews.productId, productId)) });
  return { id: o.id, sent: !!had };
}
export async function reviewAccess(token: string, productId: number): Promise<"open" | "sent" | "buyers"> {
  const o = await reviewOrder(token, productId);
  return !o ? "buyers" : o.sent ? "sent" : "open";
}
