"""Supporting documents and the Verified tick.

Owners upload documents (PDF or photo) that prove the business is real: GST certificate,
Udyam, shop registration, FSSAI for food, and so on. A Pro or Premium owner with at least one
document can ask for the Verified tick. An admin checks the documents and gives the tick;
it shows only while the business is on a paid plan. Payment alone never gives it, and Free
listings never show it.
"""
import os
import uuid

from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.db import transaction
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from billing.limits import PAID_PLANS, document_limit
from mysobo.uploads import uploads_unavailable

from .models import AuditLog, Business, BusinessDocument
from .permissions import IsSuperAdmin, is_super_admin
from .serializers import shows_verified

MAX_DOCUMENT_BYTES = 5 * 1024 * 1024
DOCUMENT_TYPES = {".pdf": "application/pdf", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png"}
Kind = BusinessDocument.Kind

# Which documents a business of this kind usually has in India. Matched on words in the
# category and subcategory names; every business can also use GST, Udyam and shop registration.
INDUSTRY_DOCUMENTS = (
    (("food", "restaurant", "cafe", "bakery", "sweet", "catering", "tiffin", "grocery", "kirana", "dairy", "juice", "snack"),
     [Kind.FSSAI]),
    (("pharma", "chemist", "medical store", "medicine", "drug"), [Kind.DRUG]),
    (("doctor", "clinic", "hospital", "dental", "dentist", "physio", "diagnostic", "laborator", "patholog", "health", "ayurved", "homeo",
      "eye", "skin", "nursing"), [Kind.CLINIC, Kind.MEDICAL]),
    (("manufactur", "factory", "industr", "fabricat", "printing", "workshop"), [Kind.FACTORY, Kind.POLLUTION]),
    (("school", "tuition", "coaching", "classes", "academy", "institute", "preschool", "play school", "education"),
     [Kind.EDUCATION]),
    (("lawyer", "advocate", "chartered", "ca ", "architect", "consultant", "account"), [Kind.PROFESSIONAL]),
    (("hotel", "banquet", "hall", "gym", "cinema", "hostel", "pg "), [Kind.FIRE, Kind.TRADE]),
)
COMMON = [Kind.GST, Kind.UDYAM, Kind.SHOP, Kind.TRADE]


def recommended_documents(business):
    """[{kind, label, industry}] for this business: industry-specific ones first."""
    words = " ".join(filter(None, [
        business.category.name if business.category_id else "", business.category.slug if business.category_id else "",
        business.subcategory.name if business.subcategory_id else "",
    ])).lower().replace("-", " ") + " "
    industry = []
    for keywords, kinds in INDUSTRY_DOCUMENTS:
        if any(word in words for word in keywords):
            industry += [kind for kind in kinds if kind not in industry]
    rows = [{"kind": kind.value, "label": kind.label, "industry": True} for kind in industry]
    rows += [{"kind": kind.value, "label": kind.label, "industry": False} for kind in COMMON if kind not in industry]
    return rows


def document_row(document):
    return {
        "id": str(document.id), "kind": document.kind, "kind_label": document.get_kind_display(), "number": document.number,
        "name": document.original_name, "size": document.size, "content_type": document.content_type,
        "status": document.status, "note": document.note, "created_at": document.created_at,
        "reviewed_at": document.reviewed_at, "url": f"/api/documents/{document.id}/file/",
    }


def badge_state(business):
    """What the owner sees about the Verified tick, and whether they can ask for it now."""
    documents = list(business.documents.all())
    paid = business.plan in PAID_PLANS
    blocked = ("free_plan" if not paid else "no_documents" if not documents else
               "requested" if business.badge_requested_at else "verified" if shows_verified(business) else "")
    return {
        "plan": business.plan, "verified": shows_verified(business), "verified_badge": business.verified_badge,
        "badge_requested_at": business.badge_requested_at, "badge_note": business.badge_note,
        "can_request": not blocked, "blocked": blocked,
        "accepted_documents": sum(1 for item in documents if item.status == BusinessDocument.Status.ACCEPTED),
    }


def clean_document(upload):
    """(ContentFile, content_type) for a PDF, JPG or PNG up to 5 MB, checked by its content."""
    name = upload.name or "document"
    extension = os.path.splitext(name)[1].lower()
    if extension not in DOCUMENT_TYPES:
        raise ValueError("Use a PDF, JPG or PNG file.")
    if upload.size > MAX_DOCUMENT_BYTES:
        raise ValueError("The file is larger than 5 MB.")
    if extension == ".pdf":
        data = upload.read()
        if not data.startswith(b"%PDF-"):
            raise ValueError("This file is not a readable PDF.")
        return ContentFile(data, name=f"{uuid.uuid4().hex}.pdf"), "application/pdf"
    from .photo_views import PhotoError, clean_image

    try:
        content = clean_image(upload)  # re-encoded: strips location data and rejects fake images
    except PhotoError as error:
        raise ValueError(str(error).split(": ", 1)[-1]) from error
    return content, DOCUMENT_TYPES.get(os.path.splitext(content.name)[1], "image/jpeg")


def owned(request, business_id, lock=False):
    queryset = Business.objects.select_for_update() if lock else Business.objects.select_related("category", "subcategory")
    return get_object_or_404(queryset, id=business_id, deleted_at__isnull=True, members__user=request.user)


class OwnerDocumentsView(APIView):
    """GET ?business_id=: documents, the ones recommended for this industry, and the Verified tick state.
    POST multipart {business_id, kind, number?, file}: add a document."""

    permission_classes = (permissions.IsAuthenticated,)
    parser_classes = (MultiPartParser, FormParser)

    def get(self, request):
        business = owned(request, request.query_params.get("business_id"))
        return Response(self._body(business))

    def _body(self, business):
        return {
            "documents": [document_row(item) for item in business.documents.all()],
            "recommended": recommended_documents(business),
            "limit": document_limit(business.plan),
            **badge_state(business),
        }

    def post(self, request):
        unavailable = uploads_unavailable()
        if unavailable:
            return unavailable
        kind = request.data.get("kind")
        if kind not in Kind.values:
            return Response({"detail": "Choose the document type.", "code": "kind"}, status=status.HTTP_400_BAD_REQUEST)
        upload = request.FILES.get("file")
        if upload is None:
            return Response({"detail": "Choose a file.", "code": "no_file"}, status=status.HTTP_400_BAD_REQUEST)
        with transaction.atomic():
            business = owned(request, request.data.get("business_id"), lock=True)
            limit = document_limit(business.plan)
            if business.documents.count() >= limit:
                return Response({"detail": f"Your plan keeps up to {limit} documents. Remove one first.", "code": "document_limit",
                                 "limit": limit}, status=status.HTTP_403_FORBIDDEN)
            try:
                content, content_type = clean_document(upload)
            except ValueError as error:
                return Response({"detail": str(error), "code": "bad_file"}, status=status.HTTP_400_BAD_REQUEST)
            document = BusinessDocument(
                business=business, kind=kind, number=" ".join(str(request.data.get("number", "")).split())[:60],
                original_name=os.path.basename(upload.name or "")[:200], content_type=content_type, size=content.size,
                uploaded_by=request.user,
            )
            document.file.save(content.name, content, save=False)
            document.save()
        business = Business.objects.select_related("category", "subcategory").get(pk=business.pk)
        return Response(self._body(business), status=status.HTTP_201_CREATED)


class OwnerDocumentView(APIView):
    """DELETE a document that is not the accepted proof behind a Verified tick."""

    permission_classes = (permissions.IsAuthenticated,)

    def delete(self, request, document_id):
        document = get_object_or_404(BusinessDocument.objects.select_related("business"), id=document_id,
                                     business__members__user=request.user)
        business = document.business
        accepted = business.documents.filter(status=BusinessDocument.Status.ACCEPTED)
        if business.verified_badge and document.status == BusinessDocument.Status.ACCEPTED and accepted.count() == 1:
            return Response({"detail": "This document is the proof behind your Verified tick, so it stays.", "code": "proof"},
                            status=status.HTTP_409_CONFLICT)
        stored = document.file.name
        document.delete()
        try:
            default_storage.delete(stored)
        except Exception:
            pass
        return Response(status=status.HTTP_204_NO_CONTENT)


class DocumentFileView(APIView):
    """Open a document: the business's members and super admins only."""

    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request, document_id):
        document = get_object_or_404(BusinessDocument.objects.select_related("business"), id=document_id)
        if not (is_super_admin(request.user) or document.business.members.filter(user=request.user).exists()):
            return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
        try:
            with default_storage.open(document.file.name, "rb") as handle:
                data = handle.read()
        except Exception:
            return Response({"detail": "The file could not be opened.", "code": "missing"}, status=status.HTTP_404_NOT_FOUND)
        response = HttpResponse(data, content_type=document.content_type or "application/octet-stream")
        extension = os.path.splitext(document.file.name)[1]
        response["Content-Disposition"] = f'inline; filename="{document.kind}-{str(document.id)[:8]}{extension}"'
        response["X-Content-Type-Options"] = "nosniff"
        response["Cache-Control"] = "private, no-store"
        return response


