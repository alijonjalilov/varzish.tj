ALTER TABLE "orders" ADD COLUMN "seen_at" timestamp with time zone;--> statement-breakpoint
UPDATE "orders" SET "seen_at" = now() WHERE "seen_at" IS NULL;
