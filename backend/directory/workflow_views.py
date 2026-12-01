"""Admin support inbox (tickets, complaints and reported listings in one list),
the owner's saved "Add business" draft, and account-scoped form suggestions."""
import json

from django.db.models import Q
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import AdminRole, User

from .models import Business, BusinessDraft, Report
from .permissions import IsSuperAdmin

ACTIVE = ("open", "in_progress", "waiting")


def _name(user):
    if user is None:
        return ""
    return user.get_full_name().strip() or user.email or user.username


class AdminInboxView(APIView):
    """GET ?type=all|support|complaint|report&status=active|<status>|all&priority=&assigned=me|unassigned|<id>&q=

    One list for every request the team handles:
    - support: tickets about listings, billing, accounts, technical problems
    - complaint: tickets a user raised as "Report a business"
    - report: listings residents flagged from a business page
    """

    permission_classes = (IsSuperAdmin,)

    def get(self, request):
        from support.models import Ticket

        params = request.query_params
        kind = params.get("type", "all")
        wanted = params.get("status", "active")
        priority = params.get("priority", "")
        assigned = params.get("assigned", "")
        needle = " ".join(params.get("q", "").split())[:100]
        rows = []

        if kind in ("all", "support", "complaint"):
            tickets = Ticket.objects.select_related("user", "business", "assigned_to")
            if kind == "support":
                tickets = tickets.exclude(category=Ticket.Category.REPORT)
            elif kind == "complaint":
                tickets = tickets.filter(category=Ticket.Category.REPORT)
            if wanted == "active":
                tickets = tickets.filter(status__in=ACTIVE)
            elif wanted not in ("", "all"):
                tickets = tickets.filter(status=wanted)
            if priority:
                tickets = tickets.filter(priority=priority)
            if assigned == "me":
                tickets = tickets.filter(assigned_to=request.user)
            elif assigned == "unassigned":
                tickets = tickets.filter(assigned_to__isnull=True)
            elif assigned:
                tickets = tickets.filter(assigned_to_id=assigned)
            if needle:
                query = Q(subject__icontains=needle) | Q(description__icontains=needle) | Q(business__name__icontains=needle) \
                    | Q(user__email__icontains=needle) | Q(user__first_name__icontains=needle)
                if needle.upper().startswith("T-") and needle[2:].isdigit():
                    query |= Q(number=int(needle[2:]))
                tickets = tickets.filter(query)
            for ticket in tickets.order_by("-updated_at")[:300]:
                rows.append({
                    "kind": "complaint" if ticket.category == Ticket.Category.REPORT else "support",
                    "id": str(ticket.id), "code": ticket.code, "subject": ticket.subject,
                    "category": ticket.category, "status": ticket.status, "priority": ticket.priority,
                    "requester": _name(ticket.user), "business": ticket.business.name if ticket.business_id else "",
                    "assigned_to": str(ticket.assigned_to_id or ""), "assigned_name": _name(ticket.assigned_to),
                    "created_at": ticket.created_at, "updated_at": ticket.updated_at,
                })

        if kind in ("all", "report"):
            reports = Report.objects.select_related("business", "reporter", "assigned_to")
            if wanted == "active":
                reports = reports.filter(status__in=("open", "in_progress"))
            elif wanted not in ("", "all"):
                reports = reports.filter(status=wanted)
            if priority:
                reports = reports.filter(priority=priority)
            if assigned == "me":
                reports = reports.filter(assigned_to=request.user)
            elif assigned == "unassigned":
                reports = reports.filter(assigned_to__isnull=True)
            elif assigned:
                reports = reports.filter(assigned_to_id=assigned)
            if needle:
                reports = reports.filter(Q(reason__icontains=needle) | Q(business__name__icontains=needle))
            for report in reports.order_by("-created_at")[:300]:
                rows.append({
                    "kind": "report", "id": str(report.id), "code": f"R-{str(report.id)[:6].upper()}",
                    "subject": report.reason[:150], "category": "report", "status": report.status, "priority": report.priority,
                    "requester": _name(report.reporter) or "Resident", "business": report.business.name,
                    "business_slug": report.business.slug,
                    "assigned_to": str(report.assigned_to_id or ""), "assigned_name": _name(report.assigned_to),
                    "created_at": report.created_at, "updated_at": report.resolved_at or report.created_at,
                })

        rank = {"urgent": 0, "high": 1, "normal": 2, "low": 3}
        rows.sort(key=lambda row: row["updated_at"], reverse=True)
        rows.sort(key=lambda row: (row["status"] in ("resolved", "closed"), rank.get(row["priority"], 2)))
        staff = User.objects.filter(admin_roles__role=AdminRole.Role.SUPER_ADMIN, is_active=True).distinct()
        return Response({
            "rows": rows[:400],
            "staff": [{"id": str(user.id), "name": _name(user)} for user in staff],
            "counts": {
                "active": sum(1 for row in rows if row["status"] not in ("resolved", "closed")),
                "urgent": sum(1 for row in rows if row["priority"] in ("urgent", "high") and row["status"] not in ("resolved", "closed")),
            },
        })


DRAFT_LIMIT = 20_000  # bytes of JSON


class OwnerDraftView(APIView):
    """GET / PUT {step, data} / DELETE the signed-in owner's unfinished "Add business" form."""

    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request):
        draft = BusinessDraft.objects.filter(user=request.user).first()
        if not draft:
            return Response({"draft": None})
        return Response({"draft": {"step": draft.step, "data": draft.data, "updated_at": draft.updated_at}})

    def put(self, request):
        data = request.data.get("data")
        step = request.data.get("step", 0)
        if not isinstance(data, dict) or not isinstance(step, int) or not 0 <= step <= 10:
            return Response({"detail": "Send the draft as {step, data}.", "code": "invalid"}, status=status.HTTP_400_BAD_REQUEST)
        if len(json.dumps(data)) > DRAFT_LIMIT:
            return Response({"detail": "The draft is too large.", "code": "too_large"}, status=status.HTTP_400_BAD_REQUEST)
        draft, _ = BusinessDraft.objects.update_or_create(user=request.user, defaults={"step": step, "data": data})
        return Response({"draft": {"step": draft.step, "data": draft.data, "updated_at": draft.updated_at}})

    def delete(self, request):
        BusinessDraft.objects.filter(user=request.user).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class OwnerSuggestionsView(APIView):
    """Details the signed-in person already saved on their own listings, to reuse
    when adding another one. Never another account's data: the query is always
    limited to businesses this user is a member of."""

    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request):
        mine = Business.objects.filter(members__user=request.user, deleted_at__isnull=True).order_by("-updated_at")[:20]
        def unique(values):
            seen, out = set(), []
            for value in values:
                value = (value or "").strip()
                if value and value.lower() not in seen:
                    seen.add(value.lower())
                    out.append(value)
            return out[:8]
        return Response({
            "addresses": unique(b.address for b in mine),
            "phones": unique(b.phone for b in mine),
            "whatsapps": unique(b.whatsapp for b in mine),
            "emails": unique(b.email for b in mine),
            "gst_numbers": unique(getattr(b, "gst_number", "") for b in mine),
        })
