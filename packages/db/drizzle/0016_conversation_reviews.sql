CREATE TABLE "event_conversation_reviews" (
	"event_id" text PRIMARY KEY NOT NULL,
	"group_id" text NOT NULL,
	"transcript" text NOT NULL,
	"content" jsonb NOT NULL,
	"prompt_id" text NOT NULL,
	"model" text NOT NULL,
	"uploaded_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "event_conversation_reviews" ADD CONSTRAINT "event_conversation_reviews_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "event_conversation_reviews" ADD CONSTRAINT "event_conversation_reviews_group_id_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "event_conversation_reviews" ADD CONSTRAINT "event_conversation_reviews_uploaded_by_user_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
