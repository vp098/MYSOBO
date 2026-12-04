from django.utils import timezone
from rest_framework import permissions
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Notification


def row(item):
    return {
        "id": str(item.id), "kind": item.kind, "title": item.title, "body": item.body, "link": item.link,
        "read": item.read_at is not None, "created_at": item.created_at,
    }


class NotificationsView(APIView):
    """GET the newest 50 unread notifications and the unread count.

    Read notifications leave the bell: once someone has seen them they are not
    listed again. What they pointed at stays where it lives (My invoices,
    Support, Approval requests); the rows stay on the server for the record."""

    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request):
        unread = Notification.objects.filter(user=request.user, read_at__isnull=True)
        return Response({
            "unread": unread.count(),
            "results": [row(item) for item in unread.order_by("-created_at")[:50]],
        })


class NotificationsReadView(APIView):
    """POST {"ids": [...]} or {"all": true} to mark notifications read."""

    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request):
        unread = Notification.objects.filter(user=request.user, read_at__isnull=True)
        if request.data.get("all") is not True:
            ids = request.data.get("ids")
            if not isinstance(ids, list) or not ids:
                return Response({"detail": "Send ids or all.", "code": "invalid"}, status=400)
            try:
                import uuid
                ids = [uuid.UUID(str(value)) for value in ids[:200]]
            except ValueError:
                return Response({"detail": "Unknown notification id.", "code": "invalid"}, status=400)
            unread = unread.filter(id__in=ids)
        marked = unread.update(read_at=timezone.now())
        return Response({"marked": marked, "unread": Notification.objects.filter(user=request.user, read_at__isnull=True).count()})


def prune_notifications(now=None):
    """Retention: drop read notifications after NOTIFICATION_KEEP_READ_DAYS and all after NOTIFICATION_KEEP_DAYS."""
    from datetime import timedelta

    from django.conf import settings

    now = now or timezone.now()
    read_cutoff = now - timedelta(days=settings.NOTIFICATION_KEEP_READ_DAYS)
    all_cutoff = now - timedelta(days=settings.NOTIFICATION_KEEP_DAYS)
    old_read, _ = Notification.objects.filter(read_at__isnull=False, created_at__lt=read_cutoff).delete()
    old_any, _ = Notification.objects.filter(created_at__lt=all_cutoff).delete()
    return old_read + old_any
