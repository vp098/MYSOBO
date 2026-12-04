import hmac

from django.conf import settings
from django.core.files.storage import default_storage
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from directory.permissions import IsSuperAdmin, is_super_admin

from .models import Invoice, RazorpayOrder
from .pdf import invoice_pdf
from .services import BillingError, record_payment, run_billing


def email_available():
    """Invoices can be emailed only when outgoing mail (SMTP) is set up."""
    return bool(getattr(settings, "EMAIL_HOST", ""))


def payment_stage(invoice):
    """Where this bill stands, in the owner's words:
    payment_pending -> payment_processing -> payment_successful -> invoice_generated,
    or payment_failed (nothing charged, try again) and cancelled.
    (Before approval there is no bill: the plan request itself is "pending admin approval".)"""
    if invoice.status == Invoice.Status.CANCELLED:
        return "cancelled"
    if invoice.status == Invoice.Status.PAID:
        # The tax invoice number (seq) is given when the payment is settled; the PDF is built from it.
        return "invoice_generated" if invoice.seq is not None else "payment_successful"
    orders = sorted(invoice.razorpay_orders.all(), key=lambda order: order.created_at, reverse=True)
    latest = orders[0] if orders else None
    if latest is not None:
        if latest.status == RazorpayOrder.Status.PAID or (latest.status == RazorpayOrder.Status.CREATED and latest.razorpay_payment_id):
            return "payment_processing"  # paid at Razorpay, the server is confirming it
        if latest.status in (RazorpayOrder.Status.FAILED, RazorpayOrder.Status.CANCELLED):
            return "payment_failed"
    return "payment_pending"


def invoice_row(invoice):
    return {
        "id": str(invoice.id),
        "number": invoice.number,
        "business_id": str(invoice.business_id),
        "business": invoice.business_name,
        "plan": invoice.plan,
        "period_start": invoice.period_start,
        "period_end": invoice.period_end,
        "issued_on": invoice.issued_on,
        "due_on": invoice.due_on,
        "amount_paise": invoice.amount_paise,
        "gst_percent": invoice.gst_percent,
        "gst_paise": invoice.gst_paise,
        "total_paise": invoice.total_paise,
        "status": invoice.status,
        "paid_on": invoice.paid_on,
        "method": invoice.payment.method if invoice.payment_id else "",
        # Only a paid bill is a tax invoice; an unpaid one is a payment request with nothing to download.
        "kind": "invoice" if invoice.status == Invoice.Status.PAID else "payment_request",
        "pdf_url": f"/api/invoices/{invoice.id}/pdf/" if invoice.status == Invoice.Status.PAID else "",
        "stage": payment_stage(invoice),
        "can_email": invoice.status == Invoice.Status.PAID and email_available(),
    }


class OwnerInvoicesView(APIView):
    """Invoices for the businesses you own or manage."""

    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request):
        invoices = (Invoice.objects.filter(business__members__user=request.user)
                    .select_related("payment").prefetch_related("razorpay_orders").distinct())
        return Response([invoice_row(invoice) for invoice in invoices.order_by("-issued_on", "-seq")])


def invoice_pdf_bytes(invoice):
    """The stored copy of a paid invoice, or a freshly built one."""
    if invoice.pdf_path and invoice.status == Invoice.Status.PAID:
        try:
            with default_storage.open(invoice.pdf_path, "rb") as handle:
                return handle.read()
        except Exception:
            pass
    return invoice_pdf(invoice)


