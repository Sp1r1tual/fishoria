-- The default in the database had drifted to 100; the schema says 1000.
ALTER TABLE "player_profiles" ALTER COLUMN "money" SET DEFAULT 1000;

-- No policies on purpose: only the servers read these tables, as their owner,
-- and an owner is not subject to RLS. Supabase API roles get nothing.
ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "password_reset_tokens" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "refresh_tokens" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "user_bans" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "player_profiles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "gear_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "consumable_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "fish_catches" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lake_statistics" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "news" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "news_translations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "quests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "quest_translations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "player_quests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "achievements" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "achievement_translations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "player_achievements" ENABLE ROW LEVEL SECURITY;

-- IF EXISTS: Prisma's shadow database has no such table.
ALTER TABLE IF EXISTS "_prisma_migrations" ENABLE ROW LEVEL SECURITY;
