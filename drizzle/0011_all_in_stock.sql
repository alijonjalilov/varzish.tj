-- Owner decision: everything shown on the site is in stock; "Популярное" is merged into "Хит продаж".
UPDATE "products" SET "in_stock" = true WHERE "in_stock" = false;
--> statement-breakpoint
UPDATE "product_variants" SET "in_stock" = true WHERE "in_stock" = false;
--> statement-breakpoint
UPDATE "products" SET "is_bestseller" = true, "is_popular" = false WHERE "is_popular" = true;
