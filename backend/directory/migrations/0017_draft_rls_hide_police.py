from django.db import migrations

# Django's role bypasses RLS; this stops anything else reading another owner's draft.
POLICIES = [
    ("business_draft_owner_read", "SELECT", "user_id = public.mysobo_rls_user_id()", None),
    ("business_draft_admin_manage", "ALL", "public.mysobo_rls_is_admin()", "public.mysobo_rls_is_admin()"),
]


def install_rls(apps, schema_editor):
    if schema_editor.connection.vendor != "postgresql":
        return
    schema_editor.execute('ALTER TABLE "directory_businessdraft" ENABLE ROW LEVEL SECURITY')
    for name, command, using, check in POLICIES:
        schema_editor.execute(f'DROP POLICY IF EXISTS "{name}" ON "directory_businessdraft"')
        sql = f'CREATE POLICY "{name}" ON "directory_businessdraft" FOR {command} USING ({using})'
        if check:
            sql += f" WITH CHECK ({check})"
        schema_editor.execute(sql)


def remove_rls(apps, schema_editor):
    if schema_editor.connection.vendor != "postgresql":
        return
    for name, *_ in POLICIES:
        schema_editor.execute(f'DROP POLICY IF EXISTS "{name}" ON "directory_businessdraft"')


def hide_police(apps, schema_editor):
    """"Police" is not a business category. Deactivate it (no delete), so no
    listing, filter or picker offers it; existing relations stay intact."""
    Subcategory = apps.get_model("directory", "Subcategory")
    Category = apps.get_model("directory", "Category")
    Subcategory.objects.filter(name__iexact="police").update(active=False)
    Category.objects.filter(name__iexact="police").update(active=False)


def show_police(apps, schema_editor):
    apps.get_model("directory", "Subcategory").objects.filter(name__iexact="police").update(active=True)


class Migration(migrations.Migration):
    dependencies = [("directory", "0016_report_triage_business_draft")]
    operations = [migrations.RunPython(install_rls, remove_rls), migrations.RunPython(hide_police, show_police)]
