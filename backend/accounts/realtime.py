"""Live notifications through Supabase Realtime.

Sign-in stays with Django. To listen for new rows in accounts_notification,
the browser needs a Supabase token, so Django signs a short one here:

- HS256 with SUPABASE_JWT_SECRET (Supabase dashboard > Project Settings > API
  > JWT secret). The secret stays on the server.
- role "authenticated", sub = the user's id, valid for 1 hour.
- The row-level policy "notification_realtime_own" (migration 0011) lets that
  token see only rows where user_id = sub, so nobody receives someone else's
  notifications.

Realtime is only the fast path: notifications are stored first and the bell
still checks the API, so nothing is lost when someone is offline or Realtime
is not configured.
"""
import base64
import hashlib
import hmac
import json
import time

from django.conf import settings
from rest_framework import permissions
from rest_framework.response import Response
from rest_framework.views import APIView

TOKEN_SECONDS = 60 * 60


def _b64(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def realtime_token(user_id, now=None):
    now = int(now or time.time())
    header = {"alg": "HS256", "typ": "JWT"}
    claims = {"sub": str(user_id), "role": "authenticated", "aud": "authenticated", "iat": now, "exp": now + TOKEN_SECONDS}
    signing_input = f"{_b64(json.dumps(header, separators=(',', ':')).encode())}.{_b64(json.dumps(claims, separators=(',', ':')).encode())}"
    signature = hmac.new(settings.SUPABASE_JWT_SECRET.encode(), signing_input.encode(), hashlib.sha256).digest()
    return f"{signing_input}.{_b64(signature)}", claims["exp"]


def realtime_enabled():
    return bool(settings.SUPABASE_URL and settings.SUPABASE_ANON_KEY and settings.SUPABASE_JWT_SECRET)


class RealtimeTokenView(APIView):
    """GET a short Supabase token for the signed-in user, or {"enabled": false}."""

    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request):
        if not realtime_enabled():
            return Response({"enabled": False})
        token, expires = realtime_token(request.user.pk)
        response = Response({
            "enabled": True,
            "url": settings.SUPABASE_URL,
            "key": settings.SUPABASE_ANON_KEY,  # public by design; RLS does the protecting
            "token": token,
            "expires_at": expires,
            "user_id": str(request.user.pk),
            "table": "accounts_notification",
        })
        response["Cache-Control"] = "no-store"
        return response
