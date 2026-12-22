ALTER TABLE "homepage_banners" ADD COLUMN "is_photo" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- owner's cycling photo (already the «Велоспорт» cover) becomes the first hero banner, as a full photo
WITH src AS (
  SELECT image_url FROM "categories" WHERE slug = 'cycling' AND image_url IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM "homepage_banners" b, "categories" c WHERE c.slug = 'cycling' AND b.image_url = c.image_url)
), ins AS (
  INSERT INTO "homepage_banners" ("image_url", "link", "bg_from", "bg_to", "is_photo", "sort_order", "is_active")
  SELECT image_url, '/c/cycling', '#2A1A14', '#0E0B0A', true, -1, true FROM src
  RETURNING id
)
INSERT INTO "banner_translations" ("banner_id", "locale", "title", "subtitle", "button_text")
SELECT id, l.locale, l.title, l.subtitle, l.btn FROM ins, (VALUES
  ('ru', 'Скорость начинается с тебя', 'Велосипеды, шлемы и экипировка — с доставкой по всему Таджикистану.', 'Смотреть велоспорт'),
  ('tg', 'Суръат аз ту оғоз мешавад', 'Велосипедҳо, кулоҳҳо ва таҷҳизот — бо расондан ба тамоми Тоҷикистон.', 'Велосипедронӣ'),
  ('en', 'Speed starts with you', 'Bikes, helmets and gear — delivered across Tajikistan.', 'Shop cycling')
) AS l(locale, title, subtitle, btn);
