from django.test import TestCase
from rest_framework.test import APIClient

from accounts.models import AdminRole, User
from directory.models import Business

from .models import Ticket


class SupportTicketTests(TestCase):
    def setUp(self):
        self.owner = User.objects.create_user(username="sup-owner", password="x", email="o@example.test", first_name="Ravi")
        self.business = Business.objects.create(name="Ravi Repairs", slug="ravi-repairs", kind="service", source="owner")
        self.business.members.create(user=self.owner, role="owner")
        self.admin = User.objects.create_user(username="sup-admin", password="x", first_name="Nisha")
        AdminRole.objects.create(user=self.admin, role=AdminRole.Role.SUPER_ADMIN)
        self.client = APIClient()
        self.client.force_authenticate(self.owner)
        self.staff = APIClient()
        self.staff.force_authenticate(self.admin)

    def open_ticket(self, **extra):
        body = {"plan": "pro", "category": "billing", "subject": "Invoice question",
                "description": "My invoice shows the wrong period.", "business_id": str(self.business.id), **extra}
        return self.client.post("/api/support/tickets/", body, format="json")

    def test_open_ticket_needs_plan_and_details(self):
        self.assertEqual(self.open_ticket(plan="").status_code, 400)
        self.assertEqual(self.open_ticket(category="x").status_code, 400)
        self.assertEqual(self.open_ticket(subject="a").status_code, 400)
        response = self.open_ticket()
        self.assertEqual(response.status_code, 201, response.content)
        data = response.json()
        self.assertEqual(data["code"], "T-00001")
        self.assertEqual(data["status"], "open")
        self.assertEqual(data["business"], "Ravi Repairs")
        self.assertEqual(self.open_ticket().json()["code"], "T-00002")

    def test_business_must_be_your_own(self):
        other = Business.objects.create(name="Other", slug="other-biz", kind="service", source="owner")
        self.assertEqual(self.open_ticket(business_id=str(other.id)).status_code, 400)

    def test_guests_cannot_open_tickets(self):
        response = APIClient().post("/api/support/tickets/", {"plan": "free"}, format="json")
        self.assertIn(response.status_code, (401, 403))

    def test_admin_reply_resolve_and_user_reopen(self):
        ticket_id = self.open_ticket().json()["id"]
        reply = self.staff.post(f"/api/admin/tickets/{ticket_id}/", {"body": "Fixed the period, please check."}, format="json")
        self.assertEqual(reply.status_code, 200, reply.content)
        self.assertEqual(reply.json()["status"], "waiting")
        resolved = self.staff.post(f"/api/admin/tickets/{ticket_id}/", {"status": "resolved"}, format="json")
        self.assertEqual(resolved.json()["status"], "resolved")
        mine = self.client.get(f"/api/support/tickets/{ticket_id}/").json()
        staff_messages = [event for event in mine["events"] if event["staff"] and event["kind"] == "message"]
        self.assertEqual(staff_messages[0]["author"], "MySobo team")
        self.assertEqual([event["to_status"] for event in mine["events"] if event["kind"] == "status"], ["waiting", "resolved"])
        reopened = self.client.post(f"/api/support/tickets/{ticket_id}/reply/", {"body": "Still wrong."}, format="json")
        self.assertEqual(reopened.json()["status"], "open")
        closed = self.client.post(f"/api/support/tickets/{ticket_id}/reply/", {"close": True}, format="json")
        self.assertEqual(closed.json()["status"], "closed")
        self.assertEqual(self.client.post(f"/api/support/tickets/{ticket_id}/reply/", {"body": "hi"}, format="json").status_code, 409)

    def test_privacy_and_admin_only_actions(self):
        ticket_id = self.open_ticket().json()["id"]
        stranger = APIClient()
        stranger.force_authenticate(User.objects.create_user(username="sup-stranger", password="x"))
        self.assertEqual(stranger.get(f"/api/support/tickets/{ticket_id}/").status_code, 404)
        self.assertEqual(stranger.post(f"/api/support/tickets/{ticket_id}/reply/", {"body": "x"}, format="json").status_code, 404)
        self.assertEqual(self.client.post(f"/api/admin/tickets/{ticket_id}/", {"status": "resolved"}, format="json").status_code, 403)
        self.assertEqual(self.client.get("/api/admin/tickets/").status_code, 403)
        rows = self.staff.get("/api/admin/tickets/?status=active").json()
        self.assertEqual(rows[0]["user"], "Ravi")
        self.assertEqual(self.staff.get("/api/admin/tickets/?status=resolved").json(), [])
        self.assertEqual(Ticket.objects.count(), 1)