class InvoiceEmailView(APIView):
    """POST: email the paid tax invoice (PDF attached) to the signed-in owner's address."""

    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request, invoice_id):
        from django.core.cache import cache
        from django.core.mail import EmailMessage

        invoice = get_object_or_404(Invoice.objects.select_related("payment"), id=invoice_id)
        if not invoice.business.members.filter(user=request.user).exists():
            return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
        if invoice.status != Invoice.Status.PAID:
            return Response({"detail": "Your invoice is available once the payment is received.", "code": "not_paid"},
                            status=status.HTTP_403_FORBIDDEN)
        if not email_available():
            return Response({"detail": "Email is not set up yet. Download the PDF instead.", "code": "email_off"},
                            status=status.HTTP_503_SERVICE_UNAVAILABLE)
        address = (request.user.email or "").strip()
        if not address:
            return Response({"detail": "Add an email address to your profile first.", "code": "no_email"},
                            status=status.HTTP_400_BAD_REQUEST)
        # One email per invoice per person per 2 minutes: double taps never send twice.
        if not cache.add(f"invoice-email:{invoice.id}:{request.user.pk}", 1, 120):
            return Response({"sent": True, "email": address, "repeat": True})
        message = EmailMessage(
            subject=f"Your MySobo invoice {invoice.number}",
            body=(f"Hello,\n\nThank you for your payment. Your tax invoice {invoice.number} for "
                  f"{invoice.business_name} ({invoice.get_plan_display()} plan, {invoice.period_start:%d %b} to "
                  f"{invoice.period_end:%d %b %Y}) is attached.\n\nMySobo, South Bopal"),
            to=[address],
        )
        message.attach(f"{invoice.number}.pdf", invoice_pdf_bytes(invoice), "application/pdf")
        try:
            message.send()
        except Exception:
            cache.delete(f"invoice-email:{invoice.id}:{request.user.pk}")
            return Response({"detail": "The email could not be sent. Try again, or download the PDF.", "code": "email_failed"},
                            status=status.HTTP_502_BAD_GATEWAY)
        return Response({"sent": True, "email": address})


class InvoicePdfView(APIView):
    """Download an invoice as a PDF: the business's members and super admins only."""

    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request, invoice_id):
        invoice = get_object_or_404(Invoice.objects.select_related("payment"), id=invoice_id)
        admin = is_super_admin(request.user)
        allowed = admin or invoice.business.members.filter(user=request.user).exists()
        if not allowed:
            return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
        if invoice.status != Invoice.Status.PAID and not admin:
            return Response(
                {"detail": "Your tax invoice is available once the payment is received.", "code": "not_paid"},
                status=status.HTTP_403_FORBIDDEN,
            )
        # A stored copy is only reused for paid invoices; open ones are rebuilt so the status is current.
        data = invoice_pdf_bytes(invoice)
        response = HttpResponse(data, content_type="application/pdf")
        response["Content-Disposition"] = f'attachment; filename="{invoice.number}.pdf"'
        return response


class AdminInvoicesView(APIView):
    permission_classes = (IsSuperAdmin,)

    def get(self, request):
        invoices = Invoice.objects.select_related("payment")
        wanted = request.query_params.get("status")
        if wanted in Invoice.Status.values:
            invoices = invoices.filter(status=wanted)
        return Response([invoice_row(invoice) for invoice in invoices.order_by("-issued_on", "-seq")[:300]])


class AdminInvoicePayView(APIView):
    """Record a UPI or cash payment for an invoice. Body: {method: "upi"|"cash", reference, amount_paise}."""

    permission_classes = (IsSuperAdmin,)

    def post(self, request, invoice_id):
        try:
            invoice = record_payment(
                invoice_id, request.data.get("method"), request.data.get("reference", ""), request.user,
                amount_paise=request.data.get("amount_paise"),
            )
        except BillingError as error:
            code = {"not_found": 404, "already_paid": 409, "conflict": 409, "cancelled": 409}.get(error.code, 400)
            return Response({"detail": str(error), "code": error.code}, status=code)
        return Response(invoice_row(invoice))


class BillingCronView(APIView):
    """Daily billing job for Vercel Cron. Needs Authorization: Bearer <CRON_SECRET>."""

    authentication_classes = ()
    permission_classes = (permissions.AllowAny,)
    throttle_classes = ()

    def _run(self, request):
        secret = getattr(settings, "CRON_SECRET", "")
        if not secret:
            return Response({"detail": "Billing cron is not configured."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        sent = request.headers.get("Authorization", "")
        if not hmac.compare_digest(sent.encode(), f"Bearer {secret}".encode()):
            return Response({"detail": "Not allowed."}, status=status.HTTP_401_UNAUTHORIZED)
        summary = run_billing()
        from accounts.notification_views import prune_notifications
        summary["notifications_removed"] = prune_notifications()
        return Response(summary)

    def get(self, request):
        return self._run(request)

    def post(self, request):
        return self._run(request)
