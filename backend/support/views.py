import mimetypes
import os
import uuid

from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.db import IntegrityError, transaction
from django.http import Http404, HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from directory.models import AuditLog, Business
from directory.permissions import IsSuperAdmin, is_super_admin

from mysobo.uploads import uploads_unavailable

from .models import Ticket, TicketEvent
from .notify import notify_admins_new_ticket, notify_ticket_update

OPEN_STATES = (Ticket.Status.OPEN, Ticket.Status.IN_PROGRESS, Ticket.Status.WAITING)
MAX_OPEN_TICKETS = 10
MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024
IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}


class AttachmentError(ValueError):
    pass


def clean_attachment(upload):
    """Screenshots are re-encoded (drops EXIF/GPS, rejects fake images); PDFs are checked by their header."""
    name = os.path.basename(upload.name or "attachment")[:150]
    extension = os.path.splitext(name)[1].lower()
    if upload.size > MAX_ATTACHMENT_BYTES:
        raise AttachmentError("The attachment is larger than 5 MB.")
    if extension in IMAGE_EXTENSIONS:
        from directory.photo_views import PhotoError, clean_image

        try:
            cleaned = clean_image(upload)
        except PhotoError:
            raise AttachmentError("The screenshot could not be read. Use a JPG, PNG or WebP image.")
        return cleaned, name
    if extension == ".pdf":
        data = upload.read()
        if not data.startswith(b"%PDF-"):
            raise AttachmentError("This file is not a valid PDF.")
        return ContentFile(data, name=f"{uuid.uuid4().hex}.pdf"), name
    raise AttachmentError("Attach a screenshot (JPG, PNG, WebP) or a PDF.")

def _name(user):
    if user is None:
        return ""
    return user.get_full_name().strip() or user.email or user.username


def ticket_row(ticket, with_events=False, for_staff=False):
    row = {
        "id": str(ticket.id),
        "code": ticket.code,
        "subject": ticket.subject,
        "description": ticket.description,
        "category": ticket.category,
        "plan": ticket.plan,
        "status": ticket.status,
        "business": ticket.business.name if ticket.business_id else "",
        "business_id": str(ticket.business_id) if ticket.business_id else None,
        "created_at": ticket.created_at,
        "updated_at": ticket.updated_at,
        "resolved_at": ticket.resolved_at,
        "attachment": (
            {"name": ticket.attachment_name or "attachment", "url": f"/api/support/tickets/{ticket.id}/attachment/",
             "is_image": os.path.splitext(ticket.attachment.name)[1].lower() in IMAGE_EXTENSIONS}
            if ticket.attachment else None
        ),
    }
    row["priority"] = ticket.priority
    if for_staff:
        row["user"] = _name(ticket.user)
        row["user_email"] = ticket.user.email
        row["assigned_to"] = str(ticket.assigned_to_id) if ticket.assigned_to_id else ""
        row["assigned_name"] = _name(ticket.assigned_to) if ticket.assigned_to_id else ""
    if with_events:
        row["events"] = [{
            "id": str(event.id),
            "kind": event.kind,
            "body": event.body,
            "staff": event.staff,
            # Residents and owners see "MySobo team", not which admin answered.
            "author": (_name(event.author) if for_staff else "MySobo team") if event.staff else _name(event.author),
            "from_status": event.from_status,
            "to_status": event.to_status,
            "created_at": event.created_at,
        } for event in ticket.events.select_related("author")
            if for_staff or not (event.kind == TicketEvent.Kind.STATUS and event.body.startswith("Team note: "))]
    return row


def staff_member(raw):
    """None to unassign, the Super Admin user, or False if the id is not one."""
    from accounts.models import AdminRole, User

    if raw in (None, "", "none"):
        return None
    try:
        return User.objects.get(pk=raw, is_active=True, admin_roles__role=AdminRole.Role.SUPER_ADMIN)
    except (User.DoesNotExist, ValueError, Exception):
        return False


def _clean(value, limit):
    return " ".join(str(value or "").split())[:limit] if limit <= 150 else str(value or "").strip()[:limit]


def _set_status(ticket, new_status, actor, staff):
    if new_status == ticket.status:
        return None
    event = TicketEvent.objects.create(ticket=ticket, author=actor, staff=staff, kind=TicketEvent.Kind.STATUS,
                                       from_status=ticket.status, to_status=new_status)
    ticket.status = new_status
    ticket.resolved_at = timezone.now() if new_status in (Ticket.Status.RESOLVED, Ticket.Status.CLOSED) else None
    return event


