"""Monthly billing: invoices with 18% GST on top, manual (UPI or cash) payments.

Rules (confirmed by the owner of MySobo):
- Paid features unlock only after a payment is confirmed: an admin records a
  UPI/cash payment, or the server verifies a Razorpay payment (signature and
  Razorpay's own payment record: order, amount, currency, captured).
- An unpaid invoice is never marked paid by the system.
- run_billing() is safe to run any number of times a day.
"""
import calendar
import uuid
from datetime import date, datetime, time, timedelta

from django.db import transaction
from django.utils import timezone

from directory.models import AuditLog, Business

from .models import GST_PERCENT, AppSetting, Invoice, Payment, PlanPrice, Subscription, SubscriptionRequest

PAID_PLANS = ("pro", "premium")
PAYMENT_METHODS = ("upi", "cash")  # recorded by an admin; "razorpay" is verified by the server
RENEW_DAYS_BEFORE = 7


class BillingError(Exception):
    def __init__(self, message, code="invalid"):
        super().__init__(message)
        self.code = code


def add_month(day):
    """Same day next month, clamped to the month's length (31 Jan -> 28/29 Feb)."""
    year, month = (day.year + 1, 1) if day.month == 12 else (day.year, day.month + 1)
    return date(year, month, min(day.day, calendar.monthrange(year, month)[1]))


def grace_days():
    row = AppSetting.objects.filter(key="grace_period_days").first()
    value = row.value if row else 7
    return value if isinstance(value, int) and value >= 0 else 7


def gst_for(base_paise):
    return (base_paise * GST_PERCENT + 50) // 100


def _next_sequence():
    """Gap-free invoice sequence, locked so two invoices never share a number."""
    counter, _ = AppSetting.objects.select_for_update().get_or_create(key="invoice_sequence", defaults={"value": 0})
    value = (counter.value if isinstance(counter.value, int) else 0) + 1
    counter.value = value
    counter.save(update_fields=["value"])
    return value


def invoice_number(seq, issued_on):
    return f"MS-{issued_on.year}-{seq:05d}"


def request_number(today):
    """Reference for an unpaid bill. Not a tax invoice number, so unpaid bills never use up the gap-free sequence."""
    return f"REQ-{today:%Y%m%d}-{uuid.uuid4().hex[:6].upper()}"


@transaction.atomic
def create_invoice(business, plan, period_start, actor=None, notify_owner=True):
    """Idempotent: returns the existing open/paid invoice for this business, plan and period if there is one.

    The row is a payment request (REQ- number, no PDF) until it is paid. notify_owner=False
    when the caller sends its own message (an approved plan request says "proceed to payment")."""
    if plan not in PAID_PLANS:
        raise BillingError("Only Pro and Premium are billed.")
    existing = Invoice.objects.filter(business=business, plan=plan, period_start=period_start).exclude(
        status=Invoice.Status.CANCELLED
    ).first()
    if existing:
        return existing, False
    price = PlanPrice.objects.filter(plan=plan, active=True).first()
    if price is None:
        raise BillingError("That plan is not currently available.", "unavailable")
    base = price.monthly_price * 100
    gst = gst_for(base)
    today = timezone.localdate()
    invoice = Invoice.objects.create(
        seq=None,
        number=request_number(today),
        business=business,
        plan=plan,
        period_start=period_start,
        period_end=add_month(period_start) - timedelta(days=1),
        issued_on=today,
        due_on=max(today, period_start) + timedelta(days=grace_days()),
        amount_paise=base,
        gst_percent=GST_PERCENT,
        gst_paise=gst,
        total_paise=base + gst,
        business_name=business.name,
        business_address=business.address or "",
        business_phone=business.phone or "",
        business_email=business.email or "",
        business_gst=getattr(business, "gst_number", "") or "",
    )
    AuditLog.objects.create(
        actor=actor, action="invoice_created", target_type="Invoice", target_id=str(invoice.id),
        after={"number": invoice.number, "business": business.name, "plan": plan, "total_paise": invoice.total_paise},
    )
    # No PDF is stored for a payment request: the tax invoice PDF is made when the payment is verified.
    if notify_owner:
        _notify_invoice(invoice)
    return invoice, True


