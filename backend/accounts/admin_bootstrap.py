from django.conf import settings

from .models import AdminRole


def ensure_bootstrap_superadmin(user, verified_email):
    """Give the Super Admin role to a Google account listed in SUPERADMIN_EMAILS.

    Only called after Google has verified the email. Normal sign-ups never
    become admins; this list lives in server settings, never in the browser.
    """
    email = (verified_email or "").strip().lower()
    if not email or email not in getattr(settings, "SUPERADMIN_EMAILS", set()):
        return False
    _, created = AdminRole.objects.get_or_create(user=user, role=AdminRole.Role.SUPER_ADMIN)
    if created:
        from directory.models import AuditLog

        AuditLog.objects.create(actor=user, action="superadmin_bootstrapped", target_type="User", target_id=str(user.pk),
                                after={"email": email, "source": "SUPERADMIN_EMAILS"})
    return created


def accept_admin_invites(user, verified_email):
    """Give the roles a Super Admin invited this Google-verified email to. Returns the roles given."""
    from django.utils import timezone

    from .models import AdminInvite

    email = (verified_email or "").strip().lower()
    if not email:
        return []
    given = []
    for invite in AdminInvite.objects.filter(email=email, accepted_at__isnull=True):
        _, created = AdminRole.objects.get_or_create(user=user, role=invite.role, defaults={"created_by": invite.invited_by})
        invite.accepted_at = timezone.now()
        invite.accepted_user = user
        invite.save(update_fields=("accepted_at", "accepted_user"))
        given.append(invite.role)
        from directory.models import AuditLog

        AuditLog.objects.create(actor=user, action="admin_invite_accepted", target_type="User", target_id=str(user.pk),
                                after={"email": email, "role": invite.role, "new_role": created})
    return given
