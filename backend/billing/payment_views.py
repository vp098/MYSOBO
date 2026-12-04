"""Razorpay endpoints. Owners pay their own invoices; the server verifies every payment."""
import json
import logging

from django.conf import settings
from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from directory.permissions import IsSuperAdmin, is_super_admin

from . import razorpay
from .models import Invoice, RazorpayOrder
from .payments import confirm_checkout, handle_webhook, order_row, record_failure, start_checkout
from .services import BillingError
from .views import invoice_row

logger = logging.getLogger("mysobo.payments")
ERROR_STATUS = {
    "not_found": 404, "already_paid": 409, "cancelled": 409, "unavailable": 503,
    "bad_signature": 400, "mismatch": 400, "not_captured": 409, "gateway": 502,
}


def _member(user, business):
    return is_super_admin(user) or business.members.filter(user=user).exists()


def _error(error):
    return Response({"detail": str(error), "code": error.code}, status=ERROR_STATUS.get(error.code, 400))


def _gateway_error(error):
    logger.warning("razorpay call failed: %s", error)
    return Response({"detail": str(error), "code": "gateway"}, status=error.status)


class PaymentThrottleMixin:
    throttle_classes = (ScopedRateThrottle,)
    throttle_scope = "payment"


class InvoiceCheckoutView(PaymentThrottleMixin, APIView):
    """Open Razorpay checkout for an invoice: returns the order and the public Key ID only."""

    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request, invoice_id):
        invoice = get_object_or_404(Invoice.objects.select_related("business"), id=invoice_id)
        if not _member(request.user, invoice.business):
            return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
        try:
            order = start_checkout(invoice, request.user)
        except BillingError as error:
            return _error(error)
        except razorpay.RazorpayError as error:
            return _gateway_error(error)
        return Response({
            "key_id": settings.RAZORPAY_KEY_ID,
            "mode": razorpay.mode(),
            "order_id": order.razorpay_order_id,
            "amount": order.amount_paise,
            "currency": order.currency,
            "invoice": invoice.number,
            "description": f"MYSOBO {invoice.get_plan_display()} plan · {invoice.number}",
            "prefill": {"name": request.user.get_full_name() or "", "email": request.user.email or ""},
        })


def _own_order(request):
    order_id = str(request.data.get("razorpay_order_id") or "")[:40]
    order = RazorpayOrder.objects.select_related("invoice", "business").filter(razorpay_order_id=order_id).first()
    if order is None or not _member(request.user, order.business):
        return None
    return order


class RazorpayVerifyView(PaymentThrottleMixin, APIView):
    """Checkout success handler. The invoice is paid only if signature and Razorpay's record both check out."""

    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request):
        order = _own_order(request)
        if order is None:
            return Response({"detail": "Payment order not found."}, status=status.HTTP_404_NOT_FOUND)
        try:
            order, outcome = confirm_checkout(
                order, str(request.data.get("razorpay_payment_id") or "")[:40],
                str(request.data.get("razorpay_signature") or "")[:128], request.user,
            )
        except BillingError as error:
            return _error(error)
        except razorpay.RazorpayError as error:
            return _gateway_error(error)
        invoice = Invoice.objects.select_related("payment").get(pk=order.invoice_id)
        return Response({"outcome": outcome, "payment": order_row(order), "invoice": invoice_row(invoice)})


class RazorpayFailedView(PaymentThrottleMixin, APIView):
    """Checkout reported a failed attempt (card declined etc.). Informational: nothing is unlocked or charged."""

    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request):
        order = _own_order(request)
        if order is None:
            return Response({"detail": "Payment order not found."}, status=status.HTTP_404_NOT_FOUND)
        order = record_failure(order, request.data.get("code"), request.data.get("description"), request.user)
        return Response(order_row(order))


class RazorpayWebhookView(APIView):
    """Razorpay → SOBO. Only deliveries signed with RAZORPAY_WEBHOOK_SECRET are processed."""

    authentication_classes = ()
    permission_classes = (permissions.AllowAny,)
    throttle_classes = ()

    def post(self, request):
        if not getattr(settings, "RAZORPAY_WEBHOOK_SECRET", ""):
            return Response({"detail": "Webhook is not configured."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        raw = request._request.body
        if not razorpay.webhook_signature_ok(raw, request.headers.get("X-Razorpay-Signature", "")):
            logger.warning("razorpay webhook with a bad signature rejected")
            return Response({"detail": "Invalid signature."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            data = json.loads(raw or b"{}")
        except ValueError:
            return Response({"detail": "Invalid payload."}, status=status.HTTP_400_BAD_REQUEST)
        if not isinstance(data, dict):
            return Response({"detail": "Invalid payload."}, status=status.HTTP_400_BAD_REQUEST)
        outcome = handle_webhook(raw, request.headers.get("X-Razorpay-Event-Id", ""), data)
        return Response({"ok": True, "outcome": outcome})


class OwnerPaymentsView(APIView):
    """Online payment attempts for the businesses you own or manage."""

    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request):
        orders = RazorpayOrder.objects.filter(business__members__user=request.user).select_related("invoice").distinct()
        return Response([order_row(order) for order in orders.order_by("-created_at")[:200]])


class AdminOnlinePaymentsView(APIView):
    """Every online payment: filter by status, search by invoice, business or Razorpay id."""

    permission_classes = (IsSuperAdmin,)

    def get(self, request):
        orders = RazorpayOrder.objects.select_related("invoice")
        wanted = request.query_params.get("status")
        if wanted in RazorpayOrder.Status.values:
            orders = orders.filter(status=wanted)
        if request.query_params.get("refund") == "1":
            orders = orders.exclude(refund_status="")
        q = (request.query_params.get("q") or "").strip()[:80]
        if q:
            orders = orders.filter(
                Q(invoice__number__icontains=q) | Q(invoice__business_name__icontains=q)
                | Q(razorpay_order_id__icontains=q) | Q(razorpay_payment_id__icontains=q)
            )
        rows = [order_row(order, admin=True) for order in orders.order_by("-created_at")[:300]]
        paid = [row for row in rows if row["status"] == "paid"]
        return Response({
            "mode": razorpay.mode(),
            "enabled": razorpay.enabled(),
            "test_blocked": razorpay.test_keys_blocked(),
            "webhook": bool(getattr(settings, "RAZORPAY_WEBHOOK_SECRET", "")),
            "summary": {
                "count": len(rows),
                "paid": len(paid),
                "paid_paise": sum(row["amount_paise"] for row in paid),
                "failed": sum(1 for row in rows if row["status"] == "failed"),
                "pending": sum(1 for row in rows if row["status"] == "created"),
                "needs_refund": sum(1 for row in rows if row["error"].startswith("Invoice was already paid")),
            },
            "rows": rows,
        })
