/**
 * Smart product templates.
 * The admin types a product name → we detect the product type by keywords (ru/tg/en, Cyrillic & Latin)
 * and SUGGEST a category, characteristics and variant options. Nothing is saved until the admin confirms.
 */
export type AttrDef = { key: string; tg: string; ru: string; en: string };
export type ProductTemplate = {
  key: string;
  label: { tg: string; ru: string; en: string };
  keywords: string[];
  categories: string[]; // category slugs
  attributes: string[]; // keys from ATTRS
  sizes?: string[];
  colors: boolean;
  oversized?: boolean;
};

export const ATTRS: Record<string, AttrDef> = {
  material: { key: "material", tg: "Мавод", ru: "Материал", en: "Material" },
  surface: { key: "surface", tg: "Намуди рӯйпӯш", ru: "Тип покрытия", en: "Surface type" },
  sole: { key: "sole", tg: "Намуди таг", ru: "Тип подошвы", en: "Sole type" },
  gender: { key: "gender", tg: "Ҷинс", ru: "Пол", en: "Gender" },
  age: { key: "age", tg: "Синну сол", ru: "Возрастная категория", en: "Age group" },
  ballSize: { key: "ballSize", tg: "Андозаи тӯб", ru: "Размер мяча", en: "Ball size" },
  weight: { key: "weight", tg: "Вазн", ru: "Вес", en: "Weight" },
  maxLoad: { key: "maxLoad", tg: "Сарбории ниҳоӣ", ru: "Максимальная нагрузка", en: "Max user weight" },
  motorPower: { key: "motorPower", tg: "Иқтидори муҳаррик", ru: "Мощность двигателя", en: "Motor power" },
  motorType: { key: "motorType", tg: "Намуди муҳаррик", ru: "Тип двигателя", en: "Motor type" },
  maxSpeed: { key: "maxSpeed", tg: "Суръати ниҳоӣ", ru: "Максимальная скорость", en: "Max speed" },
  dimensions: { key: "dimensions", tg: "Андозаҳо", ru: "Размеры", en: "Dimensions" },
  features: { key: "features", tg: "Функсияҳо", ru: "Функциональность", en: "Features" },
  lensType: { key: "lensType", tg: "Намуди линза", ru: "Тип линз", en: "Lens type" },
  strapMaterial: { key: "strapMaterial", tg: "Маводи тасма", ru: "Материал ремешка", en: "Strap material" },
  level: { key: "level", tg: "Сатҳ", ru: "Уровень игры", en: "Skill level" },
  headSize: { key: "headSize", tg: "Андозаи сар", ru: "Размер головы", en: "Head size" },
  gripSize: { key: "gripSize", tg: "Андозаи даста", ru: "Размер рукоятки", en: "Grip size" },
  length: { key: "length", tg: "Дарозӣ", ru: "Длина", en: "Length" },
  thickness: { key: "thickness", tg: "Ғафсӣ", ru: "Толщина", en: "Thickness" },
  volume: { key: "volume", tg: "Ҳаҷм", ru: "Объём", en: "Volume" },
  capacity: { key: "capacity", tg: "Ғунҷоиш", ru: "Вместимость", en: "Capacity" },
  frameMaterial: { key: "frameMaterial", tg: "Маводи чаҳорчӯба", ru: "Материал рамы", en: "Frame material" },
  wheelSize: { key: "wheelSize", tg: "Андозаи чарх", ru: "Диаметр колёс", en: "Wheel size" },
  gears: { key: "gears", tg: "Шумораи суръатҳо", ru: "Количество скоростей", en: "Gears" },
  brakes: { key: "brakes", tg: "Тормоз", ru: "Тормоза", en: "Brakes" },
  season: { key: "season", tg: "Мавсим", ru: "Сезон", en: "Season" },
  waterproof: { key: "waterproof", tg: "Обногузар", ru: "Водонепроницаемость", en: "Waterproof" },
  fillWeight: { key: "fillWeight", tg: "Вазни пуркунанда", ru: "Вес наполнителя", en: "Fill weight" },
  ounces: { key: "ounces", tg: "Унсия", ru: "Вес (унции)", en: "Weight (oz)" },
  closure: { key: "closure", tg: "Маҳкамкунӣ", ru: "Тип застёжки", en: "Closure" },
  playerCount: { key: "playerCount", tg: "Шумораи бозингарон", ru: "Количество игроков", en: "Players" },
  pumpIncluded: { key: "pumpIncluded", tg: "Насос дар маҷмӯъ", ru: "Насос в комплекте", en: "Pump included" },
  shape: { key: "shape", tg: "Шакл", ru: "Форма", en: "Shape" },
  tableSize: { key: "tableSize", tg: "Андозаи миз", ru: "Размер стола", en: "Table size" },
  cloth: { key: "cloth", tg: "Матои рӯйпӯш", ru: "Сукно", en: "Cloth" },
  resistance: { key: "resistance", tg: "Сатҳи муқовимат", ru: "Уровни нагрузки", en: "Resistance levels" },
  display: { key: "display", tg: "Дисплей", ru: "Дисплей", en: "Display" },
  fit: { key: "fit", tg: "Бурриш", ru: "Крой", en: "Fit" },
  composition: { key: "composition", tg: "Таркиб", ru: "Состав", en: "Composition" },
  country: { key: "country", tg: "Кишвари истеҳсол", ru: "Страна производства", en: "Country of origin" },
  warranty: { key: "warranty", tg: "Кафолат", ru: "Гарантия", en: "Warranty" },
};

