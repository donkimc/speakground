ALTER TABLE "events" ADD COLUMN "audit_capacity" integer;
--> statement-breakpoint
UPDATE "events" SET "audit_capacity" = 0 WHERE "audit_capacity" IS NULL;
--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "visibility" text DEFAULT 'public' NOT NULL;
--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "format" text DEFAULT 'in_person' NOT NULL;
--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "meeting_url" text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "handout_md" text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE "event_rsvps" ADD COLUMN "attendance" text DEFAULT 'participation' NOT NULL;
--> statement-breakpoint
ALTER TABLE "event_study_packs" ADD COLUMN "voice_prompt" text DEFAULT '' NOT NULL;
--> statement-breakpoint
CREATE TABLE "event_invites" (
	"event_id" text NOT NULL,
	"user_id" text NOT NULL,
	"invited_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "event_invites_event_id_user_id_pk" PRIMARY KEY("event_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "event_invites" ADD CONSTRAINT "event_invites_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "event_invites" ADD CONSTRAINT "event_invites_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "event_invites" ADD CONSTRAINT "event_invites_invited_by_user_id_fk" FOREIGN KEY ("invited_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
CREATE TABLE "event_talk_sessions" (
	"event_id" text NOT NULL,
	"user_id" text NOT NULL,
	"feedback" text NOT NULL,
	"level" text NOT NULL,
	"study" jsonb NOT NULL,
	"prompt_id" text NOT NULL,
	"model" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "event_talk_sessions_event_id_user_id_pk" PRIMARY KEY("event_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "event_talk_sessions" ADD CONSTRAINT "event_talk_sessions_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "event_talk_sessions" ADD CONSTRAINT "event_talk_sessions_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
