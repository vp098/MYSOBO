from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("support", "0001_tickets"),
    ]

    operations = [
        migrations.AddField(
            model_name="ticket",
            name="attachment",
            field=models.FileField(blank=True, db_default="", default="", max_length=300, upload_to="support-attachments/"),
        ),
        migrations.AddField(
            model_name="ticket",
            name="attachment_name",
            field=models.CharField(blank=True, db_default="", default="", max_length=200),
        ),
        migrations.AlterField(
            model_name="ticket",
            name="status",
            field=models.CharField(
                choices=[("open", "Pending"), ("in_progress", "In progress"), ("waiting", "Waiting for your reply"),
                         ("resolved", "Resolved"), ("closed", "Closed")],
                default="open",
                max_length=12,
            ),
        ),
    ]
