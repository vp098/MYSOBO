import { Fragment, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { SheetSelect } from "./sheetSelect";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, apiDelete, apiGet, apiPatch, apiPost, apiPut, apiUploadWithProgress, apiUrl, type Business, type PortalUser, type Spec } from "./services/api";
import { CatalogItemDetails, DOC_KINDS, useUsage, type CatalogDetailItem } from "./ownerGrowth";

const DOC_WIZARD_LIMIT = 3; // Free keeps 3 documents; more can be added later from Documents.
import { useT, type MessageKey } from "./i18n";
import { BusinessForm, categoryDataFromForm, type BusinessFormDefaults, type OwnSuggestions } from "./App";
import { clearDraftPhotos, loadDraftPhotos, saveDraftPhotos } from "./draftPhotos";
import { Icon, OfferBadge, PageHead, STAGE_BADGE, StateBadge, listingState, useDate, useListingOptions, type DashData, type OwnerPost, type PlanKey } from "./owner";
import { ME_KEY, ROUTES } from "./session";
import { DraftNote, useFormDraft } from "./formDraft";
import { OwnerPayments, PayInvoiceButton, PayNoteBanner, type PayNote } from "./payments";
import { Flash } from "./flash";

/*
 * Phase C owner flows: the onboarding wizard (type, plan, business details,
 * photos, submit for approval), approval requests with the team's feedback,
 * offers with edit/delete and dates, and the profile picture.
 */

type PublicPlans = { gst_percent: number; plans: { plan: PlanKey; monthly_price: number; monthly_total: number; max_photos: number; max_active_offers: number }[] };
// State code, PAN (5 letters, 4 digits, 1 letter), then 3 letters or digits. Same rule as the server.
const GSTIN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]{3}$/;
/** "24 abcde-1234 f1z5" -> "24ABCDE1234F1Z5". Drops spaces, dashes, dots and anything a phone keyboard slips in. */
export function normalizeGst(value: unknown) {
  return String(value ?? "").toUpperCase().replace(/[^0-9A-Z]/g, "");
}
/** What is wrong with a GST number, in words, or "" when it is fine or empty. */
function gstProblem(clean: string, t: ReturnType<typeof useT>["t"]) {
  if (!clean || GSTIN.test(clean)) return "";
  return clean.length !== 15 ? t("ob.gstLength", { n: String(clean.length) }) : t("ob.gstFormat");
}
const to = (path: string) => `${ROUTES.owner}/${path}`;

function money(value: number) {
  return value.toLocaleString("en-IN", { minimumFractionDigits: value % 1 ? 2 : 0, maximumFractionDigits: 2 });
}

/** Visit options, business email and GST number: shared by the wizard. */
export function BusinessExtraFields({ business, emails = [] }: { business?: Partial<Business>; emails?: string[] }) {
  const { t } = useT();
  // Keep exactly what was typed: changing the value while a phone keyboard is composing duplicates letters.
  // Capitals are shown with CSS; spaces and dashes are removed when the form is checked and saved.
  const [gst, setGst] = useState(business?.gst_number ?? "");
  const [touched, setTouched] = useState(false);
  const clean = normalizeGst(gst);
  const gstBad = clean.length > 0 && (touched || clean.length >= 15) && !GSTIN.test(clean);
  const problem = gstBad ? gstProblem(clean, t) : "";
  return (
    <>
      <fieldset className="obVisits">
        <legend>{t("ob.visitTitle")}</legend>
        <label className="checkLabel"><input type="checkbox" name="home_visit" defaultChecked={business?.home_visit} />{t("ob.homeVisit")}</label>
        <label className="checkLabel"><input type="checkbox" name="onsite_visit" defaultChecked={business?.onsite_visit} />{t("ob.onsiteVisit")}</label>
      </fieldset>
      <label>{t("ob.email")}<input name="email" type="email" autoComplete="off" list={emails.length ? "own-emails" : undefined} defaultValue={business?.email ?? ""} /></label>
      <label>
        {t("ob.website")}
        <input name="website" type="text" inputMode="url" autoComplete="url" autoCapitalize="off" spellCheck={false} placeholder="https://" defaultValue={business?.website ?? ""} />
        <small className="odSmall">{t("ob.websiteHint")}</small>
      </label>
      {emails.length > 0 && <datalist id="own-emails">{emails.map((value) => <option key={value} value={value} />)}</datalist>}
      <label>
        {t("ob.gst")}
        <input name="gst_number" className="gstInput" value={gst} maxLength={40} autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false}
          onChange={(event) => setGst(event.target.value)} onBlur={() => setTouched(true)} aria-invalid={gstBad} />
        <small className={gstBad ? "formError" : "odSmall"}>{problem ? `${problem} ${t("ob.gstOptional")}` : t("ob.gstHint")}</small>
      </label>
    </>
  );
}

/** "mybiz.com" -> "https://mybiz.com"; empty stays empty. The server checks it is a real URL. */
export function normalizeWebsite(value: FormDataEntryValue | null) {
  const text = String(value ?? "").trim();
  if (!text) return "";
  return /^https?:\/\//i.test(text) ? text : `https://${text}`;
}

type Draft = Record<string, unknown>;

