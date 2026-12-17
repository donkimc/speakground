CREATE TABLE "event_study_packs" (
	"event_id" text PRIMARY KEY NOT NULL,
	"group_id" text NOT NULL,
	"topic" text NOT NULL,
	"status" text NOT NULL,
	"content" jsonb NOT NULL,
	"prompt_id" text NOT NULL,
	"model" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"published_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "study_quiz_responses" (
	"event_id" text NOT NULL,
	"user_id" text NOT NULL,
	"answers" jsonb NOT NULL,
	"score" integer NOT NULL,
	"completed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "study_quiz_responses_event_id_user_id_pk" PRIMARY KEY("event_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "event_study_packs" ADD CONSTRAINT "event_study_packs_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "event_study_packs" ADD CONSTRAINT "event_study_packs_group_id_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "study_quiz_responses" ADD CONSTRAINT "study_quiz_responses_event_id_event_study_packs_event_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."event_study_packs"("event_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "study_quiz_responses" ADD CONSTRAINT "study_quiz_responses_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
