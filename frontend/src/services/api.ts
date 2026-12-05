import { ImageTooLargeError, ImageUnreadableError, prepareForm } from "../imageUpload";

export const API_BASE = import.meta.env.DEV
  ? "/api"
  : ((import.meta.env.VITE_API_BASE as string | undefined) || "https://mysobo-u467.vercel.app/api").replace(/\/+$/, "");

/** Resolves a relative API path (like `/api/invoices/.../pdf/`) against `API_BASE`. */
export function apiUrl(pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const clean = pathOrUrl.replace(/^\/+/, "");
  return `${API_BASE}/${clean.startsWith("api/") ? clean.slice(4) : clean}`;
}

export class ApiError extends Error {
  status: number;
  /** Machine-readable reason from the API, e.g. "no_account" or "exists". */
  code: string;
  /** Form field the error belongs to, when the API names one. */
  field: string;
  constructor(message: string, status: number, code = "", field = "") {
    super(message);
    this.status = status;
    this.code = code;
    this.field = field;
  }
}

function readCookie(name: string) {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : "";
}

let cachedCsrf = "";
let csrfPromise: Promise<string> | null = null;
async function csrfToken(): Promise<string> {
  const existing = readCookie("csrftoken") || cachedCsrf;
  if (existing) return existing;
  csrfPromise ??= fetch(`${API_BASE}/auth/csrf/`, { credentials: "include" })
    .then((response) => response.json().catch(() => null) as Promise<{ csrfToken?: string } | null>)
    .then((body) => {
      cachedCsrf = readCookie("csrftoken") || body?.csrfToken || "";
      return cachedCsrf;
    })
    .finally(() => { csrfPromise = null; });
  return csrfPromise;
}

const UNSAFE = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export async function apiRequest<T>(path: string, init: RequestInit = {}, retriedCsrf = false): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body instanceof FormData) headers.delete("Content-Type");
  else headers.set("Content-Type", "application/json");
  const method = (init.method ?? "GET").toUpperCase();
  const cleanPath = path.replace(/^\/+/, "");
  if (UNSAFE.has(method)) headers.set("X-CSRFToken", await csrfToken());
  const response = await fetch(`${API_BASE}/${cleanPath}`, { ...init, headers, credentials: "include" });
  if (UNSAFE.has(method) && cleanPath.startsWith("auth/")) cachedCsrf = "";
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { detail?: string; code?: string; field?: string } | null;
    if (response.status === 403 && !retriedCsrf && UNSAFE.has(method) && /csrf/i.test(body?.detail ?? "")) {
      cachedCsrf = "";
      return apiRequest<T>(path, init, true);
    }
    throw new ApiError(body?.detail ?? `API request failed: ${response.status}`, response.status, body?.code ?? "", body?.field ?? "");
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export function apiGet<T>(path: string) {
  return apiRequest<T>(path);
}

export function apiPost<T>(path: string, data?: unknown) {
  return apiRequest<T>(path, {
    method: "POST",
    body: data === undefined ? undefined : JSON.stringify(data),
  });
}

export function apiPatch<T>(path: string, data: unknown) {
  return apiRequest<T>(path, { method: "PATCH", body: JSON.stringify(data) });
}

export function apiPut<T>(path: string, data: unknown) {
  return apiRequest<T>(path, { method: "PUT", body: JSON.stringify(data) });
}

export function apiDelete<T>(path: string) {
  return apiRequest<T>(path, { method: "DELETE" });
}

const UPLOAD_TOO_LARGE = "This photo is too large to upload. Choose a smaller photo or take a screenshot of it.";

/** Shrinks images first so the request stays under the hosting limit (413). */
async function readyForm(formData: FormData) {
  try {
    return await prepareForm(formData);
  } catch (cause) {
    if (cause instanceof ImageTooLargeError) throw new ApiError(UPLOAD_TOO_LARGE, 413);
    if (cause instanceof ImageUnreadableError) throw new ApiError("This file could not be read as a photo. Use a JPG, PNG or WebP image.", 400);
    throw cause;
  }
}

export async function apiUpload<T>(path: string, formData: FormData, method: "POST" | "PATCH" = "POST") {
  try {
    return await apiRequest<T>(path, { method, body: await readyForm(formData) });
  } catch (cause) {
    if (cause instanceof ApiError && cause.status === 413) throw new ApiError(UPLOAD_TOO_LARGE, 413);
    throw cause;
  }
}

export type Subcategory = {
  id: string;
  name: string;
  description: string;
  slug: string;
  parent_id: string | null;
  approved: boolean;
  active: boolean;
  priority: number;
  icon: string;
  icon_image: string;
  image: string;
  listing_count: number;
  supports_services: boolean;
  supports_products: boolean;
};

export type Category = {
  id: string;
  name: string;
  description: string;
  priority: number;
  slug: string;
  active: boolean;
  icon: string;
  icon_image: string;
  image: string;
  listing_count: number;
  fields: CategoryField[];
  supports_services: boolean;
  supports_products: boolean;
  subcategories: Subcategory[];
};

export type CategoryField = {
  id: string;
  key: string;
  label: string;
  field_type: "text" | "number" | "boolean" | "choice";
  options: string[];
  subcategory_id: string | null;
  applies_to: "service" | "product" | "both";
  required: boolean;
  filterable: boolean;
  active: boolean;
  priority: number;
};

