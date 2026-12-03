"""Forgot password: email a one-time link, then set a new password.

Only works when password sign-in is on (ALLOW_PASSWORD_LOGIN) and an outgoing
mail server is configured (EMAIL_HOST, or the console backend in DEBUG).

- The request step always answers the same way, so it never reveals whether
  an email has an account.
- Links use Django's token generator: they expire after
  PASSWORD_RESET_TIMEOUT (1 hour here) and stop working once the password
  changes, so each link works once.
- Setting the password changes its hash, which ends every other signed-in
  session for that person (Django checks the hash on each request).
"""
from django.conf import settings
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError
from django.core.mail import send_mail
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .models import User


class PasswordResetThrottle(ScopedRateThrottle):
    scope = "email_auth"


def reset_available():
    return bool(getattr(settings, "ALLOW_PASSWORD_LOGIN", False) and getattr(settings, "PASSWORD_RESET_EMAIL", False))


def _unavailable():
    return Response({"detail": "Password reset is not available. Please continue with Google.", "code": "reset_unavailable"},
                    status=status.HTTP_404_NOT_FOUND)


SENT = {"ok": True, "detail": "If that email has a MySobo account, a reset link is on its way. Check your inbox and spam folder."}


class PasswordResetRequestView(APIView):
    """POST {email}. Emails a reset link to every active account with a password and that email."""

    authentication_classes = ()
    permission_classes = (AllowAny,)
    throttle_classes = (PasswordResetThrottle,)

    def post(self, request):
        if not reset_available():
            return _unavailable()
        email = str(request.data.get("email", "")).strip()
        if not email or "@" not in email:
            return Response({"detail": "Enter the email you signed up with.", "field": "email"}, status=status.HTTP_400_BAD_REQUEST)
        for user in User.objects.filter(email__iexact=email, is_active=True)[:5]:
            if not user.has_usable_password():
                continue  # Google-only accounts have no password to reset
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            link = f"{settings.FRONTEND_URL}/reset-password?uid={uid}&token={token}"
            send_mail(
                subject="Reset your MySobo password",
                message=(
                    "Someone asked to reset the password for your MySobo account.\n\n"
                    f"Set a new password here (the link works once, for 1 hour):\n{link}\n\n"
                    "If this was not you, ignore this email. Your password stays the same."
                ),
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[user.email],
                fail_silently=False,
            )
        return Response(SENT)


class PasswordResetConfirmView(APIView):
    """POST {uid, token, password}. Sets the new password if the link is still valid."""

    authentication_classes = ()
    permission_classes = (AllowAny,)
    throttle_classes = (PasswordResetThrottle,)

    def post(self, request):
        if not reset_available():
            return _unavailable()
        try:
            pk = force_str(urlsafe_base64_decode(str(request.data.get("uid", ""))))
            user = User.objects.get(pk=pk, is_active=True)
        except (TypeError, ValueError, OverflowError, User.DoesNotExist, ValidationError):
            user = None
        if user is None or not default_token_generator.check_token(user, str(request.data.get("token", ""))):
            return Response({"detail": "This reset link has expired or was already used. Ask for a new one.", "code": "invalid_link"},
                            status=status.HTTP_400_BAD_REQUEST)
        password = str(request.data.get("password", ""))
        try:
            validate_password(password, user)
        except ValidationError as error:
            return Response({"detail": " ".join(error.messages), "field": "password"}, status=status.HTTP_400_BAD_REQUEST)
        user.set_password(password)
        user.save(update_fields=["password"])
        # API tokens from older app versions stop working too.
        from rest_framework.authtoken.models import Token
        Token.objects.filter(user=user).delete()
        return Response({"ok": True, "detail": "Your password is changed. Log in with the new password."})
