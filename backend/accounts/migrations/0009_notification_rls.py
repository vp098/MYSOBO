from django.db import migrations

# Django's role bypasses RLS; these policies stop anything else (Supabase REST
# with the anon/authenticated roles) reading another person's notifications.
POLICIES = {
    "accounts_notification": [
        ("notification_owner_read", "SELECT", "user_id = public.mysobo_rls_user_id()", None),
        ("notification_admin_manage", "ALL", "public.mysobo_rls_is_admin()", "public.mysobo_rls_is_admin()"),
    ],
}


def install(apps, schema_editor):
    if schema_editor.connection.vendor != "postgresql":
        return
    for table, policies in POLICIES.items():
        schema_editor.execute(f'ALTER TABLE "{table}" ENABLE ROW LEVEL SECURITY')
        for name, command, using, check in policies:
            schema_editor.execute(f'DROP POLICY IF EXISTS "{name}" ON "{table}"')
            sql = f'CREATE POLICY "{name}" ON "{table}" FOR {command}'
            if using:
                sql += f" USING ({using})"
            if check:
                sql += f" WITH CHECK ({check})"
            schema_editor.execute(sql)


def remove(apps, schema_editor):
    if schema_editor.connection.vendor != "postgresql":
        return
    for table, policies in POLICIES.items():
        for name, *_ in policies:
            schema_editor.execute(f'DROP POLICY IF EXISTS "{name}" ON "{table}"')


class Migration(migrations.Migration):
    dependencies = [("accounts", "0008_notifications"), ("directory", "0015_search_indexes")]
    operations = [migrations.RunPython(install, remove)]
