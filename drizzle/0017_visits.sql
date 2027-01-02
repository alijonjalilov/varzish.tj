CREATE TABLE "visits" (
	"id" serial PRIMARY KEY NOT NULL,
	"visitor" varchar(32) NOT NULL,
	"day" varchar(10) NOT NULL,
	"source" varchar(16) DEFAULT 'direct' NOT NULL,
	"mobile" boolean DEFAULT true NOT NULL,
	"stage" smallint DEFAULT 0 NOT NULL,
	"pages" integer DEFAULT 1 NOT NULL,
	"last_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "visits_visitor_day" ON "visits" USING btree ("visitor","day");--> statement-breakpoint
CREATE INDEX "visits_day" ON "visits" USING btree ("day");