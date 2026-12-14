export const PERMISSIONS = [
  { key: "products.view", ru: "Просмотр товаров" },
  { key: "products.create", ru: "Добавление товаров" },
  { key: "products.edit", ru: "Редактирование товаров" },
  { key: "products.delete", ru: "Удаление и архивирование товаров" },
  { key: "products.media", ru: "Управление фотографиями и видео" },
  { key: "orders.manage", ru: "Управление заказами" },
  { key: "customers.view", ru: "Просмотр покупателей" },
  { key: "reviews.manage", ru: "Управление отзывами" },
  { key: "categories.manage", ru: "Управление категориями и брендами" },
  { key: "homepage.manage", ru: "Управление главной страницей" },
  { key: "delivery.manage", ru: "Настройки доставки" },
  { key: "stats.view", ru: "Просмотр статистики продаж" },
  { key: "finance.view", ru: "Финансы: выручка, прибыль, выплаты доставщикам" },
] as const;

export type PermissionKey = (typeof PERMISSIONS)[number]["key"];

/** Granted to new staff by default. Owner can change via checkboxes. */
export const DEFAULT_STAFF_PERMISSIONS: PermissionKey[] = ["products.view", "orders.manage"];

/** Owner-only abilities (never grantable to staff). */
export const OWNER_ONLY = ["users.manage", "settings.manage", "audit.view"] as const;
