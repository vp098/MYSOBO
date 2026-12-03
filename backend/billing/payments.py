"""Razorpay payments for invoices.

Flow: owner opens checkout -> start_checkout() creates a Razorpay order for the
invoice total -> the browser pays -> confirm_checkout() checks the signature,
then asks Razorpay for the payment and checks order, amount, currency and that
it is captured -> settle_invoice(). The signed webhook runs the same checks, so
a payment is settled even if the browser closes. Every step is idempotent.
"""
import hashlib
import logging

from django.db import IntegrityError, transaction
from django.utils import timezone

from directory.models import AuditLog

from . import razorpay
from .models import Invoice, RazorpayOrder, RazorpayWebhookEvent
from .services import BillingError, settle_invoice

logger = logging.getLogger("mysobo.payments")
OPEN = (Invoice.Status.PENDING, Invoice.Status.OVERDUE)


def start_checkout(invoice, user):
    if not razorpay.enabled():
        raise BillingError("Online payment is not set up yet. Pay by UPI or cash and the team will record it.", "unavailable")
    if invoice.status == Invoice.Status.PAID:
        raise BillingError("This invoice is already paid.", "already_paid")
    if invoice.status not in OPEN:
        raise BillingError("This invoice cannot be paid.", "cancelled")
    # Reuse the open order for this invoice and amount (no duplicate orders on double clicks),
    # but only while Razorpay still accepts payments on it. If Razorpay already took the money
    # (the browser closed before we heard back), record that payment instead of reopening the
    # order, which Razorpay would reject with "order is already paid".
    order = RazorpayOrder.objects.filter(
        invoice=invoice, status=RazorpayOrder.Status.CREATED, amount_paise=invoice.total_paise,
    ).order_by("-created_at").first()
    if order is not None and reconcile(order, user) != "open":
        invoice.refresh_from_db()
        if invoice.status == Invoice.Status.PAID:
            raise BillingError("This invoice is already paid.", "already_paid")
        order = None
    if order is None:
        remote = razorpay.create_order(invoice.total_paise, invoice.number, {
            "invoice_id": str(invoice.id), "invoice": invoice.number, "business": invoice.business_name[:200],
        })
        if remote.get("amount") != invoice.total_paise or remote.get("currency") != "INR" or not remote.get("id"):
            raise BillingError("Razorpay returned an unexpected order.", "gateway")
        order = RazorpayOrder.objects.create(
            invoice=invoice, business_id=invoice.business_id, created_by=user,
            razorpay_order_id=remote["id"], amount_paise=invoice.total_paise, currency="INR",
        )
        logger.info("razorpay order %s created for invoice %s", order.razorpay_order_id, invoice.number)
    return order


def reconcile(order, actor):
    """Ask Razorpay what happened to an order we still think is open.

    Returns "open" (still payable), "settled" (a captured payment was found and recorded)
    or "closed" (Razorpay will not take another payment on it).
    """
    remote = razorpay.fetch_order(order.razorpay_order_id)
    if remote.get("status") != "paid":
        return "open"
    for payment in razorpay.order_payments(order.razorpay_order_id):
        if payment.get("status") in ("captured", "authorized"):
            try:
                _settle(order.razorpay_order_id, _fetch_captured(order, payment["id"]), actor, "reconcile")
                return "settled"
            except BillingError:
                logger.warning("razorpay order %s is paid but payment %s did not check out", order.razorpay_order_id, payment.get("id"))
    RazorpayOrder.objects.filter(pk=order.pk, status=RazorpayOrder.Status.CREATED).update(
        status=RazorpayOrder.Status.FAILED, error_code="order_paid",
        error_description="Razorpay reports this order as paid but no matching payment was found.",
    )
    return "closed"