export function OnboardingWizard({ owned }: DashData) {
  const { t } = useT();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [step, setStep] = useState(0);
  const [kind, setKind] = useState<Business["kind"] | "">("");
  const [plan, setPlan] = useState<PlanKey>("free");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [done, setDone] = useState<{ reference: string; name: string; plan: PlanKey; photos: number; businessId: string; invoiceId: string | null } | null>(null);
  const saved = useRef<{ businessId: string; uploaded: number; docsUploaded: number; planRequested: boolean; invoiceId: string | null } | null>(null);
  const [docs, setDocs] = useState<{ kind: string; file: File }[]>([]);
  const [docKind, setDocKind] = useState("");
  // Saved draft: restored after a refresh. Account-scoped on the server; photos stay on this device.
  const me = queryClient.getQueryData<{ id?: string }>(["me"]);
  const photoKey = `wizard-${me?.id ?? "me"}`;
  const draftKey = `wizard-draft-${me?.id ?? "me"}`;
  const [formValues, setFormValues] = useState<BusinessFormDefaults & Record<string, unknown>>({});
  // The same listing added twice is the most common mix-up: point to the one that exists.
  const typedName = String(formValues.name ?? "").trim().toLowerCase();
  const dupOf = typedName ? owned.find((item) => item.name.trim().toLowerCase() === typedName) : undefined;
  const [formKey, setFormKey] = useState(0);
  const [resume, setResume] = useState<{ step: number; data: Record<string, unknown>; updated_at: string } | null>(null);
  const [draftReady, setDraftReady] = useState(false);
  const saveTimer = useRef<number | undefined>(undefined);
  const { data: suggestions } = useQuery({ queryKey: ["owner-suggestions"], queryFn: () => apiGet<OwnSuggestions>("/owner/suggestions/"), staleTime: 5 * 60_000 });

  async function applyDraft(found: { step: number; data: Record<string, unknown> }) {
    const data = found.data as { kind?: Business["kind"]; plan?: PlanKey; draft?: Draft | null; form?: Record<string, unknown> };
    if (data.kind) setKind(data.kind);
    if (data.plan) setPlan(data.plan);
    if (data.draft) setDraft(data.draft);
    setFormValues((data.form as BusinessFormDefaults) ?? {});
    setFormKey((key) => key + 1);
    const photos = await loadDraftPhotos(photoKey);
    if (photos.length) setFiles(photos);
    setStep(found.step >= 3 && !data.draft ? 2 : found.step);
    setResume(null);
  }

  useEffect(() => {
    let alive = true;
    let local: { step: number; data: Record<string, unknown> } | null = null;
    try {
      const raw = sessionStorage.getItem(draftKey);
      if (raw) local = JSON.parse(raw) as { step: number; data: Record<string, unknown> };
    } catch { /* ignore */ }
    if (local && (local.step > 0 || Object.keys((local.data?.form as Record<string, unknown> | undefined) ?? {}).length)) {
      void applyDraft(local).finally(() => { if (alive) setDraftReady(true); });
      return () => { alive = false; };
    }
    apiGet<{ draft: { step: number; data: Record<string, unknown>; updated_at: string } | null }>("/owner/draft/")
      .then(async ({ draft: found }) => {
        if (alive && found && (found.step > 0 || Object.keys(found.data.form ?? {}).length)) {
          await applyDraft(found);
        }
      })
      .catch(() => undefined)
      .finally(() => { if (alive) setDraftReady(true); });
    return () => { alive = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function persist(next: { step?: number; kind?: string; plan?: string; draft?: Draft | null; form?: Record<string, unknown> }) {
    if (!draftReady || resume || done) return;
    const payload = {
      step: Math.min(next.step ?? step, 4),
      data: { kind: next.kind ?? kind, plan: next.plan ?? plan, draft: next.draft === undefined ? draft : next.draft, form: next.form ?? formValues },
    };
    try { sessionStorage.setItem(draftKey, JSON.stringify(payload)); } catch { /* ignore */ }
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      void apiPut("/owner/draft/", payload).catch(() => undefined);
    }, 700);
  }
  useEffect(() => { persist({}); }, [step, kind, plan, draft]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (draftReady && !resume && !done) void saveDraftPhotos(photoKey, files); }, [files]); // eslint-disable-line react-hooks/exhaustive-deps

  function captureForm(form: HTMLFormElement) {
    const data = new FormData(form);
    const values: Record<string, unknown> = {};
    data.forEach((value, key) => { if (typeof value === "string") values[key] = value; });
    values.home_visit = data.get("home_visit") === "on";
    values.onsite_visit = data.get("onsite_visit") === "on";
    values.category_data = categoryDataFromForm(data);
    setFormValues(values);
    persist({ form: values });
  }

  async function continueDraft() {
    if (!resume) return;
    await applyDraft(resume);
  }

  async function discardDraft() {
    setResume(null);
    try { sessionStorage.removeItem(draftKey); } catch { /* ignore */ }
    await Promise.all([apiDelete("/owner/draft/").catch(() => undefined), clearDraftPhotos(photoKey)]);
  }
  const { data: pricing } = useQuery({ queryKey: ["public-plans"], queryFn: () => apiGet<PublicPlans>("/plans/") });
  // A new listing starts on Free until a paid plan's payment is recorded.
  const FREE_PHOTO_LIMIT = pricing?.plans.find((row) => row.plan === "free")?.max_photos ?? 3;
  const previews = useMemo(() => files.map((file) => URL.createObjectURL(file)), [files]);
  useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews]);
  const total = 5;

  function saveDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const gst = normalizeGst(form.get("gst_number"));
    const gstIssue = gstProblem(gst, t);
    if (gstIssue) {
      // The field itself says exactly what is wrong (GST is optional, so clearing it also works): take the owner there.
      setError("");
      const field = event.currentTarget.elements.namedItem("gst_number");
      if (field instanceof HTMLInputElement) { field.focus(); field.scrollIntoView({ block: "center" }); }
      return;
    }
    if (!form.get("category_id")) { setError(t("ob.needCategory")); return; }
    if (!String(form.get("phone") ?? "").trim() && !String(form.get("whatsapp") ?? "").trim()) { setError(t("ob.needPhone")); return; }
    setError("");
    setDraft({
      name: String(form.get("name") ?? "").trim(),
      kind: form.get("kind") || kind,
      description: form.get("description"),
      phone: form.get("phone"),
      whatsapp: form.get("whatsapp"),
      address: form.get("address"),
      email: form.get("email") || "",
      website: normalizeWebsite(form.get("website")),
      gst_number: gst,
      home_visit: form.get("home_visit") === "on",
      onsite_visit: form.get("onsite_visit") === "on",
      category_id: form.get("category_id") || undefined,
      subcategory_id: form.get("subcategory_id") || undefined,
      category_data: categoryDataFromForm(form),
    });
    setStep(3);
  }

  function addFiles(list: FileList | null) {
    if (!list) return;
    const picked = Array.from(list); // copy now: the input is cleared right after
    setFiles((current) => [...current, ...picked].slice(0, FREE_PHOTO_LIMIT));
  }

  async function submit() {
    if (!draft || busy) return;
    if (!files.length) { setError(t("ob.needPhoto")); setStep(3); return; }
    setError("");
    try {
      // Each step is remembered, so "Try again" after a failure continues instead of starting over.
      if (!saved.current) {
        setBusy(t("ob.creating"));
        const name = String(draft.name);
        const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "business"}-${Date.now().toString(36)}`;
        const created = await apiPost<Business>("/businesses/", { ...draft, slug });
        saved.current = { businessId: created.id, uploaded: 0, docsUploaded: 0, planRequested: false, invoiceId: null };
      }
      const progress = saved.current;
      for (let index = progress.uploaded; index < files.length; index += 1) {
        const form = new FormData();
        form.append("files", files[index], files[index].name);
        setBusy(t("ob.uploadingN", { n: index + 1, total: files.length, pct: 0 }));
        await apiUploadWithProgress(`/owner/businesses/${progress.businessId}/photos/`, form, (fraction) => {
          setBusy(t("ob.uploadingN", { n: index + 1, total: files.length, pct: Math.round(fraction * 100) }));
        });
        progress.uploaded = index + 1;
      }
      for (let index = progress.docsUploaded; index < docs.length; index += 1) {
        const form = new FormData();
        form.append("business_id", progress.businessId);
        form.append("kind", docs[index].kind);
        form.append("file", docs[index].file, docs[index].file.name);
        setBusy(t("ob.docUploading", { n: index + 1, total: docs.length }));
        await apiUploadWithProgress(`/owner/documents/`, form, () => undefined);
        progress.docsUploaded = index + 1;
      }
      if (plan !== "free" && !progress.planRequested) {
        setBusy(t("ob.requestingPlan"));
        try {
          // With online payments on, this opens a payment request so the owner can pay straight away.
          const made = await apiPost<{ invoice_id: string | null }>("/owner/plans/", { business_id: progress.businessId, plan });
          progress.invoiceId = made?.invoice_id ?? null;
        } catch (cause) {
          if (!(cause instanceof ApiError && cause.status === 409)) throw cause; // already requested
        }
        progress.planRequested = true;
      }
      setBusy(t("ob.sending"));
      const result = await apiPost<{ reference: string; status: string }>(`/owner/businesses/${progress.businessId}/request-approval/`);
      await queryClient.invalidateQueries();
      setDone({ reference: result.reference, name: String(draft.name), plan, photos: files.length, businessId: progress.businessId, invoiceId: progress.invoiceId });
      window.clearTimeout(saveTimer.current);
      try { sessionStorage.removeItem(draftKey); } catch { /* ignore */ }
      await Promise.all([apiDelete("/owner/draft/").catch(() => undefined), clearDraftPhotos(photoKey)]);
      document.querySelector(".app.dash .odMain")?.scrollTo({ top: 0 });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("err.request"));
    } finally {
      setBusy("");
    }
  }

  const planRow = pricing?.plans.find((row) => row.plan === plan);

  if (done) {
    const paid = done.plan !== "free";
    return (
      <section className="odCard obDone" aria-labelledby="ob-done-title">
        <h1 id="ob-done-title">{t("ob.doneTitle")}</h1>
        <p>{t("ob.doneThanks")}</p>
        <p>{t("ob.doneWait")}</p>
        <dl className="odFacts obReview">
          <div><dt>{t("ob.doneRef")}</dt><dd><code>{done.reference}</code></dd></div>
          <div><dt>{t("ob.r.name")}</dt><dd>{done.name}</dd></div>
          <div><dt>{t("ob.doneApp")}</dt><dd><span className="odBadge wait">{t("ob.doneAppStatus")}</span></dd></div>
          <div><dt>{t("ob.donePay")}</dt><dd>{paid ? t(done.invoiceId ? "ob.donePayNow" : "ob.donePayPlan", { plan: t(`od.plan.${done.plan}` as MessageKey) }) : t("ob.donePayFree")}</dd></div>
          <div><dt>{t("ob.r.photos")}</dt><dd>{done.photos}</dd></div>
        </dl>
        <p className="odSmall">{t("ob.doneThanks2")}</p>
        <div className="wizNav">
          <Link className="odBtn outline" to={to("")}>{t("ob.doneHome")}</Link>
          {done.invoiceId
            ? <Link className="odBtn" to={`${to("invoices")}?invoice=${done.invoiceId}&pay=1`}>{t("ob.payNowBtn")}</Link>
            : <Link className="odBtn" to={`${to("approvals")}?new=${done.businessId}`}>{t("ob.doneTrack")}</Link>}
        </div>
      </section>
    );
  }

  return (
    <div className="wiz obWiz">
      <div className="wizMain">
        <div className="wizTop">
          <span className="wizStep">{t("wiz.step", { n: step + 1, total })}</span>
          <span className="wizBar"><span style={{ width: `${((step + 1) / total) * 100}%` }} /></span>
        </div>
        <Flash message={error} tone="bad" onDone={() => setError("")} />
        {resume && (
          <div className="obResume" role="status">
            <div><b>{t("ob.resumeTitle")}</b><p>{t("ob.resumeText", { date: new Date(resume.updated_at).toLocaleString() })}</p></div>
            <div className="obResumeActions">
              <button type="button" className="odBtn small outline" onClick={() => void discardDraft()}>{t("ob.resumeDiscard")}</button>
              <button type="button" className="odBtn small" onClick={() => void continueDraft()}>{t("ob.resumeContinue")}</button>
            </div>
          </div>
        )}

        {step === 0 && (
          <>
            <p className="wizHello">{owned.length ? t("wiz.helloBack") : t("wiz.hello")}</p>
            <h1>{t("wiz.q1")}</h1>
            <p className="wizHint">{t("wiz.q1Hint")}</p>
            <div className="wizTiles two" role="radiogroup" aria-label={t("wiz.q1")}>
              {(["service", "product", "both"] as const).map((value) => (
                <button key={value} type="button" role="radio" aria-checked={kind === value} className={kind === value ? "on" : ""} onClick={() => setKind(value)}>
                  <span className="wizTileIcon"><Icon name={value === "product" ? "store" : value === "service" ? "user" : "grid"} size={18} /></span>
                  <span><b>{t(`wiz.k.${value}` as MessageKey)}</b><small>{t(`wiz.k.${value}Hint` as MessageKey)}</small></span>
                </button>
              ))}
            </div>
            <div className="wizNav"><span /><button type="button" className="odBtn" disabled={!kind} onClick={() => setStep(1)}>{t("wiz.next")} <Icon name="arrow" size={16} /></button></div>
          </>
        )}

        {step === 1 && (
          <>
            <h1>{t("ob.planTitle")}</h1>
            <p className="wizHint">{t("ob.planHint")}</p>
            <div className="obPlans" role="radiogroup" aria-label={t("ob.planTitle")}>
              {(pricing?.plans ?? []).map((row) => (
                <button key={row.plan} type="button" role="radio" aria-checked={plan === row.plan} className={plan === row.plan ? "on" : ""} onClick={() => setPlan(row.plan)}>
                  <b>{t(`od.plan.${row.plan}` as MessageKey)}</b>
                  <span className="obPrice">₹{money(row.monthly_price)}<small> / {t("od.month")}</small></span>
                  <small>{row.monthly_price ? t("land.withGst", { total: money(row.monthly_total), gst: pricing?.gst_percent ?? 18 }) : t("land.freeForever")}</small>
                  <small className="obTag">{t(`od.planTag.${row.plan}` as MessageKey)}</small>
                </button>
              ))}
            </div>
            {plan !== "free" && <p className="obNote"><Icon name="clock" size={16} />{t("ob.planPending")}</p>}
            <div className="wizNav">
              <button type="button" className="odBtn outline" onClick={() => setStep(0)}>{t("wiz.back")}</button>
              <button type="button" className="odBtn" onClick={() => setStep(2)}>{t("wiz.next")} <Icon name="arrow" size={16} /></button>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <h1>{t("ob.infoTitle")}</h1>
            <p className="wizHint">{t("od.addCopy")}</p>
            <section className="odCard wizForm">
              <BusinessForm key={formKey} wordLimit defaultKind={kind || "service"} onSubmit={saveDetails} formId="ob-details" hideSubmit
                defaults={formValues} suggestions={suggestions} onFormInput={captureForm}
                extra={<BusinessExtraFields key={formKey} emails={suggestions?.emails ?? []} business={{
                  email: String(formValues.email ?? ""), website: String(formValues.website ?? ""), gst_number: String(formValues.gst_number ?? ""),
                  home_visit: Boolean(formValues.home_visit), onsite_visit: Boolean(formValues.onsite_visit),
                }} />} />
            </section>
            {dupOf && (
              <p className="obDup" role="status">{t("ob.dupName", { name: dupOf.name })} <Link className="odLink" to="/sobo/business-owner/businesses">{t("ob.dupOpen")}</Link></p>
            )}
            <div className="wizNav">
              <button type="button" className="odBtn outline" onClick={() => setStep(1)}>{t("wiz.back")}</button>
              <button type="submit" form="ob-details" className="odBtn">{t("wiz.next")} <Icon name="arrow" size={16} /></button>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <h1>{t("ob.photosTitle")}</h1>
            <p className="wizHint">{t("ob.photosHint", { n: FREE_PHOTO_LIMIT })}</p>
            <div className="obPhotos">
              {previews.map((url, index) => (
                <figure key={url}>
                  <img src={url} alt={t("ob.photoN", { n: index + 1 })} />
                  {index === 0 && <span className="obCoverTag">{t("ob.coverTag")}</span>}
                  <button type="button" className="obRemove" aria-label={t("ob.removeN", { n: index + 1 })} onClick={() => setFiles((list) => list.filter((_, i) => i !== index))}>×</button>
                </figure>
              ))}
              {files.length < FREE_PHOTO_LIMIT && (
                <label className="obPick">
                  <Icon name="image" size={24} />
                  <span>{t("ob.pick")}</span>
                  <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(event) => { addFiles(event.target.files); event.target.value = ""; }} />
                </label>
              )}
            </div>
            <p className="odSmall">{t("ob.photoCount", { n: files.length, max: FREE_PHOTO_LIMIT })}{!files.length && ` · ${t("ob.needPhoto")}`}</p>
            <div className="wizNav">
              <button type="button" className="odBtn outline" onClick={() => setStep(2)}>{t("wiz.back")}</button>
              <button type="button" className="odBtn" disabled={!files.length} onClick={() => setStep(4)}>{t("wiz.next")} <Icon name="arrow" size={16} /></button>
            </div>
          </>
        )}

        {step === 4 && draft && (
          <>
            <h1>{t("ob.reviewTitle")}</h1>
            <p className="wizHint">{t("ob.reviewHint")}</p>
            <dl className="odFacts obReview">
              <div><dt>{t("ob.r.name")}</dt><dd>{String(draft.name)}</dd></div>
              <div><dt>{t("ob.r.type")}</dt><dd>{t(`wiz.k.${String(draft.kind || kind)}` as MessageKey)}</dd></div>
              <div><dt>{t("ob.r.plan")}</dt><dd>{t(`od.plan.${plan}` as MessageKey)}{planRow && planRow.monthly_price ? ` · ₹${money(planRow.monthly_total)} / ${t("od.month")}` : ""}</dd></div>
              <div><dt>{t("ob.visitTitle")}</dt><dd>{[draft.home_visit && t("ob.homeVisit"), draft.onsite_visit && t("ob.onsiteVisit")].filter(Boolean).join(" · ") || "–"}</dd></div>
              {Boolean(draft.address) && <div><dt>{t("form.address")}</dt><dd>{String(draft.address)}</dd></div>}
              {Boolean(draft.phone) && <div><dt>{t("form.phone")}</dt><dd>{String(draft.phone)}</dd></div>}
              {Boolean(draft.email) && <div><dt>{t("ob.email")}</dt><dd>{String(draft.email)}</dd></div>}
              {Boolean(draft.gst_number) && <div><dt>{t("ob.gstShort")}</dt><dd>{String(draft.gst_number)}</dd></div>}
              <div><dt>{t("ob.r.photos")}</dt><dd>{files.length}</dd></div>
              {docs.length > 0 && <div><dt>{t("ob.r.docs")}</dt><dd>{docs.length}</dd></div>}
            </dl>
            <fieldset className="obDocs" disabled={Boolean(busy) || Boolean(saved.current)}>
              <legend>{t("ob.docsTitle")}</legend>
              <p className="odSmall">{t(plan === "free" ? "ob.docsHintFree" : "ob.docsHint")}</p>
              {docs.length > 0 && (
                <ul className="obDocList">
                  {docs.map((doc, index) => (
                    <li key={`${doc.file.name}-${index}`}>
                      <Icon name="note" size={16} /><span><b>{t(`dc.k.${doc.kind}` as MessageKey)}</b><small>{doc.file.name}</small></span>
                      <button type="button" className="odBtn small outline" onClick={() => setDocs((list) => list.filter((_, at) => at !== index))}>{t("ob.docRemove")}</button>
                    </li>
                  ))}
                </ul>
              )}
              {docs.length < DOC_WIZARD_LIMIT && (
                <div className="obDocPick">
                  <label>{t("dc.type")}
                    <select value={docKind} onChange={(event) => setDocKind(event.target.value)}>
                      <option value="">{t("tk.choose")}</option>
                      {DOC_KINDS.map((value) => <option key={value} value={value}>{t(`dc.k.${value}` as MessageKey)}</option>)}
                    </select>
                  </label>
                  <label className={`odBtn outline small obDocFile${docKind ? "" : " off"}`} aria-disabled={!docKind}>
                    <Icon name="plus" size={16} />{t("ob.docAttach")}
                    <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" disabled={!docKind} onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = "";
                      if (!file) return;
                      if (file.size > 5 * 1024 * 1024) { setError(t("ob.docTooBig")); return; }
                      setError("");
                      setDocs((list) => [...list, { kind: docKind, file }]);
                      setDocKind("");
                    }} />
                  </label>
                </div>
              )}
            </fieldset>
            <div className="wizNav">
              <button type="button" className="odBtn outline" disabled={Boolean(busy) || Boolean(saved.current)} onClick={() => setStep(3)}>{t("wiz.back")}</button>
              <button type="button" className="odBtn" disabled={Boolean(busy)} aria-busy={Boolean(busy)} onClick={() => void submit()}>{busy || (error && saved.current ? t("ob.retry") : t("ob.submit"))}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/** Listing approval requests: where each listing stands, the team's feedback, send again. */
export function ApprovalRequests({ owned, isLoading, perform }: DashData) {
  const { t } = useT();
  const date = useDate();
  const fresh = new URLSearchParams(window.location.search).get("new");
  const rows = [...owned].sort((a, b) => (b.approval_requested_at ?? b.created_at ?? "").localeCompare(a.approval_requested_at ?? a.created_at ?? ""));
  return (
    <>
      <PageHead title={t("ap.title")} copy={t("ap.copy")} />
      {fresh && <p className="successMessage">{t("ob.done")}</p>}
      {isLoading ? <p className="mutedText">{t("home.finding")}</p> : rows.length ? (
        <ul className="apList">
          {rows.map((business) => {
            const state = listingState(business);
            const changes = state === "draft" && Boolean(business.review_note);
            return (
              <li key={business.id} className="odCard">
                <div className="apTop">
                  <div><h3>{business.name}</h3><p className="odRowMeta">{business.approval_requested_at ? t("od.submittedOn", { date: date(business.approval_requested_at) }) : t("ap.notSent")}</p></div>
                  {changes ? <span className="odBadge bad">{t("ap.changes")}</span> : <StateBadge state={state} />}
                </div>
                {business.review_note && (
                  <div className="apNote"><Icon name="chat" size={16} /><div><b>{t("ap.feedback")}</b><p>{business.review_note}</p></div></div>
                )}
                <div className="apActions">
                  <Link className="odBtn small outline" to={`${to("businesses")}?edit=${business.id}`}>{t("od.editListing")}</Link>
                  {state !== "live" && <Link className="odBtn small outline" to={`${to("documents")}?business=${business.id}`}>{t("ap.addDocs")}</Link>}
                  {state === "draft" && (
                    <button type="button" className="odBtn small" onClick={() => void perform(() => apiPost(`/owner/businesses/${business.id}/request-approval/`), t("od.approvalSent", { name: business.name }))}>
                      {changes ? t("ap.resubmit") : t("ap.send")}
                    </button>
                  )}
                  {state === "live" && <Link className="odBtn small outline" to={ROUTES.business(business.slug)}>{t("od.viewPublic")}</Link>}
                </div>
              </li>
            );
          })}
        </ul>
      ) : <p className="mutedText">{t("ap.empty")} <Link className="odLink" to={to("add")}>{t("od.nav.add")}</Link></p>}
    </>
  );
}

type OfferFilter = "all" | "active" | "review" | "expired";

function offerState(post: OwnerPost): OfferFilter {
  const today = new Date().toISOString().slice(0, 10);
  if (post.expires_on && post.expires_on < today) return "expired";
  if (post.status === "approved") return "active";
  return "review";
}

/** Offers: create, edit, delete, start and end dates, plan limits enforced by the server. */
export function OffersManager({ owned, posts, perform }: DashData) {
  const { t } = useT();
  const listingOptions = useListingOptions(owned, { showPlan: false });
  const date = useDate();
  const [editing, setEditing] = useState<OwnerPost | null>(null);
  const [filter, setFilter] = useState<OfferFilter>("all");
  const [formKey, setFormKey] = useState(0);
  // A new offer survives a refresh; editing an existing one starts from the saved offer.
  const offerDraft = useFormDraft(editing ? null : "mysobo-draft-offer");
  const today = new Date().toISOString().slice(0, 10);
  const nameOf = (id: string) => owned.find((item) => item.id === id)?.name ?? "";
  const shown = posts.filter((post) => filter === "all" || offerState(post) === filter)
    .sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = {
      title: form.get("title"), body: form.get("body"),
      starts_on: form.get("starts_on") || null, expires_on: form.get("expires_on") || null,
    };
    const ok = editing
      ? await perform(() => apiPatch(`/owner/posts/${editing.id}/`, body), t("of.updated"))
      : await perform(() => apiPost("/owner/posts/", { ...body, business_id: form.get("business_id") }).catch((cause: unknown) => {
        // The server explains plan limits in English; show it in the person's language.
        if (cause instanceof ApiError && cause.status === 409) throw new Error(t("of.limitReached"));
        throw cause;
      }), t("owner.offerSent"));
    if (ok !== null) { if (!editing) offerDraft.clear(); setEditing(null); setFormKey((key) => key + 1); }
  }

  return (
    <>
      <PageHead title={t("od.nav.offers")} copy={t("of.copy")} />
      <div className="odSplit">
        <section className="odCard">
          <h2>{editing ? t("of.edit") : t("owner.postOffer")}</h2>
          {owned.length ? (
            <form ref={offerDraft.bind} key={`${formKey}-${editing?.id ?? "new"}`} className="stackForm" onSubmit={submit}>
              {!editing && <DraftNote show={offerDraft.restored} onDiscard={offerDraft.discard} />}
              {!editing && <label>{t("owner.business")} *<SheetSelect name="business_id" required defaultValue={owned.length === 1 ? owned[0].id : ""} placeholder={t("owner.chooseListing")} options={listingOptions} /></label>}
              <label>{t("owner.offerTitle")} *<input name="title" required maxLength={200} defaultValue={editing?.title} placeholder={t("od.offerTitlePh")} /></label>
              <label>{t("owner.details")} *<textarea name="body" required rows={4} defaultValue={editing?.body} placeholder={t("od.offerBodyPh")} /></label>
              <div className="ofDates">
                <label>{t("of.starts")}<input name="starts_on" type="date" defaultValue={editing?.starts_on ?? ""} /></label>
                <label>{t("of.ends")}<input name="expires_on" type="date" min={today} defaultValue={editing?.expires_on ?? ""} /></label>
              </div>
              <p className="odSmall">{t("of.limitNote2")}</p>
              <div className="apActions">
                <button className="odBtn" type="submit">{editing ? t("of.save") : t("owner.submitOffer")}</button>
                {editing && <button className="odBtn outline" type="button" onClick={() => setEditing(null)}>{t("of.cancel")}</button>}
              </div>
            </form>
          ) : <p className="mutedText">{t("od.addToPost")}</p>}
        </section>
        <section className="odCard">
          <div className="odCardHead">
            <h2>{t("od.submittedOffers")}</h2>
            <div className="ofTabs" role="tablist">
              {(["all", "active", "review", "expired"] as const).map((key) => (
                <button key={key} type="button" role="tab" aria-selected={filter === key} className={filter === key ? "on" : ""} onClick={() => setFilter(key)}>{t(`of.f.${key}` as MessageKey)}</button>
              ))}
            </div>
          </div>
          {shown.length ? (
            <ul className="odOffers">
              {shown.map((post) => (
                <li key={post.id}>
                  <div className="odOfferTop"><h3>{post.title}</h3><OfferBadge post={post} /></div>
                  <p className="odOfferBiz">{nameOf(post.business)}</p>
                  {post.body && <p className="odOfferBody">{post.body}</p>}
                  <p className="odOfferValid">
                    <Icon name="clock" size={14} />
                    {post.starts_on ? t("of.from", { date: date(post.starts_on) }) : t("od.submittedOn", { date: date(post.created_at) })}
                    {post.expires_on ? ` · ${t("r3.until", { date: date(post.expires_on) })}` : ""}
                  </p>
                  <div className="apActions">
                    <button type="button" className="odBtn small outline" onClick={() => setEditing(post)}>{t("of.edit")}</button>
                    <button type="button" className="odBtn small outline danger" onClick={() => {
                      if (window.confirm(t("of.confirmDelete", { title: post.title }))) void perform(() => apiDelete(`/owner/posts/${post.id}/`), t("of.deleted"));
                    }}>{t("of.delete")}</button>
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="mutedText">{t("od.noOffers")}</p>}
        </section>
      </div>
    </>
  );
}

/** Profile picture with upload and remove. */
export function AvatarPicker({ user }: { user: PortalUser }) {
  const { t } = useT();
  const queryClient = useQueryClient();
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<File | null>(null);
  const preview = useMemo(() => (pending ? URL.createObjectURL(pending) : ""), [pending]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  function choose(file: File | undefined) {
    if (!file) return;
    setError("");
    setSaved("");
    setPending(file);
  }

  async function save() {
    if (!pending) return;
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      form.append("file", pending, pending.name);
      await apiUploadWithProgress("/me/avatar/", form, () => undefined);
      await queryClient.invalidateQueries({ queryKey: ME_KEY });
      setPending(null);
      setSaved(t("pf.saved"));
    } catch (cause) {
      // The previous picture stays as it was.
      setError(cause instanceof Error ? cause.message : t("err.request"));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setError("");
    setSaved("");
    try {
      await apiDelete("/me/avatar/");
      await queryClient.invalidateQueries({ queryKey: ME_KEY });
      setSaved(t("pf.removed"));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("err.request"));
    }
  }

  const initial = (user.name || user.email || user.username).charAt(0).toUpperCase();
  return (
    <div className="avPick">
      <span className={`avBig ${pending ? "pending" : ""}`}>{preview ? <img src={preview} alt="" /> : user.avatar ? <img src={user.avatar} alt="" /> : initial}</span>
      <div>
        <b>{t("pf.photo")}</b>
        {pending && <p className="odSmall">{t("pf.notSaved")}</p>}
        <div className="apActions">
          {pending ? (
            <>
              <button type="button" className="odBtn small" onClick={() => void save()} disabled={busy} aria-busy={busy}>{busy ? t("form.saving") : t("pf.save")}</button>
              <button type="button" className="odBtn small outline" onClick={() => setPending(null)} disabled={busy}>{t("pf.cancel")}</button>
            </>
          ) : (
            <>
              <label className="odBtn small outline">{user.avatar ? t("pf.change") : t("pf.upload")}<input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(event) => { choose(event.target.files?.[0]); event.target.value = ""; }} /></label>
              {user.avatar && <button type="button" className="odBtn small outline" onClick={() => void remove()}>{t("ob.remove")}</button>}
            </>
          )}
        </div>
        <Flash message={saved} onDone={() => setSaved("")} />
        {error && <p className="formError" role="alert">{error}</p>}
      </div>
    </div>
  );
}


type OwnerInvoice = {
  id: string; number: string; business: string; plan: PlanKey; period_start: string; period_end: string;
  issued_on: string; due_on: string; amount_paise: number; gst_percent: number; gst_paise: number; total_paise: number;
  status: "pending" | "paid" | "overdue" | "cancelled"; paid_on: string | null; method: string; pdf_url: string;
  /** payment_pending, payment_processing, payment_successful, invoice_generated, payment_failed, cancelled */
  stage?: string; kind?: "invoice" | "payment_request"; can_email?: boolean;
};

/** "Email invoice": the server sends the paid tax invoice PDF to the owner's own address. */
function EmailInvoiceButton({ invoice, onNote }: { invoice: OwnerInvoice; onNote: (note: PayNote | null) => void }) {
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  async function send() {
    setBusy(true);
    try {
      const result = await apiPost<{ sent: boolean; email: string }>(`/invoices/${invoice.id}/email/`);
      onNote({ tone: "ok", key: "inv.emailed", vars: { number: invoice.number, email: result.email } });
    } catch (cause) {
      onNote({ tone: "bad", key: "err.raw", vars: { message: cause instanceof Error ? cause.message : t("err.request") } });
    } finally {
      setBusy(false);
    }
  }
  return <button type="button" className="odBtn small outline" onClick={() => void send()} disabled={busy} aria-busy={busy}>{t(busy ? "inv.emailing" : "inv.email")}</button>;
}

const INVOICE_BADGE: Record<OwnerInvoice["status"], { cls: string; key: MessageKey }> = {
  pending: { cls: "wait", key: "inv.s.pending" },
  paid: { cls: "ok", key: "inv.s.paid" },
  overdue: { cls: "bad", key: "inv.s.overdue" },
  cancelled: { cls: "muted", key: "inv.s.cancelled" },
};

/** Monthly invoices with GST, status and PDF download. */
export function OwnerInvoices() {
  const { t } = useT();
  const date = useDate();
  const { data = [], isLoading } = useQuery({ queryKey: ["owner-invoices"], queryFn: () => apiGet<OwnerInvoice[]>("/owner/invoices/") });
  const rupees = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: paise % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
  const open = data.filter((item) => item.status === "pending" || item.status === "overdue");
  const [payNote, setPayNote] = useState<PayNote | null>(null);
  // Online payment can be switched off on the server (no keys, or test keys on the live site): then no Pay button.
  const { data: planInfo } = useQuery({ queryKey: ["owner-plans"], queryFn: () => apiGet<{ online_payments?: boolean }>("/owner/plans/") });
  const online = planInfo?.online_payments === true;
  const params = new URLSearchParams(window.location.search);
  const focus = params.get("invoice") ?? "";
  const payFocus = params.get("pay") === "1";
  useEffect(() => {
    if (focus && data.length) document.getElementById(`inv-${focus}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [focus, data.length]);
  return (
    <>
    <section className="odCard billCard">
      <div className="odCardHead"><h2>{t("od.nav.myInvoices")}</h2></div>
      <PayNoteBanner note={payNote} onDone={() => setPayNote(null)} />
      {open.length > 0 && <p className="obNote"><Icon name="clock" size={16} />{t(online || !planInfo ? "inv.payNote" : "inv.payNoteOffline", { n: open.length, total: rupees(open.reduce((sum, item) => sum + item.total_paise, 0)) })}</p>}
      {isLoading ? <p className="mutedText">{t("home.finding")}</p> : data.length ? (
        <div className="odTableWrap">
          <table className="odTable rTable billTable invTable">
            <thead><tr><th>{t("inv.number")}</th><th>{t("owner.business")}</th><th>{t("inv.period")}</th><th className="num">{t("inv.total")}</th><th>{t("inv.due")}</th><th>{t("od.status")}</th><th aria-label={t("pay.reference")} /></tr></thead>
            <tbody>
              {data.map((item) => (
                <tr key={item.id} id={`inv-${item.id}`} className={item.id === focus ? "invFocus" : undefined}>
                  <td data-label={t("inv.number")}>{item.status !== "paid" && <><small className="odRowMeta">{t("inv.request")}</small><br /></>}<code>{item.number}</code><br /><small className="odRowMeta">{t(`od.plan.${item.plan}` as MessageKey)}</small></td>
                  <td data-label={t("owner.business")}>{item.business}</td>
                  <td data-label={t("inv.period")}>{date(item.period_start)} – {date(item.period_end)}</td>
                  <td data-label={t("inv.total")} className="num">{rupees(item.total_paise)}<br /><small className="odRowMeta">{t("inv.split", { base: rupees(item.amount_paise), gst: rupees(item.gst_paise), pct: item.gst_percent })}</small></td>
                  <td data-label={t("inv.due")}>{date(item.due_on)}</td>
                  <td data-label={t("od.status")}>{item.stage && STAGE_BADGE[item.stage] && item.status !== "overdue"
                    ? <span className={`odBadge ${STAGE_BADGE[item.stage].cls}`}>{t(STAGE_BADGE[item.stage].key)}</span>
                    : <span className={`odBadge ${INVOICE_BADGE[item.status].cls}`}>{t(INVOICE_BADGE[item.status].key)}</span>}{item.paid_on && <><br /><small className="odRowMeta">{date(item.paid_on)}</small></>}</td>
                  <td className="invActions rActions">
                    {online && (item.status === "pending" || item.status === "overdue") && <PayInvoiceButton invoiceId={item.id} total={item.total_paise} onNote={setPayNote} autoStart={payFocus && item.id === focus} />}
                    {item.pdf_url
                      ? <a className="odBtn small outline" href={apiUrl(item.pdf_url)} target="_blank" rel="noopener noreferrer">{t("inv.pdf")}</a>
                      : <small className="odRowMeta">{t("inv.afterPay")}</small>}
                    {item.can_email && <EmailInvoiceButton invoice={item} onNote={setPayNote} />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="mutedText">{t("r3.noInvoices")}</p>}
      {online && open.length > 0 && <p className="odRowMeta payHint">{t("pay.hint")} {t("pay.otp")}</p>}
    </section>
    <OwnerPayments />
    </>
  );
}


type CatalogItem = CatalogDetailItem & {
  business_id: string; category: string; category_id: string | null; subcategory?: string; subcategory_id?: string | null;
  active: boolean; available: boolean;
  price?: string | null; price_min?: string | null; price_max?: string | null;
};

type CatalogSubcategory = { id: string; name: string; active?: boolean; approved?: boolean; supports_services: boolean; supports_products: boolean };
type CatalogCategory = { id: string; name: string; supports_services: boolean; supports_products: boolean; subcategories?: CatalogSubcategory[] };

/** Services & products of one listing: add, edit price, switch on/off, delete. */
export function OwnerCatalog({ owned, perform }: DashData) {
  const { t } = useT();
  const listingOptions = useListingOptions(owned, { showPlan: false });
  const [selected, setSelected] = useState("");
  const business = owned.find((item) => item.id === selected) ?? owned[0];
  const [formKey, setFormKey] = useState(0);
  const { data: items = [], isLoading } = useQuery({
    queryKey: ["owner-catalog", business?.id],
    queryFn: () => apiGet<CatalogItem[]>(`/owner/catalog/?business_id=${business!.id}`),
    enabled: Boolean(business),
  });
  const { data: categories = [] } = useQuery({ queryKey: ["categories", "all"], queryFn: () => apiGet<CatalogCategory[]>("/categories/?kind=all") });
  const [categoryId, setCategoryId] = useState("");
  const kinds: ("service" | "product")[] = business?.kind === "product" ? ["product"] : business?.kind === "service" ? ["service"] : ["service", "product"];
  const [kind, setKind] = useState<"service" | "product">("service");
  const addKind = kinds.includes(kind) ? kind : kinds[0];
  const [open, setOpen] = useState("");
  const [specs, setSpecs] = useState<Spec[]>([{ label: "", value: "" }]);
  const queryClient = useQueryClient();
  const { data: usage } = useUsage(business?.id);
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["owner-catalog", business?.id] });
    void queryClient.invalidateQueries({ queryKey: ["owner-usage", business?.id] });
  };
  const itemLimit = usage?.limits.max_catalog_items;
  const atLimit = itemLimit !== undefined && items.length >= itemLimit;
  const photoLimit = usage?.limits.max_item_photos ?? 1;

  if (!business) return <><PageHead title={t("oc.title")} copy={t("oc.copy")} /><p className="mutedText">{t("od.addToPost")}</p></>;
  const chosenCategory = categoryId || business.category?.id || "";
  const supports = (item: { supports_services: boolean; supports_products: boolean }) => (addKind === "service" ? item.supports_services : item.supports_products);
  const subcategories = (categories.find((item) => item.id === chosenCategory)?.subcategories ?? [])
    .filter((item) => item.active !== false && item.approved !== false && supports(item));

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const price = String(form.get("price") ?? "").trim();
    const body: Record<string, unknown> = {
      business_id: business!.id, category_id: form.get("category_id"), subcategory_id: form.get("subcategory_id") || null,
      name: form.get("name"), description: form.get("description") ?? "",
      specs: specs.filter((row) => row.label.trim() || row.value.trim()),
    };
    if (addKind === "service") body.price_min = price || null; else body.price = price || null;
    const ok = await perform(() => apiPost<CatalogDetailItem>(addKind === "service" ? "/services/" : "/products/", body), t("oc.added"));
    if (ok !== null) {
      setFormKey((key) => key + 1);
      setSpecs([{ label: "", value: "" }]);
      setOpen(ok.id);
      refresh();
    }
  }

  const change = (item: CatalogItem, data: Record<string, unknown>, success: string) =>
    perform(() => apiPatch(`/owner/catalog/${item.type}/${item.id}/`, data), success);

  return (
    <>
      <PageHead title={t("oc.title")} copy={t("oc.copy")}>
        {owned.length > 1 && (
          <label className="odInlineLabel">{t("od.selectListing")}
            <SheetSelect className="odPicker" value={business.id} onChange={setSelected} options={listingOptions} label={t("od.selectListing")} />
          </label>
        )}
      </PageHead>
      <div className="odSplit wideLeft">
        <section className="odCard">
          <div className="odCardHead"><h2>{t("oc.list", { n: items.length })}</h2>{itemLimit !== undefined && <span className={`odBadge ${atLimit ? "wait" : "muted"}`}>{t("pu.usedOf", { n: items.length, limit: itemLimit })}</span>}</div>
          {isLoading ? <p className="mutedText">{t("home.finding")}</p> : items.length ? (
            <div className="odTableWrap">
              <table className="odTable ocTable">
                <thead><tr><th>{t("oc.name")}</th><th>{t("oc.price")}</th><th>{t("od.status")}</th><th aria-label={t("oc.actions")} /></tr></thead>
                <tbody>
                  {items.map((item) => {
                    const price = item.type === "service" ? item.price_min : item.price;
                    return (
                      <Fragment key={`${item.type}-${item.id}`}>
                      <tr>
                        <td><b>{item.name}</b><small>{t(item.type === "service" ? "kind.service" : "kind.product")} · {item.category}{item.subcategory ? ` › ${item.subcategory}` : ""}{item.photos?.length ? ` · ${t("oc.photoCount", { n: item.photos.length })}` : ""}{item.specs?.length ? ` · ${t("oc.specCount", { n: item.specs.length })}` : ""}</small>
                          <button type="button" className="ocToggle" aria-expanded={open === item.id} onClick={() => setOpen((current) => (current === item.id ? "" : item.id))}>{t(open === item.id ? "oc.hideDetails" : "oc.details")}</button></td>
                        <td>
                          <input className="ocPrice" type="number" min="0" step="1" defaultValue={price ?? ""} aria-label={t("oc.price")}
                            onBlur={(event) => {
                              const value = event.target.value.trim();
                              if (value === String(price ?? "").replace(/\.00$/, "")) return;
                              void change(item, item.type === "service" ? { price_min: value || null } : { price: value || null }, t("oc.saved"));
                            }} />
                        </td>
                        <td>
                          <label className="checkLabel"><input type="checkbox" checked={item.active} onChange={(event) => void change(item, { active: event.target.checked }, event.target.checked ? t("oc.shown") : t("oc.hidden"))} />{t("oc.visible")}</label>
                          <label className="checkLabel"><input type="checkbox" checked={item.available} onChange={(event) => void change(item, { available: event.target.checked }, t("oc.saved"))} />{t("oc.available")}</label>
                        </td>
                        <td><button type="button" className="odBtn small outline danger" onClick={() => {
                          if (window.confirm(t("oc.confirmDelete", { name: item.name }))) void perform(() => apiDelete(`/owner/catalog/${item.type}/${item.id}/`), t("oc.deleted")).then(refresh);
                        }}>{t("of.delete")}</button></td>
                      </tr>
                      {open === item.id && (
                        <tr className="ocDetailRow"><td colSpan={4}>
                          {(() => {
                            const options = (categories.find((entry) => entry.id === item.category_id)?.subcategories ?? [])
                              .filter((entry) => entry.active !== false && entry.approved !== false && (item.type === "service" ? entry.supports_services : entry.supports_products));
                            return options.length > 0 && (
                              <label className="ocSubPick">{t("oc.subcategory")}
                                <select value={item.subcategory_id ?? ""} onChange={(event) => void change(item, { subcategory_id: event.target.value || null }, t("oc.saved")).then(refresh)}>
                                  <option value="">{t("oc.noSubcategory")}</option>
                                  {options.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
                                </select>
                              </label>
                            );
                          })()}
                          <CatalogItemDetails key={`${item.id}-${(item.specs ?? []).length}`} item={item} photoLimit={photoLimit} perform={perform} onChanged={refresh} />
                        </td></tr>
                      )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : <p className="mutedText">{t("oc.empty")}</p>}
        </section>
        <section className="odCard">
          <h2>{t("oc.add")}</h2>
          {atLimit ? (
            <p className="puUpgrade"><Icon name="card" size={16} />{t("oc.limitReached", { n: itemLimit ?? 0 })} {usage?.plan !== "premium" && <Link to="/sobo/business-owner/plans">{t("pu.seePlans")}</Link>}</p>
          ) : (
          <form key={`${formKey}-${categories.length}-${business.id}`} className="stackForm" onSubmit={add}>
            {kinds.length > 1 && (
              <div className="ofTabs" role="tablist">
                {kinds.map((value) => <button key={value} type="button" role="tab" aria-selected={addKind === value} className={addKind === value ? "on" : ""} onClick={() => setKind(value)}>{t(value === "service" ? "kind.service" : "kind.product")}</button>)}
              </div>
            )}
            <label>{t("oc.name")} *<input name="name" required minLength={2} maxLength={200} /></label>
            <label>{t("cat.category")} *
              <select name="category_id" required value={chosenCategory} onChange={(event) => setCategoryId(event.target.value)}>
                <option value="" disabled>{t("tk.choose")}</option>
                {categories.filter(supports).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
            {subcategories.length > 0 && (
              <label>{t("oc.subcategory")}
                <select name="subcategory_id" defaultValue="" key={chosenCategory + addKind}>
                  <option value="">{t("oc.noSubcategory")}</option>
                  {subcategories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
                <small className="odSmall">{t("oc.subcategoryHint")}</small>
              </label>
            )}
            <label>{addKind === "service" ? t("oc.priceFrom") : t("oc.price")}<input name="price" type="number" min="0" step="1" /></label>
            <label>{t("form.description")}<textarea name="description" rows={3} maxLength={4000} /></label>
            <fieldset className="ocSpecs">
              <legend>{t("oc.specs")}</legend>
              {specs.map((row, index) => (
                <div className="ocSpecRow" key={index}>
                  <input aria-label={t("oc.specName")} placeholder={t("oc.specName")} maxLength={60} value={row.label}
                    onChange={(event) => setSpecs((rows) => rows.map((entry, at) => (at === index ? { ...entry, label: event.target.value } : entry)))} />
                  <input aria-label={t("oc.specValue")} placeholder={t("oc.specValue")} maxLength={200} value={row.value}
                    onChange={(event) => setSpecs((rows) => rows.map((entry, at) => (at === index ? { ...entry, value: event.target.value } : entry)))} />
                  {specs.length > 1 && <button type="button" className="odBtn small outline" aria-label={t("oc.removeSpec")} onClick={() => setSpecs((rows) => rows.filter((_, at) => at !== index))}><Icon name="close" size={14} /></button>}
                </div>
              ))}
              {specs.length < 20 && <button type="button" className="odBtn small outline" onClick={() => setSpecs((rows) => [...rows, { label: "", value: "" }])}><Icon name="plus" size={16} />{t("oc.addSpec")}</button>}
            </fieldset>
            <p className="odSmall">{t("oc.photosAfter")}</p>
            <button className="odBtn" type="submit">{t("oc.add")}</button>
          </form>
          )}
        </section>
      </div>
    </>
  );
}
