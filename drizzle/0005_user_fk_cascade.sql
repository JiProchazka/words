-- Deleting a Supabase user deletes everything they own: decks (and through them words and reviews),
-- their language levels and their API key. Drizzle cannot model references into the auth schema,
-- so these constraints live only in this migration.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "decks" d WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = d.user_id))
    OR EXISTS (SELECT 1 FROM "user_language_levels" t WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = t.user_id))
    OR EXISTS (SELECT 1 FROM "user_api_keys" t WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = t.user_id))
  THEN
    RAISE EXCEPTION 'Found rows owned by a user that no longer exists in auth.users; clean them up first';
  END IF;
END $$;--> statement-breakpoint
ALTER TABLE "decks" ADD CONSTRAINT "decks_user_id_auth_users_fk" FOREIGN KEY ("user_id") REFERENCES auth.users("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "user_language_levels" ADD CONSTRAINT "user_language_levels_user_id_auth_users_fk" FOREIGN KEY ("user_id") REFERENCES auth.users("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "user_api_keys" ADD CONSTRAINT "user_api_keys_user_id_auth_users_fk" FOREIGN KEY ("user_id") REFERENCES auth.users("id") ON DELETE CASCADE;
