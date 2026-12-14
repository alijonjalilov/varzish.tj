ALTER TABLE "delivery_settings" ADD COLUMN "online_pay_enabled" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "delivery_settings" ADD COLUMN "alif_number" varchar(40) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "delivery_settings" ADD COLUMN "dc_number" varchar(40) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "payment_method" varchar(8) DEFAULT 'COD' NOT NULL;