class OwnerBadgeRequestView(APIView):
    """POST {business_id}: ask the MySobo team for the Verified tick (Pro or Premium, with a document)."""

    permission_classes = (permissions.IsAuthenticated,)

    @transaction.atomic
    def post(self, request):
        business = owned(request, request.data.get("business_id"), lock=True)
        state = badge_state(business)
        if not state["can_request"]:
            messages = {
                "free_plan": "The Verified tick is part of the Pro and Premium plans.",
                "no_documents": "Upload at least one supporting document first.",
                "requested": "Your request is already with the MySobo team.",
                "verified": "This business is already verified.",
            }
            return Response({"detail": messages[state["blocked"]], "code": state["blocked"]}, status=status.HTTP_409_CONFLICT)
        business.badge_requested_at = timezone.now()
        business.badge_note = ""
        business.save(update_fields=("badge_requested_at", "badge_note", "updated_at"))
        AuditLog.objects.create(actor=request.user, action="badge_requested", target_type="Business", target_id=str(business.id),
                                after={"business": business.name, "plan": business.plan})
        from accounts.notify import ADMIN_VERIFICATION, notify, super_admins

        notify(super_admins(), "badge_requested", f"badge-request:{business.id}:{business.badge_requested_at.isoformat()}",
               f"{business.name} asks for the Verified tick", "Check the documents and decide.", ADMIN_VERIFICATION)
        return Response(badge_state(business))


