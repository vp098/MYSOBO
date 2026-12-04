"""Enquiries from residents to a business, the owner's lead tracker, and the owner's analytics extras."""
import re
from datetime import timedelta

from django.db.models import Count
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.dateparse import parse_date
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from billing.limits import count_words, plan_limits

from .models import Business, BusinessProduct, BusinessService, Enquiry, Event


class EnquiryThrottle(ScopedRateThrottle):
    scope = "enquiry"


def enquiry_row(item):
    subject = item.product or item.service
    return {
        "id": str(item.id), "business_id": str(item.business_id), "business": item.business.name,
        "name": item.name, "phone": item.phone, "message": item.message, "status": item.status,
        "owner_note": item.owner_note, "follow_up_on": item.follow_up_on,
        "item": {"id": str(subject.id), "type": "product" if item.product_id else "service", "name": subject.name} if subject else None,
        "created_at": item.created_at, "updated_at": item.updated_at,
    }


class SendEnquiryView(APIView):
    """POST {name, phone, message, product_id?, service_id?}: a signed-in resident asks a business something.
    The owners get a notification and the enquiry lands in their lead list."""

    permission_classes = (permissions.IsAuthenticated,)
    throttle_classes = (EnquiryThrottle,)

    def post(self, request, business_id):
        business = get_object_or_404(Business, id=business_id, deleted_at__isnull=True, hidden=False)
        if business.members.filter(user=request.user).exists():
            return Response({"detail": "This is your own business.", "code": "own_business"}, status=status.HTTP_400_BAD_REQUEST)
        name = " ".join(str(request.data.get("name", "")).split())[:120]
        phone = re.sub(r"\D", "", str(request.data.get("phone", "")))[-10:]
        message = str(request.data.get("message", "")).strip()[:1000]
        errors = {}
        if len(name) < 2:
            errors["name"] = "Enter your name."
        if len(phone) != 10 or phone[0] not in "6789":
            errors["phone"] = "Enter a 10-digit mobile number."
        if len(message) < 5:
            errors["message"] = "Write what you would like to know."
        if errors:
            return Response({"detail": next(iter(errors.values())), "errors": errors}, status=status.HTTP_400_BAD_REQUEST)
        product = service = None
        if request.data.get("product_id"):
            product = BusinessProduct.objects.filter(id=request.data["product_id"], business=business, active=True).first()
        if request.data.get("service_id"):
            service = BusinessService.objects.filter(id=request.data["service_id"], business=business, active=True).first()
        since = timezone.now() - timedelta(minutes=10)
        if Enquiry.objects.filter(business=business, user=request.user, created_at__gte=since).exists():
            return Response({"detail": "You sent an enquiry to this business a moment ago. They will get back to you.",
                             "code": "duplicate"}, status=status.HTTP_429_TOO_MANY_REQUESTS)
        enquiry = Enquiry.objects.create(business=business, user=request.user, name=name, phone=phone, message=message,
                                         product=product, service=service)
        Event.objects.create(business=business, user=request.user, type="enquiry")
        from accounts.notify import business_owners, notify

        about = f" about {(product or service).name}" if (product or service) else ""
        notify(business_owners(business), "enquiry_new", f"enquiry:{enquiry.id}", f"New enquiry{about} from {name}",
               message[:160], "/sobo/business-owner/enquiries")
        return Response({"id": str(enquiry.id), "status": "sent"}, status=status.HTTP_201_CREATED)


class OwnerEnquiriesView(APIView):
    """GET ?business_id=&status=: enquiries to your businesses, newest first, with counts per status."""

    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request):
        mine = Enquiry.objects.filter(business__members__user=request.user, business__deleted_at__isnull=True)
        if request.query_params.get("business_id"):
            mine = mine.filter(business_id=request.query_params["business_id"])
        counts = dict(mine.values_list("status").annotate(n=Count("id")).values_list("status", "n"))
        wanted = request.query_params.get("status")
        rows = mine.filter(status=wanted) if wanted in Enquiry.Status.values else mine
        rows = rows.select_related("business", "product", "service").distinct()[:300]
        today = timezone.localdate()
        due = mine.filter(follow_up_on__lte=today).exclude(status__in=(Enquiry.Status.WON, Enquiry.Status.LOST)).count()
        return Response({"results": [enquiry_row(item) for item in rows],
                         "counts": {key: counts.get(key, 0) for key in Enquiry.Status.values}, "follow_ups_due": due})


