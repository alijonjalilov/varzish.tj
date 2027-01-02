ALTER TABLE "delivery_settings" ADD COLUMN "pay_number" varchar(40) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "delivery_settings" ADD COLUMN "pay_qr" text;--> statement-breakpoint
UPDATE "delivery_settings" SET "pay_number" = coalesce(nullif("alif_number", ''), nullif("dc_number", ''), '');