def admin_row(business):
    return {
        "id": str(business.id), "name": business.name, "slug": business.slug, "plan": business.plan,
        "category": business.category.name if business.category_id else "",
        "phone": business.phone, "address": business.address, "gst_number": business.gst_number,
        "verification_level": business.verification_level, "hidden": business.hidden,
        "documents": [document_row(item) for item in business.documents.all()],
        **badge_state(business),
    }


class AdminBadgeQueueView(APIView):
    """GET: businesses asking for the Verified tick, then those that have it (to revoke)."""

    permission_classes = (IsSuperAdmin,)

    def get(self, request):
        base = Business.objects.filter(deleted_at__isnull=True).select_related("category").prefetch_related("documents")
        waiting = base.filter(badge_requested_at__isnull=False).order_by("badge_requested_at")[:100]
        verified = base.filter(verified_badge=True).order_by("name")[:200]
        return Response({"waiting": [admin_row(item) for item in waiting], "verified": [admin_row(item) for item in verified]})


class AdminBusinessDocumentsView(APIView):
    """GET: one listing's documents, for the team reviewing it in the approval queue."""

    permission_classes = (IsSuperAdmin,)

    def get(self, request, business_id):
        business = get_object_or_404(Business, id=business_id, deleted_at__isnull=True)
        rows = [document_row(item) for item in business.documents.order_by("-created_at")]
        from billing.models import SubscriptionRequest
        asked = SubscriptionRequest.objects.filter(business=business, status=SubscriptionRequest.Status.PENDING).values_list(
            "requested_plan", flat=True).first()
        return Response({"plan": business.plan, "paid": business.plan in PAID_PLANS, "requested_plan": asked or "",
                         "verified": shows_verified(business), "documents": rows})


