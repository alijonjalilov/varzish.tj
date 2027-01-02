ALTER TABLE "orders" ADD COLUMN "map_point" varchar(32);--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "cash_received_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "cash_tracked" boolean DEFAULT true NOT NULL;--> statement-breakpoint
-- couriers who were already paid out: their old orders were settled by hand, so they start without a cash debt
UPDATE "orders" SET "cash_tracked" = false WHERE "status" = 'DELIVERED' AND "courier_id" IN (SELECT "courier_id" FROM "courier_payouts");