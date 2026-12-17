ALTER TABLE "groups" ADD COLUMN "home_stock_seeded" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
CREATE TABLE "home_slides" (
	"id" text PRIMARY KEY NOT NULL,
	"group_id" text NOT NULL,
	"position" integer NOT NULL,
	"kind" text NOT NULL,
	"public_path" text,
	"photo_id" text,
	"alt" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "home_slides" ADD CONSTRAINT "home_slides_group_id_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "home_slides" ADD CONSTRAINT "home_slides_photo_id_photos_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."photos"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "home_slides" ADD CONSTRAINT "home_slides_kind_check" CHECK (
	("kind" = 'file' AND "public_path" IS NOT NULL AND "photo_id" IS NULL)
	OR ("kind" = 'photo' AND "photo_id" IS NOT NULL)
);
--> statement-breakpoint
CREATE INDEX "home_slides_group_position_idx" ON "home_slides" USING btree ("group_id","position");
--> statement-breakpoint
CREATE UNIQUE INDEX "home_slides_group_photo_uidx" ON "home_slides" USING btree ("group_id","photo_id") WHERE "photo_id" IS NOT NULL;
--> statement-breakpoint
INSERT INTO "home_slides" ("id", "group_id", "position", "kind", "public_path", "alt")
SELECT 'home-stock-' || "id" || '-cafe', "id", 0, 'file', '/home/study-cafe-table.jpg', 'A cafe table with coffee, an open notebook, and handouts'
FROM "groups";
--> statement-breakpoint
INSERT INTO "home_slides" ("id", "group_id", "position", "kind", "public_path", "alt")
SELECT 'home-stock-' || "id" || '-notebooks', "id", 1, 'file', '/home/study-notebook-coffee.jpg', 'Notebooks, a blue mug, and handouts on a wooden cafe table'
FROM "groups";
--> statement-breakpoint
INSERT INTO "home_slides" ("id", "group_id", "position", "kind", "public_path", "alt")
SELECT 'home-stock-' || "id" || '-window', "id", 2, 'file', '/home/study-handouts.jpg', 'Coffee and a blank notebook by a cafe window'
FROM "groups";
--> statement-breakpoint
UPDATE "groups" SET "home_stock_seeded" = true;