def _check_payment(order, payment):
    """Razorpay's own payment record must match our order exactly."""
    if payment.get("order_id") != order.razorpay_order_id:
        raise BillingError("This payment belongs to a different order.", "mismatch")
    if payment.get("amount") != order.amount_paise or payment.get("currency") != order.currency:
        raise BillingError("The paid amount does not match the invoice.", "mismatch")


@transaction.atomic
def _settle(order_id, payment, actor, source):
    order = RazorpayOrder.objects.select_for_update().filter(razorpay_order_id=order_id).first()
    if order is None:
        raise BillingError("Unknown payment order.", "not_found")
    _check_payment(order, payment)
    if order.status == RazorpayOrder.Status.PAID:
        return order, "already_settled"
    invoice = Invoice.objects.select_for_update().select_related("business").get(pk=order.invoice_id)
    order.razorpay_payment_id = payment["id"]
    order.method = str(payment.get("method") or "")[:20]
    order.status = RazorpayOrder.Status.PAID
    order.paid_at = timezone.now()
    order.error_code = ""
    order.error_description = ""
    if invoice.status == Invoice.Status.PAID:
        # Paid twice (for example cash recorded meanwhile): keep the record, flag it for a refund.
        order.error_description = "Invoice was already paid: refund this payment from the Razorpay dashboard."
        order.save()
        AuditLog.objects.create(actor=actor, action="razorpay_duplicate_payment", target_type="Invoice",
                                target_id=str(invoice.id), after={"payment": payment["id"], "number": invoice.number})
        logger.warning("razorpay payment %s arrived for already-paid invoice %s", payment["id"], invoice.number)
        return order, "duplicate_payment"
    order.save()
    settle_invoice(invoice, "razorpay", f"razorpay-{payment['id']}", actor)
    AuditLog.objects.create(actor=actor, action="razorpay_payment_verified", target_type="Invoice",
                            target_id=str(invoice.id), after={"payment": payment["id"], "source": source,
                                                              "total_paise": order.amount_paise})
    logger.info("razorpay payment %s settled invoice %s via %s", payment["id"], invoice.number, source)
    return order, "settled"


def _fetch_captured(order, payment_id):
    payment = razorpay.fetch_payment(payment_id)
    _check_payment(order, payment)
    if payment.get("status") == "authorized":
        payment = razorpay.capture_payment(payment_id, order.amount_paise)
    if payment.get("status") != "captured":
        raise BillingError("The payment has not completed yet.", "not_captured")
    return payment


def confirm_checkout(order, payment_id, signature, user):
    """Called with what checkout returned. Never trusted on its own."""
    if not razorpay.checkout_signature_ok(order.razorpay_order_id, payment_id, signature):
        logger.warning("razorpay bad checkout signature for order %s", order.razorpay_order_id)
        raise BillingError("The payment could not be verified.", "bad_signature")
    payment = _fetch_captured(order, payment_id)
    return _settle(order.razorpay_order_id, payment, user, "checkout")


def record_failure(order, code, description, actor=None):
    """Checkout or webhook reported a failed attempt. A paid order is never downgraded.

    Checkout also reports "order is already paid" as a failure (a retry after an earlier
    attempt went through), so with an actor we first ask Razorpay and settle if it was paid.
    """
    if actor is not None and order.status != RazorpayOrder.Status.PAID:
        try:
            if reconcile(order, actor) == "settled":
                return RazorpayOrder.objects.get(pk=order.pk)
        except razorpay.RazorpayError as error:
            logger.warning("razorpay reconcile after failure skipped: %s", error)
    with transaction.atomic():
        locked = RazorpayOrder.objects.select_for_update().get(pk=order.pk)
        if locked.status == RazorpayOrder.Status.PAID:
            return locked
        locked.status = RazorpayOrder.Status.FAILED
        locked.error_code = str(code or "")[:60]
        locked.error_description = str(description or "")[:300]
        locked.save(update_fields=["status", "error_code", "error_description", "updated_at"])
    _notify_failure(locked)
    return locked


