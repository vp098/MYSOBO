"""Owner-added categories, notifications, approval submissions and the media endpoint."""
import tempfile
from datetime import date

from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from accounts.models import AdminRole, Notification, User
from billing.models import PlanPrice
from billing.services import create_invoice, record_payment

from .models import Business, BusinessMember, BusinessPhoto, Category, Subcategory

MEDIA = dict(MEDIA_ROOT=tempfile.mkdtemp(prefix="mysobo-polish-"))


@override_settings(**MEDIA)
class OwnerCategoryTests(TestCase):
    def setUp(self):
        self.owner = User.objects.create_user(username="cat-owner", password="x", email="owner@example.test")
        self.other = User.objects.create_user(username="cat-other", password="x")
        self.admin = User.objects.create_user(username="cat-admin", password="x")
        AdminRole.objects.create(user=self.admin, role=AdminRole.Role.SUPER_ADMIN)
        self.home = Category.objects.create(name="Home Services", slug="home-services")
        self.beauty = Category.objects.create(name="Beauty", slug="beauty")
        Subcategory.objects.create(category=self.beauty, name="Salon", slug="salon")
        self.client = APIClient()
        self.client.force_authenticate(self.owner)

    def add(self, name, category=None, client=None):
        return (client or self.client).post("/api/owner/categories/", {"category_id": str((category or self.beauty).id), "name": name}, format="json")

    def test_new_category_is_shared_with_every_owner(self):
        response = self.add("Mehndi Artist")
        self.assertEqual(response.status_code, 201, response.content)
        sub = Subcategory.objects.get(name="Mehndi Artist")
        self.assertTrue(sub.approved and sub.active)
        self.assertEqual(sub.suggested_by, self.owner)
        listed = APIClient().get("/api/categories/").json()
        names = [s["name"] for c in listed for s in c.get("subcategories", [])]
        self.assertIn("Mehndi Artist", names)
        # Admins hear about it once.
        self.assertEqual(Notification.objects.filter(user=self.admin, kind="category_added").count(), 1)

    def test_duplicates_are_case_and_space_insensitive(self):
        self.add("Mehndi Artist")
        other = APIClient()
        other.force_authenticate(self.other)
        again = self.add("  mehndi   ARTIST ", category=self.home, client=other)
        self.assertEqual(again.status_code, 200)
        self.assertTrue(again.json()["existing"])
        self.assertEqual(again.json()["category_id"], str(self.beauty.id))
        self.assertEqual(Subcategory.objects.filter(name__iexact="mehndi artist").count(), 1)
        existing = self.add("SALON")
        self.assertTrue(existing.json()["existing"])
        main = self.add("home services")
        self.assertEqual((main.json()["category_id"], main.json()["subcategory_id"]), (str(self.home.id), ""))

    def test_validation(self):
        self.assertEqual(self.add("x").status_code, 400)
        self.assertEqual(self.add("visit http://spam.example").status_code, 400)
        self.assertEqual(self.add("12345").status_code, 400)
        self.assertEqual(self.client.post("/api/owner/categories/", {"name": "Tailor", "category_id": "not-a-uuid"}, format="json").status_code, 400)
        self.assertIn(APIClient().post("/api/owner/categories/", {"name": "Tailor", "category_id": str(self.beauty.id)}, format="json").status_code, (401, 403))

    def test_main_category_is_optional(self):
        # "It belongs under" may be left empty: the name is saved under the internal "Other" category.
        response = self.client.post("/api/owner/categories/", {"name": "Tailor"}, format="json")
        self.assertEqual(response.status_code, 201, response.content)
        other = Category.objects.get(slug="other")
        self.assertEqual(response.json()["category_id"], str(other.id))
        self.assertTrue(Subcategory.objects.filter(category=other, name="Tailor").exists())
        again = self.client.post("/api/owner/categories/", {"name": "Bakery", "category_id": ""}, format="json")
        self.assertEqual(again.status_code, 201)
        self.assertEqual(Category.objects.filter(slug="other").count(), 1)

    def test_admin_can_hide_rename_and_hidden_names_stay_blocked(self):
        sub_id = self.add("Nail Art").json()["subcategory_id"]
        staff = APIClient()
        staff.force_authenticate(self.admin)
        rows = staff.get("/api/admin/owner-categories/").json()
        self.assertEqual([row["name"] for row in rows], ["Nail Art"])
        self.assertEqual(self.client.get("/api/admin/owner-categories/").status_code, 403)
        self.assertEqual(staff.post("/api/admin/owner-categories/", {"id": sub_id, "action": "rename", "name": "Salon"}, format="json").status_code, 409)
        self.assertEqual(staff.post("/api/admin/owner-categories/", {"id": sub_id, "action": "rename", "name": "Nail Studio"}, format="json").status_code, 200)
        self.assertEqual(staff.post("/api/admin/owner-categories/", {"id": sub_id, "action": "hide"}, format="json").json()["active"], False)
        self.assertEqual(self.add("nail studio").status_code, 409)

    def test_owner_can_use_the_new_category_on_a_listing(self):
        body = self.add("Mehndi Artist").json()
        response = self.client.post("/api/businesses/", {
            "name": "Henna House", "slug": "henna-house", "kind": "service", "phone": "9876543210",
            "category_id": body["category_id"], "subcategory_id": body["subcategory_id"],
        }, format="json")
        self.assertEqual(response.status_code, 201, response.content)