class AdminDocumentReviewView(APIView):
    """POST {decision: accept|reject, note?} on one document."""

    permission_classes = (IsSuperAdmin,)

    @transaction.atomic
    def post(self, request, document_id):
        document = get_object_or_404(BusinessDocument.objects.select_for_update().select_related("business"), id=document_id)
        decision = request.data.get("decision")
        if decision not in ("accept", "reject"):
            return Response({"detail": "Decision must be accept or reject."}, status=status.HTTP_400_BAD_REQUEST)
        document.status = BusinessDocument.Status.ACCEPTED if decision == "accept" else BusinessDocument.Status.REJECTED
        document.note = str(request.data.get("note", ""))[:500]
        document.reviewed_by = request.user
        document.reviewed_at = timezone.now()
        document.save(update_fields=("status", "note", "reviewed_by", "reviewed_at"))
        AuditLog.objects.create(actor=request.user, action=f"document_{decision}", target_type="BusinessDocument",
                                target_id=str(document.id), after={"business": document.business.name, "kind": document.kind})
        return Response(document_row(document))


class AdminBadgeView(APIView):
    """POST {decision: grant|reject|revoke, note?}. Grant needs a Pro or Premium plan and an accepted document."""

    permission_classes = (IsSuperAdmin,)

    @transaction.atomic
    def post(self, request, business_id):
        business = get_object_or_404(Business.objects.select_for_update(), id=business_id, deleted_at__isnull=True)
        decision = request.data.get("decision")
        note = str(request.data.get("note", ""))[:500]
        if decision == "grant":
            if business.plan not in PAID_PLANS:
                return Response({"detail": "Only Pro and Premium businesses can be verified.", "code": "free_plan"},
                                status=status.HTTP_409_CONFLICT)
            if not business.documents.filter(status=BusinessDocument.Status.ACCEPTED).exists():
                return Response({"detail": "Accept at least one supporting document first.", "code": "no_accepted_document"},
                                status=status.HTTP_409_CONFLICT)
            business.verified_badge = True
            business.badge_note = ""
        elif decision in ("reject", "revoke"):
            if decision == "reject" and not note:
                return Response({"detail": "Tell the owner what is missing.", "code": "note"}, status=status.HTTP_400_BAD_REQUEST)
            business.verified_badge = False
            business.badge_note = note
        else:
            return Response({"detail": "Decision must be grant, reject or revoke."}, status=status.HTTP_400_BAD_REQUEST)
        business.badge_requested_at = None
        business.save(update_fields=("verified_badge", "badge_note", "badge_requested_at", "updated_at"))
        AuditLog.objects.create(actor=request.user, action=f"badge_{decision}", target_type="Business", target_id=str(business.id),
                                after={"business": business.name, "plan": business.plan, "note": note})
        from accounts.notify import notify, business_owners

        stamp = timezone.now().isoformat()
        link = "/sobo/business-owner/documents"
        if decision == "grant":
            notify(business_owners(business), "badge_granted", f"badge:{business.id}:{stamp}",
                   f"{business.name} is now Verified", "The Verified tick shows on your listing.", link)
        else:
            notify(business_owners(business), "badge_declined", f"badge:{business.id}:{stamp}",
                   f"Verified tick for {business.name}: not yet" if decision == "reject" else f"Verified tick removed from {business.name}",
                   note or "Open Documents to see what is needed.", link)
        business = Business.objects.select_related("category").prefetch_related("documents").get(pk=business.pk)
        return Response(admin_row(business))
