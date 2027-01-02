"use server";
import { revalidatePath } from "next/cache";
import { and, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { requireCourierAction, audit, ForbiddenError } from "@/lib/auth";

type R = { ok: boolean; error?: string; /** the number itself was wrong */ wrong?: boolean };

/**
 * Courier marks their own order: picked up (→ SHIPPED) or delivered (→ DELIVERED).
 * «Delivered» needs the order number, unless the goods went to a taxi for another town: the customer isn't there to say it.
 * The courier never sees it: the customer says it on receipt, so nobody can later claim the goods didn't come.
 * Wrong numbers are counted in the order's history (not in memory), 5 an hour and 15 in all; after that only the owner can finish it.
 */
export async function courierSetStatus(orderId: number, to: "SHIPPED" | "DELIVERED", code?: string): Promise<R> {
  try {
    const me = await requireCourierAction();
    const st = z.enum(["SHIPPED", "DELIVERED"]).parse(to), id = z.number().int().positive().parse(orderId);
    const me2 = await db.query.couriers.findFirst({ where: eq(s.couriers.id, me.courierId) });
    if (!me2?.canUpdateStatus) return { ok: false, error: "Владелец не разрешил вам менять статус заказа" };
    const said = String(code ?? "").replace(/\D/g, "");
    const r = await db.transaction(async (tx): Promise<R> => {
      // the row is locked: guesses sent at the same moment are counted one after another
      const [o] = await tx.select().from(s.orders).where(and(eq(s.orders.id, id), eq(s.orders.courierId, me.courierId))).for("update");
      if (!o) return { ok: false, error: "Заказ не найден или назначен другому доставщику" };
      if (!(st === "SHIPPED" ? ["CONFIRMED", "PREPARING"] : ["SHIPPED"]).includes(o.status)) return { ok: false, error: "Статус уже изменился — обновите страницу" };
      if (o.deliveryFeeStatus === "PENDING" && o.deliveryMethod !== "PICKUP") return { ok: false, error: "Стоимость доставки ещё не установлена — сообщите владельцу" };
      const code = st === "DELIVERED" && o.deliveryMethod !== "REGIONS";
      if (code && said.length !== 4) return { ok: false, error: "Введите 4 цифры, которые назвал покупатель" };
      if (code) {
        const [t] = await tx.select({ all: sql<number>`count(*)::int`, hour: sql<number>`count(*) filter (where ${s.orderEvents.createdAt} > now() - interval '1 hour')::int` }).from(s.orderEvents).where(and(eq(s.orderEvents.orderId, id), eq(s.orderEvents.type, "CODE_FAIL")));
        if (t.all >= 15) return { ok: false, error: "Слишком много неверных номеров. Завершить заказ может только владелец, позвоните ему." };
        if (t.hour >= 5) return { ok: false, error: "Слишком много неверных номеров. Попробуйте через час или позвоните владельцу." };
        if (said !== o.number) {
          await tx.insert(s.orderEvents).values({ orderId: id, userId: me.id, type: "CODE_FAIL" });
          return { ok: false, wrong: true, error: "Номер не подходит" };
        }
      }
      // the customer gave the number himself, so he isn't asked «did you get it?»; with a taxi the goods are still on the way, and he is
      const got = st === "DELIVERED" && o.deliveryMethod === "DUSHANBE";
      await tx.update(s.orders).set({ status: st, updatedAt: new Date(), ...(st === "DELIVERED" ? { deliveredAt: new Date() } : {}), ...(got ? { customerReceived: true, customerReceivedAt: new Date() } : {}) }).where(eq(s.orders.id, id));
      await tx.insert(s.orderEvents).values({ orderId: id, userId: me.id, type: "STATUS", fromValue: o.status, toValue: st, message: code ? "доставщик, покупатель назвал номер заказа" : st === "DELIVERED" ? "доставщик, отдал таксисту" : "доставщик" });
      return { ok: true };
    });
    if (!r.ok) return r;
    await audit(me.id, "courier.status", "order", id, { to: st });
    revalidatePath("/admin/courier");
    return { ok: true };
  } catch (e) {
    if (e instanceof ForbiddenError) return { ok: false, error: "Нет доступа" };
    console.error(e); return { ok: false, error: "Ошибка" };
  }
}

/** «Понятно»: the courier has read a change (or all of them). */
export async function courierSeen(id: number | "all"): Promise<R> {
  try {
    const me = await requireCourierAction();
    const one = id === "all" ? undefined : eq(s.courierNotices.id, z.number().int().positive().parse(id));
    await db.update(s.courierNotices).set({ seenAt: new Date() }).where(and(eq(s.courierNotices.courierId, me.courierId), isNull(s.courierNotices.seenAt), one));
    revalidatePath("/admin/courier");
    return { ok: true };
  } catch (e) {
    if (!(e instanceof ForbiddenError)) console.error(e);
    return { ok: false, error: "Не получилось, попробуйте ещё раз" };
  }
}
