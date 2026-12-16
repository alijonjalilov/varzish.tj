-- owner: the brand is written VARZISH.TJ everywhere; no "магазин:" word in the seller line
UPDATE "store_settings" SET "value" = replace(replace(replace(replace("value"::text, 'Varzish TJ', 'VARZISH.TJ'), ' · магазин: ', ' · '), ' · store: ', ' · '), ' · мағоза: ', ' · ')::jsonb;
--> statement-breakpoint
UPDATE "section_translations" SET "items" = replace(replace(replace(replace("items"::text, 'за 2 минуты', 'за 1 минуту'), 'дар 2 дақиқа', 'дар 1 дақиқа'), 'done in 2 minutes', 'done in 1 minute'), 'Varzish TJ', 'VARZISH.TJ')::jsonb WHERE "items" IS NOT NULL;
--> statement-breakpoint
UPDATE "section_translations" SET "title" = replace("title", 'Varzish TJ', 'VARZISH.TJ') WHERE "title" LIKE '%Varzish TJ%';
