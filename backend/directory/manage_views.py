"""Owner catalog management, admin catalog moderation and admin user management."""
import uuid
from decimal import Decimal, InvalidOperation

from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import AdminRole, Profile

from .models import AuditLog, Business, BusinessProduct, BusinessService, CatalogPhoto, Subcategory
from .permissions import IsSuperAdmin

from billing.limits import catalog_limit, count_words  # noqa: E402

User = get_user_model()
# One product or service is described in at most this many words, on every plan.
ITEM_DESCRIPTION_WORDS = 300
MODELS = {"service": BusinessService, "product": BusinessProduct}


MAX_SPECS = 20


def clean_specs(value):
    """[{label, value}] with at most MAX_SPECS rows; empty rows dropped."""
    if value in (None, ""):
        return []
    if not isinstance(value, list):
        raise ValueError("Specifications must be a list of label and value pairs.")
    rows = []
    for entry in value:
        if not isinstance(entry, dict):
            raise ValueError("Specifications must be a list of label and value pairs.")
        label = " ".join(str(entry.get("label", "")).split())[:60]
        text = " ".join(str(entry.get("value", "")).split())[:200]
        if label or text:
            if not label or not text:
                raise ValueError("Give every specification both a name and a value.")
            rows.append({"label": label, "value": text})
    if len(rows) > MAX_SPECS:
        raise ValueError(f"Add at most {MAX_SPECS} specifications.")
    return rows


def photo_urls(item, request=None):
    photos = []
    for photo in item.photos.all():
        try:
            url = photo.path.url
        except ValueError:
            continue
        photos.append({"id": str(photo.id), "url": request.build_absolute_uri(url) if request else url})
    return photos


def catalog_count(business):
    return BusinessService.objects.filter(business=business).count() + BusinessProduct.objects.filter(business=business).count()


def item_row(item, kind, request=None):
    row = {
        "id": str(item.id), "type": kind, "name": item.name, "description": item.description,
        "specs": item.specs or [], "photos": photo_urls(item, request),
        "business_id": str(item.business_id), "business": item.business.name, "business_slug": item.business.slug,
        "category": item.category.name if item.category_id else "", "category_id": str(item.category_id) if item.category_id else None,
        "subcategory": item.subcategory.name if item.subcategory_id else "",
        "subcategory_id": str(item.subcategory_id) if item.subcategory_id else None,
        "active": item.active, "available": item.available, "updated_at": item.updated_at,
    }
    if kind == "service":
        row.update(price_min=item.price_min, price_max=item.price_max, service_area=item.service_area)
    else:
        row.update(price=item.price, brand=item.brand, model=item.model)
    return row


def _money(value):
    if value in (None, ""):
        return None
    try:
        amount = Decimal(str(value))
    except InvalidOperation as error:
        raise ValueError("Enter a valid price.") from error
    if amount < 0:
        raise ValueError("Price cannot be negative.")
    return amount


def _is_uuid(value):
    try:
        uuid.UUID(str(value))
    except ValueError:
        return False
    return True


def _apply_changes(item, kind, data):
    fields = []
    for key in ("name", "description"):
        if key in data:
            value = " ".join(str(data[key]).split()) if key == "name" else str(data[key]).strip()
            if key == "name" and len(value) < 2:
                raise ValueError("Enter a name.")
            setattr(item, key, value[:200] if key == "name" else value[:4000])
            if key == "description" and count_words(value) > ITEM_DESCRIPTION_WORDS:
                raise ValueError(f"Keep the description to {ITEM_DESCRIPTION_WORDS} words.")
            fields.append(key)
    for key in ("active", "available"):
        if key in data:
            if not isinstance(data[key], bool):
                raise ValueError(f"{key} must be true or false.")
            setattr(item, key, data[key])
            fields.append(key)
    if "subcategory_id" in data:
        value = data["subcategory_id"]
        if value in (None, ""):
            item.subcategory = None
        else:
            supports = "supports_services" if kind == "service" else "supports_products"
            subcategory = Subcategory.objects.filter(
                id=value, category_id=item.category_id, active=True, approved=True, **{supports: True}).first()                 if _is_uuid(value) else None
            if subcategory is None:
                raise ValueError("Choose a subcategory in this item's category.")
            item.subcategory = subcategory
        fields.append("subcategory")
    if "specs" in data:
        item.specs = clean_specs(data["specs"])
        fields.append("specs")
    money_fields = ("price_min", "price_max") if kind == "service" else ("price",)
    for key in money_fields:
        if key in data:
            setattr(item, key, _money(data[key]))
            fields.append(key)
    if kind == "service" and item.price_min is not None and item.price_max is not None and item.price_max < item.price_min:
        raise ValueError("The highest price must be at least the lowest price.")
    return fields


