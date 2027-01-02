/** Colours offered in the product form. The staff only see swatches; the names are used on the site. */
export const COLOR_PRESETS = [
  { nameTg: "Сиёҳ", nameRu: "Чёрный", nameEn: "Black", hex: "#1D1D1F" }, { nameTg: "Сафед", nameRu: "Белый", nameEn: "White", hex: "#F2F2F0" },
  { nameTg: "Хокистарӣ", nameRu: "Серый", nameEn: "Grey", hex: "#868E96" }, { nameTg: "Нуқрагӣ", nameRu: "Серебристый", nameEn: "Silver", hex: "#B8BCC2" },
  { nameTg: "Сурх", nameRu: "Красный", nameEn: "Red", hex: "#D62828" }, { nameTg: "Норанҷӣ", nameRu: "Оранжевый", nameEn: "Orange", hex: "#FF5A1F" },
  { nameTg: "Зард", nameRu: "Жёлтый", nameEn: "Yellow", hex: "#FAB005" }, { nameTg: "Сабз", nameRu: "Зелёный", nameEn: "Green", hex: "#2F9E44" },
  { nameTg: "Осмонӣ", nameRu: "Голубой", nameEn: "Light blue", hex: "#74C0FC" }, { nameTg: "Кабуд", nameRu: "Синий", nameEn: "Blue", hex: "#1C64F2" },
  { nameTg: "Кабуди тира", nameRu: "Тёмно-синий", nameEn: "Navy", hex: "#1B2A4A" }, { nameTg: "Бунафш", nameRu: "Фиолетовый", nameEn: "Purple", hex: "#7B2CBF" },
  { nameTg: "Гулобӣ", nameRu: "Розовый", nameEn: "Pink", hex: "#E64980" }, { nameTg: "Кремӣ", nameRu: "Бежевый", nameEn: "Beige", hex: "#D9C3A0" },
  { nameTg: "Қаҳваранг", nameRu: "Коричневый", nameEn: "Brown", hex: "#7A4B2A" }, { nameTg: "Биринҷӣ", nameRu: "Бронзовый", nameEn: "Bronze", hex: "#8A5A2B" },
];
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
/** A shade picked by hand gets the name of the closest colour. */
export function nearestColor(hex: string) {
  const a = rgb(hex), d = (h: string) => rgb(h).reduce((s, v, i) => s + [2, 4, 3][i] * (v - a[i]) ** 2, 0);
  return COLOR_PRESETS.reduce((best, c) => (d(c.hex) < d(best.hex) ? c : best));
}
