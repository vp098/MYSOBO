"""Create in-app notifications. Never lets a notification problem break the
action that triggered it (an invoice, a payment, an approval)."""
import logging

from django.db import IntegrityError, transaction

logger = logging.getLogger(__name__)

OWNER_INVOICES = "/sobo/business-owner/invoices"
OWNER_APPROVALS = "/sobo/business-owner/approvals"
ADMIN_VERIFICATION = "/sobo/admin/verification"


def notify(users, kind, key, title, body="", link=""):
    from .models import Notification

    created = 0
    for user in {user.pk: user for user in users if user is not None}.values():
        try:
            with transaction.atomic():
                _, made = Notification.objects.get_or_create(
                    user=user, key=key[:160],
                    defaults={"kind": kind, "title": title[:200], "body": body, "link": link[:300]},
                )
                created += made
        except IntegrityError:
            pass  # a concurrent request already notified this user for this event
        except Exception:  # noqa: BLE001
            logger.exception("notification %s for user %s failed", key, user.pk)
    return created


def business_owners(business):
    from accounts.models import User

    return list(User.objects.filter(businessmember__business=business, is_active=True))


def super_admins():
    from accounts.models import AdminRole, User

    return list(User.objects.filter(admin_roles__role=AdminRole.Role.SUPER_ADMIN, is_active=True).distinct())


def rupees(paise):
    value = paise / 100
    return f"₹{value:,.2f}".replace(".00", "")
