ALTER TABLE "event_rsvps" ADD COLUMN "removed_by_host" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
CREATE TABLE "direct_chats" (
	"id" text PRIMARY KEY NOT NULL,
	"group_id" text NOT NULL,
	"room_id" text NOT NULL,
	"user_low" text NOT NULL,
	"user_high" text NOT NULL,
	"requester_id" text NOT NULL,
	"status" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "direct_chats" ADD CONSTRAINT "direct_chats_group_id_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "direct_chats" ADD CONSTRAINT "direct_chats_room_id_chat_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."chat_rooms"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "direct_chats" ADD CONSTRAINT "direct_chats_user_low_user_id_fk" FOREIGN KEY ("user_low") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "direct_chats" ADD CONSTRAINT "direct_chats_user_high_user_id_fk" FOREIGN KEY ("user_high") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "direct_chats" ADD CONSTRAINT "direct_chats_requester_id_user_id_fk" FOREIGN KEY ("requester_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "direct_chats_pair_uidx" ON "direct_chats" USING btree ("group_id","user_low","user_high");
--> statement-breakpoint
CREATE UNIQUE INDEX "direct_chats_room_uidx" ON "direct_chats" USING btree ("room_id");
