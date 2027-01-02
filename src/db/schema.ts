import {
  pgTable, pgEnum, serial, integer, text, varchar, boolean, timestamp, jsonb,
  primaryKey, uniqueIndex, index, smallint,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

/* ------------------------------------------------------------------ */
/* Enums                                                               */
/* ------------------------------------------------------------------ */
export const userRole = pgEnum("user_role", ["OWNER", "STAFF", "COURIER"]);
export const productStatus = pgEnum("product_status", ["DRAFT", "PUBLISHED", "HIDDEN", "ARCHIVED"]);
export const orderStatus = pgEnum("order_status", ["NEW", "CONFIRMED", "PREPARING", "SHIPPED", "DELIVERED", "CANCELLED"]);
export const deliveryMethod = pgEnum("delivery_method", ["DUSHANBE", "REGIONS", "PICKUP"]);
export const deliveryFeeStatus = pgEnum("delivery_fee_status", ["FIXED", "PENDING"]);
export const reviewStatus = pgEnum("review_status", ["PENDING", "PUBLISHED", "HIDDEN"]);
export const sectionType = pgEnum("section_type", [
  "HERO", "CATEGORIES", "FEATURED", "BESTSELLERS", "NEW_ARRIVALS", "COLLECTION", "ADVANTAGES", "REVIEWS", "CONTACTS",
]);

/** Locale codes used everywhere: tg | ru | en */
const locale = () => varchar("locale", { length: 2 }).notNull();

/* ------------------------------------------------------------------ */
/* Users, roles, permissions                                          */
/* ------------------------------------------------------------------ */
export const roles = pgTable("roles", {
  id: serial("id").primaryKey(),
  key: userRole("key").notNull().unique(),
  name: text("name").notNull(),
});

export const permissions = pgTable("permissions", {
  id: serial("id").primaryKey(),
  key: varchar("key", { length: 64 }).notNull().unique(),
  label: text("label").notNull(),
});

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  /** sign-in login: any name/digits (stored lower-case). DB column kept as "email" for backward compatibility. */
  login: varchar("email", { length: 191 }).notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  roleId: integer("role_id").notNull().references(() => roles.id),
  /** set for COURIER accounts — which courier this login belongs to */
  courierId: integer("courier_id").references(() => couriers.id, { onDelete: "cascade" }),
  isActive: boolean("is_active").notNull().default(true),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Per-staff permission toggles (owner ticks checkboxes). Owner implicitly has all. */
export const userPermissions = pgTable("user_permissions", {
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  permissionId: integer("permission_id").notNull().references(() => permissions.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.userId, t.permissionId] })]);

