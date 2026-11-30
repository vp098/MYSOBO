/*
 * Shrink photos in the browser before they are uploaded.
 *
 * The API runs on Vercel, which refuses request bodies over 4.5 MB with
 * "413 Request Entity Too Large". Phone photos are often 3-12 MB, so each
 * image is resized to at most 2000px on its longest side and re-encoded as
 * JPEG (or kept as PNG when it is small and has transparency, like a logo),
 * then sent one file per request. The server still checks and re-encodes
 * every image; this step only keeps each request well under the limit.
 */

const MAX_EDGE = 2000;
/** Stay far below Vercel's 4.5 MB body limit, multipart overhead included. */
export const MAX_UPLOAD_BYTES = 3_800_000;
/** Photos that already fit are sent untouched (no extra re-compression = no extra blur). */
const KEEP_AS_IS_BYTES = 2_500_000;
/** What a person may pick; anything larger is very unlikely to be a photo. */
export const MAX_PICK_BYTES = 40 * 1024 * 1024;

type Decoded = { source: CanvasImageSource; width: number; height: number; close: () => void };

async function decode(file: File): Promise<Decoded> {
  if ("createImageBitmap" in window) {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
    } catch { /* fall back to <img> (older Safari) */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
}

function hasTransparency(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const step = Math.max(1, Math.floor(Math.max(width, height) / 200));
  const { data } = ctx.getImageData(0, 0, width, height);
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      if (data[(y * width + x) * 4 + 3] < 250) return true;
    }
  }
  return false;
}

export class ImageTooLargeError extends Error {}
export class ImageUnreadableError extends Error {}

/** A copy of `file` that is at most 2000px and small enough to upload. */
export async function prepareImage(file: File): Promise<File> {
  if (file.size > MAX_PICK_BYTES) throw new ImageTooLargeError(file.name);
  let decoded: Decoded;
  try {
    decoded = await decode(file);
  } catch {
    // The browser cannot read it (for example HEIC on desktop Chrome): let the server decide if small enough.
    if (file.size <= MAX_UPLOAD_BYTES) return file;
    throw new ImageUnreadableError(file.name);
  }
  try {
    const { width, height } = decoded;
    const small = Math.max(width, height) <= MAX_EDGE;
    if (small && file.size <= KEEP_AS_IS_BYTES && /^image\/(jpeg|png|webp)$/.test(file.type)) return file;

    const scale = Math.min(1, MAX_EDGE / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(decoded.source, 0, 0, canvas.width, canvas.height);

    const base = file.name.replace(/\.[^.]+$/, "") || "photo";
    if (file.type === "image/png" && hasTransparency(ctx, canvas.width, canvas.height)) {
      const png = await toBlob(canvas, "image/png");
      if (png && png.size <= MAX_UPLOAD_BYTES) return new File([png], `${base}.png`, { type: "image/png" });
    }
    // Flatten onto white so transparent areas do not turn black in JPEG.
    const flat = document.createElement("canvas");
    flat.width = canvas.width;
    flat.height = canvas.height;
    const flatCtx = flat.getContext("2d")!;
    flatCtx.fillStyle = "#ffffff";
    flatCtx.fillRect(0, 0, flat.width, flat.height);
    flatCtx.drawImage(canvas, 0, 0);
    for (const quality of [0.92, 0.86, 0.78, 0.68, 0.58]) {
      const jpeg = await toBlob(flat, "image/jpeg", quality);
      if (jpeg && jpeg.size <= MAX_UPLOAD_BYTES) {
        // Never upload a bigger file than the original when the original already fits.
        if (small && file.size <= jpeg.size && file.size <= MAX_UPLOAD_BYTES && /^image\/(jpeg|png|webp)$/.test(file.type)) return file;
        return new File([jpeg], `${base}.jpg`, { type: "image/jpeg" });
      }
    }
    throw new ImageTooLargeError(file.name);
  } finally {
    decoded.close();
  }
}

/** Replace every image in a FormData with its upload-ready copy. */
export async function prepareForm(form: FormData) {
  const out = new FormData();
  for (const [key, value] of form.entries()) {
    if (value instanceof File && value.size > 0 && (value.type.startsWith("image/") || /\.(jpe?g|png|webp|heic|heif)$/i.test(value.name))) {
      const ready = await prepareImage(value);
      out.append(key, ready, ready.name);
    } else {
      out.append(key, value);
    }
  }
  return out;
}
