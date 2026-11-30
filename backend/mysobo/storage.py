"""Media storage on a private Supabase bucket.

The bucket also holds invoice PDFs, so it must stay private. Public images
(business photos, logos, covers, avatars, category art) are streamed through
/api/media/<name> instead of Supabase's public URL, which answers
"Bucket not found" for private buckets. Anything outside PUBLIC_PREFIXES,
such as invoices/, is never served there.
"""
from urllib.parse import quote

from storages.backends.s3 import S3Storage

PUBLIC_PREFIXES = (
    "business-photos/", "business-logos/", "business-covers/", "avatars/", "products/",
    "category-icons/", "category-images/", "subcategory-icons/", "subcategory-images/",
)


def is_public(name):
    return bool(name) and ".." not in name.split("/") and name.startswith(PUBLIC_PREFIXES)


class PrivateBucketStorage(S3Storage):
    def url(self, name, parameters=None, expire=None, http_method=None):
        return f"/api/media/{quote(name)}"
