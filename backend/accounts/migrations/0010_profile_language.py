from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("accounts", "0009_notification_rls"),
    ]

    operations = [
        migrations.AddField(
            model_name="profile",
            name="language",
            field=models.CharField(
                blank=True,
                choices=[("gu", "Gujarati"), ("en", "English"), ("hi", "Hindi")],
                db_default="",
                default="",
                max_length=2,
            ),
        ),
    ]
