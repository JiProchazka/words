ALTER TABLE "decks" ADD COLUMN "user_id" uuid;--> statement-breakpoint
-- Existing decks belong to the one existing user. Refuse to guess if there is more than one.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "decks") THEN
    IF (SELECT count(*) FROM auth.users) <> 1 THEN
      RAISE EXCEPTION 'Cannot assign existing decks: expected exactly one user in auth.users';
    END IF;
    UPDATE "decks" SET "user_id" = (SELECT id FROM auth.users) WHERE "user_id" IS NULL;
  END IF;
END $$;--> statement-breakpoint
ALTER TABLE "decks" ALTER COLUMN "user_id" SET NOT NULL;--> statement-breakpoint
CREATE INDEX "decks_user_idx" ON "decks" USING btree ("user_id");