@override_settings(**MEDIA)
class SubmissionAndNotificationTests(TestCase):
    def setUp(self):
        PlanPrice.objects.update_or_create(plan="pro", defaults={"monthly_price": 499})
        self.owner = User.objects.create_user(username="sub-owner", password="x", email="o@example.test")
        self.admin = User.objects.create_user(username="sub-admin", password="x")
        AdminRole.objects.create(user=self.admin, role=AdminRole.Role.SUPER_ADMIN)
        self.category = Category.objects.create(name="Bakery", slug="bakery")
        self.business = Business.objects.create(name="Bopal Buns", slug="bopal-buns", kind="product", source="owner", hidden=True)
        BusinessMember.objects.create(user=self.owner, business=self.business, role="owner")
        self.client = APIClient()
        self.client.force_authenticate(self.owner)
        self.url = f"/api/owner/businesses/{self.business.id}/request-approval/"

    def complete(self):
        self.business.category = self.category
        self.business.phone = "9876543210"
        self.business.save()
        BusinessPhoto.objects.create(business=self.business, path="business-photos/x.jpg", sort=1)

    def test_incomplete_listing_is_not_submitted(self):
        response = self.client.post(self.url)
        self.assertEqual(response.status_code, 400)
        self.assertEqual(set(response.json()["missing"]), {"category", "phone", "photo"})
        self.business.refresh_from_db()
        self.assertIsNone(self.business.approval_requested_at)
        self.assertFalse(Notification.objects.exists())

    def test_submission_returns_reference_and_notifies_admin_once(self):
        self.complete()
        first = self.client.post(self.url)
        self.assertEqual(first.status_code, 200, first.content)
        body = first.json()
        self.assertTrue(body["reference"].startswith("APP-"))
        self.assertEqual(body["status"], "awaiting_approval")
        second = self.client.post(self.url)
        self.assertEqual(second.json()["reference"], body["reference"])
        self.assertEqual(Notification.objects.filter(user=self.admin, kind="application_submitted").count(), 1)
        self.assertEqual(Notification.objects.filter(user=self.owner, kind="application_received").count(), 1)

    def test_listing_created_through_the_api_still_notifies_on_submit(self):
        category = Category.objects.create(name="Tailor", slug="tailor")
        created = self.client.post("/api/businesses/", {"name": "Stitch", "slug": "stitch", "kind": "service", "phone": "9876543210", "category_id": str(category.id)}, format="json").json()
        BusinessPhoto.objects.create(business_id=created["id"], path="business-photos/s.jpg", sort=1)
        url = f"/api/owner/businesses/{created['id']}/request-approval/"
        self.assertEqual(self.client.post(url).status_code, 200)
        self.client.post(url)
        self.assertEqual(Notification.objects.filter(user=self.admin, kind="application_submitted").count(), 1)

    def test_admin_decision_notifies_owner(self):
        self.complete()
        self.client.post(self.url)
        staff = APIClient()
        staff.force_authenticate(self.admin)
        staff.post(f"/api/admin/businesses/{self.business.id}/verify/", {"decision": "reject", "note": "Add a shop photo."}, format="json")
        note = Notification.objects.get(user=self.owner, kind="application_changes")
        self.assertIn("Add a shop photo.", note.body)

    def test_invoice_notifies_owner_once_and_payment_too(self):
        invoice, made = create_invoice(self.business, "pro", date(2026, 12, 1))
        self.assertTrue(made)
        create_invoice(self.business, "pro", date(2026, 12, 1))  # idempotent: no second invoice, no second note
        notes = Notification.objects.filter(user=self.owner, kind="invoice_created")
        self.assertEqual(notes.count(), 1)
        self.assertIn("Payment due", notes.get().title)  # an unpaid bill is never announced as an invoice
        self.assertIn("588.82", notes.get().title)
        record_payment(invoice.id, "cash", "", self.admin, amount_paise=invoice.total_paise)
        self.assertEqual(Notification.objects.filter(user=self.owner, kind="invoice_paid").count(), 1)

    def test_inbox_lists_and_marks_read(self):
        create_invoice(self.business, "pro", date(2026, 12, 1))
        inbox = self.client.get("/api/me/notifications/").json()
        self.assertEqual(inbox["unread"], 1)
        self.assertTrue(inbox["results"][0]["link"].startswith("/sobo/business-owner/invoices?invoice="))
        # Someone else cannot mark it read.
        staff = APIClient()
        staff.force_authenticate(self.admin)
        self.assertEqual(staff.post("/api/me/notifications/read/", {"ids": [inbox["results"][0]["id"]]}, format="json").json()["marked"], 0)
        done = self.client.post("/api/me/notifications/read/", {"ids": [inbox["results"][0]["id"]]}, format="json").json()
        self.assertEqual((done["marked"], done["unread"]), (1, 0))
        # Read notifications leave the bell.
        self.assertEqual(self.client.get("/api/me/notifications/").json()["results"], [])
        self.assertIn(APIClient().get("/api/me/notifications/").status_code, (401, 403))


@override_settings(**MEDIA)
class MediaEndpointTests(TestCase):
    def test_serves_public_images_but_never_invoices(self):
        name = default_storage.save("business-photos/t/abc.png", ContentFile(b"\x89PNG\r\n\x1a\nfake"))
        default_storage.save("invoices/MS-2026-00001.pdf", ContentFile(b"%PDF-1.4"))
        response = self.client.get(f"/api/media/{name}")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Content-Type"], "image/png")
        self.assertIn("max-age", response["Cache-Control"])
        self.assertEqual(self.client.get("/api/media/invoices/MS-2026-00001.pdf").status_code, 404)
        self.assertEqual(self.client.get("/api/media/business-photos/../invoices/MS-2026-00001.pdf").status_code, 404)
        self.assertEqual(self.client.get("/api/media/business-photos/t/missing.png").status_code, 404)

    def test_private_bucket_storage_points_urls_at_the_endpoint(self):
        from mysobo.storage import PrivateBucketStorage
        storage = PrivateBucketStorage(bucket_name="b", access_key="a", secret_key="s", endpoint_url="https://x.example")
        self.assertEqual(storage.url("business-logos/my logo.png"), "/api/media/business-logos/my%20logo.png")
