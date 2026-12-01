"""Unified support inbox, report triage, owner drafts, account-scoped suggestions, Police category."""
import importlib

from django.apps import apps as django_apps
from django.test import TestCase
from rest_framework.test import APIClient

from accounts.models import AdminRole, User
from support.models import Ticket

from .models import Business, BusinessDraft, BusinessMember, Category, Report, Subcategory


def client_for(user):
    client = APIClient()
    client.force_authenticate(user)
    return client


class InboxTests(TestCase):
    def setUp(self):
        self.admin = User.objects.create_user(username="ib-admin", password="x", first_name="Asha")
        self.admin2 = User.objects.create_user(username="ib-admin2", password="x", first_name="Ravi")
        for user in (self.admin, self.admin2):
            AdminRole.objects.create(user=user, role=AdminRole.Role.SUPER_ADMIN)
        self.owner = User.objects.create_user(username="ib-owner", password="x", email="o@example.test")
        self.business = Business.objects.create(name="Shree Tailors", slug="shree-tailors", kind="service", source="owner")
        self.ticket = Ticket.objects.create(number=1, user=self.owner, plan="free", category="billing", subject="Invoice question", description="Where is my invoice?")
        self.complaint = Ticket.objects.create(number=2, user=self.owner, plan="resident", category="report", subject="Rude staff", description="They shouted.", business=self.business)
        self.report = Report.objects.create(business=self.business, reporter=self.owner, reason="Wrong phone number")
        self.staff = client_for(self.admin)

    def test_one_list_with_three_kinds(self):
        body = self.staff.get("/api/admin/inbox/").json()
        kinds = sorted(row["kind"] for row in body["rows"])
        self.assertEqual(kinds, ["complaint", "report", "support"])
        self.assertEqual(body["counts"]["active"], 3)
        self.assertEqual({person["name"] for person in body["staff"]}, {"Asha", "Ravi"})
        self.assertEqual([r["kind"] for r in self.staff.get("/api/admin/inbox/?type=report").json()["rows"]], ["report"])
        self.assertEqual([r["code"] for r in self.staff.get("/api/admin/inbox/?type=all&q=T-00002").json()["rows"]], ["T-00002"])

    def test_only_super_admins(self):
        self.assertEqual(client_for(self.owner).get("/api/admin/inbox/").status_code, 403)
        self.assertIn(APIClient().get("/api/admin/inbox/").status_code, (401, 403))

    def test_ticket_priority_and_assignment(self):
        response = self.staff.post(f"/api/admin/tickets/{self.ticket.id}/", {"priority": "urgent", "assigned_to": str(self.admin2.id)}, format="json")
        self.assertEqual(response.status_code, 200, response.content)
        self.ticket.refresh_from_db()
        self.assertEqual((self.ticket.priority, self.ticket.assigned_to), ("urgent", self.admin2))
        # Assigning to someone who is not a Super Admin is refused.
        self.assertEqual(self.staff.post(f"/api/admin/tickets/{self.ticket.id}/", {"assigned_to": str(self.owner.id)}, format="json").status_code, 400)
        mine = self.staff.get(f"/api/admin/inbox/?assigned={self.admin2.id}").json()["rows"]
        self.assertEqual([row["id"] for row in mine], [str(self.ticket.id)])
        # The internal note is hidden from the person who raised the ticket.
        events = client_for(self.owner).get(f"/api/support/tickets/{self.ticket.id}/").json()["events"]
        self.assertFalse(any("Team note" in event["body"] for event in events))

    def test_report_triage_and_resolution(self):
        response = self.staff.post("/api/admin/reports/", {"report_id": str(self.report.id), "status": "in_progress", "priority": "high", "assigned_to": str(self.admin.id)}, format="json")
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual((response.json()["status"], response.json()["priority"]), ("in_progress", "high"))
        done = self.staff.post("/api/admin/reports/", {"report_id": str(self.report.id), "status": "resolved", "note": "Number corrected."}, format="json").json()
        self.assertEqual(done["status"], "resolved")
        self.assertEqual(done["resolution_note"], "Number corrected.")
        self.assertTrue(done["resolved_at"])

    def test_old_resolve_call_still_works(self):
        response = self.staff.post("/api/admin/reports/", {"report_id": str(self.report.id)}, format="json")
        self.assertEqual(response.json()["status"], "resolved")


class DraftAndSuggestionTests(TestCase):
    def setUp(self):
        self.alice = User.objects.create_user(username="alice", password="x")
        self.bob = User.objects.create_user(username="bob", password="x")
        mine = Business.objects.create(name="Alice Bakes", slug="alice-bakes", kind="product", source="owner",
                                       address="12 Safal Parisar, South Bopal", phone="9876500001", email="alice@example.test")
        BusinessMember.objects.create(user=self.alice, business=mine, role="owner")
        theirs = Business.objects.create(name="Bob Repairs", slug="bob-repairs", kind="service", source="owner",
                                         address="7 Private Lane, Bopal", phone="9876500002")
        BusinessMember.objects.create(user=self.bob, business=theirs, role="owner")

    def test_suggestions_only_include_your_own_details(self):
        alice = client_for(self.alice).get("/api/owner/suggestions/").json()
        self.assertEqual(alice["addresses"], ["12 Safal Parisar, South Bopal"])
        self.assertNotIn("7 Private Lane, Bopal", alice["addresses"])
        self.assertNotIn("9876500002", alice["phones"])
        new_user = User.objects.create_user(username="newbie", password="x")
        empty = client_for(new_user).get("/api/owner/suggestions/").json()
        self.assertEqual((empty["addresses"], empty["phones"], empty["emails"]), ([], [], []))
        self.assertIn(APIClient().get("/api/owner/suggestions/").status_code, (401, 403))

    def test_draft_is_saved_per_account_and_can_be_discarded(self):
        alice = client_for(self.alice)
        saved = alice.put("/api/owner/draft/", {"step": 2, "data": {"kind": "service", "form": {"name": "Henna by Riya"}}}, format="json")
        self.assertEqual(saved.status_code, 200, saved.content)
        self.assertEqual(alice.get("/api/owner/draft/").json()["draft"]["data"]["form"]["name"], "Henna by Riya")
        self.assertIsNone(client_for(self.bob).get("/api/owner/draft/").json()["draft"])
        self.assertEqual(alice.put("/api/owner/draft/", {"step": 99, "data": {}}, format="json").status_code, 400)
        self.assertEqual(alice.put("/api/owner/draft/", {"step": 1, "data": {"x": "y" * 30_000}}, format="json").status_code, 400)
        self.assertEqual(alice.delete("/api/owner/draft/").status_code, 204)
        self.assertFalse(BusinessDraft.objects.exists())


class PoliceCategoryTests(TestCase):
    def test_migration_deactivates_police_without_deleting(self):
        civic = Category.objects.create(name="Civic essentials", slug="civic-essentials-test")
        police = Subcategory.objects.create(category=civic, name="Police", slug="police-test")
        ward = Subcategory.objects.create(category=civic, name="Ward office", slug="ward-test")
        migration = importlib.import_module("directory.migrations.0017_draft_rls_hide_police")
        migration.hide_police(django_apps, None)
        police.refresh_from_db()
        ward.refresh_from_db()
        self.assertFalse(police.active)
        self.assertTrue(ward.active)
        self.assertTrue(Subcategory.objects.filter(id=police.id).exists())
        names = [s["name"] for c in APIClient().get("/api/categories/").json() for s in c.get("subcategories", [])]
        self.assertNotIn("Police", names)
