"""Razorpay: orders, checkout verification, webhooks. Razorpay's API is mocked; signatures are real HMACs."""
import hashlib
import hmac
import json
import tempfile
from datetime import date
from unittest import mock

from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from accounts.models import AdminRole, User
from directory.models import Business
from .models import Invoice, PlanPrice, RazorpayOrder, RazorpayWebhookEvent
from .models import PlanPrice, RazorpayOrder, RazorpayWebhookEvent
from .services import create_invoice, record_payment

KEY_SECRET = "test-key-secret"
HOOK_SECRET = "test-webhook-secret"
RZP = dict(RAZORPAY_KEY_ID="rzp_test_abc", RAZORPAY_KEY_SECRET=KEY_SECRET, RAZORPAY_WEBHOOK_SECRET=HOOK_SECRET,
           RAZORPAY_ENABLED=True, RAZORPAY_ALLOW_TEST_MODE=True, MEDIA_ROOT=tempfile.mkdtemp(prefix="mysobo-rzp-"))


def sign(secret, message):
    return hmac.new(secret.encode(), message, hashlib.sha256).hexdigest()


@override_settings(**RZP)
class RazorpayTests(TestCase):
    def setUp(self):
        PlanPrice.objects.update_or_create(plan="pro", defaults={"monthly_price": 499})
        self.owner = User.objects.create_user(username="rzp-owner", password="x", email="o@example.test")
        self.other = User.objects.create_user(username="rzp-other", password="x")
        self.admin = User.objects.create_user(username="rzp-admin", password="x")
        AdminRole.objects.create(user=self.admin, role=AdminRole.Role.SUPER_ADMIN)
        self.business = Business.objects.create(name="Bopal Bakery", slug="bopal-bakery-rzp", kind="product", source="owner")
        self.business.members.create(user=self.owner, role="owner")
        self.invoice, _ = create_invoice(self.business, "pro", date(2026, 12, 1))
        self.client = APIClient()
        self.client.force_authenticate(self.owner)
        self.stranger = APIClient()
        self.stranger.force_authenticate(self.other)
        self.staff = APIClient()
        self.staff.force_authenticate(self.admin)
        self.counter = 0
        # What Razorpay says about an existing order (checked before an order is reused).
        self.remote_order = {"status": "created"}
        self.remote_payments = []
        for name, fake in (("fetch_order", lambda order_id: {**self.remote_order, "id": order_id}),
                           ("order_payments", lambda order_id: self.remote_payments)):
            patcher = mock.patch(f"billing.razorpay.{name}", side_effect=fake)
            patcher.start()
            self.addCleanup(patcher.stop)

    def fake_order(self, amount, receipt, notes):
        self.counter += 1
        return {"id": f"order_T{self.counter}", "amount": amount, "currency": "INR", "status": "created"}

    def checkout(self, client=None):
        with mock.patch("billing.razorpay.create_order", side_effect=self.fake_order):
            return (client or self.client).post(f"/api/invoices/{self.invoice.id}/checkout/", format="json")

    def payment(self, order_id, **extra):
        data = {"id": "pay_T1", "order_id": order_id, "amount": 58882, "currency": "INR", "status": "captured", "method": "upi"}
        data.update(extra)
        return data

    def verify(self, order_id, payment, signature=None, client=None):
        signature = signature or sign(KEY_SECRET, f"{order_id}|{payment['id']}".encode())
        with mock.patch("billing.razorpay.fetch_payment", return_value=payment), \
                mock.patch("billing.razorpay.capture_payment", return_value={**payment, "status": "captured"}):
            return (client or self.client).post("/api/payments/razorpay/verify/", {
                "razorpay_order_id": order_id, "razorpay_payment_id": payment["id"], "razorpay_signature": signature,
            }, format="json")

    def webhook(self, body, event_id="evt_1", secret=HOOK_SECRET):
        raw = json.dumps(body).encode()
        return APIClient().post("/api/payments/razorpay/webhook/", raw, content_type="application/json",
                                HTTP_X_RAZORPAY_SIGNATURE=sign(secret, raw), HTTP_X_RAZORPAY_EVENT_ID=event_id)

    def test_checkout_returns_public_key_only_and_reuses_the_order(self):
        first = self.checkout()
        self.assertEqual(first.status_code, 200, first.content)
        body = first.json()
        self.assertEqual((body["amount"], body["currency"], body["key_id"], body["mode"]), (58882, "INR", "rzp_test_abc", "test"))
        self.assertNotIn(KEY_SECRET, first.content.decode())
        again = self.checkout()
        self.assertEqual(again.json()["order_id"], body["order_id"])
        self.assertEqual(RazorpayOrder.objects.count(), 1)

    def test_order_paid_at_razorpay_is_settled_instead_of_reopened(self):
        # Paid at Razorpay, but our server never heard back (browser closed, no webhook yet).
        order_id = self.checkout().json()["order_id"]
        self.remote_order = {"status": "paid"}
        self.remote_payments = [self.payment(order_id)]
        with mock.patch("billing.razorpay.fetch_payment", return_value=self.payment(order_id)):
            again = self.checkout()
        self.assertEqual(again.status_code, 409, again.content)
        self.assertEqual(again.json()["code"], "already_paid")
        self.invoice.refresh_from_db()
        self.assertEqual(self.invoice.status, "paid")
        self.assertEqual(RazorpayOrder.objects.get(razorpay_order_id=order_id).status, "paid")

    def test_order_paid_without_matching_payment_gets_a_fresh_order(self):
        order_id = self.checkout().json()["order_id"]
        self.remote_order = {"status": "paid"}
        again = self.checkout()
        self.assertEqual(again.status_code, 200, again.content)
        self.assertNotEqual(again.json()["order_id"], order_id)
        self.assertEqual(RazorpayOrder.objects.get(razorpay_order_id=order_id).status, "failed")
        self.invoice.refresh_from_db()
        self.assertEqual(self.invoice.status, "pending")

    def test_already_paid_failure_from_checkout_settles_the_invoice(self):
        # Checkout reports "order is already paid" as a failed retry: the first attempt went through.
        order_id = self.checkout().json()["order_id"]
        self.remote_order = {"status": "paid"}
        self.remote_payments = [self.payment(order_id)]
        with mock.patch("billing.razorpay.fetch_payment", return_value=self.payment(order_id)):
            failed = self.client.post("/api/payments/razorpay/failed/", {
                "razorpay_order_id": order_id, "code": "BAD_REQUEST_ERROR",
                "description": "Your payment has been declined as the order is already paid.",
            }, format="json")
        self.assertEqual(failed.json()["status"], "paid")
        self.invoice.refresh_from_db()
        self.assertEqual(self.invoice.status, "paid")

    def test_only_members_can_open_checkout(self):
        self.assertEqual(self.checkout(self.stranger).status_code, 404)
        self.assertIn(APIClient().post(f"/api/invoices/{self.invoice.id}/checkout/").status_code, (401, 403))

    @override_settings(RAZORPAY_ENABLED=False)
    def test_checkout_unavailable_without_keys(self):
        self.assertEqual(self.checkout().status_code, 503)

    @override_settings(RAZORPAY_ALLOW_TEST_MODE=False)
    def test_live_site_never_opens_the_test_mode_checkout(self):
        # Test keys on the live site: no demo "succeed or fail?" checkout for real owners.
        self.assertEqual(self.checkout().status_code, 503)

    @override_settings(RAZORPAY_ALLOW_TEST_MODE=False, RAZORPAY_KEY_ID="rzp_live_abc")
    def test_live_keys_still_work_on_the_live_site(self):
        self.assertEqual(self.checkout().status_code, 200)

    def test_verified_payment_marks_invoice_paid_and_unlocks_plan(self):
        order_id = self.checkout().json()["order_id"]
        response = self.verify(order_id, self.payment(order_id))
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(response.json()["outcome"], "settled")
        self.invoice.refresh_from_db()
        self.business.refresh_from_db()
        self.assertEqual(self.invoice.status, "paid")
        self.assertEqual(self.invoice.payment.method, "razorpay")
        self.assertEqual(self.business.plan, "pro")
        # The same callback again is a no-op.
        self.assertEqual(self.verify(order_id, self.payment(order_id)).json()["outcome"], "already_settled")

    def test_authorized_payment_is_captured_then_settled(self):
        order_id = self.checkout().json()["order_id"]
        response = self.verify(order_id, self.payment(order_id, status="authorized"))
        self.assertEqual(response.json()["outcome"], "settled")

    def test_bad_signature_never_pays(self):
        order_id = self.checkout().json()["order_id"]
        response = self.verify(order_id, self.payment(order_id), signature="0" * 64)
        self.assertEqual(response.status_code, 400)
        self.invoice.refresh_from_db()
        self.assertEqual(self.invoice.status, "pending")

    def test_amount_or_order_mismatch_never_pays(self):
        order_id = self.checkout().json()["order_id"]
        self.assertEqual(self.verify(order_id, self.payment(order_id, amount=100)).status_code, 400)
        self.assertEqual(self.verify(order_id, self.payment("order_other")).status_code, 400)
        self.assertEqual(self.verify(order_id, self.payment(order_id, currency="USD")).status_code, 400)
        self.invoice.refresh_from_db()
        self.assertEqual(self.invoice.status, "pending")

    def test_failed_payment_is_not_captured(self):
        order_id = self.checkout().json()["order_id"]
        self.assertEqual(self.verify(order_id, self.payment(order_id, status="failed")).status_code, 409)
        failed = self.client.post("/api/payments/razorpay/failed/", {"razorpay_order_id": order_id, "code": "BAD_REQUEST_ERROR", "description": "Card declined"}, format="json")
        self.assertEqual(failed.json()["status"], "failed")
        self.invoice.refresh_from_db()
        self.assertEqual(self.invoice.status, "pending")

    def test_strangers_cannot_verify_someone_elses_order(self):
        order_id = self.checkout().json()["order_id"]
        self.assertEqual(self.verify(order_id, self.payment(order_id), client=self.stranger).status_code, 404)

    def test_webhook_settles_once_and_ignores_retries(self):
        order_id = self.checkout().json()["order_id"]
        body = {"event": "payment.captured", "payload": {"payment": {"entity": self.payment(order_id)}}}
        first = self.webhook(body)
        self.assertEqual(first.json()["outcome"], "settled", first.content)
        self.assertEqual(self.webhook(body).json()["outcome"], "duplicate")
        # A different event id for the same payment is still a no-op.
        self.assertEqual(self.webhook({**body, "event": "order.paid"}, event_id="evt_2").json()["outcome"], "already_settled")
        self.invoice.refresh_from_db()
        self.assertEqual(self.invoice.status, "paid")
        self.assertEqual(RazorpayWebhookEvent.objects.count(), 2)

    def test_unsigned_or_wrongly_signed_webhook_is_rejected(self):
        order_id = self.checkout().json()["order_id"]
        body = {"event": "payment.captured", "payload": {"payment": {"entity": self.payment(order_id)}}}
        self.assertEqual(self.webhook(body, secret="wrong").status_code, 400)
        raw = json.dumps(body).encode()
        self.assertEqual(APIClient().post("/api/payments/razorpay/webhook/", raw, content_type="application/json").status_code, 400)
        self.invoice.refresh_from_db()
        self.assertEqual(self.invoice.status, "pending")

    def test_webhook_amount_mismatch_is_rejected(self):
        order_id = self.checkout().json()["order_id"]
        body = {"event": "payment.captured", "payload": {"payment": {"entity": self.payment(order_id, amount=1)}}}
        self.assertEqual(self.webhook(body).json()["outcome"], "rejected:mismatch")
        self.invoice.refresh_from_db()
        self.assertEqual(self.invoice.status, "pending")

    def test_payment_after_manual_record_is_flagged_for_refund(self):
        order_id = self.checkout().json()["order_id"]
        record_payment(self.invoice.id, "cash", "", self.admin, amount_paise=self.invoice.total_paise)
        response = self.verify(order_id, self.payment(order_id))
        self.assertEqual(response.json()["outcome"], "duplicate_payment")
        self.assertIn("refund", RazorpayOrder.objects.get().error_description)

    def test_refund_webhook_updates_status(self):
        order_id = self.checkout().json()["order_id"]
        self.verify(order_id, self.payment(order_id))
        body = {"event": "refund.processed", "payload": {"refund": {"entity": {"id": "rfnd_1", "payment_id": "pay_T1", "amount": 58882}}}}
        self.assertEqual(self.webhook(body, event_id="evt_r").json()["outcome"], "refund_processed")
        order = RazorpayOrder.objects.get()
        self.assertEqual((order.refund_status, order.refunded_paise), ("processed", 58882))

    def test_payment_history_is_scoped(self):
        order_id = self.checkout().json()["order_id"]
        self.verify(order_id, self.payment(order_id))
        mine = self.client.get("/api/owner/payments/").json()
        self.assertEqual([row["status"] for row in mine], ["paid"])
        self.assertEqual(self.stranger.get("/api/owner/payments/").json(), [])
        self.assertEqual(self.client.get("/api/admin/online-payments/").status_code, 403)
        admin = self.staff.get("/api/admin/online-payments/?status=paid").json()
        self.assertEqual(admin["summary"]["paid_paise"], 58882)
        self.assertEqual(admin["mode"], "test")
        self.assertNotIn(KEY_SECRET, json.dumps(admin))

    def test_request_notifies_admin_then_verified_payment_activates_plan(self):
        """Free -> Pro: the request alerts admins at once, payment is verified, then the plan and tax invoice."""
        from accounts.models import Notification
        from .models import Invoice, SubscriptionRequest

        self.invoice.status = "cancelled"  # start without the bill setUp made
        self.invoice.save(update_fields=["status"])

        made = self.client.post("/api/owner/plans/", {"business_id": str(self.business.id), "plan": "pro"}, format="json")
        self.assertEqual(made.status_code, 201, made.content)
        self.assertTrue(Notification.objects.filter(user=self.admin, kind="plan_requested").exists())
        self.invoice = Invoice.objects.get(pk=made.json()["invoice_id"])
        self.assertIsNone(self.invoice.seq)  # a payment request, not a tax invoice
        self.business.refresh_from_db()
        self.assertEqual(self.business.plan, "free")

        # A failed try tells the owner and changes nothing.
        order_id = self.checkout().json()["order_id"]
        failed = self.client.post("/api/payments/razorpay/failed/", {"razorpay_order_id": order_id, "code": "BAD_REQUEST_ERROR", "description": "Card declined"}, format="json")
        self.assertEqual(failed.status_code, 200, failed.content)
        self.assertTrue(Notification.objects.filter(user=self.owner, kind="payment_failed").exists())
        self.business.refresh_from_db()
        self.assertEqual(self.business.plan, "free")

        # Retry, verified by the server.
        order_id = self.checkout().json()["order_id"]
        self.assertEqual(self.verify(order_id, self.payment(order_id)).json()["outcome"], "settled")
        self.invoice.refresh_from_db()
        self.business.refresh_from_db()
        self.assertEqual(self.business.plan, "pro")
        self.assertIsNotNone(self.invoice.seq)
        self.assertEqual(SubscriptionRequest.objects.get(pk=made.json()["id"]).status, "approved")
        self.assertTrue(Notification.objects.filter(user=self.admin, kind="plan_paid").exists())
        self.assertTrue(Notification.objects.filter(user=self.owner, kind="invoice_paid").exists())
        self.assertEqual(Invoice.objects.filter(business=self.business).exclude(status="cancelled").count(), 1)

        # The admin approving afterwards does not bill again.
        self.assertEqual(self.verify(order_id, self.payment(order_id)).json()["outcome"], "already_settled")

    def test_upgrade_on_the_day_a_plan_started_gets_its_own_bill(self):
        """Pro paid today, Premium requested today: a new Premium bill to pay; the paid Pro bill is never reopened."""
        PlanPrice.objects.update_or_create(plan="premium", defaults={"monthly_price": 1999})
        self.invoice.status = "cancelled"
        self.invoice.save(update_fields=["status"])
        made = self.client.post("/api/owner/plans/", {"business_id": str(self.business.id), "plan": "pro"}, format="json")
        self.invoice = Invoice.objects.get(pk=made.json()["invoice_id"])
        order_id = self.checkout().json()["order_id"]
        self.assertEqual(self.verify(order_id, self.payment(order_id)).json()["outcome"], "settled")

        pro_bill = self.invoice

        upgrade = self.client.post("/api/owner/plans/", {"business_id": str(self.business.id), "plan": "premium"}, format="json")
        self.assertEqual(upgrade.status_code, 201, upgrade.content)
        self.assertNotEqual(upgrade.json()["invoice_id"], str(pro_bill.id))
        self.invoice = Invoice.objects.get(pk=upgrade.json()["invoice_id"])
        self.assertEqual((self.invoice.plan, self.invoice.status), ("premium", "pending"))
        self.assertEqual(self.invoice.period_start, pro_bill.period_start)
        pro_bill.refresh_from_db()
        self.assertEqual(pro_bill.status, "paid")

        # The Premium bill can be paid, and only then does the plan change.
        self.business.refresh_from_db()
        self.assertEqual(self.business.plan, "pro")
        order_id = self.checkout().json()["order_id"]
        paid = self.verify(order_id, self.payment(order_id, id="pay_T2", amount=self.invoice.total_paise))
        self.assertEqual(paid.json()["outcome"], "settled", paid.content)
        self.business.refresh_from_db()
        self.assertEqual(self.business.plan, "premium")
        self.assertTrue(self.client.get("/api/owner/plans/").json()["online_payments"])
