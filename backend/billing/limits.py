"""What each plan allows. Stored on PlanPrice and editable by super admins."""

DEFAULT_LIMITS = {
    "free": {"max_photos": 3, "max_active_offers": 1, "max_catalog_items": 3, "max_item_photos": 1,
             "description_words": 200, "max_documents": 3},
    "pro": {"max_photos": 20, "max_active_offers": 5, "max_catalog_items": 10, "max_item_photos": 3,
            "description_words": 1000, "max_documents": 10},
    "premium": {"max_photos": 100, "max_active_offers": 20, "max_catalog_items": 50, "max_item_photos": 6,
                "description_words": 0, "max_documents": 25},
}
LIMIT_FIELDS = tuple(DEFAULT_LIMITS["free"])
PAID_PLANS = ("pro", "premium")


def _limit(plan, field):
    from .models import PlanPrice

    row = PlanPrice.objects.filter(plan=plan).only(field).first()
    if row is not None:
        return getattr(row, field)
    return DEFAULT_LIMITS.get(plan, DEFAULT_LIMITS["free"])[field]


def plan_limits(plan):
    """Every limit of a plan in one query."""
    from .models import PlanPrice

    row = PlanPrice.objects.filter(plan=plan).first()
    base = DEFAULT_LIMITS.get(plan, DEFAULT_LIMITS["free"])
    return {field: getattr(row, field) if row is not None else base[field] for field in LIMIT_FIELDS}


def photo_limit(plan):
    return _limit(plan, "max_photos")


def active_offer_limit(plan):
    return _limit(plan, "max_active_offers")


def catalog_limit(plan):
    return _limit(plan, "max_catalog_items")


def item_photo_limit(plan):
    return _limit(plan, "max_item_photos")


def description_word_limit(plan):
    """Words allowed in the description; 0 = no limit."""
    return _limit(plan, "description_words")


def document_limit(plan):
    return _limit(plan, "max_documents")


def count_words(text):
    return len((text or "").split())