def notify_plan_approved(invoice, request_id):
    """The owner's plan request is approved: one message with the amount and a way to pay."""
    from accounts.notify import OWNER_INVOICES, business_owners, notify, rupees
    from . import razorpay

    plan = invoice.get_plan_display()
    how = ("Proceed to payment to switch it on. Your invoice is issued as soon as the payment is confirmed."
           if razorpay.enabled() else
           "Pay the SOBO team by UPI or cash; the plan starts and your invoice is issued once they confirm it.")
    notify(
        business_owners(invoice.business), "plan_approved", f"plan-approved:{request_id}",
        f"Approved: {plan} for {invoice.business_name}",
        f"Amount to pay: {rupees(invoice.total_paise)} (incl. GST), for {invoice.period_start:%d %b} to {invoice.period_end:%d %b %Y}. {how}",
        f"{OWNER_INVOICES}?invoice={invoice.id}",
    )


def _notify_invoice(invoice):
    from accounts.notify import OWNER_INVOICES, business_owners, notify, rupees

    notify(
        business_owners(invoice.business), "invoice_created", f"invoice:{invoice.id}",
        f"Payment due for {invoice.get_plan_display()}: {rupees(invoice.total_paise)}",
        f"{invoice.business_name} · {invoice.get_plan_display()} plan, {invoice.period_start:%d %b} to {invoice.period_end:%d %b %Y}. "
        f"Pay by {invoice.due_on:%d %b %Y}. Your tax invoice is issued when the payment is received.",
        f"{OWNER_INVOICES}?invoice={invoice.id}",
    )


def store_pdf(invoice):
    """Keep a copy of the PDF in media storage. Best effort: the PDF can always be rebuilt from the invoice row."""
    from django.core.files.base import ContentFile
    from django.core.files.storage import default_storage

    from .pdf import invoice_pdf

    try:
        path = default_storage.save(f"invoices/{invoice.number}.pdf", ContentFile(invoice_pdf(invoice)))
    except Exception:  # storage not configured or unreachable
        return None
    Invoice.objects.filter(pk=invoice.pk).update(pdf_path=path)
    invoice.pdf_path = path
    return path


def _end_of_day(day):
    return timezone.make_aware(datetime.combine(day, time(23, 59, 59)))


@transaction.atomic
def record_payment(invoice_id, method, reference, admin, amount_paise=None):
    """An admin confirms a UPI or cash payment: the invoice is paid and the plan becomes active.

    The admin must enter the amount actually received; it has to match the bill exactly, so a
    mis-click on the wrong row (or an unpaid customer) cannot be marked paid by accident.
    """
    invoice = Invoice.objects.select_for_update().select_related("business").filter(id=invoice_id).first()
    if invoice is None:
        raise BillingError("Invoice not found.", "not_found")
    if invoice.status == Invoice.Status.PAID:
        raise BillingError("This invoice is already paid.", "already_paid")
    if invoice.status == Invoice.Status.CANCELLED:
        raise BillingError("This invoice was cancelled.", "cancelled")
    if method not in PAYMENT_METHODS:
        raise BillingError("Choose UPI or cash.")
    try:
        received = int(amount_paise)
    except (TypeError, ValueError):
        raise BillingError("Enter the amount you received.", "amount_required") from None
    if received != invoice.total_paise:
        raise BillingError("The amount received does not match this bill. Check the payment before marking it paid.", "amount_mismatch")
    reference = (reference or "").strip()[:200]
    if method == "upi" and not reference:
        raise BillingError("Enter the UPI transaction reference.")
    gateway_ref = f"{method}-{reference}" if reference else f"cash-{uuid.uuid4()}"
    if Payment.objects.filter(gateway_ref=gateway_ref).exists():
        raise BillingError("This payment reference was already recorded.", "conflict")
    return settle_invoice(invoice, method, gateway_ref, admin)


