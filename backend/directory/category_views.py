"""Owner-added categories.

Owners pick from one shared list. When their kind of business is missing they
add it as a subcategory, under the closest main category if they choose one
or under the internal "Other" category if they do not (choosing a main
category is optional so adding a business never gets stuck); it is saved to the
shared list straight away so every owner can pick it. Names are compared
case- and space-insensitively, so "Mehndi Artist" and "mehndi  artist" are one
entry. Super Admins see everything owners added and can rename, hide or
restore it.
"""
import re
import uuid

from django.db import IntegrityError, transaction
from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from django.utils.text import slugify
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .models import AuditLog, Category, Subcategory
from .permissions import IsSuperAdmin

NAME_OK = re.compile(r"^[^\W_][\w &'.,()/+-]*$", re.UNICODE)


def clean_name(raw):
    name = " ".join(str(raw or "").split())
    if len(name) < 2 or len(name) > 60:
        return None, "Use 2 to 60 characters for the category name."
    lowered = name.lower()
    if "http" in lowered or "www." in lowered or "@" in name:
        return None, "A category name cannot contain links or email addresses."
    if not NAME_OK.match(name) or name.replace(" ", "").isdigit():
        return None, "Use letters, numbers and simple punctuation only."
    return name[0].upper() + name[1:], ""


def is_uuid(value):
    try:
        uuid.UUID(str(value))
        return True
    except ValueError:
        return False


UNCATEGORIZED_SLUG = "other"


def uncategorized_category():
    """The main category for owner-added names when no main category was chosen.

    Admins can later move or rename these from Admin > Categories."""
    category, _ = Category.objects.get_or_create(
        slug=UNCATEGORIZED_SLUG,
        defaults={"name": "Other", "priority": 999, "description": "Businesses whose owners did not choose a main category yet."},
    )
    if not category.active:
        category.active = True
        category.save(update_fields=["active"])
    return category


def category_row(sub, existing):
    return {
        "existing": existing,
        "category_id": str(sub.category_id),
        "subcategory_id": str(sub.id),
        "name": sub.name,
        "category": sub.category.name,
    }


def unavailable(name):
    return Response(
        {"detail": f"“{name}” is not available. Choose another category or contact support.", "code": "unavailable"},
        status=status.HTTP_409_CONFLICT,
    )


class OwnerCategoryCreateView(APIView):
    """POST {"name", "category_id"?}: add a missing category to the shared list,
    or get the existing one back if it is already there. Without a category_id
    the new entry goes under the internal "Other" category."""

    permission_classes = (permissions.IsAuthenticated,)
    throttle_classes = (ScopedRateThrottle,)
    throttle_scope = "category_suggest"

    def post(self, request):
        name, problem = clean_name(request.data.get("name"))
        if problem:
            return Response({"detail": problem, "code": "invalid"}, status=status.HTTP_400_BAD_REQUEST)
        raw_parent = request.data.get("category_id")
        if raw_parent in (None, ""):
            parent = uncategorized_category()
        else:
            parent = Category.objects.filter(id=raw_parent, active=True).first() if is_uuid(raw_parent) else None
            if parent is None:
                return Response({"detail": "That main category is not available. Choose another one or leave it empty.", "code": "invalid"},
                                status=status.HTTP_400_BAD_REQUEST)

        same_main = Category.objects.filter(name__iexact=name).first()
        if same_main:
            if not same_main.active:
                return unavailable(same_main.name)
            return Response({"existing": True, "category_id": str(same_main.id), "subcategory_id": "", "name": same_main.name, "category": same_main.name})
        twins = sorted(Subcategory.objects.select_related("category").filter(name__iexact=name),
                       key=lambda item: (item.category_id != parent.id, not item.active))
        twin = twins[0] if twins else None
        if twin:
            if not (twin.active and twin.approved and twin.category.active):
                return unavailable(twin.name)
            return Response(category_row(twin, True))

        base = slugify(name)[:45] or "category"
        try:
            with transaction.atomic():
                sub, made = Subcategory.objects.get_or_create(
                    category=parent, slug=base,
                    defaults={
                        "name": name, "approved": True, "active": True, "priority": 100,
                        "supports_services": parent.supports_services, "supports_products": parent.supports_products,
                        "suggested_by": request.user,
                    },
                )
        except IntegrityError:
            sub, made = Subcategory.objects.select_related("category").get(category=parent, slug=base), False
        if not made:
            if not (sub.active and sub.approved):
                return unavailable(sub.name)
            return Response(category_row(sub, True))
        AuditLog.objects.create(actor=request.user, action="category_added_by_owner", target_type="Subcategory",
                                target_id=str(sub.id), after={"name": sub.name, "category": parent.name})
        from accounts.notify import notify, super_admins
        notify(super_admins(), "category_added", f"category:{sub.id}", f"New category added: {sub.name}",
               f"Added under {parent.name} by {request.user.email or request.user.username}. Rename or hide it if needed.",
               "/sobo/admin/categories")
        return Response(category_row(sub, False), status=status.HTTP_201_CREATED)


class AdminOwnerCategoriesView(APIView):
    """GET owner-added categories; POST {"id", "action": "hide"|"restore"|"rename", "name"}."""

    permission_classes = (IsSuperAdmin,)

    def get(self, request):
        rows = (Subcategory.objects.filter(suggested_by__isnull=False).select_related("category", "suggested_by")
                .annotate(listings=Count("business", filter=Q(business__deleted_at__isnull=True), distinct=True))
                .order_by("-active", "category__name", "name"))
        return Response([{
            "id": str(item.id), "name": item.name, "category": item.category.name, "active": item.active,
            "listings": item.listings, "added_by": item.suggested_by.email or item.suggested_by.username,
        } for item in rows])

    def post(self, request):
        if not is_uuid(request.data.get("id")):
            return Response({"detail": "Unknown category.", "code": "invalid"}, status=status.HTTP_400_BAD_REQUEST)
        sub = get_object_or_404(Subcategory, id=request.data["id"], suggested_by__isnull=False)
        action = request.data.get("action")
        before = {"name": sub.name, "active": sub.active}
        if action in ("hide", "restore"):
            sub.active = action == "restore"
            sub.save(update_fields=["active"])
        elif action == "rename":
            name, problem = clean_name(request.data.get("name"))
            if problem:
                return Response({"detail": problem, "code": "invalid"}, status=status.HTTP_400_BAD_REQUEST)
            if Subcategory.objects.filter(name__iexact=name).exclude(id=sub.id).exists() or Category.objects.filter(name__iexact=name).exists():
                return Response({"detail": "A category with that name already exists.", "code": "duplicate"}, status=status.HTTP_409_CONFLICT)
            sub.name = name
            sub.save(update_fields=["name"])
        else:
            return Response({"detail": "Action must be hide, restore or rename.", "code": "invalid"}, status=status.HTTP_400_BAD_REQUEST)
        AuditLog.objects.create(actor=request.user, action=f"owner_category_{action}", target_type="Subcategory",
                                target_id=str(sub.id), before=before, after={"name": sub.name, "active": sub.active})
        return Response({"id": str(sub.id), "name": sub.name, "active": sub.active})