class TicketsView(APIView):
    """Your support tickets. POST {plan, category, subject, description, business_id?, attachment?} opens one.

    JSON or multipart (multipart when a screenshot/PDF is attached)."""

    permission_classes = (permissions.IsAuthenticated,)
    parser_classes = (JSONParser, MultiPartParser, FormParser)
    throttle_classes = (ScopedRateThrottle,)
    throttle_scope = "support"

    def get_throttles(self):
        return super().get_throttles() if self.request.method == "POST" else []

    def get(self, request):
        tickets = Ticket.objects.filter(user=request.user).select_related("business").order_by("-updated_at")
        return Response([ticket_row(ticket) for ticket in tickets])

    def post(self, request):
        plan = request.data.get("plan")
        category = request.data.get("category")
        subject = _clean(request.data.get("subject"), 150)
        description = _clean(request.data.get("description"), 4000)
        if plan not in Ticket.Plan.values:
            return Response({"detail": "Tell us which plan you are using.", "field": "plan"}, status=status.HTTP_400_BAD_REQUEST)
        if category not in Ticket.Category.values:
            return Response({"detail": "Choose what you need help with.", "field": "category"}, status=status.HTTP_400_BAD_REQUEST)
        if len(subject) < 4:
            return Response({"detail": "Add a short subject.", "field": "subject"}, status=status.HTTP_400_BAD_REQUEST)
        if len(description) < 10:
            return Response({"detail": "Describe the problem in a few words.", "field": "description"}, status=status.HTTP_400_BAD_REQUEST)
        business = None
        if request.data.get("business_id"):
            business = Business.objects.filter(id=request.data["business_id"], members__user=request.user).first()
            if business is None:
                return Response({"detail": "Choose one of your own listings.", "field": "business_id"}, status=status.HTTP_400_BAD_REQUEST)
        upload = request.FILES.get("attachment")
        attachment = attachment_name = None
        if upload is not None:
            blocked = uploads_unavailable()
            if blocked:
                return blocked
            try:
                attachment, attachment_name = clean_attachment(upload)
            except AttachmentError as error:
                return Response({"detail": str(error), "field": "attachment"}, status=status.HTTP_400_BAD_REQUEST)
        if Ticket.objects.filter(user=request.user, status__in=OPEN_STATES).count() >= MAX_OPEN_TICKETS:
            return Response({"detail": "You have many open tickets. Please reply on one of them instead.", "code": "too_many"},
                            status=status.HTTP_429_TOO_MANY_REQUESTS)
        ticket = None
        for _ in range(3):  # the unique number guards against two tickets taking the same number
            try:
                with transaction.atomic():
                    last = Ticket.objects.select_for_update().order_by("-number").first()
                    ticket = Ticket.objects.create(
                        number=(last.number if last else 0) + 1, user=request.user, business=business,
                        plan=plan, category=category, subject=subject, description=description,
                    )
                break
            except IntegrityError:
                continue
        if ticket is None:
            return Response({"detail": "Please try again."}, status=status.HTTP_409_CONFLICT)
        if attachment is not None:
            try:
                ticket.attachment.save(attachment.name, attachment, save=False)
                ticket.attachment_name = attachment_name
                ticket.save(update_fields=("attachment", "attachment_name", "updated_at"))
            except Exception:  # storage unreachable: keep the ticket, tell the person the file did not upload
                Ticket.objects.filter(pk=ticket.pk).update(attachment="", attachment_name="")
                ticket.attachment = ""
                ticket.attachment_name = ""
                row = ticket_row(ticket, with_events=True)
                row["attachment_error"] = "Your request was sent, but the attachment could not be uploaded."
                notify_admins_new_ticket(ticket)
                return Response(row, status=status.HTTP_201_CREATED)
        notify_admins_new_ticket(ticket)
        return Response(ticket_row(ticket, with_events=True), status=status.HTTP_201_CREATED)


class TicketAttachmentView(APIView):
    """The ticket's screenshot or PDF, for the person who opened it and super admins only."""

    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request, ticket_id):
        ticket = get_object_or_404(Ticket, id=ticket_id)
        if ticket.user_id != request.user.id and not is_super_admin(request.user):
            raise Http404
        if not ticket.attachment:
            raise Http404
        try:
            with default_storage.open(ticket.attachment.name, "rb") as handle:
                data = handle.read()
        except Exception:
            raise Http404
        content_type = mimetypes.guess_type(ticket.attachment.name)[0] or "application/octet-stream"
        response = HttpResponse(data, content_type=content_type)
        disposition = "inline" if content_type.startswith("image/") or content_type == "application/pdf" else "attachment"
        safe_name = (ticket.attachment_name or os.path.basename(ticket.attachment.name)).replace('"', "")
        response["Content-Disposition"] = f'{disposition}; filename="{safe_name}"'
        response["Cache-Control"] = "private, max-age=300"
        response["X-Content-Type-Options"] = "nosniff"
        response["Content-Security-Policy"] = "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'"
        return response


class TicketDetailView(APIView):
    """One ticket with its history. The person who opened it, or a super admin."""

    permission_classes = (permissions.IsAuthenticated,)

    def _ticket(self, request, ticket_id):
        ticket = get_object_or_404(Ticket.objects.select_related("business", "user"), id=ticket_id)
        if ticket.user_id != request.user.id and not is_super_admin(request.user):
            return None
        return ticket

    def get(self, request, ticket_id):
        ticket = self._ticket(request, ticket_id)
        if ticket is None:
            return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response(ticket_row(ticket, with_events=True, for_staff=is_super_admin(request.user)))


