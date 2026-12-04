"""Plan limits for detailed listings and descriptions, documents and the Verified tick,
enquiries, admin invitations and the bell's "mark all read"."""
import io
import tempfile
import time
from unittest import mock

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from PIL import Image
from rest_framework.test import APIClient

from accounts.models import AdminInvite, AdminRole, Notification, SocialIdentity, User
from billing.models import PlanPrice

from .models import Business, BusinessDocument, BusinessMember, BusinessProduct, Category, Enquiry, Event

MEDIA = dict(MEDIA_ROOT=tempfile.mkdtemp(prefix="mysobo-upgrade-"))
PDF = b"%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF"


def png():
    out = io.BytesIO()
    Image.new("RGB", (40, 30), "white").save(out, "PNG")
    return SimpleUploadedFile("item.png", out.getvalue(), content_type="image/png")


class Base(TestCase):
    def setUp(self):
        PlanPrice.objects.update_or_create(plan="free", defaults=dict(monthly_price=0, max_catalog_items=3, max_item_photos=1, description_words=200, max_documents=3))
        PlanPrice.objects.update_or_create(plan="pro", defaults=dict(monthly_price=499, max_catalog_items=10, max_item_photos=3, description_words=1000, max_documents=10))
        PlanPrice.objects.update_or_create(plan="premium", defaults=dict(monthly_price=999, max_catalog_items=50, max_item_photos=6, description_words=0, max_documents=25))
        self.owner = User.objects.create_user(username="up-owner", password="x", email="owner@example.test")
        self.resident = User.objects.create_user(username="up-res", password="x")
        self.admin = User.objects.create_user(username="up-admin", password="x", email="admin@example.test")
        AdminRole.objects.create(user=self.admin, role=AdminRole.Role.SUPER_ADMIN)
        self.category = Category.objects.create(name="Computer Hardware", slug="computer-hardware")
        self.food = Category.objects.create(name="Bakery and Food", slug="bakery-food")
        self.business = Business.objects.create(name="Bopal Computers", slug="bopal-computers", kind="both", category=self.category,
                                                source="owner", verification_level=2)
        BusinessMember.objects.create(user=self.owner, business=self.business, role="owner")
        self.client = APIClient()
        self.client.force_authenticate(self.owner)
        self.admin_client = APIClient()
        self.admin_client.force_authenticate(self.admin)

    def set_plan(self, plan):
        Business.objects.filter(pk=self.business.pk).update(plan=plan)
        self.business.refresh_from_db()


@override_settings(**MEDIA)
class CatalogLimitTests(Base):
    def add(self, name):
        return self.client.post("/api/products/", {"business_id": str(self.business.id), "category_id": str(self.category.id),
                                                   "name": name, "specs": [{"label": "RAM", "value": "16 GB"}]}, format="json")

    def test_free_plan_stops_at_three_and_upgrade_allows_more(self):
        for name in ("CPU", "Mouse", "Keyboard"):
            self.assertEqual(self.add(name).status_code, 201)
        refused = self.add("Monitor")
        self.assertEqual(refused.status_code, 403)
        self.assertEqual(refused.json()["code"], "catalog_limit")
        usage = self.client.get(f"/api/owner/usage/?business_id={self.business.id}").json()
        self.assertEqual((usage["used"]["max_catalog_items"], usage["limits"]["max_catalog_items"]), (3, 3))
        self.set_plan("pro")
        self.assertEqual(self.add("Monitor").status_code, 201)
        # Admins can always add.
        response = self.admin_client.post("/api/products/", {"business_id": str(self.business.id), "category_id": str(self.category.id),
                                                             "name": "Printer"}, format="json")
        self.set_plan("free")
        self.assertEqual(response.status_code, 201)

    def test_specs_are_saved_and_checked(self):
        created = self.add("CPU").json()
        self.assertEqual(created["specs"], [{"label": "RAM", "value": "16 GB"}])
        bad = self.client.patch(f"/api/owner/catalog/product/{created['id']}/", {"specs": [{"label": "RAM", "value": ""}]}, format="json")
        self.assertEqual(bad.status_code, 400)

    def test_item_photos_follow_the_plan(self):
        item = self.add("CPU").json()
        url = f"/api/owner/catalog/product/{item['id']}/photos/"
        first = self.client.post(url, {"file": png()}, format="multipart")
        self.assertEqual(first.status_code, 201, first.content)
        self.assertEqual(len(first.json()["photos"]), 1)
        second = self.client.post(url, {"file": png()}, format="multipart")
        self.assertEqual(second.json()["code"], "item_photo_limit")
        photo_id = first.json()["photos"][0]["id"]
        self.assertEqual(self.client.delete(f"{url}{photo_id}/").status_code, 204)
        stranger = APIClient()
        stranger.force_authenticate(self.resident)
        self.assertEqual(stranger.post(url, {"file": png()}, format="multipart").status_code, 404)


