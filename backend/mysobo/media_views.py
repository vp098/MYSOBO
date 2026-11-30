import mimetypes

from django.core.files.storage import default_storage
from django.http import Http404, HttpResponse

from .storage import is_public

IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif", "image/svg+xml"}


def media_file(request, name):
    """Stream one public image from storage. Filenames are random per upload,
    so a long CDN cache is safe; a replaced photo gets a new name."""
    if not is_public(name):
        raise Http404
    content_type = mimetypes.guess_type(name)[0] or "application/octet-stream"
    if content_type not in IMAGE_TYPES:
        raise Http404
    try:
        with default_storage.open(name, "rb") as handle:
            data = handle.read()
    except (FileNotFoundError, OSError):
        raise Http404
    except Exception as error:  # botocore ClientError for a missing key
        if "NoSuchKey" in repr(error) or "404" in repr(error):
            raise Http404
        raise
    response = HttpResponse(data, content_type=content_type)
    response["Cache-Control"] = "public, max-age=86400, s-maxage=2592000, stale-while-revalidate=86400"
    response["X-Content-Type-Options"] = "nosniff"
    if content_type == "image/svg+xml":
        response["Content-Security-Policy"] = "default-src 'none'; style-src 'unsafe-inline'"
    return response
