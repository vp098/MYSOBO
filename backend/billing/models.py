import uuid

from django.conf import settings
from django.db import models

from directory.models import Business


class PlanPrice(models.Model):
    plan = models.CharField(max_length=10, primary_key=True)
    monthly_price = models.PositiveIntegerField()
    active = models.BooleanField(default=True)
    max_photos = models.PositiveIntegerField(default=3, db_default=3)
    max_active_offers = models.PositiveIntegerField(default=1, db_default=1)
    # Detailed product and service listings per business, and photos on each of them.
    max_catalog_items = models.PositiveIntegerField(default=3, db_default=3)
    max_item_photos = models.PositiveIntegerField(default=1, db_default=1)
    # Words allowed in the business description; 0 means no limit.
    description_words = models.PositiveIntegerField(default=200, db_default=200)
    # Supporting documents (GST, licences) an owner can keep on file for verification.
    max_documents = models.PositiveIntegerField(default=3, db_default=3)
    updated_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    updated_at = models.DateTimeField(auto_now=True)


class Subscription(models.Model):
    class Status(models.TextChoices):
        TRIAL = "trial", "Trial"
        ACTIVE = "active", "Active"
        GRACE = "grace", "Grace"
        EXPIRED = "expired", "Expired"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    business = models.ForeignKey(Business, on_delete=models.CASCADE, related_name="subscriptions")
    plan = models.CharField(max_length=10)
    status = models.CharField(max_length=10, choices=Status.choices)
    trial = models.BooleanField(default=False)
    starts_on = models.DateTimeField(null=True, blank=True)
    expires_on = models.DateTimeField(null=True, blank=True)
    grace_until = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)


class SubscriptionRequest(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    business = models.ForeignKey(Business, on_delete=models.CASCADE, related_name="plan_requests")
    requested_plan = models.CharField(max_length=10, choices=Business.Plan.choices)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PENDING)
    requested_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    reviewed_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=("business",),
                condition=models.Q(status="pending"),
                name="one_pending_plan_request_per_business",
            ),
        ]


class Payment(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    subscription = models.ForeignKey(Subscription, on_delete=models.PROTECT, related_name="payments")
    amount_paise = models.BigIntegerField()
    gst_paise = models.BigIntegerField(default=0)
    method = models.CharField(max_length=20)
    gateway_ref = models.CharField(max_length=200, unique=True, blank=True)
    status = models.CharField(max_length=20)
    paid_on = models.DateTimeField(null=True, blank=True)
    recorded_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)


class Invoice(models.Model):
    """A monthly bill for a paid plan.

    Until it is paid it is only a payment request: number "REQ-...", no tax
    invoice sequence, no stored PDF. settle_invoice() turns it into a tax
    invoice (gap-free "MS-YYYY-NNNNN" number) once a payment is verified.
    """

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        PAID = "paid", "Paid"
        OVERDUE = "overdue", "Overdue"
        CANCELLED = "cancelled", "Cancelled"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    seq = models.PositiveIntegerField(unique=True, null=True, blank=True)  # tax invoice sequence, set on payment
    number = models.CharField(max_length=40, unique=True)
    business = models.ForeignKey(Business, on_delete=models.PROTECT, related_name="invoices")
    plan = models.CharField(max_length=10, choices=Business.Plan.choices)
    period_start = models.DateField()
    period_end = models.DateField()
    issued_on = models.DateField()
    due_on = models.DateField()
    amount_paise = models.BigIntegerField()
    gst_percent = models.PositiveSmallIntegerField(default=18)
    gst_paise = models.BigIntegerField()
    total_paise = models.BigIntegerField()
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PENDING)
    # Business details as they were when the invoice was issued.
    business_name = models.CharField(max_length=200)
    business_address = models.TextField(blank=True)
    business_phone = models.CharField(max_length=15, blank=True)
    business_email = models.EmailField(blank=True)
    business_gst = models.CharField(max_length=15, blank=True)
    payment = models.OneToOneField(Payment, null=True, blank=True, on_delete=models.SET_NULL, related_name="invoice")
    paid_on = models.DateTimeField(null=True, blank=True)
    pdf_path = models.CharField(max_length=500, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                # One bill per plan per start date: an upgrade on the day another plan was paid gets its own bill.
                fields=("business", "plan", "period_start"),
                condition=~models.Q(status="cancelled"),
                name="one_open_invoice_per_business_plan_period",
            ),
        ]
        indexes = [models.Index(fields=["status", "due_on"], name="invoice_status_due_idx")]


class AppSetting(models.Model):
    key = models.CharField(max_length=100, primary_key=True)
    value = models.JSONField(default=dict)


GST_PERCENT = 18


def with_gst(rupees):
    """Price including 18% GST, rounded to paise: 499 -> 588.82."""
    return round(rupees * (100 + GST_PERCENT) / 100, 2)


class RazorpayOrder(models.Model):
    """One Razorpay checkout attempt for one invoice. The invoice is only marked
    paid after the server verifies the payment (signature + Razorpay API)."""

    class Status(models.TextChoices):
        CREATED = "created", "Created"
        PAID = "paid", "Paid"
        FAILED = "failed", "Failed"
        CANCELLED = "cancelled", "Cancelled"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    invoice = models.ForeignKey(Invoice, on_delete=models.PROTECT, related_name="razorpay_orders")
    business = models.ForeignKey(Business, on_delete=models.PROTECT, related_name="razorpay_orders")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="+")
    razorpay_order_id = models.CharField(max_length=40, unique=True)
    razorpay_payment_id = models.CharField(max_length=40, unique=True, null=True, blank=True)
    amount_paise = models.BigIntegerField()
    currency = models.CharField(max_length=3, default="INR")
    purpose = models.CharField(max_length=30, default="invoice")
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.CREATED)
    method = models.CharField(max_length=20, blank=True)
    error_code = models.CharField(max_length=60, blank=True)
    error_description = models.CharField(max_length=300, blank=True)
    refund_status = models.CharField(max_length=20, blank=True)
    refunded_paise = models.BigIntegerField(default=0)
    paid_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [models.Index(fields=["status", "created_at"], name="rzp_order_status_idx")]


class RazorpayWebhookEvent(models.Model):
    """Every signed webhook delivery, kept once by its event id so retries are no-ops."""

    event_id = models.CharField(max_length=60, primary_key=True)
    event = models.CharField(max_length=60)
    razorpay_order_id = models.CharField(max_length=40, blank=True)
    razorpay_payment_id = models.CharField(max_length=40, blank=True)
    outcome = models.CharField(max_length=60, blank=True)
    received_at = models.DateTimeField(auto_now_add=True)
