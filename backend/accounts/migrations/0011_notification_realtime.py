from django.db import migrations

# Supabase Realtime for accounts_notification. Only runs where Supabase's
# auth schema, authenticated role and supabase_realtime publication exist, so
# plain Postgres (CI) and SQLite skip it.
INSTALL = """
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated')
     AND EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'auth' AND p.proname = 'jwt') THEN
    -- Read-only, own rows only. The token's sub is the Django user id (see accounts/realtime.py).
    EXECUTE 'DROP POLICY IF EXISTS "notification_realtime_own" ON "accounts_notification"';
    EXECUTE 'CREATE POLICY "notification_realtime_own" ON "accounts_notification" FOR SELECT TO authenticated '
         || 'USING (user_id::text = (auth.jwt() ->> ''sub''))';
    EXECUTE 'GRANT SELECT ON "accounts_notification" TO authenticated';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'accounts_notification') THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE "accounts_notification"';
  END IF;
END $$;
"""

REMOVE = """
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'accounts_notification') THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime DROP TABLE "accounts_notification"';
  END IF;
  EXECUTE 'DROP POLICY IF EXISTS "notification_realtime_own" ON "accounts_notification"';
END $$;
"""


def install(apps, schema_editor):
    if schema_editor.connection.vendor == "postgresql":
        schema_editor.execute(INSTALL)


def remove(apps, schema_editor):
    if schema_editor.connection.vendor == "postgresql":
        schema_editor.execute(REMOVE)


class Migration(migrations.Migration):
    dependencies = [("accounts", "0010_profile_language")]
    operations = [migrations.RunPython(install, remove)]
