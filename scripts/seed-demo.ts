/**
 * OPTIONAL demo catalog to review the storefront before real products are added.
 * Everything is marked "DEMO": brand "Varzish Demo", placeholder prices and illustrations.
 * Remove before launch: set REMOVE_DEMO=true on the host (or run `npm run db:seed-demo -- --remove`).
 *   npm run db:seed-demo
 */
import { eq, inArray, like } from "drizzle-orm";
import { promises as fs } from "fs";
import path from "path";
import { db, pool, schema as s } from "../src/db";
import { ATTRS } from "../src/lib/templates";
import { ART, renderWebp } from "./demo-art";

type Art = keyof typeof ART;
type Color = { tg: string; ru: string; en: string; hex: string; art: [string, string]; bg?: [string, string] };
type Demo = {
  slug: string; type: string; art: Art; cats: string[]; price: number; old?: number;
  name: [string, string, string]; desc: [string, string, string];
  colors: Color[]; sizes?: string[]; outSizes?: string[]; outColors?: string[];
  attrs: Record<string, readonly [string, string, string]>;
  flags?: Partial<Record<"isBestseller" | "isNew" | "isPopular" | "isDiscount" | "showOnHome" | "isOversized", boolean>>;
  inStock?: boolean;
};

const C = {
  orange: { tg: "Норанҷӣ", ru: "Оранжевый", en: "Orange", hex: "#FF5A1F", art: ["#FF5A1F", "#1E1A17"] as [string, string] },
  black: { tg: "Сиёҳ", ru: "Чёрный", en: "Black", hex: "#1D1D1F", art: ["#2A2A2C", "#FF3203"] as [string, string] },
  white: { tg: "Сафед", ru: "Белый", en: "White", hex: "#F2F2F0", art: ["#EDEDEB", "#FF3203"] as [string, string] },
  blue: { tg: "Кабуд", ru: "Синий", en: "Blue", hex: "#1C64F2", art: ["#1C64F2", "#FFFFFF"] as [string, string] },
  pink: { tg: "Гулобӣ", ru: "Розовый", en: "Pink", hex: "#E64980", art: ["#E64980", "#2B2B2B"] as [string, string] },
  red: { tg: "Сурх", ru: "Красный", en: "Red", hex: "#D62828", art: ["#D62828", "#F2F2F0"] as [string, string] },
  purple: { tg: "Бунафш", ru: "Фиолетовый", en: "Purple", hex: "#7B2CBF", art: ["#7B2CBF", "#F2F2F0"] as [string, string] },
  green: { tg: "Сабз", ru: "Зелёный", en: "Green", hex: "#2F9E44", art: ["#2F9E44", "#F2F2F0"] as [string, string] },
  yellow: { tg: "Зард", ru: "Жёлтый", en: "Yellow", hex: "#FAB005", art: ["#FAB005", "#1C64F2"] as [string, string] },
};
const demoNote = ["(Маҳсулоти намоишӣ барои санҷиши сайт.)", "(Демо-товар для проверки сайта.)", "(Demo product for reviewing the site.)"];
const D = (tg: string, ru: string, en: string): [string, string, string] => [`${tg} ${demoNote[0]}`, `${ru} ${demoNote[1]}`, `${en} ${demoNote[2]}`];
const A = (k: keyof typeof ATTRS, tg: string, ru: string, en: string) => [k, [tg, ru, en]] as const;

