ALTER TYPE "public"."user_role" ADD VALUE 'COURIER';--> statement-breakpoint
ALTER TABLE "courier_payouts" ADD COLUMN "method" varchar(8) DEFAULT 'CASH' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "courier_id" integer;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_courier_id_couriers_id_fk" FOREIGN KEY ("courier_id") REFERENCES "public"."couriers"("id") ON DELETE cascade ON UPDATE no action;