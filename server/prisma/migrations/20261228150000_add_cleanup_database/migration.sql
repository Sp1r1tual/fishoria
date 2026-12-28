-- Made by hand in the live database long ago; now the repository knows it too.
-- Players who have not activated the account within a day may register again.
CREATE OR REPLACE FUNCTION public.cleanup_database()
RETURNS void
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  DELETE FROM "users"
  WHERE "isActivated" = false
    AND "createdAt" < NOW() - INTERVAL '1 day';

  DELETE FROM "refresh_tokens"
  WHERE "expiresAt" < NOW();

  DELETE FROM "password_reset_tokens"
  WHERE "expiresAt" < NOW();

  DELETE FROM "user_bans"
  WHERE "expiresAt" < NOW();
END;
$$;

-- Every day at 03:00 UTC: see CLEANUP_HOUR_UTC in maintenance.service.ts. A
-- local database may have no pg_cron, and there nothing has to be cleaned.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    IF NOT EXISTS (
      SELECT 1 FROM cron.job WHERE jobname = 'daily-database-cleanup'
    ) THEN
      PERFORM cron.schedule(
        'daily-database-cleanup',
        '0 3 * * *',
        'SELECT cleanup_database()'
      );
    END IF;
  END IF;
END;
$$;