const PRODUCTS: Demo[] = [
  { slug: "demo-football-boots-strike-fg", type: "football_boots", art: "boot", cats: ["football", "apparel"], price: 64900, old: 79900,
    name: ["Бутсҳои футбол Strike FG", "Футбольные бутсы Strike FG", "Strike FG football boots"],
    desc: D("Бутсҳои сабук барои майдони табиӣ бо таги рахнашаванда ва болопӯши нарм.", "Лёгкие бутсы для натурального газона с цепкой подошвой и мягким верхом.", "Lightweight boots for natural grass with a grippy sole and soft upper."),
    colors: [C.orange, C.black, C.white], sizes: ["39", "40", "41", "42", "43", "44"], outSizes: ["39"],
    attrs: Object.fromEntries([A("material", "Матои синтетикӣ", "Синтетика", "Synthetic"), A("surface", "Майдони табиӣ (FG)", "Натуральный газон (FG)", "Firm ground (FG)"), A("sole", "Шипҳои рехта", "Литые шипы", "Moulded studs"), A("gender", "Мардона", "Мужские", "Men")]),
    flags: { isBestseller: true, isNew: true, isDiscount: true, showOnHome: true } },
  { slug: "demo-football-ball-match", type: "ball", art: "ball", cats: ["football"], price: 32900,
    name: ["Тӯби футбол Match, андозаи 5", "Футбольный мяч Match, размер 5", "Match football, size 5"],
    desc: D("Тӯби дӯхташуда барои машқ ва бозӣ дар майдонҳои сунъӣ ва табиӣ.", "Сшитый мяч для тренировок и игр на искусственных и натуральных полях.", "Stitched ball for training and matches on artificial and natural pitches."),
    colors: [{ ...C.white, art: ["#F4F4F2", "#1D1D1F"] }, { ...C.orange, art: ["#FF5A1F", "#1D1D1F"] }],
    attrs: Object.fromEntries([A("ballSize", "5", "5", "5"), A("material", "Полиуретан", "Полиуретан", "PU"), A("level", "Машқ ва бозӣ", "Тренировка и игра", "Training & match")]),
    flags: { isBestseller: true, isPopular: true } },
  { slug: "demo-basketball-street", type: "ball", art: "basketball", cats: ["basketball", "kids"], price: 27900,
    name: ["Тӯби баскетбол Street, андозаи 7", "Баскетбольный мяч Street, размер 7", "Street basketball, size 7"],
    desc: D("Тӯби резинӣ барои майдонҳои кушод.", "Резиновый мяч для уличных площадок.", "Rubber ball for outdoor courts."),
    colors: [{ ...C.orange, art: ["#E8590C", "#000000"] }],
    attrs: Object.fromEntries([A("ballSize", "7", "7", "7"), A("material", "Резина", "Резина", "Rubber")]), flags: { isNew: true } },
  { slug: "demo-dumbbells-2x10", type: "dumbbells", art: "dumbbell", cats: ["fitness"], price: 89900,
    name: ["Гантелҳо 2 × 10 кг", "Гантели 2 × 10 кг", "Dumbbells 2 × 10 kg"],
    desc: D("Ҷуфти гантелҳо бо рӯйпӯши резинӣ ва дастаи ғафс.", "Пара гантелей с резиновым покрытием и рифлёной рукоятью.", "A pair of rubber-coated dumbbells with knurled handles."),
    colors: [{ ...C.black, art: ["#2A2A2C", "#B0B0B0"] }],
    attrs: Object.fromEntries([A("weight", "2 × 10 кг", "2 × 10 кг", "2 × 10 kg"), A("material", "Пӯлод, резина", "Сталь, резина", "Steel, rubber")]), flags: { isPopular: true, showOnHome: true } },
  { slug: "demo-sport-bottle-750", type: "bottle", art: "bottle", cats: ["fitness", "running", "hiking"], price: 9900,
    name: ["Шишаи варзишӣ 750 мл", "Спортивная бутылка 750 мл", "Sports bottle 750 ml"],
    desc: D("Шишаи сабук бо сарпӯши маҳкам — барои толор, давидан ва сайёҳат.", "Лёгкая бутылка с плотной крышкой — для зала, бега и походов.", "Lightweight bottle with a leak-proof cap — for the gym, runs and hikes."),
    colors: [C.blue, C.orange, C.black],
    attrs: Object.fromEntries([A("volume", "750 мл", "750 мл", "750 ml"), A("material", "Пластики Tritan", "Пластик Tritan", "Tritan plastic")]), flags: { isNew: true } },
  { slug: "demo-swim-goggles-aqua", type: "swim_goggles", art: "goggles", cats: ["swimming", "kids"], price: 14900, old: 17900,
    name: ["Айнаки шиноварӣ Aqua", "Очки для плавания Aqua", "Aqua swim goggles"],
    desc: D("Айнак бо линзаҳои зидди туман ва тасмаи силиконӣ.", "Очки с антизапотевающими линзами и силиконовым ремешком.", "Anti-fog lenses with a silicone strap."),
    colors: [{ ...C.blue, art: ["#1C64F2", "#74C0FC"] }, { ...C.black, art: ["#2A2A2C", "#FF8A3D"] }, { ...C.pink, art: ["#E64980", "#B197FC"] }], outColors: ["Pink"],
    attrs: Object.fromEntries([A("lensType", "Зидди туман", "Антизапотевающие", "Anti-fog"), A("strapMaterial", "Силикон", "Силикон", "Silicone"), A("age", "Калонсолон", "Взрослые", "Adults")]), flags: { isDiscount: true, isBestseller: true } },
  { slug: "demo-boxing-gloves-pro", type: "boxing_gloves", art: "glove", cats: ["martial-arts"], price: 45900,
    name: ["Дастпӯшаки бокс Pro", "Боксёрские перчатки Pro", "Pro boxing gloves"],
    desc: D("Дастпӯшак бо пуркунандаи бисёрқабата ва маҳкамкунаки липучка.", "Перчатки с многослойным наполнителем и застёжкой на липучке.", "Multi-layer padding and hook-and-loop closure."),
    colors: [C.red, C.black], sizes: ["10 oz", "12 oz", "14 oz"], outSizes: ["14 oz"],
    attrs: Object.fromEntries([A("material", "Чарми сунъӣ", "Искусственная кожа", "Synthetic leather"), A("closure", "Липучка", "Липучка", "Hook & loop"), A("level", "Машқ", "Тренировки", "Training")]), flags: { isPopular: true } },
  { slug: "demo-yoga-mat-flow", type: "yoga_mat", art: "mat", cats: ["yoga", "fitness"], price: 18900,
    name: ["Гилеми йога Flow, 6 мм", "Коврик для йоги Flow, 6 мм", "Flow yoga mat, 6 mm"],
    desc: D("Гилеми ғафс ва лағжиш надошта барои йога ва пилатес.", "Плотный нескользящий коврик для йоги и пилатеса.", "Dense non-slip mat for yoga and pilates."),
    colors: [C.purple, C.green, { ...C.black, art: ["#3A3A3C", "#FF3203"] }],
    attrs: Object.fromEntries([A("thickness", "6 мм", "6 мм", "6 mm"), A("length", "183 см", "183 см", "183 cm"), A("material", "TPE", "TPE", "TPE")]), flags: { isNew: true, showOnHome: true } },
  { slug: "demo-tennis-racket-ace", type: "tennis_racket", art: "racket", cats: ["tennis"], price: 74900,
    name: ["Ракеткаи теннис Ace 100", "Теннисная ракетка Ace 100", "Ace 100 tennis racket"],
    desc: D("Ракеткаи универсалӣ барои бозингарони сатҳи миёна.", "Универсальная ракетка для игроков среднего уровня.", "All-round racket for intermediate players."),
    colors: [{ ...C.orange, art: ["#FF5A1F", "#1E1A17"] }, { ...C.black, art: ["#2A2A2C", "#FAB005"] }],
    attrs: Object.fromEntries([A("weight", "300 г", "300 г", "300 g"), A("headSize", "100 кв. дюйм", "100 кв. дюймов", "100 sq in"), A("gripSize", "2", "2", "2"), A("level", "Миёна", "Средний", "Intermediate")]) },
  { slug: "demo-treadmill-run-x", type: "treadmill", art: "treadmill", cats: ["fitness", "running"], price: 649900,
    name: ["Роҳчаи давидан Run X", "Беговая дорожка Run X", "Run X treadmill"],
    desc: D("Роҳчаи барқӣ барои хона бо 12 барномаи машқ.", "Электрическая беговая дорожка для дома с 12 программами.", "Home electric treadmill with 12 programs."),
    colors: [{ ...C.black, art: ["#3A3A3C", "#FF3203"] }],
    attrs: Object.fromEntries([A("motorPower", "2,5 л.с.", "2,5 л.с.", "2.5 HP"), A("maxSpeed", "16 км/соат", "16 км/ч", "16 km/h"), A("maxLoad", "120 кг", "120 кг", "120 kg"), A("dimensions", "170 × 75 × 130 см", "170 × 75 × 130 см", "170 × 75 × 130 cm"), A("motorType", "DC", "DC", "DC")]),
    flags: { isBestseller: true, isOversized: true } },
  { slug: "demo-kids-football-boots", type: "football_boots", art: "boot", cats: ["kids", "football"], price: 34900,
    name: ["Бутсҳои кӯдакона Junior", "Детские бутсы Junior", "Junior kids football boots"],
    desc: D("Бутсҳои бароҳат барои футболбозони ҷавон.", "Удобные бутсы для юных футболистов.", "Comfortable boots for young players."),
    colors: [{ ...C.blue, art: ["#1C64F2", "#FAB005"] }, C.orange], sizes: ["28", "29", "30", "31", "32", "33", "34", "35"], outSizes: ["28", "35"],
    attrs: Object.fromEntries([A("surface", "Майдони сунъӣ (TF)", "Искусственный газон (TF)", "Turf (TF)"), A("age", "Кӯдакона", "Детские", "Kids")]), flags: { isNew: true } },
  { slug: "demo-volleyball-beach", type: "ball", art: "ball", cats: ["volleyball"], price: 21900, inStock: false,
    name: ["Тӯби волейболи соҳилӣ", "Мяч для пляжного волейбола", "Beach volleyball"],
    desc: D("Тӯби нарм барои волейболи соҳилӣ.", "Мягкий мяч для пляжного волейбола.", "Soft ball for beach volleyball."),
    colors: [C.yellow], attrs: Object.fromEntries([A("ballSize", "5", "5", "5")]) },
];