def _notify_failure(order):
    """Tell the owner once per order; Razorpay may report several failed tries for one order."""
    from accounts.notify import OWNER_INVOICES, business_owners, notify, rupees

    invoice = order.invoice
    reason = order.error_description or "The bank or Razorpay did not complete it."
    notify(
        business_owners(invoice.business), "payment_failed", f"payment-failed:{order.pk}",
        f"Payment not completed: {rupees(order.amount_paise)}",
        f"{reason} If your bank shows a debit for this attempt, it is refunded automatically. "
        "Open the bill to try again.",
        f"{OWNER_INVOICES}?invoice={invoice.id}",
    )


def handle_webhook(raw_body, event_id, data):
    """Signed webhook (the view checks the signature). Idempotent by event id."""
    event_id = (event_id or "").strip()[:60] or "body-" + hashlib.sha256(raw_body).hexdigest()[:40]
    if RazorpayWebhookEvent.objects.filter(pk=event_id).exists():
        return "duplicate"
    event = str(data.get("event") or "")
    payload = data.get("payload") or {}
    payment = (payload.get("payment") or {}).get("entity") or {}
    refund = (payload.get("refund") or {}).get("entity") or {}
    order_id = payment.get("order_id") or ((payload.get("order") or {}).get("entity") or {}).get("id") or ""
    with transaction.atomic():
        outcome = "ignored"
        order = RazorpayOrder.objects.filter(razorpay_order_id=order_id).first() if order_id else None
        if refund.get("payment_id"):
            order = RazorpayOrder.objects.filter(razorpay_payment_id=refund["payment_id"]).first()
        if event in ("payment.captured", "order.paid") and order and payment.get("id"):
            if payment.get("status") == "captured":
                try:
                    _, outcome = _settle(order.razorpay_order_id, payment, None, "webhook")
                except BillingError as error:
                    outcome = f"rejected:{error.code}"
        elif event == "payment.failed" and order:
            record_failure(order, payment.get("error_code"), payment.get("error_description"))
            outcome = "failed_recorded"
        elif event.startswith("refund.") and order:
            order.refund_status = {"refund.processed": "processed", "refund.failed": "failed"}.get(event, "pending")
            if event == "refund.processed":
                order.refunded_paise = min(order.amount_paise, order.refunded_paise + int(refund.get("amount") or 0))
            order.save(update_fields=["refund_status", "refunded_paise", "updated_at"])
            AuditLog.objects.create(action="razorpay_refund", target_type="Invoice", target_id=str(order.invoice_id),
                                    after={"event": event, "payment": refund.get("payment_id"), "amount": refund.get("amount")})
            outcome = f"refund_{order.refund_status}"
        try:
            with transaction.atomic():
                RazorpayWebhookEvent.objects.create(
                    event_id=event_id, event=event[:60], razorpay_order_id=str(order_id)[:40],
                    razorpay_payment_id=str(payment.get("id") or refund.get("payment_id") or "")[:40],
                    outcome=outcome[:60],
                )
        except IntegrityError:
            return "duplicate"
    logger.info("razorpay webhook %s %s -> %s", event_id, event, outcome)
    return outcome


def order_row(order, admin=False):
    invoice = order.invoice
    row = {
        "id": str(order.id),
        "invoice_id": str(order.invoice_id),
        "invoice": invoice.number,
        "business": invoice.business_name,
        "plan": invoice.plan,
        "amount_paise": order.amount_paise,
        "currency": order.currency,
        "purpose": order.purpose,
        "status": order.status,
        "method": order.method,
        "razorpay_order_id": order.razorpay_order_id,
        "razorpay_payment_id": order.razorpay_payment_id or "",
        "error": order.error_description,
        "refund_status": order.refund_status,
        "refunded_paise": order.refunded_paise,
        "created_at": order.created_at,
        "paid_at": order.paid_at,
    }
    if admin:
        row["business_id"] = str(order.business_id)
        row["error_code"] = order.error_code
    return row