class OwnerEnquiryView(APIView):
    """PATCH {status?, owner_note?, follow_up_on?} on one enquiry to your business."""

    permission_classes = (permissions.IsAuthenticated,)

    def patch(self, request, enquiry_id):
        enquiry = get_object_or_404(Enquiry.objects.select_related("business", "product", "service"), id=enquiry_id,
                                    business__members__user=request.user)
        fields = []
        if "status" in request.data:
            if request.data["status"] not in Enquiry.Status.values:
                return Response({"detail": "Choose a valid status."}, status=status.HTTP_400_BAD_REQUEST)
            enquiry.status = request.data["status"]
            fields.append("status")
        if "owner_note" in request.data:
            enquiry.owner_note = str(request.data["owner_note"] or "").strip()[:2000]
            fields.append("owner_note")
        if "follow_up_on" in request.data:
            value = request.data["follow_up_on"]
            day = parse_date(str(value)) if value else None
            if value and day is None:
                return Response({"detail": "Enter a valid date."}, status=status.HTTP_400_BAD_REQUEST)
            enquiry.follow_up_on = day
            fields.append("follow_up_on")
        if not fields:
            return Response({"detail": "Nothing to change."}, status=status.HTTP_400_BAD_REQUEST)
        enquiry.save(update_fields=[*fields, "updated_at"])
        return Response(enquiry_row(enquiry))


class OwnerUsageView(APIView):
    """GET ?business_id=: what the plan allows and how much is used (photos, offers, products and
    services, description words, documents), so the dashboard can show what is left."""

    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request):
        from .manage_views import catalog_count
        from .portal_views import _live_offers

        business = get_object_or_404(Business, id=request.query_params.get("business_id"), deleted_at__isnull=True,
                                     members__user=request.user)
        limits = plan_limits(business.plan)
        used = {
            "max_photos": business.photos.count(),
            "max_active_offers": _live_offers(business).count(),
            "max_catalog_items": catalog_count(business),
            "max_documents": business.documents.count(),
            "description_words": count_words(business.description),
        }
        return Response({"plan": business.plan, "limits": limits, "used": used})


class OwnerInsightsView(APIView):
    """Last 30 days: website and map taps, shares and enquiries, and the most asked-about products and services."""

    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request):
        since = timezone.now() - timedelta(days=30)
        businesses = Business.objects.filter(members__user=request.user).values("id")
        if request.query_params.get("business_id"):
            businesses = businesses.filter(id=request.query_params["business_id"])
        kinds = ("website", "directions", "share", "enquiry")
        counts = dict(Event.objects.filter(business__in=businesses, type__in=kinds, created_at__gte=since)
                      .values_list("type").annotate(n=Count("id")).values_list("type", "n"))
        enquiries = Enquiry.objects.filter(business__in=businesses, created_at__gte=since)
        popular = []
        for field in ("product", "service"):
            rows = (enquiries.filter(**{f"{field}__isnull": False}).values(f"{field}__id", f"{field}__name")
                    .annotate(n=Count("id")).order_by("-n")[:5])
            popular += [{"id": str(row[f"{field}__id"]), "type": field, "name": row[f"{field}__name"], "enquiries": row["n"]} for row in rows]
        popular.sort(key=lambda row: -row["enquiries"])
        won = enquiries.filter(status=Enquiry.Status.WON).count()
        return Response({**{key: counts.get(key, 0) for key in kinds}, "popular": popular[:5],
                         "enquiries_30d": enquiries.count(), "converted_30d": won})