class OwnerCatalogView(APIView):
    """All services and products (active or not) of a listing you manage. GET ?business_id="""

    permission_classes = (permissions.IsAuthenticated,)

    def get(self, request):
        business = get_object_or_404(Business, id=request.query_params.get("business_id"), members__user=request.user, deleted_at__isnull=True)
        rows = [item_row(item, "service", request) for item in BusinessService.objects.filter(business=business)
                .select_related("business", "category", "subcategory").prefetch_related("photos").order_by("name")]
        rows += [item_row(item, "product", request) for item in BusinessProduct.objects.filter(business=business)
                 .select_related("business", "category", "subcategory").prefetch_related("photos").order_by("name")]
        return Response(rows)


class OwnerCatalogItemView(APIView):
    """Edit (PATCH) or delete (DELETE) one of your own services or products."""

    permission_classes = (permissions.IsAuthenticated,)

    def _item(self, request, kind, item_id):
        model = MODELS.get(kind)
        if model is None:
            return None
        return get_object_or_404(model.objects.select_related("business", "category", "subcategory"), id=item_id, business__members__user=request.user)

    def patch(self, request, kind, item_id):
        item = self._item(request, kind, item_id)
        if item is None:
            return Response({"detail": "Unknown item type."}, status=status.HTTP_404_NOT_FOUND)
        try:
            fields = _apply_changes(item, kind, request.data)
        except ValueError as error:
            return Response({"detail": str(error)}, status=status.HTTP_400_BAD_REQUEST)
        if fields:
            item.save(update_fields=[*fields, "updated_at"])
        return Response(item_row(item, kind, request))

    def delete(self, request, kind, item_id):
        item = self._item(request, kind, item_id)
        if item is None:
            return Response({"detail": "Unknown item type."}, status=status.HTTP_404_NOT_FOUND)
        item.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class AdminCatalogView(APIView):
    """Every service and product. ?type=service|product, ?q=, ?status=active|inactive."""

    permission_classes = (IsSuperAdmin,)

    def get(self, request):
        kinds = [request.query_params["type"]] if request.query_params.get("type") in MODELS else list(MODELS)
        query = (request.query_params.get("q") or "").strip()
        wanted = request.query_params.get("status")
        rows = []
        for kind in kinds:
            items = MODELS[kind].objects.select_related("business", "category", "subcategory").prefetch_related("photos").filter(business__deleted_at__isnull=True)
            if query:
                items = items.filter(Q(name__icontains=query) | Q(business__name__icontains=query) | Q(category__name__icontains=query))
            if wanted == "active":
                items = items.filter(active=True)
            elif wanted == "inactive":
                items = items.filter(active=False)
            rows += [item_row(item, kind) for item in items.order_by("-updated_at")[:200]]
        rows.sort(key=lambda row: row["updated_at"], reverse=True)
        return Response(rows[:300])


class AdminCatalogItemView(APIView):
    """Switch a service or product on/off (PATCH {active}). Inappropriate or duplicate entries are switched off, not deleted."""

    permission_classes = (IsSuperAdmin,)

    def patch(self, request, kind, item_id):
        model = MODELS.get(kind)
        if model is None:
            return Response({"detail": "Unknown item type."}, status=status.HTTP_404_NOT_FOUND)
        item = get_object_or_404(model.objects.select_related("business", "category", "subcategory"), id=item_id)
        active = request.data.get("active")
        if not isinstance(active, bool):
            return Response({"detail": "active must be true or false."}, status=status.HTTP_400_BAD_REQUEST)
        item.active = active
        item.save(update_fields=["active", "updated_at"])
        AuditLog.objects.create(actor=request.user, action=f"{kind}_{'enabled' if active else 'disabled'}", target_type=model.__name__,
                                target_id=str(item.id), after={"name": item.name, "business": item.business.name, "active": active})
        return Response(item_row(item, kind))