export const sessions = pgTable("sessions", {
  id: varchar("id", { length: 64 }).primaryKey(), // sha256 of the cookie token
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  ip: varchar("ip", { length: 64 }),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const loginAttempts = pgTable("login_attempts", {
  id: serial("id").primaryKey(),
  ip: varchar("ip", { length: 64 }).notNull(),
  email: varchar("email", { length: 191 }).notNull(),
  success: boolean("success").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("login_attempts_ip_idx").on(t.ip, t.createdAt), index("login_attempts_email_idx").on(t.email, t.createdAt)]);

/* ------------------------------------------------------------------ */
/* Catalog                                                             */
/* ------------------------------------------------------------------ */
export const brands = pgTable("brands", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: varchar("slug", { length: 191 }).notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  slug: varchar("slug", { length: 191 }).notNull().unique(),
  icon: varchar("icon", { length: 64 }).notNull().default("dumbbell"),
  imageUrl: text("image_url"),
  /** two-tone gradient used on category cards */
  color: varchar("color", { length: 9 }).notNull().default("#FF3203"),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const categoryTranslations = pgTable("category_translations", {
  categoryId: integer("category_id").notNull().references(() => categories.id, { onDelete: "cascade" }),
  locale: locale(),
  name: text("name").notNull(),
  description: text("description"),
}, (t) => [primaryKey({ columns: [t.categoryId, t.locale] })]);

export const products = pgTable("products", {
  id: serial("id").primaryKey(),
  slug: varchar("slug", { length: 191 }).notNull().unique(),
  sku: varchar("sku", { length: 64 }),
  brandId: integer("brand_id").references(() => brands.id, { onDelete: "set null" }),
  /** template key from lib/templates.ts (football_boots, treadmill, ...) */
  productType: varchar("product_type", { length: 64 }),
  /** prices in diram (1 TJS = 100 diram) */
  price: integer("price").notNull(),
  oldPrice: integer("old_price"),
  /** purchase cost in diram — admin only, used for net profit */
  costPrice: integer("cost_price"),
  status: productStatus("status").notNull().default("DRAFT"),
  inStock: boolean("in_stock").notNull().default(true),
  isBestseller: boolean("is_bestseller").notNull().default(false),
  isNew: boolean("is_new").notNull().default(false),
  isPopular: boolean("is_popular").notNull().default(false),
  isDiscount: boolean("is_discount").notNull().default(false),
  showOnHome: boolean("show_on_home").notNull().default(false),
  /** large items (treadmills, pools...) → negotiable delivery */
  isOversized: boolean("is_oversized").notNull().default(false),
  /** presentation background: manual preset key (lib/color BG_PRESETS) or null = automatic */
  bgPreset: varchar("bg_preset", { length: 32 }),
  /** dominant colour of the main photo, computed on save; used for the automatic background */
  bgAuto: varchar("bg_auto", { length: 9 }),
  viewCount: integer("view_count").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("products_status_idx").on(t.status), uniqueIndex("products_sku_idx").on(t.sku)]);

export const productTranslations = pgTable("product_translations", {
  productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  locale: locale(),
  name: text("name").notNull(),
  description: text("description"),
  seoTitle: text("seo_title"),
  seoDescription: text("seo_description"),
}, (t) => [primaryKey({ columns: [t.productId, t.locale] })]);

export const productCategories = pgTable("product_categories", {
  productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  categoryId: integer("category_id").notNull().references(() => categories.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.productId, t.categoryId] }), index("pc_category_idx").on(t.categoryId)]);

/** Product colors — drive the photo set and the presentation background. */
export const productColors = pgTable("product_colors", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  nameTg: text("name_tg").notNull(),
  nameRu: text("name_ru").notNull(),
  nameEn: text("name_en").notNull(),
  hex: varchar("hex", { length: 9 }).notNull(),
  /** presentation background gradient for this color */
  bgFrom: varchar("bg_from", { length: 9 }),
  bgTo: varchar("bg_to", { length: 9 }),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const productImages = pgTable("product_images", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  colorId: integer("color_id").references(() => productColors.id, { onDelete: "set null" }),
  url: text("url").notNull(),
  storageKey: text("storage_key"),
  width: integer("width"),
  height: integer("height"),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const productVideos = pgTable("product_videos", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  url: text("url").notNull(),
  storageKey: text("storage_key"),
  sortOrder: integer("sort_order").notNull().default(0),
});

/** A sellable combination: color × size. Availability is tracked per variant. */
export const productVariants = pgTable("product_variants", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  colorId: integer("color_id").references(() => productColors.id, { onDelete: "cascade" }),
  size: varchar("size", { length: 32 }),
  sku: varchar("sku", { length: 64 }),
  inStock: boolean("in_stock").notNull().default(true),
}, (t) => [index("variants_product_idx").on(t.productId)]);

/** Extra variant-level attributes (e.g. "length: 180 cm") */
export const variantAttributes = pgTable("variant_attributes", {
  id: serial("id").primaryKey(),
  variantId: integer("variant_id").notNull().references(() => productVariants.id, { onDelete: "cascade" }),
  key: varchar("key", { length: 64 }).notNull(),
  value: text("value").notNull(),
});

/** Product characteristics, translated label + value. */
export const productAttributes = pgTable("product_attributes", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  key: varchar("key", { length: 64 }).notNull(),
  labelTg: text("label_tg").notNull(),
  labelRu: text("label_ru").notNull(),
  labelEn: text("label_en").notNull(),
  valueTg: text("value_tg").notNull().default(""),
  valueRu: text("value_ru").notNull().default(""),
  valueEn: text("value_en").notNull().default(""),
  sortOrder: integer("sort_order").notNull().default(0),
}, (t) => [index("attrs_product_idx").on(t.productId)]);