/** Removes all demo data (products, their reviews/photos, demo banners, demo brand). Real data is untouched. */
async function removeDemo() {
  const demo = await db.select({ id: s.products.id }).from(s.products).where(like(s.products.slug, "demo-%"));
  if (demo.length) await db.delete(s.products).where(like(s.products.slug, "demo-%")); // cascades reviews, photos, variants
  await db.delete(s.homepageBanners).where(like(s.homepageBanners.link, "/p/demo-%"));
  const left = await db.select({ id: s.products.id }).from(s.products).innerJoin(s.brands, eq(s.brands.id, s.products.brandId)).where(eq(s.brands.slug, "varzish-demo")).limit(1);
  if (!left.length) await db.delete(s.brands).where(eq(s.brands.slug, "varzish-demo"));
  console.log(`✓ demo data removed (${demo.length} products)`);
}

async function main() {
  if (process.env.REMOVE_DEMO === "true" || process.argv.includes("--remove")) { await removeDemo(); await pool.end(); return; }
  if (process.argv.includes("--if-empty")) {
    if (process.env.SEED_DEMO !== "true") { await pool.end(); return; }
    const any = await db.select({ id: s.products.id }).from(s.products).limit(1);
    if (any.length) { console.log("• demo skipped: products already exist"); await pool.end(); return; }
  }
  const dir = path.join(process.cwd(), "public", "demo");
  await fs.mkdir(dir, { recursive: true });
  let [brand] = await db.select().from(s.brands).where(eq(s.brands.slug, "varzish-demo"));
  if (!brand) [brand] = await db.insert(s.brands).values({ name: "Varzish Demo", slug: "varzish-demo" }).returning();
  const cats = await db.select().from(s.categories);
  const catId = (slug: string) => cats.find((c) => c.slug === slug)!.id;

  const existing = await db.select({ id: s.products.id }).from(s.products).where(inArray(s.products.slug, PRODUCTS.map((p) => p.slug)));
  await db.delete(s.homepageBanners).where(like(s.homepageBanners.link, "/p/demo-%"));
  if (existing.length) await db.delete(s.products).where(inArray(s.products.id, existing.map((e) => e.id)));

  const ids: Record<string, number> = {};
  for (const [pi, d] of PRODUCTS.entries()) {
    const [p] = await db.insert(s.products).values({
      slug: d.slug, sku: `DEMO-${String(pi + 1).padStart(3, "0")}`, brandId: brand.id, productType: d.type, price: d.price, oldPrice: d.old ?? null,
      status: "PUBLISHED", inStock: d.inStock ?? true, ...d.flags,
    }).returning();
    ids[d.slug] = p.id;
    await db.insert(s.productTranslations).values((["tg", "ru", "en"] as const).map((l, i) => ({ productId: p.id, locale: l, name: d.name[i], description: d.desc[i] })));
    await db.insert(s.productCategories).values(d.cats.map((c) => ({ productId: p.id, categoryId: catId(c) })));
    let ai = 0;
    for (const [k, v] of Object.entries(d.attrs)) {
      const def = ATTRS[k];
      await db.insert(s.productAttributes).values({ productId: p.id, key: k, labelTg: def.tg, labelRu: def.ru, labelEn: def.en, valueTg: v[0], valueRu: v[1], valueEn: v[2], sortOrder: ai++ });
    }
    for (const [ci, c] of d.colors.entries()) {
      const [color] = await db.insert(s.productColors).values({ productId: p.id, nameTg: c.tg, nameRu: c.ru, nameEn: c.en, hex: c.hex, sortOrder: ci }).returning();
      const angles = d.art === "ball" || d.art === "basketball" ? [0] : [0, 1];
      for (const [k, variant] of angles.entries()) {
        const fn = ART[d.art] as (a: string, b: string, angle?: number) => string;
        const svg = d.art === "boot" ? fn(c.art[0], c.art[1], variant ? 6 : -8) : fn(c.art[0], c.art[1]);
        const file = `${d.slug}-${c.en.toLowerCase()}-${k}.webp`;
        let buf = await renderWebp(svg);
        if (variant) { const sharp = (await import("sharp")).default; buf = await sharp(buf).flop().webp({ quality: 88 }).toBuffer(); }
        await fs.writeFile(path.join(dir, file), buf);
        await db.insert(s.productImages).values({ productId: p.id, colorId: color.id, url: `/demo/${file}`, width: 1000, height: 1000, sortOrder: k });
      }
      if (d.sizes) {
        await db.insert(s.productVariants).values(d.sizes.map((sz) => ({ productId: p.id, colorId: color.id, size: sz, inStock: !(d.outSizes ?? []).includes(sz) && !(d.outColors ?? []).includes(c.en) })));
      } else if (d.colors.length > 1) {
        await db.insert(s.productVariants).values({ productId: p.id, colorId: color.id, inStock: !(d.outColors ?? []).includes(c.en) });
      }
    }
    console.log("✓", d.slug);
  }

  // No demo reviews: made-up customer reviews must never appear on a live store.

  // a second hero banner featuring a demo product
  const [b] = await db.insert(s.homepageBanners).values({ productId: ids["demo-football-boots-strike-fg"], bgFrom: "#4A382D", bgTo: "#1B1411", sortOrder: 1, link: "/p/demo-football-boots-strike-fg" }).returning();
  await db.insert(s.bannerTranslations).values([
    { bannerId: b.id, locale: "tg", title: "Дар майдон фарқ кунед", subtitle: "Бутсҳои нав барои майдони табиӣ — ранги худро интихоб кунед.", buttonText: "Дидан" },
    { bannerId: b.id, locale: "ru", title: "Выделяйся на поле", subtitle: "Новые бутсы для натурального газона — выберите свой цвет.", buttonText: "Смотреть" },
    { bannerId: b.id, locale: "en", title: "Stand out on the pitch", subtitle: "New firm-ground boots — pick your colour.", buttonText: "Shop the boots" },
  ]);
  console.log("✓ demo data ready");
  await pool.end();
}
main().catch((e) => { console.error(e); process.exit(1); });