class DescriptionWordTests(Base):
    def save(self, words):
        return self.client.patch(f"/api/businesses/{self.business.id}/", {"description": " ".join(["word"] * words)}, format="json")

    def test_limit_per_plan_and_downgrade_needs_shortening(self):
        self.assertEqual(self.save(200).status_code, 200)
        self.assertEqual(self.save(201).status_code, 400)
        self.set_plan("pro")
        self.assertEqual(self.save(900).status_code, 200)
        self.set_plan("premium")
        self.assertEqual(self.save(5000).status_code, 200)
        self.set_plan("free")
        self.business.refresh_from_db()
        self.assertEqual(len(self.business.description.split()), 5000)  # kept after the downgrade
        other = self.client.patch(f"/api/businesses/{self.business.id}/", {"phone": "9876543210"}, format="json")
        self.assertEqual(other.status_code, 400)  # must shorten before the next save
        self.assertEqual(self.save(150).status_code, 200)


@override_settings(**MEDIA)
class DocumentAndBadgeTests(Base):
    def upload(self, kind="gst", data=PDF, name="gst.pdf"):
        return self.client.post("/api/owner/documents/", {"business_id": str(self.business.id), "kind": kind,
                                                          "file": SimpleUploadedFile(name, data)}, format="multipart")

    def test_free_listing_can_upload_but_never_gets_the_tick(self):
        self.assertEqual(self.upload().status_code, 201)
        state = self.client.get(f"/api/owner/documents/?business_id={self.business.id}").json()
        self.assertEqual(state["blocked"], "free_plan")
        self.assertEqual(self.client.post("/api/owner/badge/", {"business_id": str(self.business.id)}, format="json").status_code, 409)
        document = BusinessDocument.objects.get()
        self.admin_client.post(f"/api/admin/documents/{document.id}/", {"decision": "accept"}, format="json")
        refused = self.admin_client.post(f"/api/admin/badges/{self.business.id}/", {"decision": "grant"}, format="json")
        self.assertEqual(refused.json()["code"], "free_plan")
        self.assertFalse(APIClient().get(f"/api/businesses/{self.business.slug}/").json().get("verified"))

    def test_paid_plan_needs_an_accepted_document_and_admin(self):
        self.set_plan("pro")
        self.assertEqual(self.client.post("/api/owner/badge/", {"business_id": str(self.business.id)}, format="json").json()["code"],
                         "no_documents")
        self.assertEqual(self.upload(data=b"not a pdf").status_code, 400)
        self.assertEqual(self.upload().status_code, 201)
        asked = self.client.post("/api/owner/badge/", {"business_id": str(self.business.id)}, format="json")
        self.assertEqual(asked.status_code, 200, asked.content)
        self.assertTrue(Notification.objects.filter(user=self.admin, kind="badge_requested").exists())
        # Paying and asking is not enough: no tick until an admin accepts a document and grants it.
        self.assertFalse(APIClient().get(f"/api/businesses/{self.business.slug}/").json()["verified"])
        no_doc = self.admin_client.post(f"/api/admin/badges/{self.business.id}/", {"decision": "grant"}, format="json")
        self.assertEqual(no_doc.json()["code"], "no_accepted_document")
        document = BusinessDocument.objects.get()
        self.admin_client.post(f"/api/admin/documents/{document.id}/", {"decision": "accept"}, format="json")
        granted = self.admin_client.post(f"/api/admin/badges/{self.business.id}/", {"decision": "grant"}, format="json")
        self.assertEqual(granted.status_code, 200)
        self.assertTrue(APIClient().get(f"/api/businesses/{self.business.slug}/").json()["verified"])
        self.assertTrue(Notification.objects.filter(user=self.owner, kind="badge_granted").exists())
        # The only accepted proof cannot be removed while the tick is shown.
        self.assertEqual(self.client.delete(f"/api/owner/documents/{document.id}/").status_code, 409)
        # Back on Free (plan ended): the tick disappears by itself.
        self.set_plan("free")
        self.assertFalse(APIClient().get(f"/api/businesses/{self.business.slug}/").json()["verified"])

    def test_documents_are_private(self):
        self.upload()
        document = BusinessDocument.objects.get()
        stranger = APIClient()
        stranger.force_authenticate(self.resident)
        self.assertEqual(stranger.get(f"/api/documents/{document.id}/file/").status_code, 404)
        self.assertEqual(self.client.get(f"/api/documents/{document.id}/file/").status_code, 200)
        self.assertEqual(self.admin_client.get(f"/api/documents/{document.id}/file/").status_code, 200)

    def test_recommendations_follow_the_industry(self):
        Business.objects.filter(pk=self.business.pk).update(category=self.food)
        kinds = [row["kind"] for row in self.client.get(f"/api/owner/documents/?business_id={self.business.id}").json()["recommended"]]
        self.assertEqual(kinds[0], "fssai")
        self.assertIn("gst", kinds)