export type ManagedCategory = Omit<Category, "listing_count" | "subcategories" | "fields">;
export type ManagedSubcategory = Omit<Subcategory, "listing_count"> & {
  category_id: string;
};
export type ManagedCategoryField = CategoryField & {
  category: string;
  subcategory: string | null;
};

export type Business = {
  id: string;
  slug: string;
  name: string;
  kind: "service" | "product" | "both";
  category: Category | null;
  subcategory: Subcategory | null;
  description: string;
  phone: string;
  whatsapp: string;
  address: string | null;
  hide_address: boolean;
  lat?: number | null;
  lng?: number | null;
  verified: boolean;
  verification_level?: number;
  plan?: "free" | "pro" | "premium";
  plan_expires_on?: string | null;
  hidden?: boolean;
  approval_requested_at?: string | null;
  review_note?: string;
  created_at?: string;
  source?: string;
  email?: string;
  website?: string;
  home_visit?: boolean;
  onsite_visit?: boolean;
  /** Owners and admins only. */
  gst_number?: string;
  logo?: string;
  cover_image?: string;
  photos?: string[];
  hours?: BusinessHour[];
  average_rating?: number | null;
  review_count?: number;
  category_data?: Record<string, string | number | boolean>;
  /** Guests only: the number with all but the last two digits hidden. */
  phone_masked?: string;
  whatsapp_masked?: string;
  contact_locked?: boolean;
  /** Guests only: the description was shortened by the server. */
  description_locked?: boolean;
  offer?: { id: string; title: string; expires_on: string | null } | null;
  /** Instagram, Facebook, YouTube, Google profile, X and LinkedIn links. */
  social_links?: Partial<Record<SocialKey, string>>;
  /** Owners and admins only: the Verified tick given by an admin, and a request waiting for it. */
  verified_badge?: boolean;
  badge_requested_at?: string | null;
  badge_note?: string;
};

export const SOCIAL_KEYS = ["instagram", "facebook", "youtube", "google", "x", "linkedin"] as const;
export type SocialKey = (typeof SOCIAL_KEYS)[number];
export type Spec = { label: string; value: string };
export type CatalogPhoto = { id: string; url: string };

export type BusinessHour = {
  dow: number;
  opens: string | null;
  closes: string | null;
  closed: boolean;
};

export type BusinessSummary = {
  id: string;
  slug: string;
  name: string;
  kind: Business["kind"];
  description: string;
  phone: string;
  whatsapp: string;
  address: string | null;
  verified: boolean;
  category_name: string;
  subcategory_name: string;
};

export type BusinessProduct = {
  id: string;
  business: BusinessSummary;
  category: Category;
  subcategory: Subcategory | null;
  name: string;
  brand: string;
  model: string;
  description: string;
  price: string | null;
  available: boolean;
  active: boolean;
  image: string;
  category_data: Record<string, string | number | boolean>;
  specs?: Spec[];
  photos?: CatalogPhoto[];
};

export type BusinessService = {
  id: string;
  business: BusinessSummary;
  category: Category;
  subcategory: Subcategory | null;
  name: string;
  description: string;
  service_area: string;
  experience_years: number | null;
  price_min: string | null;
  price_max: string | null;
  available: boolean;
  active: boolean;
  category_data: Record<string, string | number | boolean>;
  specs?: Spec[];
  photos?: CatalogPhoto[];
};

export type PortalUser = {
  id: string;
  username: string;
  mobile: string | null;
  email?: string;
  name?: string;
  is_superadmin: boolean;
  account_type: "resident" | "business_owner";
  theme: "warm" | "neutral" | "light" | "dark";
  /** Saved language ("" until the person picks one; the app then shows Gujarati). */
  language?: "" | "gu" | "en" | "hi";
  has_business: boolean;
  home: string;
  avatar?: string;
};

export type Review = {
  id: string;
  rating: number;
  body: string;
  user_name: string;
  created_at: string;
  mine?: boolean;
  reply?: string;
  replied_at?: string | null;
};

/** Multipart upload that reports progress (fetch cannot report upload progress). */
export function apiUploadWithProgress<T>(
  path: string,
  formData: FormData,
  onProgress: (fraction: number) => void,
  method: "POST" | "PUT" = "POST",
): Promise<T> {
  return Promise.all([csrfToken(), readyForm(formData)]).then(([csrf, body]) => new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, `${API_BASE}/${path.replace(/^\/+/, "")}`);
    xhr.withCredentials = true;
    xhr.setRequestHeader("X-CSRFToken", csrf);
    xhr.upload.onprogress = (event) => { if (event.lengthComputable) onProgress(event.loaded / event.total); };
    xhr.onload = () => {
      let parsed: unknown = null;
      try { parsed = JSON.parse(xhr.responseText); } catch { /* not JSON */ }
      if (xhr.status >= 200 && xhr.status < 300) resolve(parsed as T);
      else if (xhr.status === 413) reject(new ApiError(UPLOAD_TOO_LARGE, 413));
      else reject(new ApiError((parsed as { detail?: string } | null)?.detail ?? `Upload failed: ${xhr.status}`, xhr.status));
    };
    xhr.onerror = () => reject(new Error("Network error. Check your connection and try again."));
    xhr.send(body);
  }));
}

export type BusinessPhoto = {
  id: string;
  url: string;
  sort: number;
  is_cover: boolean;
  is_logo: boolean;
  size: number | null;
  created_at: string;
};

export type PhotoLibrary = { photos: BusinessPhoto[]; limit: number; plan: string; errors?: string[] };
