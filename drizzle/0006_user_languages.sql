-- Languages become the user's own list instead of a fixed set of codes in the app.
--   user_language_levels (user, language code, level)  ->  user_languages (id, user, name, level, is_native)
--   decks.target_lang / decks.native_lang (codes)      ->  decks.target_language_id
-- Existing data is carried over: every level row and every language a deck uses gets a named row,
-- and every existing user gets Czech as their own language, which is what the app used until now.
ALTER TABLE "user_language_levels" RENAME TO "user_languages";--> statement-breakpoint
ALTER TABLE "user_languages" RENAME CONSTRAINT "user_language_levels_user_id_auth_users_fk" TO "user_languages_user_id_auth_users_fk";--> statement-breakpoint
ALTER TABLE "user_languages" DROP CONSTRAINT "user_language_levels_user_id_lang_pk";--> statement-breakpoint
ALTER TABLE "user_languages" ADD COLUMN "id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "user_languages_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1);--> statement-breakpoint
ALTER TABLE "user_languages" ADD COLUMN "name" text;--> statement-breakpoint
ALTER TABLE "user_languages" ADD COLUMN "is_native" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "user_languages" ADD COLUMN "created_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "user_languages" ALTER COLUMN "level" DROP NOT NULL;--> statement-breakpoint
-- The old code column stays until the decks are linked, then goes.
ALTER TABLE "user_languages" ALTER COLUMN "lang" DROP NOT NULL;--> statement-breakpoint
-- Languages that decks use but that never had a level saved: they were treated as A1.
INSERT INTO "user_languages" ("user_id", "lang", "level")
SELECT DISTINCT d."user_id", d."target_lang", 'A1'
FROM "decks" d
WHERE NOT EXISTS (SELECT 1 FROM "user_languages" l WHERE l."user_id" = d."user_id" AND l."lang" = d."target_lang");--> statement-breakpoint
UPDATE "user_languages" SET "name" = CASE "lang"
  WHEN 'en-US' THEN 'English'
  WHEN 'it-IT' THEN 'Italian'
  WHEN 'sl-SI' THEN 'Slovenian'
  WHEN 'es-ES' THEN 'Spanish'
  WHEN 'cs-CZ' THEN 'Czech (learning)'
  ELSE "lang"
END;--> statement-breakpoint
ALTER TABLE "decks" ADD COLUMN "target_language_id" integer;--> statement-breakpoint
UPDATE "decks" d SET "target_language_id" = l."id"
FROM "user_languages" l
WHERE l."user_id" = d."user_id" AND l."lang" = d."target_lang";--> statement-breakpoint
-- The user's own language. It was Czech for everyone.
INSERT INTO "user_languages" ("user_id", "name", "level", "is_native")
SELECT u."user_id", 'Czech', NULL, true
FROM (SELECT "user_id" FROM "decks" UNION SELECT "user_id" FROM "user_languages") u;--> statement-breakpoint
ALTER TABLE "user_languages" DROP COLUMN "lang";--> statement-breakpoint
ALTER TABLE "user_languages" ALTER COLUMN "name" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "decks" ALTER COLUMN "target_language_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "decks" DROP COLUMN "target_lang";--> statement-breakpoint
ALTER TABLE "decks" DROP COLUMN "native_lang";--> statement-breakpoint
ALTER TABLE "decks" ADD CONSTRAINT "decks_target_language_id_user_languages_id_fk" FOREIGN KEY ("target_language_id") REFERENCES "public"."user_languages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "decks_target_language_idx" ON "decks" USING btree ("target_language_id");--> statement-breakpoint
CREATE UNIQUE INDEX "user_languages_user_name_key" ON "user_languages" USING btree ("user_id",lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "user_languages_one_native_key" ON "user_languages" USING btree ("user_id") WHERE "user_languages"."is_native";