class TicketReplyView(APIView):
    """The ticket owner replies ({body}) or closes it ({close: true}). A reply reopens a resolved ticket."""

    permission_classes = (permissions.IsAuthenticated,)

    @transaction.atomic
    def post(self, request, ticket_id):
        ticket = get_object_or_404(Ticket.objects.select_for_update(), id=ticket_id, user=request.user)
        body = _clean(request.data.get("body"), 4000)
        if request.data.get("close") is True:
            _set_status(ticket, Ticket.Status.CLOSED, request.user, staff=False)
        elif not body:
            return Response({"detail": "Write a message first."}, status=status.HTTP_400_BAD_REQUEST)
        elif ticket.status == Ticket.Status.CLOSED:
            return Response({"detail": "This ticket is closed. Please open a new one."}, status=status.HTTP_409_CONFLICT)
        if body:
            TicketEvent.objects.create(ticket=ticket, author=request.user, staff=False, body=body)
            if ticket.status in (Ticket.Status.WAITING, Ticket.Status.RESOLVED):
                _set_status(ticket, Ticket.Status.OPEN, request.user, staff=False)
        ticket.save()
        return Response(ticket_row(ticket, with_events=True))


class AdminTicketsView(APIView):
    permission_classes = (IsSuperAdmin,)

    def get(self, request):
        tickets = Ticket.objects.select_related("business", "user")
        wanted = request.query_params.get("status")
        if wanted == "active":
            tickets = tickets.filter(status__in=OPEN_STATES)
        elif wanted in Ticket.Status.values:
            tickets = tickets.filter(status=wanted)
        return Response([ticket_row(ticket, for_staff=True) for ticket in tickets.order_by("-updated_at")[:300]])


class AdminTicketActionView(APIView):
    """Reply as the MySobo team and/or change the status. Body: {body?, status?}."""

    permission_classes = (IsSuperAdmin,)

    @transaction.atomic
    def post(self, request, ticket_id):
        ticket = get_object_or_404(Ticket.objects.select_for_update(of=("self",)).select_related("user", "business"), id=ticket_id)
        body = _clean(request.data.get("body"), 4000)
        new_status = request.data.get("status")
        if new_status is not None and new_status not in Ticket.Status.values:
            return Response({"detail": "Choose a valid status."}, status=status.HTTP_400_BAD_REQUEST)
        changed = []
        priority = request.data.get("priority")
        if priority is not None:
            if priority not in Ticket.Priority.values:
                return Response({"detail": "Choose a valid priority."}, status=status.HTTP_400_BAD_REQUEST)
            if priority != ticket.priority:
                ticket.priority = priority
                changed.append(f"priority {priority}")
        if "assigned_to" in request.data:
            assignee = staff_member(request.data.get("assigned_to"))
            if assignee is False:
                return Response({"detail": "Assign the ticket to a Super Admin."}, status=status.HTTP_400_BAD_REQUEST)
            if (assignee.pk if assignee else None) != ticket.assigned_to_id:
                ticket.assigned_to = assignee
                changed.append(f"assigned to {_name(assignee)}" if assignee else "unassigned")
        if not body and not new_status and not changed:
            return Response({"detail": "Write a reply or choose a status."}, status=status.HTTP_400_BAD_REQUEST)
        if changed:
            TicketEvent.objects.create(ticket=ticket, author=request.user, staff=True, kind=TicketEvent.Kind.STATUS,
                                       body="Team note: " + ", ".join(changed), from_status=ticket.status, to_status=ticket.status)
        reply_event = status_event = None
        if body:
            reply_event = TicketEvent.objects.create(ticket=ticket, author=request.user, staff=True, body=body)
            if not new_status and ticket.status == Ticket.Status.OPEN:
                new_status = Ticket.Status.WAITING
        if new_status:
            status_event = _set_status(ticket, new_status, request.user, staff=True)
        ticket.save()
        # Tell the person: resolved (with the full answer), a new reply, or work started.
        if status_event is not None and ticket.status == Ticket.Status.RESOLVED:
            transaction.on_commit(lambda: notify_ticket_update(ticket, status_event.id, resolved=True, reply=body))
        elif reply_event is not None:
            transaction.on_commit(lambda: notify_ticket_update(ticket, reply_event.id, reply=body))
        elif status_event is not None and ticket.status == Ticket.Status.IN_PROGRESS:
            transaction.on_commit(lambda: notify_ticket_update(ticket, status_event.id, in_progress=True))
        AuditLog.objects.create(actor=request.user, action="ticket_updated", target_type="Ticket", target_id=str(ticket.id),
                                after={"ticket": ticket.code, "status": ticket.status, "replied": bool(body)})
        return Response(ticket_row(ticket, with_events=True, for_staff=True))
