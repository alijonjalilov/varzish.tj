import "server-only";
import { and, eq, ne, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { revalidatePath } from "next/cache";
import { db, schema as s } from "@/db";
import { translateBatch } from "@/lib/translate";

let last = 0;
/** Products whose TJ/EN text is still a copy of the Russian one get translated in the background (at most one round in 15 minutes). */
export async function translateLeftovers() {
  if (Date.now() - last < 15 * 60_000) return;
  last = Date.now();
  try {
    const ru = alias(s.productTranslations, "ru"), t = s.productTranslations;
    const rows = await db.select({ id: t.productId, locale: t.locale, name: t.name, description: t.description, ruName: ru.name, ruDesc: ru.description }).from(t)
      .innerJoin(ru, and(eq(ru.productId, t.productId), eq(ru.locale, "ru")))
      .where(and(ne(t.locale, "ru"), sql`(${t.name} = ${ru.name} and ${ru.name} ~ '[а-яА-ЯёЁ]' or ${t.description} = ${ru.description} and ${ru.description} ~ '[а-яА-ЯёЁ]')`)).orderBy(sql`random()`).limit(12);
    let changed = false;
    for (const r of rows) {
      const l = r.locale as "tg" | "en", one = async (x: string) => (await translateBatch([x], l))[0];
      const set: { name?: string; description?: string } = {};
      if (r.name === r.ruName) set.name = await one(r.ruName).catch(() => undefined);
      if (r.description && r.description === r.ruDesc) set.description = await one(r.ruDesc!).catch(() => undefined);
      if (!set.name && !set.description) continue;
      // the Russian text may have been edited meanwhile: write only over the same copy
      await db.update(t).set(set).where(and(eq(t.productId, r.id), eq(t.locale, l), eq(t.name, r.name)));
      changed = true;
    }
    if (changed) revalidatePath("/", "layout");
  } catch (e) { console.error("[translate-leftovers]", e); }
}
