"""Minimal Razorpay REST client (no SDK): orders, payments, signatures.

The Key Secret and webhook secret stay on the server. Nothing here logs them.
"""
import base64
import hashlib
import hmac
import json
import urllib.error
import urllib.request

from django.conf import settings

API = "https://api.razorpay.com/v1"


class RazorpayError(Exception):
    def __init__(self, message, status=502):
        super().__init__(message)
        self.status = status


def enabled():
    return bool(getattr(settings, "RAZORPAY_ENABLED", False)) and not test_keys_blocked()


def test_keys_blocked():
    """Test keys open Razorpay's demo checkout ("make this payment succeed or fail?").
    Real customers must never reach it, so on the live site (DEBUG off) test keys
    switch online payment off when RAZORPAY_ALLOW_TEST_MODE=false (default: allowed,
    while MySobo takes test payments only)."""
    return mode() == "test" and not getattr(settings, "RAZORPAY_ALLOW_TEST_MODE", False)


def mode():
    key = getattr(settings, "RAZORPAY_KEY_ID", "")
    return "live" if key.startswith("rzp_live_") else "test" if key.startswith("rzp_test_") else ""


def _call(method, path, body=None):
    token = base64.b64encode(f"{settings.RAZORPAY_KEY_ID}:{settings.RAZORPAY_KEY_SECRET}".encode()).decode()
    data = json.dumps(body).encode() if body is not None else None
    request = urllib.request.Request(f"{API}{path}", data=data, method=method, headers={
        "Authorization": f"Basic {token}", "Content-Type": "application/json",
    })
    try:
        with urllib.request.urlopen(request, timeout=15) as response:
            return json.loads(response.read() or b"{}")
    except urllib.error.HTTPError as error:
        try:
            detail = json.loads(error.read() or b"{}").get("error", {}).get("description", "")
        except ValueError:
            detail = ""
        raise RazorpayError(detail or f"Razorpay answered {error.code}.", 502 if error.code >= 500 else 400) from None
    except (urllib.error.URLError, TimeoutError, OSError):
        raise RazorpayError("Could not reach Razorpay. Please try again.", 503) from None


def create_order(amount_paise, receipt, notes):
    return _call("POST", "/orders", {"amount": amount_paise, "currency": "INR", "receipt": receipt[:40], "notes": notes})


def fetch_order(order_id):
    return _call("GET", f"/orders/{order_id}")


def order_payments(order_id):
    return _call("GET", f"/orders/{order_id}/payments").get("items") or []


def fetch_payment(payment_id):
    return _call("GET", f"/payments/{payment_id}")


def capture_payment(payment_id, amount_paise):
    return _call("POST", f"/payments/{payment_id}/capture", {"amount": amount_paise, "currency": "INR"})


def _sign(secret, message):
    return hmac.new(secret.encode(), message, hashlib.sha256).hexdigest()


def checkout_signature_ok(order_id, payment_id, signature):
    if not (order_id and payment_id and signature and settings.RAZORPAY_KEY_SECRET):
        return False
    expected = _sign(settings.RAZORPAY_KEY_SECRET, f"{order_id}|{payment_id}".encode())
    return hmac.compare_digest(expected, str(signature))


def webhook_signature_ok(raw_body, signature):
    secret = getattr(settings, "RAZORPAY_WEBHOOK_SECRET", "")
    if not (secret and signature):
        return False
    return hmac.compare_digest(_sign(secret, raw_body), str(signature))