const SHOE = ["36", "37", "38", "39", "40", "41", "42", "43", "44", "45"];
const KIDS_SHOE = ["28", "29", "30", "31", "32", "33", "34", "35"];
const CLOTH = ["XS", "S", "M", "L", "XL", "XXL"];

export const TEMPLATES: ProductTemplate[] = [
  { key: "football_boots", label: { tg: "Бутсҳои футбол", ru: "Футбольные бутсы", en: "Football boots" },
    keywords: ["бутс", "бутсы", "football boot", "soccer cleat", "cleats", "сороконожк", "копочк", "boots fg", "boots tf"],
    categories: ["football", "apparel"], attributes: ["material", "surface", "sole", "gender"], sizes: SHOE, colors: true },
  { key: "ball", label: { tg: "Тӯб", ru: "Мяч", en: "Ball" },
    keywords: ["мяч", "тӯб", "туб", "ball"],
    categories: ["football"], attributes: ["ballSize", "material", "level", "weight"], colors: true },
  { key: "goalkeeper_gloves", label: { tg: "Дастпӯшаки дарвозабон", ru: "Вратарские перчатки", en: "Goalkeeper gloves" },
    keywords: ["вратар", "дарвозабон", "goalkeeper", "keeper glove"],
    categories: ["football"], attributes: ["material", "closure", "age"], sizes: ["6", "7", "8", "9", "10", "11"], colors: true },
  { key: "shin_guards", label: { tg: "Ҳимояи соқ", ru: "Щитки", en: "Shin guards" },
    keywords: ["щитк", "shin guard", "ҳимояи соқ"],
    categories: ["football"], attributes: ["material", "age"], sizes: ["XS", "S", "M", "L"], colors: true },
  { key: "goal", label: { tg: "Дарвоза", ru: "Ворота", en: "Goal" },
    keywords: ["ворота", "дарвоза", "goal post", "football goal", "сетка для ворот", "net"],
    categories: ["football", "playgrounds"], attributes: ["dimensions", "material", "weight"], colors: false, oversized: true },
  { key: "sportswear", label: { tg: "Либоси варзишӣ", ru: "Спортивная одежда", en: "Sportswear" },
    keywords: ["форма", "футболк", "шорт", "костюм", "куртк", "худи", "легинс", "лосин", "jersey", "t-shirt", "shorts", "tracksuit", "jacket", "hoodie", "leggings", "гетр", "socks", "носк", "либос"],
    categories: ["apparel"], attributes: ["composition", "fit", "gender", "season"], sizes: CLOTH, colors: true },
  { key: "sneakers", label: { tg: "Кроссовкаҳо", ru: "Кроссовки", en: "Sneakers" },
    keywords: ["кроссов", "кросовк", "sneaker", "running shoe", "trainers", "кед", "пойафзол"],
    categories: ["apparel", "running"], attributes: ["material", "sole", "gender", "season"], sizes: SHOE, colors: true },
  { key: "treadmill", label: { tg: "Роҳчаи давидан", ru: "Беговая дорожка", en: "Treadmill" },
    keywords: ["беговая дорожка", "беговую дорожку", "treadmill", "роҳчаи давидан", "дорожка"],
    categories: ["fitness"], attributes: ["weight", "motorPower", "maxSpeed", "maxLoad", "dimensions", "motorType", "features", "warranty"], colors: false, oversized: true },
  { key: "exercise_bike", label: { tg: "Велотренажёр", ru: "Велотренажёр", en: "Exercise bike" },
    keywords: ["велотренажер", "велотренажёр", "exercise bike", "орбитрек", "эллиптич", "elliptical"],
    categories: ["fitness"], attributes: ["weight", "maxLoad", "resistance", "display", "dimensions", "warranty"], colors: false, oversized: true },
  { key: "strength_machine", label: { tg: "Тренажёри қувва", ru: "Силовой тренажёр", en: "Strength machine" },
    keywords: ["силовой", "тренажер", "тренажёр", "скамья", "bench", "multi gym", "power rack", "стойка", "смит", "кроссовер"],
    categories: ["fitness"], attributes: ["weight", "maxLoad", "dimensions", "material", "features", "warranty"], colors: false, oversized: true },
  { key: "dumbbells", label: { tg: "Гантелҳо ва вазнҳо", ru: "Гантели и веса", en: "Dumbbells & weights" },
    keywords: ["гантел", "гир", "штанг", "блин", "dumbbell", "kettlebell", "barbell", "plate", "утяжел"],
    categories: ["fitness"], attributes: ["weight", "material", "shape"], colors: false },
  { key: "yoga_mat", label: { tg: "Гилеми йога", ru: "Коврик для йоги", en: "Yoga mat" },
    keywords: ["коврик", "гилем", "yoga mat", "mat", "каремат"],
    categories: ["yoga", "fitness"], attributes: ["material", "length", "thickness", "weight"], colors: true },
  { key: "swim_goggles", label: { tg: "Айнаки шиноварӣ", ru: "Очки для плавания", en: "Swim goggles" },
    keywords: ["очки для плавания", "очки плав", "goggles", "айнаки шино", "swim glasses"],
    categories: ["swimming"], attributes: ["material", "lensType", "strapMaterial", "age"], colors: true },
  { key: "swimwear", label: { tg: "Либоси шиноварӣ", ru: "Купальники и плавки", en: "Swimwear" },
    keywords: ["купальник", "плавк", "swimsuit", "swim trunks", "шапочк", "swim cap"],
    categories: ["swimming"], attributes: ["composition", "gender", "age"], sizes: CLOTH, colors: true },
  { key: "pool", label: { tg: "Ҳавз", ru: "Бассейн", en: "Pool" },
    keywords: ["бассейн", "ҳавз", "pool", "каркасный", "надувной бассейн"],
    categories: ["pools"], attributes: ["dimensions", "volume", "material", "shape", "pumpIncluded", "warranty"], colors: false, oversized: true },
  { key: "tennis_racket", label: { tg: "Ракеткаи теннис", ru: "Теннисная ракетка", en: "Tennis racket" },
    keywords: ["ракетк", "racket", "racquet"],
    categories: ["tennis"], attributes: ["weight", "headSize", "gripSize", "material", "level"], colors: true },
  { key: "table_tennis", label: { tg: "Тенниси рӯи миз", ru: "Настольный теннис", en: "Table tennis" },
    keywords: ["настольн", "пинг", "ping pong", "table tennis", "теннисный стол", "tennis table"],
    categories: ["table-tennis"], attributes: ["dimensions", "material", "weight", "features"], colors: false },
  { key: "badminton", label: { tg: "Бадминтон", ru: "Бадминтон", en: "Badminton" },
    keywords: ["бадминт", "badminton", "волан", "shuttlecock"],
    categories: ["badminton"], attributes: ["weight", "material", "level"], colors: true },
  { key: "boxing_gloves", label: { tg: "Дастпӯшаки бокс", ru: "Боксёрские перчатки", en: "Boxing gloves" },
    keywords: ["боксерск", "боксёрск", "перчатки для бокса", "boxing glove", "mma glove", "перчатки"],
    categories: ["martial-arts"], attributes: ["ounces", "material", "closure", "level"], sizes: ["8 oz", "10 oz", "12 oz", "14 oz", "16 oz"], colors: true },
  { key: "punching_bag", label: { tg: "Халтаи бокс", ru: "Боксёрская груша", en: "Punching bag" },
    keywords: ["груш", "мешок", "punching bag", "heavy bag"],
    categories: ["martial-arts"], attributes: ["weight", "dimensions", "material", "fillWeight"], colors: false },
  { key: "kimono", label: { tg: "Кимоно", ru: "Кимоно", en: "Kimono" },
    keywords: ["кимоно", "добок", "kimono", "gi", "дзюдо", "карате", "таэквондо"],
    categories: ["martial-arts", "apparel"], attributes: ["composition", "age"], sizes: ["110", "120", "130", "140", "150", "160", "170", "180", "190"], colors: true },
  { key: "bicycle", label: { tg: "Велосипед", ru: "Велосипед", en: "Bicycle" },
    keywords: ["велосипед", "bicycle", "bike", "mtb", "самокат", "scooter"],
    categories: ["cycling"], attributes: ["frameMaterial", "wheelSize", "gears", "brakes", "maxLoad", "weight"], sizes: ["S", "M", "L", "XL"], colors: true },
  { key: "tent", label: { tg: "Хайма", ru: "Палатка", en: "Tent" },
    keywords: ["палатк", "хайма", "tent", "спальник", "sleeping bag", "рюкзак", "backpack"],
    categories: ["hiking"], attributes: ["capacity", "weight", "waterproof", "season", "dimensions"], colors: true },
  { key: "ski", label: { tg: "Лижа ва сноуборд", ru: "Лыжи и сноуборд", en: "Ski & snowboard" },
    keywords: ["лыж", "сноуборд", "ski", "snowboard", "коньк", "skates", "санки"],
    categories: ["winter"], attributes: ["length", "level", "material", "gender"], colors: true },
  { key: "billiard_table", label: { tg: "Мизи билярд", ru: "Бильярдный стол", en: "Billiard table" },
    keywords: ["бильярдный стол", "billiard table", "pool table", "мизи билярд"],
    categories: ["billiards"], attributes: ["tableSize", "cloth", "material", "weight", "dimensions"], colors: false, oversized: true },
  { key: "billiard_cue", label: { tg: "Кий", ru: "Кий и аксессуары", en: "Cue & accessories" },
    keywords: ["кий", "cue", "шары для бильярда", "billiard ball"],
    categories: ["billiards"], attributes: ["length", "weight", "material"], colors: false },
  { key: "basketball_hoop", label: { tg: "Ҳалқаи баскетбол", ru: "Баскетбольное кольцо", en: "Basketball hoop" },
    keywords: ["кольцо", "щит баскет", "hoop", "backboard", "стойка баскет"],
    categories: ["basketball", "playgrounds"], attributes: ["dimensions", "material", "weight"], colors: false, oversized: true },
  { key: "volleyball_net", label: { tg: "Тӯри волейбол", ru: "Волейбольная сетка", en: "Volleyball net" },
    keywords: ["волейбольная сетка", "volleyball net"],
    categories: ["volleyball"], attributes: ["dimensions", "material"], colors: false },
  { key: "bottle", label: { tg: "Шишаи варзишӣ", ru: "Спортивная бутылка", en: "Sports bottle" },
    keywords: ["бутылк", "шейкер", "bottle", "shaker", "термос", "фляг"],
    categories: ["fitness", "running", "hiking"], attributes: ["volume", "material"], colors: true },
  { key: "playground", label: { tg: "Майдончаи варзишӣ", ru: "Спортивная площадка", en: "Sports playground" },
    keywords: ["площадк", "майдонча", "шведская стенка", "турник", "брусья", "playground", "pull-up bar", "pull up"],
    categories: ["playgrounds"], attributes: ["dimensions", "maxLoad", "material", "age"], colors: false, oversized: true },
];

