CREATE TABLE "user_language_levels" (
	"user_id" uuid NOT NULL,
	"lang" text NOT NULL,
	"level" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_language_levels_user_id_lang_pk" PRIMARY KEY("user_id","lang")
);
--> statement-breakpoint
ALTER TABLE "user_language_levels" ENABLE ROW LEVEL SECURITY;