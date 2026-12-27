import { readFile } from "fs/promises";
import path from "path";
import { eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { saveImage } from "@/lib/storage";

/**
 * One-time import of a product the owner sent in chat (no admin login needed):
 * adidas Trionda Pro — official match ball of the FIFA World Cup 2026, into «Футбол».
 * Saved as a DRAFT: the owner sets the price and publishes. Runs once (marker in store_settings).
 */
export async function runPhotoImport() {
  const KEY = "import_trionda_2026_12";
  const done = await db.query.storeSettings.findFirst({ where: eq(s.storeSettings.key, KEY) });
  if (done) return;
  const buf = await readFile(path.join(process.cwd(), "public/_import/trionda.png")).catch(() => null);
  if (!buf) return;
  const cat = await db.query.categories.findFirst({ where: eq(s.categories.slug, "football") });
  const pic = await saveImage(new File([buf], "trionda.png", { type: "image/png" }), "products");

  await db.transaction(async (tx) => {
    let brand = await tx.query.brands.findFirst({ where: eq(s.brands.slug, "adidas") });
    if (!brand) [brand] = await tx.insert(s.brands).values({ name: "adidas", slug: "adidas" }).returning();
    const [p] = await tx.insert(s.products).values({
      slug: "adidas-trionda-pro-world-cup-2026", sku: "TRIONDA-PRO-5", brandId: brand.id, productType: "Футбольный мяч",
      price: 0, status: "DRAFT", isNew: true, inStock: true, bgAuto: "#EEF1F6",
    }).returning({ id: s.products.id });

    await tx.insert(s.productTranslations).values([
      {
        productId: p.id, locale: "ru",
        name: "Мяч adidas Trionda Pro ЧМ-2026",
        description:
          "Trionda — официальный мяч чемпионата мира по футболу 2026 года, который впервые проходит сразу в трёх странах: США, Канаде и Мексике. " +
          "Название значит «три волны»: красный, зелёный и синий цвета и символы на панелях — кленовый лист, звёзды и орёл — посвящены странам-хозяйкам, а золотые детали напоминают о Кубке мира.\n\n" +
          "Это версия Pro — тот же мяч, которым играют на турнире. Четыре панели соединены термосклейкой, без швов, поэтому мяч держит форму и летит стабильно. " +
          "Глубокие канавки и рельефная поверхность дают уверенный контроль и хорошее сцепление с бутсой даже в дождь и жару.\n\n" +
          "Для матчей на натуральном газоне. Размер 5 — для взрослых и подростков от 12 лет.",
        seoTitle: "Мяч adidas Trionda Pro — официальный мяч ЧМ-2026 | VARZISH.TJ",
        seoDescription: "Официальный мяч чемпионата мира 2026 adidas Trionda Pro, размер 5. Бесшовный, 4 панели, сертификат FIFA Quality Pro. Доставка по Таджикистану.",
      },
      {
        productId: p.id, locale: "tg",
        name: "Тӯби adidas Trionda Pro ЧҶ-2026",
        description:
          "Trionda — тӯби расмии Чемпионати ҷаҳон оид ба футбол 2026, ки бори аввал дар се кишвар: ИМА, Канада ва Мексика баргузор мегардад. " +
          "Ном маънои «се мавҷ»-ро дорад: рангҳои сурх, сабз ва кабуд ва рамзҳо — барги заранг, ситораҳо ва уқоб — ба кишварҳои мизбон бахшида шудаанд, ҷузъиёти тиллоӣ Ҷоми ҷаҳонро ба ёд меорад.\n\n" +
          "Ин версияи Pro аст — худи ҳамон тӯбе, ки дар мусобиқа бозӣ мекунанд. Чор панел бо часпиши гармӣ, бе дарз пайваст шудаанд, бинобар ин тӯб шаклашро нигоҳ медорад ва устувор парвоз мекунад. " +
          "Чуқуриҳо ва сатҳи барҷаста назорати боэътимод ва часпиши хуб бо пойафзолро ҳатто дар борон ва гармо таъмин мекунанд.\n\n" +
          "Барои бозӣ дар майдони табиӣ. Андозаи 5 — барои калонсолон ва наврасон аз 12-сола.",
        seoTitle: "Тӯби adidas Trionda Pro — тӯби расмии ЧҶ-2026 | VARZISH.TJ",
        seoDescription: "Тӯби расмии Чемпионати ҷаҳон 2026 adidas Trionda Pro, андозаи 5. Бе дарз, 4 панел, FIFA Quality Pro. Расондан ба тамоми Тоҷикистон.",
      },
      {
        productId: p.id, locale: "en",
        name: "adidas Trionda Pro World Cup 2026 Ball",
        description:
          "Trionda is the official match ball of the FIFA World Cup 2026, the first World Cup held across three countries: the USA, Canada and Mexico. " +
          "The name means “three waves”: the red, green and blue colours and the panel symbols — a maple leaf, stars and an eagle — honour the host nations, and the gold details nod to the trophy.\n\n" +
          "This is the Pro version — the same ball used at the tournament. Four thermally bonded, seamless panels keep its shape and give a stable flight. " +
          "Deep grooves and a textured surface give confident control and boot grip, even in rain and heat.\n\n" +
          "For matches on natural grass. Size 5 — for adults and players aged 12+.",
        seoTitle: "adidas Trionda Pro — Official 2026 World Cup Match Ball | VARZISH.TJ",
        seoDescription: "adidas Trionda Pro, official match ball of the 2026 World Cup, size 5. Seamless, 4 panels, FIFA Quality Pro. Delivery across Tajikistan.",
      },
    ]);

    const [color] = await tx.insert(s.productColors).values({
      productId: p.id, nameRu: "Белый / разноцветный", nameTg: "Сафед / рангоранг", nameEn: "White / multicolour", hex: "#FFFFFF", sortOrder: 0,
    }).returning({ id: s.productColors.id });
    await tx.insert(s.productImages).values({ productId: p.id, colorId: color.id, url: pic.url, storageKey: pic.key, width: pic.width, height: pic.height, sortOrder: 0 });
    await tx.insert(s.productVariants).values({ productId: p.id, colorId: color.id, size: "5", sku: "TRIONDA-PRO-5", inStock: true });
    if (cat) await tx.insert(s.productCategories).values({ productId: p.id, categoryId: cat.id });

    const attrs: [string, string, string, string, string, string, string][] = [
      ["model", "Модель", "Модел", "Model", "Trionda Pro (официальный мяч матча)", "Trionda Pro (тӯби расмии бозӣ)", "Trionda Pro (Official Match Ball)"],
      ["tournament", "Турнир", "Мусобиқа", "Tournament", "Чемпионат мира FIFA 2026", "Чемпионати ҷаҳон FIFA 2026", "FIFA World Cup 2026"],
      ["size", "Размер", "Андоза", "Size", "5", "5", "5"],
      ["panels", "Панели", "Панелҳо", "Panels", "4", "4", "4"],
      ["construction", "Конструкция", "Сохт", "Construction", "Бесшовная, термосклейка", "Бе дарз, часпиши гармӣ", "Seamless, thermally bonded"],
      ["surface", "Поверхность", "Сатҳ", "Surface", "Рельефная, с глубокими канавками", "Барҷаста, бо чуқуриҳо", "Textured with deep grooves"],
      ["cert", "Сертификат", "Сертификат", "Certification", "FIFA Quality Pro", "FIFA Quality Pro", "FIFA Quality Pro"],
      ["pitch", "Покрытие поля", "Майдон", "Pitch", "Натуральный газон", "Майдони табиӣ", "Natural grass"],
    ];
    await tx.insert(s.productAttributes).values(attrs.map(([key, labelRu, labelTg, labelEn, valueRu, valueTg, valueEn], i) => ({
      productId: p.id, key, labelRu, labelTg, labelEn, valueRu, valueTg, valueEn, sortOrder: i,
    })));
    await tx.insert(s.storeSettings).values({ key: KEY, value: { product: p.id, at: new Date().toISOString() } });
  });
  console.log("[import] adidas Trionda Pro → draft product in «Футбол»");
}