class AdminUserUpdateView(APIView):
    """PATCH {active?, super_admin?, account_type?} for one person. Admins cannot lock themselves out."""

    permission_classes = (IsSuperAdmin,)

    @transaction.atomic
    def patch(self, request, user_id):
        user = get_object_or_404(User.objects.select_for_update(), id=user_id)
        changes = {}
        if "active" in request.data:
            active = request.data["active"]
            if not isinstance(active, bool):
                return Response({"detail": "active must be true or false."}, status=status.HTTP_400_BAD_REQUEST)
            if user.pk == request.user.pk and not active:
                return Response({"detail": "You cannot deactivate your own account."}, status=status.HTTP_400_BAD_REQUEST)
            user.is_active = active
            user.save(update_fields=["is_active"])
            changes["active"] = active
        if "super_admin" in request.data:
            grant = request.data["super_admin"]
            if not isinstance(grant, bool):
                return Response({"detail": "super_admin must be true or false."}, status=status.HTTP_400_BAD_REQUEST)
            if user.pk == request.user.pk and not grant:
                return Response({"detail": "You cannot remove your own Super Admin role."}, status=status.HTTP_400_BAD_REQUEST)
            if grant:
                AdminRole.objects.get_or_create(user=user, role=AdminRole.Role.SUPER_ADMIN, defaults={"created_by": request.user})
            else:
                AdminRole.objects.filter(user=user, role=AdminRole.Role.SUPER_ADMIN).delete()
            changes["super_admin"] = grant
        if "account_type" in request.data:
            kind = request.data["account_type"]
            if kind not in Profile.AccountType.values:
                return Response({"detail": "Choose resident or business owner."}, status=status.HTTP_400_BAD_REQUEST)
            Profile.objects.update_or_create(id=user, defaults={"account_type": kind})
            changes["account_type"] = kind
        if not changes:
            return Response({"detail": "Nothing to change."}, status=status.HTTP_400_BAD_REQUEST)
        AuditLog.objects.create(actor=request.user, action="user_updated", target_type="User", target_id=str(user.pk),
                                after={"email": user.email, **changes})
        return Response({"id": str(user.pk), **changes})


def invite_row(invite):
    return {
        "id": str(invite.id), "email": invite.email, "role": invite.role,
        "invited_by": invite.invited_by.email if invite.invited_by_id else "",
        "created_at": invite.created_at, "accepted_at": invite.accepted_at,
    }


class AdminInvitesView(APIView):
    """Super Admins invite another person as an admin by email.

    GET lists invitations. POST {email} invites: the role is given when that person signs in
    with Google and Google confirms the address, or at once if such an account exists already."""

    permission_classes = (IsSuperAdmin,)

    def get(self, request):
        from accounts.models import AdminInvite

        return Response([invite_row(item) for item in AdminInvite.objects.select_related("invited_by")[:200]])

    @transaction.atomic
    def post(self, request):
        from django.conf import settings
        from django.core.exceptions import ValidationError
        from django.core.validators import validate_email

        from accounts.admin_bootstrap import accept_admin_invites
        from accounts.models import AdminInvite, SocialIdentity

        email = str(request.data.get("email", "")).strip().lower()
        try:
            validate_email(email)
        except ValidationError:
            return Response({"detail": "Enter a valid email address.", "code": "invalid_email"}, status=status.HTTP_400_BAD_REQUEST)
        identity = SocialIdentity.objects.filter(email__iexact=email, email_verified=True, provider=SocialIdentity.Provider.GOOGLE).select_related("user").first()
        if identity and AdminRole.objects.filter(user=identity.user, role=AdminRole.Role.SUPER_ADMIN).exists():
            return Response({"detail": "This person is already an admin.", "code": "already_admin"}, status=status.HTTP_409_CONFLICT)
        invite, created = AdminInvite.objects.get_or_create(email=email, defaults={"invited_by": request.user})
        if not created and invite.accepted_at is None:
            return Response({"detail": "This email is already invited.", "code": "already_invited"}, status=status.HTTP_409_CONFLICT)
        if not created:  # accepted before, role removed since: invite again
            invite.accepted_at = None
            invite.accepted_user = None
            invite.invited_by = request.user
            invite.save(update_fields=("accepted_at", "accepted_user", "invited_by"))
        AuditLog.objects.create(actor=request.user, action="admin_invited", target_type="AdminInvite", target_id=str(invite.id),
                                after={"email": email})
        if identity and identity.user.is_active:
            accept_admin_invites(identity.user, email)
            invite.refresh_from_db()
            from accounts.notify import notify
            notify([identity.user], "admin_invited", f"admin-invite:{invite.id}:{invite.accepted_at.isoformat()}",
                   "You are now a MySobo admin", "Open the admin dashboard from the menu.", "/sobo/admin")
        emailed = False
        if getattr(settings, "EMAIL_HOST", ""):
            from django.core.mail import send_mail

            link = f"{settings.FRONTEND_URL.rstrip('/')}/login"
            try:
                send_mail(
                    "You are invited to MySobo as an admin",
                    f"Hello,\n\n{request.user.email or 'A MySobo admin'} invited you to help run MySobo, South Bopal.\n\n"
                    f"Sign in with Google using this email address ({email}) to start: {link}\n\nMySobo",
                    None, [email],
                )
                emailed = True
            except Exception:
                emailed = False
        return Response({**invite_row(invite), "emailed": emailed}, status=status.HTTP_201_CREATED)


