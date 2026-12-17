ALTER TABLE "user" ADD COLUMN "profile_fruit" text;
ALTER TABLE "user" ADD COLUMN "email_private" boolean DEFAULT false NOT NULL;
ALTER TABLE "user" ADD COLUMN "email_invites" boolean DEFAULT false NOT NULL;
ALTER TABLE "user" ADD COLUMN "email_group" boolean DEFAULT false NOT NULL;
ALTER TABLE "group_members" ADD COLUMN "qr_authorized" boolean DEFAULT false NOT NULL;

CREATE TABLE "member_invites" (
  "id" text PRIMARY KEY NOT NULL,
  "group_id" text NOT NULL,
  "email" text NOT NULL,
  "nickname" text NOT NULL,
  "created_by" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "member_invites" ADD CONSTRAINT "member_invites_group_id_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "member_invites" ADD CONSTRAINT "member_invites_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
CREATE UNIQUE INDEX "member_invites_group_email_uidx" ON "member_invites" USING btree ("group_id","email");

CREATE TABLE "boards" (
  "id" text PRIMARY KEY NOT NULL,
  "group_id" text NOT NULL,
  "title" text NOT NULL,
  "created_by" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "boards" ADD CONSTRAINT "boards_group_id_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "boards" ADD CONSTRAINT "boards_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
CREATE INDEX "boards_group_idx" ON "boards" USING btree ("group_id");
