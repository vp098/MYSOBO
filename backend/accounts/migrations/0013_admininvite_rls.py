from django.db import migrations

# Admin invitations are for super admins only (Django's role bypasses RLS).
POLICY = ("admin_invite_admin_only", "ALL", "public.mysobo_rls_is_admin()", "public.mysobo_rls_is_admin()")


def install(apps, schema_editor):
    if schema_editor.connection.vendor != "postgresql":
        return
    name, command, using, check = POLICY
    schema_editor.execute('ALTER TABLE "accounts_admininvite" ENABLE ROW LEVEL SECURITY')
    schema_editor.execute(f'DROP POLICY IF EXISTS "{name}" ON "accounts_admininvite"')
    schema_editor.execute(f'CREATE POLICY "{name}" ON "accounts_admininvite" FOR {command} USING ({using}) WITH CHECK ({check})')


def remove(apps, schema_editor):
    if schema_editor.connection.vendor != "postgresql":
        return
    schema_editor.execute(f'DROP POLICY IF EXISTS "{POLICY[0]}" ON "accounts_admininvite"')


class Migration(migrations.Migration):
    dependencies = [("accounts", "0012_admininvite"), ("directory", "0007_postgresql_row_level_security")]
    operations = [migrations.RunPython(install, remove)]