class AdminInviteDetailView(APIView):
    """DELETE an invitation that has not been accepted yet."""

    permission_classes = (IsSuperAdmin,)

    def delete(self, request, invite_id):
        from accounts.models import AdminInvite

        invite = get_object_or_404(AdminInvite, id=invite_id)
        if invite.accepted_at is not None:
            return Response({"detail": "Already accepted. Remove the admin role from the person instead.", "code": "accepted"},
                            status=status.HTTP_409_CONFLICT)
        AuditLog.objects.create(actor=request.user, action="admin_invite_revoked", target_type="AdminInvite", target_id=str(invite.id),
                                after={"email": invite.email})
        invite.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class OwnerCatalogPhotosView(APIView):
    """POST a photo (multipart "file") to one of your products or services; the plan sets how many."""

    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request, kind, item_id):
        from billing.limits import item_photo_limit
        from mysobo.uploads import uploads_unavailable

        from .photo_views import PhotoError, clean_image

        model = MODELS.get(kind)
        if model is None:
            return Response({"detail": "Unknown item type."}, status=status.HTTP_404_NOT_FOUND)
        unavailable = uploads_unavailable()
        if unavailable:
            return unavailable
        with transaction.atomic():
            item = get_object_or_404(model.objects.select_for_update().select_related("business"), id=item_id,
                                     business__members__user=request.user, business__deleted_at__isnull=True)
            limit = item_photo_limit(item.business.plan)
            if item.photos.count() >= limit:
                return Response({"detail": f"Your plan allows {limit} photo(s) for each product or service.", "code": "item_photo_limit",
                                 "limit": limit}, status=status.HTTP_403_FORBIDDEN)
            upload = request.FILES.get("file")
            if upload is None:
                return Response({"detail": "Choose a photo.", "code": "no_file"}, status=status.HTTP_400_BAD_REQUEST)
            try:
                content = clean_image(upload)
            except PhotoError as error:
                return Response({"detail": str(error), "code": "bad_image"}, status=status.HTTP_400_BAD_REQUEST)
            photo = CatalogPhoto(**{kind: item}, sort=item.photos.count())
            photo.path.save(content.name, content, save=False)
            photo.save()
        item = model.objects.select_related("business", "category", "subcategory").prefetch_related("photos").get(id=item.id)
        return Response(item_row(item, kind, request), status=status.HTTP_201_CREATED)


class OwnerCatalogPhotoView(APIView):
    """DELETE one photo of your product or service."""

    permission_classes = (permissions.IsAuthenticated,)

    def delete(self, request, kind, item_id, photo_id):
        if kind not in MODELS:
            return Response({"detail": "Unknown item type."}, status=status.HTTP_404_NOT_FOUND)
        photo = get_object_or_404(CatalogPhoto, id=photo_id, **{f"{kind}_id": item_id, f"{kind}__business__members__user": request.user})
        stored = photo.path.name
        photo.delete()
        try:
            photo.path.storage.delete(stored)
        except Exception:
            pass  # the row is gone; a leftover file is harmless
        return Response(status=status.HTTP_204_NO_CONTENT)
