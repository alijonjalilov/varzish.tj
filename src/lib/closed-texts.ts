import type { Locale } from "@/lib/i18n/config";

type Tri = Record<Locale, string>;
/** What customers read while the shop is closed: a ready-made text (by its key) or the owner's own. */
export type ClosedMsg = { key: string } | { title: Tri; text: Tri };
export const CLOSED_TEXTS: { key: string; title: Tri; text: Tri }[] = [
  { key: "tech", title: { ru: "Технические работы", tg: "Корҳои техникӣ", en: "Maintenance" }, text: { ru: "Мы обновляем сайт. Зайдите, пожалуйста, чуть позже.", tg: "Мо сайтро нав мекунем. Лутфан каме дертар ворид шавед.", en: "We are updating the site. Please come back a little later." } },
  { key: "better", title: { ru: "Сайт дорабатывается", tg: "Сайт такмил дода мешавад", en: "We are improving the site" }, text: { ru: "Делаем его удобнее для вас. Скоро откроемся.", tg: "Онро барои шумо қулайтар мекунем. Ба зудӣ кушода мешавем.", en: "We are making it better for you and will open soon." } },
  { key: "later", title: { ru: "Сайт временно закрыт", tg: "Сайт муваққатан баста аст", en: "The site is closed for a while" }, text: { ru: "Зайдите через некоторое время, мы скоро вернёмся.", tg: "Баъди чанд вақт ворид шавед, мо ба зудӣ бармегардем.", en: "Come back in a while, we will be back soon." } },
  { key: "goods", title: { ru: "Обновляем товары", tg: "Молҳоро нав мекунем", en: "Updating our products" }, text: { ru: "Добавляем новинки и цены. Скоро всё появится.", tg: "Молҳои нав ва нархҳоро илова мекунем. Ба зудӣ ҳама чиз пайдо мешавад.", en: "We are adding new items and prices. Everything will be here soon." } },
  { key: "rest", title: { ru: "Сегодня выходной", tg: "Имрӯз рӯзи истироҳат", en: "We have a day off" }, text: { ru: "Сегодня заказы не принимаем. Ждём вас завтра.", tg: "Имрӯз фармоиш қабул намекунем. Фардо мунтазири шумоем.", en: "We are not taking orders today. See you tomorrow." } },
  { key: "busy", title: { ru: "Очень много заказов", tg: "Фармоишҳо хеле зиёданд", en: "So many orders" }, text: { ru: "Сначала развезём те, что уже есть. Новые примем чуть позже.", tg: "Аввал фармоишҳои мавҷударо мерасонем. Навашро каме дертар қабул мекунем.", en: "We will deliver the ones we have first and take new ones a little later." } },
];
export function closedText(m: ClosedMsg | null | undefined): { title: Tri; text: Tri } {
  if (m && "title" in m) return m;
  return CLOSED_TEXTS.find((x) => x.key === m?.key) ?? CLOSED_TEXTS[0];
}
