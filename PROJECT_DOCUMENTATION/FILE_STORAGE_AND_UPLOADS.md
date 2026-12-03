# File storage and uploads

## Where files live

| Environment | Storage | Configured by |
|---|---|---|
| Production / previews | Supabase Storage bucket (private), through its S3 API | `SUPABASE_URL`, `SUPABASE_STORAGE_BUCKET`, `SUPABASE_STORAGE_REGION`, `SUPABASE_S3_ACCESS_KEY_ID`, `SUPABASE_S3_SECRET_ACCESS_KEY` |
| Local development | `backend/media/` on disk | `DJANGO_DEBUG=true`, no Supabase settings |

The bucket is **private** because it also holds invoice PDFs and support
attachments. Public images (photos, logos, covers, avatars, category images)
are served through `GET /api/media/<path>` (`mysobo/media_views.py`), which only
serves those public folders. Never make the bucket public.

## What is stored where (paths inside the bucket)

| Kind | Folder in the bucket | Model field | Public via `/api/media/` |
|---|---|---|---|
| Business photos | `business-photos/<business id>/<random>.jpg/png/webp` | `directory_businessphoto.path` | Yes |
| Cover and logo | Usually point at one of the business's photos; older uploads in `business-covers/`, `business-logos/` | `directory_business.cover_image`, `.logo` | Yes |
| Category images | `category-icons/`, `category-images/`, `subcategory-icons/`, `subcategory-images/` | `directory_category.icon_image`, `.image` (and subcategory) | Yes |
| Product images | `products/` | `directory_businessproduct.image` | Yes |
| Avatars | `avatars/` | `accounts_profile.avatar` | Yes |
| Tax invoice PDFs | `invoices/<number>.pdf` | `billing_invoice.pdf_path` | No: only `GET /api/invoices/<id>/pdf/` for members and admins |
| Support attachments | `support-attachments/` | `support_ticket.attachment` | No: only through the ticket endpoints |

Which folders count as public is decided by `mysobo.storage.is_public`; anything else answers 404 at `/api/media/`.

## Upload checks (`directory/photo_views.py`, `clean_image`)

1. The browser shrinks large photos first (`frontend/src/imageUpload.ts`) to stay under the hosting request limit.
2. The server accepts JPG, PNG or WebP up to 8 MB and 40 megapixels.
3. Pillow opens and re-encodes every image: rotated upright, at most 2000px,
   **EXIF removed** (including phone GPS location), random file name.
4. Plan limits: Free 3, Pro 20, Premium 100 photos (from `billing_planprice`).
5. Only members of the business can upload, replace, reorder or delete its photos.
6. Up to 10 files per request; progress is reported per file in the UI.

If storage is not configured, uploads return 503 "not set up yet" and
`/api/health/` names the missing settings.