/* ------------------------------------------------------------------ */
/* Customers & orders                                                  */
/* ------------------------------------------------------------------ */
export const customers = pgTable("customers", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  phone: varchar("phone", { length: 32 }).notNull().unique(),
  city: text("city"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Customer accounts (phone + password). Separate from `customers`, which is filled in by any order, signed in or not. */
export const accounts = pgTable("accounts", {
  id: serial("id").primaryKey(),
  phone: varchar("phone", { length: 32 }).notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  /** the name may be changed once; the phone never, it is the sign-in */
  nameChangedAt: timestamp("name_changed_at", { withTimezone: true }),
  /** filled into the checkout form */
  city: text("city"),
  address: text("address"),
  favorites: jsonb("favorites").$type<number[]>().notNull().default([]),
  consentAt: timestamp("consent_at", { withTimezone: true }).notNull(),
  /** "forgot password": the store calls this phone and reads out a one-time code */
  resetAskedAt: timestamp("reset_asked_at", { withTimezone: true }),
  resetCodeHash: varchar("reset_code_hash", { length: 64 }),
  resetExpiresAt: timestamp("reset_expires_at", { withTimezone: true }),
  resetTries: integer("reset_tries").notNull().default(0),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const accountSessions = pgTable("account_sessions", {
  id: varchar("id", { length: 64 }).primaryKey(), // sha256 of the cookie token
  accountId: integer("account_id").notNull().references(() => accounts.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Couriers / drivers. They have no admin login; later they can be linked to Telegram. */
export const couriers = pgTable("couriers", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  phone: varchar("phone", { length: 32 }),
  telegram: varchar("telegram", { length: 64 }),
  telegramChatId: varchar("telegram_chat_id", { length: 32 }),
  note: text("note"),
  /** courier may mark his orders "picked up" / "delivered" himself */
  canUpdateStatus: boolean("can_update_status").notNull().default(true),
  /** courier's own panel shows history only after this moment (owner "cleared" it); data itself is kept */
  historyClearedAt: timestamp("history_cleared_at", { withTimezone: true }),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const courierPayouts = pgTable("courier_payouts", {
  id: serial("id").primaryKey(),
  courierId: integer("courier_id").notNull().references(() => couriers.id, { onDelete: "cascade" }),
  amount: integer("amount").notNull(),
  /** CASH or CARD */
  method: varchar("method", { length: 8 }).notNull().default("CASH"),
  note: text("note"),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const orders = pgTable("orders", {
  id: serial("id").primaryKey(),
  // 4-digit number shown to the customer; may repeat after a year, the order itself is found by publicToken/id
  number: varchar("number", { length: 16 }).notNull(),
  /** unguessable token for the public order status page */
  publicToken: varchar("public_token", { length: 48 }).notNull().unique(),
  customerId: integer("customer_id").references(() => customers.id, { onDelete: "set null" }),
  /** placed while signed in (or linked from the same device at registration) */
  accountId: integer("account_id").references(() => accounts.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  phone: varchar("phone", { length: 32 }).notNull(),
  /** somebody else receives the order: their name; phone2 is then their number and is called first */
  recipientName: text("recipient_name"),
  /** the recipient's number (older orders: simply a second number) */
  phone2: varchar("phone2", { length: 25 }),
  city: text("city").notNull(),
  address: text("address"),
  /** "lat,lon" the customer confirmed on the map (Dushanbe only) */
  mapPoint: varchar("map_point", { length: 32 }),
  comment: text("comment"),
  locale: varchar("locale", { length: 2 }).notNull().default("ru"),
  deliveryMethod: deliveryMethod("delivery_method").notNull(),
  deliveryFeeStatus: deliveryFeeStatus("delivery_fee_status").notNull(),
  deliveryFee: integer("delivery_fee"), // diram, null while PENDING
  subtotal: integer("subtotal").notNull(),
  status: orderStatus("status").notNull().default("NEW"),
  /** courier who delivers this order; the delivery fee is credited to them */
  courierId: integer("courier_id").references(() => couriers.id, { onDelete: "set null" }),
  deliveryDeadline: timestamp("delivery_deadline", { withTimezone: true }),
  courierNote: text("courier_note"),
  deliveredAt: timestamp("delivered_at", { withTimezone: true }),
  /** customer's own answer to "Did you receive the order?" — informational only */
  customerReceived: boolean("customer_received"),
  customerReceivedAt: timestamp("customer_received_at", { withTimezone: true }),
  /** «не получил» was settled by the store */
  complaintSolvedAt: timestamp("complaint_solved_at", { withTimezone: true }),
  /** when the customer ticked "I agree to the processing of personal data" */
  consentAt: timestamp("consent_at", { withTimezone: true }),
  /** COD = cash on delivery, ONLINE = transfer in the customer's bank app (ALIF / DC — the same, in older orders) */
  paymentMethod: varchar("payment_method", { length: 8 }).notNull().default("COD"),
  /** the courier handed over the cash he took for a COD order (the goods, without his own delivery fee) */
  cashReceivedAt: timestamp("cash_received_at", { withTimezone: true }),
  /** false: an order from before cash was tracked, its fee was settled through courier_payouts */
  cashTracked: boolean("cash_tracked").notNull().default(true),
  /** first time a staff member opened the order — null = new, not yet seen ("НОВЫЙ" mark in admin) */
  seenAt: timestamp("seen_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("orders_created_idx").on(t.createdAt), index("orders_status_idx").on(t.status), index("orders_account_idx").on(t.accountId)]);

/** What changed in a courier's deliveries: stays on his page until he taps it. */
export const courierNotices = pgTable("courier_notices", {
  id: serial("id").primaryKey(),
  courierId: integer("courier_id").notNull().references(() => couriers.id, { onDelete: "cascade" }),
  /** null when the order is not his any more (or was deleted) */
  orderId: integer("order_id").references(() => orders.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  text: text("text"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  seenAt: timestamp("seen_at", { withTimezone: true }),
}, (t) => [index("courier_notices_courier").on(t.courierId, t.seenAt)]);

export const orderItems = pgTable("order_items", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  productId: integer("product_id").references(() => products.id, { onDelete: "set null" }),
  variantId: integer("variant_id").references(() => productVariants.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  colorName: text("color_name"),
  size: varchar("size", { length: 32 }),
  imageUrl: text("image_url"),
  price: integer("price").notNull(),
  /** purchase cost snapshot at order time (diram), null if unknown */
  costPrice: integer("cost_price"),
  /** category the customer came through (category page → product → cart) */
  sourceCategoryId: integer("source_category_id").references(() => categories.id, { onDelete: "set null" }),
  quantity: smallint("quantity").notNull(),
});

/** Order history: status changes, fee changes, internal notes. */
export const orderEvents = pgTable("order_events", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
  type: varchar("type", { length: 32 }).notNull(), // CREATED | STATUS | FEE | NOTE
  message: text("message"),
  fromValue: text("from_value"),
  toValue: text("to_value"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/* Reviews                                                             */
/* ------------------------------------------------------------------ */
export const reviews = pgTable("reviews", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").references(() => products.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  rating: smallint("rating").notNull(),
  text: text("text").notNull(),
  photoUrl: text("photo_url"),
  status: reviewStatus("status").notNull().default("PENDING"),
  reply: text("reply"),
  showOnHome: boolean("show_on_home").notNull().default(false),
  /** set when the review was left from a delivered order → "verified purchase" */
  orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
  consentAt: timestamp("consent_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ------------------------------------------------------------------ */
/* Homepage                                                            */
/* ------------------------------------------------------------------ */
export const homepageBanners = pgTable("homepage_banners", {
  id: serial("id").primaryKey(),
  imageUrl: text("image_url"),
  link: text("link"),
  /** optional featured product shown in the hero */
  productId: integer("product_id").references(() => products.id, { onDelete: "set null" }),
  bgFrom: varchar("bg_from", { length: 9 }).notNull().default("#FF5A1F"),
  bgTo: varchar("bg_to", { length: 9 }).notNull().default("#B32200"),
  /** true: the image is a photo that fills the whole banner (not a cut-out product) */
  isPhoto: boolean("is_photo").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
});

export const bannerTranslations = pgTable("banner_translations", {
  bannerId: integer("banner_id").notNull().references(() => homepageBanners.id, { onDelete: "cascade" }),
  locale: locale(),
  title: text("title").notNull(),
  subtitle: text("subtitle"),
  buttonText: text("button_text"),
}, (t) => [primaryKey({ columns: [t.bannerId, t.locale] })]);

export const homepageSections = pgTable("homepage_sections", {
  id: serial("id").primaryKey(),
  type: sectionType("type").notNull(),
  /** for COLLECTION: products are taken from this category unless picked manually */
  categoryId: integer("category_id").references(() => categories.id, { onDelete: "set null" }),
  sortOrder: integer("sort_order").notNull().default(0),
  isVisible: boolean("is_visible").notNull().default(true),
});

export const sectionTranslations = pgTable("section_translations", {
  sectionId: integer("section_id").notNull().references(() => homepageSections.id, { onDelete: "cascade" }),
  locale: locale(),
  title: text("title"),
  subtitle: text("subtitle"),
  /** ADVANTAGES: [{icon,title,text}] */
  items: jsonb("items"),
}, (t) => [primaryKey({ columns: [t.sectionId, t.locale] })]);

export const sectionProducts = pgTable("section_products", {
  sectionId: integer("section_id").notNull().references(() => homepageSections.id, { onDelete: "cascade" }),
  productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  sortOrder: integer("sort_order").notNull().default(0),
}, (t) => [primaryKey({ columns: [t.sectionId, t.productId] })]);

/* ------------------------------------------------------------------ */
/* Settings & audit                                                    */
/* ------------------------------------------------------------------ */
/** Key/value store settings. Translated values are stored as {tg,ru,en}. */
export const storeSettings = pgTable("store_settings", {
  key: varchar("key", { length: 64 }).primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const deliverySettings = pgTable("delivery_settings", {
  id: integer("id").primaryKey().default(1),
  dushanbeFee: integer("dushanbe_fee").notNull().default(2000),
  oversizedFromFee: integer("oversized_from_fee").notNull().default(5000),
  dushanbeEnabled: boolean("dushanbe_enabled").notNull().default(true),
  regionsEnabled: boolean("regions_enabled").notNull().default(true),
  pickupEnabled: boolean("pickup_enabled").notNull().default(true),
  /** {tg,ru,en} */
  /** Russian; the customer's language is made in src/lib/town.ts (pickupPlace) */
  pickupCity: varchar("pickup_city", { length: 80 }).notNull().default("Душанбе"),
  pickupDistrict: varchar("pickup_district", { length: 80 }).notNull().default(""),
  pickupAddress: jsonb("pickup_address").notNull().default({}),
  pickupHours: jsonb("pickup_hours").notNull().default({}),
  /** online transfer: one phone number and/or a QR code for any bank app (empty = "we'll send it after confirmation") */
  onlinePayEnabled: boolean("online_pay_enabled").notNull().default(true),
  payNumber: varchar("pay_number", { length: 40 }).notNull().default(""),
  payQr: text("pay_qr"),
  /** no longer used: the two separate numbers were joined into payNumber */
  alifNumber: varchar("alif_number", { length: 40 }).notNull().default(""),
  dcNumber: varchar("dc_number", { length: 40 }).notNull().default(""),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** One row per visitor and day; only people who allowed it in the cookie bar. No names, phones or addresses. */
export const visits = pgTable("visits", {
  id: serial("id").primaryKey(),
  visitor: varchar("visitor", { length: 32 }).notNull(),
  day: varchar("day", { length: 10 }).notNull(),
  source: varchar("source", { length: 16 }).notNull().default("direct"),
  mobile: boolean("mobile").notNull().default(true),
  /** the furthest step of the day: 0 looked, 1 opened a product, 2 put it in the cart, 3 began an order, 4 ordered */
  stage: smallint("stage").notNull().default(0),
  pages: integer("pages").notNull().default(1),
  lastAt: timestamp("last_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("visits_visitor_day").on(t.visitor, t.day), index("visits_day").on(t.day)]);

export const auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
  action: varchar("action", { length: 64 }).notNull(),
  entity: varchar("entity", { length: 64 }),
  entityId: varchar("entity_id", { length: 64 }),
  data: jsonb("data"),
  ip: varchar("ip", { length: 64 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("audit_created_idx").on(t.createdAt)]);

/* ------------------------------------------------------------------ */
/* Relations                                                           */
/* ------------------------------------------------------------------ */
export const usersRelations = relations(users, ({ one, many }) => ({
  role: one(roles, { fields: [users.roleId], references: [roles.id] }),
  permissions: many(userPermissions),
}));
export const userPermissionsRelations = relations(userPermissions, ({ one }) => ({
  user: one(users, { fields: [userPermissions.userId], references: [users.id] }),
  permission: one(permissions, { fields: [userPermissions.permissionId], references: [permissions.id] }),
}));
export const categoriesRelations = relations(categories, ({ many }) => ({
  translations: many(categoryTranslations),
  products: many(productCategories),
}));
export const categoryTranslationsRelations = relations(categoryTranslations, ({ one }) => ({
  category: one(categories, { fields: [categoryTranslations.categoryId], references: [categories.id] }),
}));
export const productsRelations = relations(products, ({ one, many }) => ({
  brand: one(brands, { fields: [products.brandId], references: [brands.id] }),
  translations: many(productTranslations),
  categories: many(productCategories),
  colors: many(productColors),
  images: many(productImages),
  videos: many(productVideos),
  variants: many(productVariants),
  attributes: many(productAttributes),
  reviews: many(reviews),
}));
export const productTranslationsRelations = relations(productTranslations, ({ one }) => ({
  product: one(products, { fields: [productTranslations.productId], references: [products.id] }),
}));
export const productCategoriesRelations = relations(productCategories, ({ one }) => ({
  product: one(products, { fields: [productCategories.productId], references: [products.id] }),
  category: one(categories, { fields: [productCategories.categoryId], references: [categories.id] }),
}));
export const productColorsRelations = relations(productColors, ({ one }) => ({
  product: one(products, { fields: [productColors.productId], references: [products.id] }),
}));
export const productImagesRelations = relations(productImages, ({ one }) => ({
  product: one(products, { fields: [productImages.productId], references: [products.id] }),
}));
export const productVideosRelations = relations(productVideos, ({ one }) => ({
  product: one(products, { fields: [productVideos.productId], references: [products.id] }),
}));
export const productVariantsRelations = relations(productVariants, ({ one, many }) => ({
  product: one(products, { fields: [productVariants.productId], references: [products.id] }),
  attributes: many(variantAttributes),
}));
export const variantAttributesRelations = relations(variantAttributes, ({ one }) => ({
  variant: one(productVariants, { fields: [variantAttributes.variantId], references: [productVariants.id] }),
}));
export const productAttributesRelations = relations(productAttributes, ({ one }) => ({
  product: one(products, { fields: [productAttributes.productId], references: [products.id] }),
}));
export const reviewsRelations = relations(reviews, ({ one }) => ({
  product: one(products, { fields: [reviews.productId], references: [products.id] }),
}));
export const ordersRelations = relations(orders, ({ one, many }) => ({
  customer: one(customers, { fields: [orders.customerId], references: [customers.id] }),
  courier: one(couriers, { fields: [orders.courierId], references: [couriers.id] }),
  items: many(orderItems),
  events: many(orderEvents),
}));
export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
}));
export const orderEventsRelations = relations(orderEvents, ({ one }) => ({
  order: one(orders, { fields: [orderEvents.orderId], references: [orders.id] }),
  user: one(users, { fields: [orderEvents.userId], references: [users.id] }),
}));
export const customersRelations = relations(customers, ({ many }) => ({ orders: many(orders) }));
export const homepageBannersRelations = relations(homepageBanners, ({ one, many }) => ({
  translations: many(bannerTranslations),
  product: one(products, { fields: [homepageBanners.productId], references: [products.id] }),
}));
export const bannerTranslationsRelations = relations(bannerTranslations, ({ one }) => ({
  banner: one(homepageBanners, { fields: [bannerTranslations.bannerId], references: [homepageBanners.id] }),
}));
export const homepageSectionsRelations = relations(homepageSections, ({ one, many }) => ({
  translations: many(sectionTranslations),
  products: many(sectionProducts),
  category: one(categories, { fields: [homepageSections.categoryId], references: [categories.id] }),
}));
export const sectionTranslationsRelations = relations(sectionTranslations, ({ one }) => ({
  section: one(homepageSections, { fields: [sectionTranslations.sectionId], references: [homepageSections.id] }),
}));
export const sectionProductsRelations = relations(sectionProducts, ({ one }) => ({
  section: one(homepageSections, { fields: [sectionProducts.sectionId], references: [homepageSections.id] }),
  product: one(products, { fields: [sectionProducts.productId], references: [products.id] }),
}));
export const couriersRelations = relations(couriers, ({ many }) => ({ orders: many(orders), payouts: many(courierPayouts) }));
export const courierPayoutsRelations = relations(courierPayouts, ({ one }) => ({ courier: one(couriers, { fields: [courierPayouts.courierId], references: [couriers.id] }) }));