class EnquiryTests(Base):
    def test_resident_enquiry_reaches_owner_and_can_be_tracked(self):
        product = BusinessProduct.objects.create(business=self.business, category=self.category, name="CPU")
        resident = APIClient()
        resident.force_authenticate(self.resident)
        url = f"/api/businesses/{self.business.id}/enquiries/"
        self.assertEqual(resident.post(url, {"name": "Asha", "phone": "123", "message": "Price?"}, format="json").status_code, 400)
        sent = resident.post(url, {"name": "Asha", "phone": "+91 98765 43210", "message": "Is the CPU in stock?",
                                   "product_id": str(product.id)}, format="json")
        self.assertEqual(sent.status_code, 201, sent.content)
        self.assertEqual(resident.post(url, {"name": "Asha", "phone": "9876543210", "message": "Again please"}, format="json").status_code, 429)
        self.assertTrue(Notification.objects.filter(user=self.owner, kind="enquiry_new").exists())
        self.assertIn(APIClient().post(url, {}, format="json").status_code, (401, 403))  # signed-in residents only
        listing = self.client.get("/api/owner/enquiries/").json()
        self.assertEqual(listing["counts"]["new"], 1)
        row = listing["results"][0]
        self.assertEqual((row["phone"], row["item"]["name"]), ("9876543210", "CPU"))
        changed = self.client.patch(f"/api/owner/enquiries/{row['id']}/", {"status": "follow_up", "follow_up_on": "2026-12-10",
                                                                        "owner_note": "Call after 5"}, format="json")
        self.assertEqual(changed.json()["status"], "follow_up")
        insights = self.client.get("/api/owner/insights/").json()
        self.assertEqual((insights["enquiry"], insights["popular"][0]["name"]), (1, "CPU"))
        stranger = APIClient()
        stranger.force_authenticate(self.resident)
        self.assertEqual(stranger.patch(f"/api/owner/enquiries/{row['id']}/", {"status": "won"}, format="json").status_code, 404)

    def test_website_and_directions_taps_are_counted(self):
        for kind in ("website", "directions", "share"):
            self.assertEqual(APIClient().post(f"/api/businesses/{self.business.slug}/events/", {"type": kind}, format="json").status_code, 201)
        self.assertEqual(Event.objects.filter(business=self.business).count(), 3)


class AdminInviteTests(Base):
    claims = {
        "aud": "test-client.apps.googleusercontent.com", "iss": "https://accounts.google.com",
        "exp": str(int(time.time()) + 600), "email": "New.Admin@Gmail.com", "email_verified": "true",
        "sub": "99887766", "name": "New Admin",
    }

    def test_invited_email_becomes_admin_on_google_sign_in(self):
        invited = self.admin_client.post("/api/admin/invites/", {"email": "new.admin@gmail.com"}, format="json")
        self.assertEqual(invited.status_code, 201, invited.content)
        self.assertEqual(self.admin_client.post("/api/admin/invites/", {"email": "NEW.admin@gmail.com"}, format="json").status_code, 409)
        self.assertEqual(self.client.post("/api/admin/invites/", {"email": "x@example.test"}, format="json").status_code, 403)
        with override_settings(GOOGLE_CLIENT_ID="test-client.apps.googleusercontent.com"), \
                mock.patch("accounts.google.fetch_token_info", return_value=self.claims):
            response = APIClient().post("/api/auth/google/", {"credential": "x" * 40, "intent": "signup"}, format="json")
        self.assertEqual(response.status_code, 200, response.content)
        user = User.objects.get(email="new.admin@gmail.com")
        self.assertTrue(user.admin_roles.filter(role=AdminRole.Role.SUPER_ADMIN).exists())
        self.assertIsNotNone(AdminInvite.objects.get().accepted_at)

    def test_existing_google_account_is_made_admin_at_once_and_invites_can_be_revoked(self):
        person = User.objects.create_user(username="later", email="later@gmail.com")
        SocialIdentity.objects.create(user=person, provider="google", subject="1", email="later@gmail.com", email_verified=True)
        self.admin_client.post("/api/admin/invites/", {"email": "later@gmail.com"}, format="json")
        self.assertTrue(person.admin_roles.filter(role=AdminRole.Role.SUPER_ADMIN).exists())
        pending = self.admin_client.post("/api/admin/invites/", {"email": "someone@gmail.com"}, format="json").json()
        self.assertEqual(self.admin_client.delete(f"/api/admin/invites/{pending['id']}/").status_code, 204)
        self.assertFalse(AdminInvite.objects.filter(email="someone@gmail.com").exists())