def settle_invoice(invoice, method, gateway_ref, admin):
    """Mark a locked, unpaid invoice paid and switch the plan on. Callers verify the payment first."""
    business = Business.objects.select_for_update().get(pk=invoice.business_id)
    now = timezone.now()
    expires = _end_of_day(invoice.period_end)
    subscription = Subscription.objects.create(
        business=business, plan=invoice.plan, status=Subscription.Status.ACTIVE,
        starts_on=timezone.make_aware(datetime.combine(invoice.period_start, time.min)),
        expires_on=expires, created_by=admin,
    )
    payment = Payment.objects.create(
        subscription=subscription, amount_paise=invoice.amount_paise, gst_paise=invoice.gst_paise,
        method=method, gateway_ref=gateway_ref, status="paid", paid_on=now, recorded_by=admin,
    )
    invoice.status = Invoice.Status.PAID
    invoice.payment = payment
    invoice.paid_on = now
    fields = ["status", "payment", "paid_on"]
    if invoice.seq is None:
        # The payment is verified: only now does the bill become a numbered tax invoice.
        today = timezone.localdate()
        invoice.seq = _next_sequence()
        invoice.number = invoice_number(invoice.seq, today)
        invoice.issued_on = today
        fields += ["seq", "number", "issued_on"]
    invoice.save(update_fields=fields)
    business.plan = invoice.plan
    if not business.plan_expires_on or business.plan_expires_on < expires:
        business.plan_expires_on = expires
    business.save(update_fields=["plan", "plan_expires_on", "updated_at"])
    AuditLog.objects.create(
        actor=admin, action="payment_recorded", target_type="Invoice", target_id=str(invoice.id),
        after={"number": invoice.number, "business": business.name, "plan": invoice.plan,
               "total_paise": invoice.total_paise, "method": method},
    )
    store_pdf(invoice)
    # The upgrade request this payment answers is now settled.
    SubscriptionRequest.objects.filter(
        business=business, requested_plan=invoice.plan, status=SubscriptionRequest.Status.PENDING,
    ).update(status=SubscriptionRequest.Status.APPROVED, reviewed_by=admin)
    from accounts.notify import OWNER_INVOICES, business_owners, notify, rupees, super_admins
    notify(
        super_admins(), "plan_paid", f"plan-paid:{invoice.id}",
        f"Paid: {business.name} is now on {invoice.get_plan_display()}",
        f"{rupees(invoice.total_paise)} received ({method}). Tax invoice {invoice.number} issued.",
        "/sobo/admin/invoices",
    )
    notify(
        business_owners(business), "invoice_paid", f"invoice-paid:{invoice.id}",
        f"Invoice {invoice.number} is ready",
        f"{rupees(invoice.total_paise)} paid. {business.name} is on the {invoice.get_plan_display()} plan until "
        f"{invoice.period_end:%d %b %Y}. View or download your invoice.",
        f"{OWNER_INVOICES}?invoice={invoice.id}",
    )
    return invoice


def run_billing(today=None):
    """Daily job: renewal invoices, overdue marking, and ending unpaid plans after the grace period."""
    today = today or timezone.localdate()
    summary = {"created": 0, "overdue": 0, "expired": 0}

    # 1. Renewal invoices for paid plans that end within the next week.
    soon = _end_of_day(today + timedelta(days=RENEW_DAYS_BEFORE))
    renewing = Business.objects.filter(
        plan__in=PAID_PLANS, deleted_at__isnull=True, plan_expires_on__isnull=False, plan_expires_on__lte=soon,
    )
    for business in renewing:
        next_start = timezone.localdate(business.plan_expires_on) + timedelta(days=1)
        try:
            _, created = create_invoice(business, business.plan, next_start)
        except BillingError:
            continue
        summary["created"] += created

    # 2. Pending invoices past their due date.
    summary["overdue"] = Invoice.objects.filter(status=Invoice.Status.PENDING, due_on__lt=today).update(
        status=Invoice.Status.OVERDUE
    )

    # 3. Paid plans not renewed within the grace period go back to Free.
    cutoff = _end_of_day(today - timedelta(days=grace_days()))
    for business in Business.objects.filter(plan__in=PAID_PLANS, plan_expires_on__lt=cutoff):
        with transaction.atomic():
            Subscription.objects.filter(business=business, status=Subscription.Status.ACTIVE).update(
                status=Subscription.Status.EXPIRED
            )
            business.plan = Business.Plan.FREE
            business.save(update_fields=["plan", "updated_at"])
            AuditLog.objects.create(action="plan_expired", target_type="Business", target_id=str(business.id),
                                    after={"business": business.name})
            summary["expired"] += 1
    return summary
