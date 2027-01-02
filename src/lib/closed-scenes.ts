/** What moves on the page of a closed shop; the owner picks one (the drawings are in src/app/closed/Scene.tsx). */
export const SCENES = [
  { key: "basketball", name: "Баскетбол" }, { key: "pingpong", name: "Настольный теннис" }, { key: "tennis", name: "Теннис" }, { key: "football", name: "Футбол" },
  { key: "bike", name: "Велосипед" }, { key: "barbell", name: "Штанга" }, { key: "boxing", name: "Бокс" }, { key: "swim", name: "Плавание" },
  { key: "skate", name: "Скейтборд" }, { key: "archery", name: "Стрельба из лука" }, { key: "bowling", name: "Боулинг" }, { key: "billiards", name: "Бильярд" }, { key: "ski", name: "Лыжи" },
  { key: "run", name: "Беговая дорожка" }, { key: "rope", name: "Скакалка" }, { key: "volleyball", name: "Волейбол" }, { key: "curl", name: "Гантель" }, { key: "camp", name: "Поход" },
] as const;
export type SceneKey = (typeof SCENES)[number]["key"];
export const sceneKey = (v: unknown): SceneKey => SCENES.find((s) => s.key === v)?.key ?? "basketball";