class TicketResolutionFlowTests(TestCase):
    """End to end: user opens a ticket -> it reaches the admin queue -> admin answers
    and resolves -> the user gets an in-app notification with the full answer."""

    setUp = SupportTicketTests.setUp
    open_ticket = SupportTicketTests.open_ticket

    def test_resolution_notifies_user_with_the_full_answer(self):
        from accounts.models import Notification, Profile

        Profile.objects.update_or_create(id=self.owner, defaults={"language": "en"})
        ticket_id = self.open_ticket().json()["id"]
        # The new ticket is in the admin queue and admins are told about it.
        queue = self.staff.get("/api/admin/tickets/?status=active").json()
        self.assertIn(ticket_id, [row["id"] for row in queue])
        self.assertTrue(Notification.objects.filter(user=self.admin, kind="ticket_created").exists())
        self.assertEqual(queue[0]["status"], "open")  # shown as "Pending"

        progress = self.staff.post(f"/api/admin/tickets/{ticket_id}/", {"status": "in_progress"}, format="json")
        self.assertEqual(progress.json()["status"], "in_progress")
        answer = "We corrected the billing period to 1-30 November. Your new invoice is in Invoices."
        with self.captureOnCommitCallbacks(execute=True):
            resolved = self.staff.post(f"/api/admin/tickets/{ticket_id}/", {"body": answer, "status": "resolved"}, format="json")
        self.assertEqual(resolved.status_code, 200, resolved.content)
        self.assertEqual(resolved.json()["status"], "resolved")
        self.assertIsNotNone(resolved.json()["resolved_at"])

        inbox = self.client.get("/api/me/notifications/").json()
        note = next(item for item in inbox["results"] if item["kind"] == "ticket_resolved")
        self.assertEqual(note["title"], "Your support request has been resolved")
        self.assertIn(f"Here is our response: {answer}", note["body"])
        self.assertIn(f"?ticket={ticket_id}", note["link"])
        self.assertTrue(note["link"].startswith("/sobo/business-owner/help"))
        self.assertGreaterEqual(inbox["unread"], 1)

        # Ticket history keeps every step with timestamps.
        mine = self.client.get(f"/api/support/tickets/{ticket_id}/").json()
        self.assertEqual([e["to_status"] for e in mine["events"] if e["kind"] == "status"], ["in_progress", "resolved"])
        self.assertTrue(all(e["created_at"] for e in mine["events"]))

    def test_resolution_notification_uses_gujarati_by_default(self):
        from accounts.models import Notification

        ticket_id = self.open_ticket().json()["id"]
        with self.captureOnCommitCallbacks(execute=True):
            self.staff.post(f"/api/admin/tickets/{ticket_id}/", {"body": "થઈ ગયું", "status": "resolved"}, format="json")
        note = Notification.objects.get(user=self.owner, kind="ticket_resolved")
        self.assertEqual(note.title, "તમારી સપોર્ટ વિનંતી ઉકેલાઈ ગઈ છે")
        self.assertIn("થઈ ગયું", note.body)

    def test_reply_without_resolving_sends_reply_notification(self):
        from accounts.models import Notification

        ticket_id = self.open_ticket().json()["id"]
        with self.captureOnCommitCallbacks(execute=True):
            self.staff.post(f"/api/admin/tickets/{ticket_id}/", {"body": "Can you send a screenshot?"}, format="json")
        self.assertTrue(Notification.objects.filter(user=self.owner, kind="ticket_reply", body="Can you send a screenshot?").exists())
        self.assertFalse(Notification.objects.filter(user=self.owner, kind="ticket_resolved").exists())

    def test_screenshot_attachment_is_private(self):
        import io
        import tempfile

        from django.core.files.uploadedfile import SimpleUploadedFile
        from django.test import override_settings
        from PIL import Image

        buffer = io.BytesIO()
        Image.new("RGB", (40, 30), "#2B7A4B").save(buffer, "PNG")
        with tempfile.TemporaryDirectory() as media, override_settings(MEDIA_ROOT=media, MEDIA_UPLOADS_ENABLED=True,
                                                                     STORAGES={"default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
                                                                               "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"}}):
            response = self.client.post("/api/support/tickets/", {
                "plan": "free", "category": "technical", "subject": "Button broken",
                "description": "The Next button does not respond.",
                "attachment": SimpleUploadedFile("screen.png", buffer.getvalue(), content_type="image/png"),
            }, format="multipart")
            self.assertEqual(response.status_code, 201, response.content)
            data = response.json()
            self.assertEqual(data["attachment"]["name"], "screen.png")
            self.assertTrue(data["attachment"]["is_image"])
            url = data["attachment"]["url"]
            mine = self.client.get(url)
            self.assertEqual(mine.status_code, 200)
            self.assertEqual(mine["Content-Type"], "image/png")
            self.assertEqual(self.staff.get(url).status_code, 200)
            stranger = APIClient()
            stranger.force_authenticate(User.objects.create_user(username="sup-stranger", password="x"))
            self.assertEqual(stranger.get(url).status_code, 404)
            bad = self.client.post("/api/support/tickets/", {
                "plan": "free", "category": "technical", "subject": "Bad file", "description": "Attaching a script file here.",
                "attachment": SimpleUploadedFile("run.exe", b"MZ...", content_type="application/octet-stream"),
            }, format="multipart")
            self.assertEqual(bad.status_code, 400)
            self.assertEqual(bad.json()["field"], "attachment")
