"use server";
import { revalidatePath } from "next/cache";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { requireCourierAction, audit, ForbiddenError } from "@/lib/auth";

type R = { ok: boolean; error?: string };

/** Courier marks their own order: picked up (→ SHIPPED) or delivered (→ DELIVERED). */
export async function courierSetStatus(orderId: number, to: "SHIPPED" | "DELIVERED"): Promise<R> {
  try {
    const me = await requireCourierAction();
    const st = z.enum(["SHIPPED", "DELIVERED"]).parse(to);
    const o = await db.query.orders.findFirst({ where: and(eq(s.orders.id, orderId), eq(s.orders.courierId, me.courierId)) });
    if (!o) return { ok: false, error: "Заказ не найден или назначен другому доставщику" };
    const me2 = await db.query.couriers.findFirst({ where: eq(s.couriers.id, me.courierId) });
    if (!me2?.canUpdateStatus) return { ok: false, error: "Владелец не разрешил вам менять статус заказа" };
    const allowed = st === "SHIPPED" ? ["CONFIRMED", "PREPARING"] : ["SHIPPED"];
    if (!allowed.includes(o.status)) return { ok: false, error: "Статус уже изменился — обновите страницу" };
    if (o.deliveryFeeStatus === "PENDING" && o.deliveryMethod !== "PICKUP") return { ok: false, error: "Стоимость доставки ещё не установлена — сообщите владельцу" };
    await db.transaction(async (tx) => {
      await tx.update(s.orders).set({ status: st, updatedAt: new Date(), ...(st === "DELIVERED" ? { deliveredAt: new Date() } : {}) }).where(eq(s.orders.id, orderId));
      await tx.insert(s.orderEvents).values({ orderId, userId: me.id, type: "STATUS", fromValue: o.status, toValue: st, message: "доставщик" });
    });
    await audit(me.id, "courier.status", "order", orderId, { to: st });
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