class MarkAllReadTests(Base):
    def test_mark_all_returns_zero_unread(self):
        for number in range(3):
            Notification.objects.create(user=self.owner, kind="x", key=f"k{number}", title="t")
        response = self.client.post("/api/me/notifications/read/", {"all": True}, format="json")
        self.assertEqual(response.json(), {"marked": 3, "unread": 0})
        self.assertEqual(self.client.get("/api/me/notifications/").json()["unread"], 0)


@override_settings(**MEDIA)
class ApprovalWithDocumentsTests(Base):
    """Item 9: documents sent with a listing for approval, and the tick given with the approval."""

    def draft(self, plan):
        Business.objects.filter(pk=self.business.pk).update(
            plan=plan, hidden=True, verification_level=0, phone="9800000000", logo="logos/x.png")
        self.business.refresh_from_db()
        response = self.client.post("/api/owner/documents/", {"business_id": str(self.business.id), "kind": "gst",
                                                               "file": SimpleUploadedFile("gst.pdf", PDF, content_type="application/pdf")},
                                    format="multipart")
        self.assertEqual(response.status_code, 201)


    def submit_and_approve(self, accept=True):
        document_id = BusinessDocument.objects.get(business=self.business).id
        self.assertEqual(self.client.post(f"/api/owner/businesses/{self.business.id}/request-approval/").status_code, 200)
        listed = self.admin_client.get(f"/api/admin/businesses/{self.business.id}/documents/").json()
        self.assertEqual([row["kind"] for row in listed["documents"]], ["gst"])
        if accept:
            self.admin_client.post(f"/api/admin/documents/{document_id}/", {"decision": "accept"}, format="json")
        response = self.admin_client.post(f"/api/admin/businesses/{self.business.id}/verify/", {"decision": "verify"}, format="json")
        self.assertEqual(response.status_code, 200)
        self.business.refresh_from_db()
        return response.json()

    def test_pro_listing_with_accepted_document_is_verified_on_approval(self):
        self.draft("pro")
        self.client.post(f"/api/owner/businesses/{self.business.id}/request-approval/")
        self.business.refresh_from_db()
        self.assertIsNotNone(self.business.badge_requested_at)  # the tick request goes with the listing
        result = self.submit_and_approve()
        self.assertTrue(result["verified"])
        self.assertTrue(self.business.verified_badge)
        self.assertIsNone(self.business.badge_requested_at)

    def test_document_not_accepted_means_no_tick(self):
        self.draft("pro")
        result = self.submit_and_approve(accept=False)
        self.assertFalse(result["verified"])
        self.assertEqual(self.business.verification_level, 2)  # still approved and live

    def test_free_listing_never_gets_the_tick(self):
        self.draft("free")
        result = self.submit_and_approve()
        self.assertFalse(result["verified"])
        self.assertFalse(self.business.verified_badge)
        self.assertIsNone(self.business.badge_requested_at)

    def test_only_admins_list_listing_documents(self):
        self.draft("pro")
        self.assertIn(self.client.get(f"/api/admin/businesses/{self.business.id}/documents/").status_code, (401, 403))


class CatalogSubcategoryTests(Base):
    def test_items_take_a_subcategory_of_their_own_category(self):
        from .models import Subcategory
        cpu = Subcategory.objects.create(category=self.category, name="Processors", slug="processors")
        other = Subcategory.objects.create(category=self.food, name="Cakes", slug="cakes")
        created = self.client.post("/api/products/", {"business_id": str(self.business.id), "category_id": str(self.category.id),
                                                      "subcategory_id": str(cpu.id), "name": "CPU"}, format="json")
        self.assertEqual(created.status_code, 201)
        item = created.json()["id"]
        rows = self.client.get(f"/api/owner/catalog/?business_id={self.business.id}").json()
        self.assertEqual(rows[0]["subcategory"], "Processors")
        wrong = self.client.patch(f"/api/owner/catalog/product/{item}/", {"subcategory_id": str(other.id)}, format="json")
        self.assertEqual(wrong.status_code, 400)
        cleared = self.client.patch(f"/api/owner/catalog/product/{item}/", {"subcategory_id": None}, format="json")
        self.assertEqual(cleared.status_code, 200)
        self.assertIsNone(BusinessProduct.objects.get(pk=item).subcategory_id)