/** Universal fallback attributes for unrecognised items */
export const GENERIC_ATTRS = ["material", "dimensions", "weight", "country"];

/** Sport hints in the name → extra category suggestion */
const SPORT_HINTS: [string[], string][] = [
  [["футбол", "football", "soccer"], "football"],
  [["баскет", "basket"], "basketball"],
  [["волейбол", "volley"], "volleyball"],
  [["теннис", "tennis"], "tennis"],
  [["плаван", "шино", "swim"], "swimming"],
  [["бег", "давидан", "run"], "running"],
  [["йога", "yoga"], "yoga"],
  [["бокс", "box", "mma", "единоборств"], "martial-arts"],
  [["детск", "кӯдак", "kid", "junior", "child"], "kids"],
  [["зимн", "winter"], "winter"],
];

export type Suggestion = {
  template: ProductTemplate | null;
  categories: string[];
  attributes: AttrDef[];
  sizes: string[];
  colors: boolean;
  oversized: boolean;
  confidence: number;
};

export function suggestForName(name: string): Suggestion {
  const n = ` ${name.toLowerCase().replace(/ё/g, "е")} `;
  let best: ProductTemplate | null = null;
  let bestScore = 0;
  for (const t of TEMPLATES) {
    let score = 0;
    for (const kw of t.keywords) {
      const k = kw.toLowerCase().replace(/ё/g, "е");
      if (n.includes(k)) score = Math.max(score, k.length);
    }
    if (score > bestScore) { bestScore = score; best = t; }
  }
  const cats = new Set(best?.categories ?? []);
  for (const [hints, slug] of SPORT_HINTS) if (hints.some((h) => n.includes(h))) cats.add(slug);
  // "ball" is generic: route basketball/volleyball balls to their sport instead of football
  if (best?.key === "ball") {
    const sport = SPORT_HINTS.find(([h]) => h.some((x) => n.includes(x)))?.[1];
    if (sport && sport !== "football") cats.delete("football");
  }
  const keys = best ? best.attributes : GENERIC_ATTRS;
  const sizes = best?.sizes ? (cats.has("kids") && best.sizes === SHOE ? KIDS_SHOE : best.sizes) : [];
  return {
    template: best,
    categories: [...cats],
    attributes: keys.map((k) => ATTRS[k]).filter(Boolean),
    sizes,
    colors: best?.colors ?? true,
    oversized: best?.oversized ?? false,
    confidence: best ? Math.min(1, bestScore / 8) : 0,
  };
}
