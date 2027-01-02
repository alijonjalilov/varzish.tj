-- the owner removed the «Спорт начинается здесь» slide (default text, still not edited) and the contacts panel from the home page
DELETE FROM "homepage_banners" b USING "banner_translations" t WHERE t.banner_id = b.id AND t.locale = 'ru' AND t.title = 'Спорт начинается здесь' AND EXISTS (SELECT 1 FROM "homepage_banners" x WHERE x.id <> b.id AND x.is_active);--> statement-breakpoint
DELETE FROM "homepage_sections" WHERE "type" = 'CONTACTS';--> statement-breakpoint
-- the order number is now the customer's receipt code: couriers must not see it in the notices they already have
UPDATE "courier_notices" SET "title" = regexp_replace("title", ' №\s?\d{4}', ''), "text" = regexp_replace("text", '№\s?\d{4}', '', 'g');
