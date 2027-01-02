/**
 * Idempotent base seed: roles, permissions, categories, settings, delivery, homepage layout,
 * and the first OWNER account from OWNER_LOGIN (or OWNER_EMAIL) / OWNER_PASSWORD (only if no users exist).
 * Safe to run on every deploy.
 */
import { and, eq, sql } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { db, pool, schema as s } from "../src/db";
import { PERMISSIONS } from "../src/lib/permissions";
import { CATEGORY_SEED } from "../src/data/categories";
import { DEFAULT_SETTINGS, DEFAULT_ADVANTAGES, OLD_PRIVACY, OLD_TERMS, TEXT_FIXES, ADVANTAGE_FIXES } from "../src/data/defaults";

async function main() {
  // roles
  await db.insert(s.roles).values([{ key: "OWNER", name: "Владелец" }, { key: "STAFF", name: "Сотрудник" }, { key: "COURIER", name: "Доставщик" }]).onConflictDoNothing();
  // permissions
  await db.insert(s.permissions).values(PERMISSIONS.map((p) => ({ key: p.key, label: p.ru }))).onConflictDoNothing();

  // categories
  for (const [i, c] of CATEGORY_SEED.entries()) {
    const existing = await db.query.categories.findFirst({ where: eq(s.categories.slug, c.slug) });
    if (existing) continue;
    const [row] = await db.insert(s.categories).values({ slug: c.slug, icon: c.icon, color: c.color, sortOrder: i }).returning();
    await db.insert(s.categoryTranslations).values([
      { categoryId: row.id, locale: "tg", name: c.tg }, { categoryId: row.id, locale: "ru", name: c.ru }, { categoryId: row.id, locale: "en", name: c.en },
    ]);
  }

  // settings
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await db.insert(s.storeSettings).values({ key, value: value as object }).onConflictDoNothing();
  }
  // upgrade the default privacy policy (mentions couriers, cookies and consent) unless the owner already edited it
  const pr = await db.query.storeSettings.findFirst({ where: eq(s.storeSettings.key, "privacy") });
  const prv = (pr?.value ?? {}) as Record<string, string>;
  if (pr && OLD_PRIVACY.some((old) => ["tg", "ru", "en"].every((l) => prv[l] === old[l]))) {
    await db.update(s.storeSettings).set({ value: DEFAULT_SETTINGS.privacy as object }).where(eq(s.storeSettings.key, "privacy"));
  }
  // fill the home-page SEO texts once if they were left empty
  for (const key of ["seoTitle", "seoDescription"] as const) {
    const row = await db.query.storeSettings.findFirst({ where: eq(s.storeSettings.key, key) });
    if (row && !((row.value as Record<string, string>)?.ru ?? "").trim()) {
      await db.update(s.storeSettings).set({ value: DEFAULT_SETTINGS[key] as object }).where(eq(s.storeSettings.key, key));
    }
  }
  const tr = await db.query.storeSettings.findFirst({ where: eq(s.storeSettings.key, "terms") });
  const trv = (tr?.value ?? {}) as Record<string, string>;
  if (tr && OLD_TERMS.some((old) => ["tg", "ru", "en"].every((l) => trv[l] === old[l]))) {
    await db.update(s.storeSettings).set({ value: DEFAULT_SETTINGS.terms as object }).where(eq(s.storeSettings.key, "terms"));
  }
  for (const [key, langs] of Object.entries(TEXT_FIXES)) {
    const row = await db.query.storeSettings.findFirst({ where: eq(s.storeSettings.key, key) });
    if (!row) continue;
    const v = { ...(row.value as Record<string, string>) };
    for (const [l, list] of Object.entries(langs)) for (const [from, to] of list) if (v[l]?.includes(from) && !v[l].includes(to)) v[l] = v[l].replace(from, to);
    if (JSON.stringify(v) !== JSON.stringify(row.value)) await db.update(s.storeSettings).set({ value: v }).where(eq(s.storeSettings.key, key));
  }
  for (const r of await db.select().from(s.sectionTranslations)) {
    const fix = ADVANTAGE_FIXES[r.locale], items = r.items as { icon: string; title: string; text: string }[] | null;
    if (!fix || !Array.isArray(items)) continue;
    const next = items.map((i) => ({ ...i, title: fix[i.title] ?? i.title, text: fix[i.text] ?? i.text }));
    if (JSON.stringify(next) !== JSON.stringify(items)) await db.update(s.sectionTranslations).set({ items: next }).where(and(eq(s.sectionTranslations.sectionId, r.sectionId), eq(s.sectionTranslations.locale, r.locale)));
  }
  await db.insert(s.deliverySettings).values({
    id: 1, dushanbeFee: 2000, oversizedFromFee: 5000,
    pickupAddress: { tg: "", ru: "", en: "" }, pickupHours: { tg: "", ru: "", en: "" },
  }).onConflictDoNothing();

  // homepage layout
  const [{ c: sectionsCount }] = await db.select({ c: sql<number>`count(*)::int` }).from(s.homepageSections);
  if (sectionsCount === 0) {
    const cat = async (slug: string) => (await db.query.categories.findFirst({ where: eq(s.categories.slug, slug) }))?.id ?? null;
    const layout: { type: typeof s.sectionType.enumValues[number]; slug?: string; t?: Record<string, [string, string]> }[] = [
      { type: "HERO" },
      { type: "CATEGORIES" },
      { type: "FEATURED", t: { tg: ["Интихоби Varzish", "Молҳое, ки мо тавсия медиҳем"], ru: ["Выбор Varzish", "Товары, которые мы рекомендуем"], en: ["Varzish picks", "Products we recommend"] } },
      { type: "BESTSELLERS" },
      { type: "COLLECTION", slug: "football", t: { tg: ["Ҳама чиз барои футбол", "Бутс, тӯб, либос ва дарвоза"], ru: ["Всё для футбола", "Бутсы, мячи, форма и ворота"], en: ["Everything for football", "Boots, balls, kits and goals"] } },
      { type: "COLLECTION", slug: "fitness", t: { tg: ["Ҳама чиз барои фитнес", "Тренажёрҳо, гантелҳо ва лавозимот"], ru: ["Всё для фитнеса", "Тренажёры, гантели и аксессуары"], en: ["Everything for fitness", "Machines, dumbbells and accessories"] } },
      { type: "NEW_ARRIVALS" },
      { type: "COLLECTION", slug: "swimming", t: { tg: ["Ҳама чиз барои шиноварӣ", "Айнак, кулоҳ ва либоси шиноварӣ"], ru: ["Всё для плавания", "Очки, шапочки и купальники"], en: ["Everything for swimming", "Goggles, caps and swimwear"] } },
      { type: "COLLECTION", slug: "tennis", t: { tg: ["Ҳама чиз барои теннис", "Ракеткаҳо, тӯбҳо ва лавозимот"], ru: ["Всё для тенниса", "Ракетки, мячи и аксессуары"], en: ["Everything for tennis", "Rackets, balls and accessories"] } },
      { type: "ADVANTAGES" },
      { type: "REVIEWS" },
    ];
    for (const [i, l] of layout.entries()) {
      const [sec] = await db.insert(s.homepageSections).values({ type: l.type, sortOrder: i, categoryId: l.slug ? await cat(l.slug) : null }).returning();
      if (l.t) {
        await db.insert(s.sectionTranslations).values((["tg", "ru", "en"] as const).map((loc) => ({ sectionId: sec.id, locale: loc, title: l.t![loc][0], subtitle: l.t![loc][1] })));
      }
      if (l.type === "ADVANTAGES") {
        await db.insert(s.sectionTranslations).values((["tg", "ru", "en"] as const).map((loc) => ({ sectionId: sec.id, locale: loc, items: DEFAULT_ADVANTAGES[loc] })));
      }
    }
  }

  // default hero banner (brand message, no product claims)
  const [{ c: bannerCount }] = await db.select({ c: sql<number>`count(*)::int` }).from(s.homepageBanners);
  if (bannerCount === 0) {
    const [b] = await db.insert(s.homepageBanners).values({ bgFrom: "#FF5A1F", bgTo: "#A82300", sortOrder: 0, link: "/catalog" }).returning();
    await db.insert(s.bannerTranslations).values([
      { bannerId: b.id, locale: "tg", title: "Варзиш аз инҷо оғоз мешавад", subtitle: "Ҳама чиз барои футбол, фитнес, шиноварӣ ва даҳҳо намуди дигари варзиш — бо расонидан дар саросари Тоҷикистон.", buttonText: "Ба каталог" },
      { bannerId: b.id, locale: "ru", title: "Спорт начинается здесь", subtitle: "Всё для футбола, фитнеса, плавания и десятков других видов спорта — с доставкой по всему Таджикистану.", buttonText: "В каталог" },
      { bannerId: b.id, locale: "en", title: "Your game starts here", subtitle: "Everything for football, fitness, swimming and dozens of other sports — delivered across Tajikistan.", buttonText: "Shop now" },
    ]);
  }

  // first owner
  const [{ c: usersCount }] = await db.select({ c: sql<number>`count(*)::int` }).from(s.users);
  if (usersCount === 0) {
    const email = (process.env.OWNER_LOGIN || process.env.OWNER_EMAIL)?.trim().toLowerCase();
    const password = process.env.OWNER_PASSWORD;
    if (!email || !password) {
      console.warn("! No users yet. Set OWNER_LOGIN and OWNER_PASSWORD and run the seed again to create the owner.");
    } else if (password.length < 5) {
      console.warn("! OWNER_PASSWORD must be at least 5 characters. Owner not created.");
    } else {
      const owner = await db.query.roles.findFirst({ where: eq(s.roles.key, "OWNER") });
      await db.insert(s.users).values({ login: email, name: process.env.OWNER_NAME || "Owner", passwordHash: await bcrypt.hash(password, 12), roleId: owner!.id });
      console.log(`✓ owner account created: ${email}`);
    }
  }
  // Owner recovery without shell access: set OWNER_RESET=true (+ OWNER_LOGIN / OWNER_PASSWORD) in Railway Variables,
  // redeploy, log in, then REMOVE OWNER_RESET. Only someone with access to the Railway project can do this.
  if (process.env.OWNER_RESET === "true") {
    const email = (process.env.OWNER_LOGIN || process.env.OWNER_EMAIL)?.trim().toLowerCase();
    const password = process.env.OWNER_PASSWORD;
    if (!email || !password || password.length < 5) {
      console.warn("! OWNER_RESET skipped: OWNER_LOGIN and OWNER_PASSWORD (5+ chars) are required.");
    } else {
      const ownerRole = await db.query.roles.findFirst({ where: eq(s.roles.key, "OWNER") });
      const hash = await bcrypt.hash(password, 12);
      let user = await db.query.users.findFirst({ where: eq(s.users.login, email) });
      if (!user) user = await db.query.users.findFirst({ where: eq(s.users.roleId, ownerRole!.id) });
      if (user) {
        await db.update(s.users).set({ login: email, passwordHash: hash, roleId: ownerRole!.id, isActive: true, name: process.env.OWNER_NAME || user.name }).where(eq(s.users.id, user.id));
        await db.delete(s.sessions).where(eq(s.sessions.userId, user.id));
      } else {
        await db.insert(s.users).values({ login: email, name: process.env.OWNER_NAME || "Owner", passwordHash: hash, roleId: ownerRole!.id });
      }
      await db.delete(s.loginAttempts);
      console.log(`✓ OWNER_RESET: owner login set to ${email}. Remove OWNER_RESET from variables now.`);
    }
  }
  console.log("✓ seed complete");
  await pool.end();
}
main().catch((e) => { console.error(e); process.exit(1); });
