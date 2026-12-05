"""Media storage on a private Supabase bucket.

The bucket also holds invoice PDFs, so it must stay private. Public images
(business photos, logos, covers, avatars, category art) are streamed through
/api/media/<name> instead of Supabase's public URL, which answers
"Bucket not found" for private buckets. Anything outside PUBLIC_PREFIXES,
such as invoices/, is never served there.
"""
import mimetypes
import os
from urllib.parse import quote

from storages.backends.s3 import S3Storage

# Minimal Linux containers (such as Vercel Python) often omit .webp from /etc/mime.types,
# causing S3Storage to send application/octet-stream, which Supabase Storage rejects.
mimetypes.add_type("image/webp", ".webp")
mimetypes.add_type("image/jpeg", ".jpg")
mimetypes.add_type("image/jpeg", ".jpeg")
mimetypes.add_type("image/png", ".png")
mimetypes.add_type("application/pdf", ".pdf")

EXPLICIT_CONTENT_TYPES = {
    ".webp": "image/webp",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".pdf": "application/pdf",
}

PUBLIC_PREFIXES = (
    "business-photos/", "business-logos/", "business-covers/", "avatars/", "products/",
    "category-icons/", "category-images/", "subcategory-icons/", "subcategory-images/",
)


def is_public(name):
    return bool(name) and ".." not in name.split("/") and name.startswith(PUBLIC_PREFIXES)


class PrivateBucketStorage(S3Storage):
    def url(self, name, parameters=None, expire=None, http_method=None):
        return f"/api/media/{quote(name)}"

    def get_object_parameters(self, name):
        params = dict(super().get_object_parameters(name))
        ext = os.path.splitext(name)[1].lower()
        if ext in EXPLICIT_CONTENT_TYPES and "ContentType" not in params:
            params["ContentType"] = EXPLICIT_CONTENT_TYPES[ext]
        return params
