from django.db import migrations

# Same model as 0007: Django's role bypasses RLS; these policies stop anything else
# (Supabase REST with the anon or authenticated roles) reading documents or enquiries.
POLICIES = {
    "directory_businessdocument": [
        ("business_document_member_read", "SELECT", "public.mysobo_rls_is_member(business_id)", None),
        ("business_document_admin_manage", "ALL", "public.mysobo_rls_is_admin()", "public.mysobo_rls_is_admin()"),
    ],
    "directory_enquiry": [
        ("enquiry_member_read", "SELECT", "public.mysobo_rls_is_member(business_id)", None),
        ("enquiry_sender_read", "SELECT", "user_id = public.mysobo_rls_user_id()", None),
        ("enquiry_admin_manage", "ALL", "public.mysobo_rls_is_admin()", "public.mysobo_rls_is_admin()"),
    ],
    "directory_catalogphoto": [
        ("catalog_photo_public_read", "SELECT", "true", None),
        ("catalog_photo_admin_manage", "ALL", "public.mysobo_rls_is_admin()", "public.mysobo_rls_is_admin()"),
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
    dependencies = [("directory", "0019_business_badge_note_business_badge_requested_at_and_more")]
    operations = [migrations.RunPython(install, remove)]
