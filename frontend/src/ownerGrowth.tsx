import { useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiDelete, apiGet, apiPatch, apiPost, apiUpload, apiUrl, SOCIAL_KEYS, type Business, type CatalogPhoto, type SocialKey, type Spec } from "./services/api";
import { SOCIAL_LABEL } from "./listingExtras";
import { useT, type MessageKey } from "./i18n";
import { Icon, PageHead, useDate, useListingOptions, type DashData, type Perform } from "./owner";
import { SheetSelect } from "./sheetSelect";

/* Owner tools added on top of the listing basics: what the plan allows and what is used,
   enquiries with follow-ups (a small lead tracker), supporting documents and the
   Verified tick, extra analytics, social links, and details for each product or service. */

const PLANS_LINK = "/sobo/business-owner/plans";

/* ---------- Plan usage ---------- */

type Usage = { plan: string; limits: Record<UsageKey | "max_item_photos", number>; used: Record<UsageKey, number> };
type UsageKey = "max_photos" | "max_active_offers" | "max_catalog_items" | "max_documents" | "description_words";
const USAGE_ROWS: { key: UsageKey; label: MessageKey }[] = [
  { key: "max_catalog_items", label: "pu.catalog" },
  { key: "max_photos", label: "pu.photos" },
  { key: "max_active_offers", label: "pu.offers" },
  { key: "max_documents", label: "pu.documents" },
  { key: "description_words", label: "pu.words" },
];

export function useUsage(businessId?: string) {
  return useQuery({
    queryKey: ["owner-usage", businessId],
    queryFn: () => apiGet<Usage>(`/owner/usage/?business_id=${businessId}`),
    enabled: Boolean(businessId),
  });
}

/** Used and left for each plan limit; at a limit it suggests the next plan. */
export function PlanUsage({ business, only }: { business: Business; only?: UsageKey[] }) {
  const { t } = useT();
  const { data } = useUsage(business.id);
  if (!data) return null;
  const rows = USAGE_ROWS.filter((row) => !only || only.includes(row.key));
  const full = rows.some((row) => data.limits[row.key] > 0 && data.used[row.key] >= data.limits[row.key]);
  return (
    <section className="odCard puCard" aria-label={t("pu.title")}>
      <div className="odCardHead"><h2>{t("pu.title")}</h2><span className="odBadge muted">{t(`od.plan.${data.plan}` as MessageKey)}</span></div>
      <ul className="puList">
        {rows.map(({ key, label }) => {
          const limit = data.limits[key];
          const used = data.used[key];
          const unlimited = limit === 0 && key === "description_words";
          const over = !unlimited && used > limit;
          const share = unlimited ? 0 : Math.min(100, limit ? Math.round((used / limit) * 100) : 100);
          return (
            <li key={key}>
              <div className="puRow"><span>{t(label)}</span>
                <b className={over ? "puOver" : undefined}>{unlimited ? t("pu.unlimitedUsed", { n: used }) : t("pu.usedOf", { n: used, limit })}</b></div>
              {!unlimited && <div className="puBar" aria-hidden="true"><span className={share >= 100 ? "full" : undefined} style={{ width: `${share}%` }} /></div>}
              {!unlimited && <small className="odSmall">{over ? t("pu.overBy", { n: used - limit }) : t("pu.left", { n: Math.max(0, limit - used) })}</small>}
            </li>
          );
        })}
      </ul>
      {full && data.plan !== "premium" && (
        <p className="puUpgrade"><Icon name="card" size={16} />{t("pu.upgrade")} <Link to={PLANS_LINK}>{t("pu.seePlans")}</Link></p>
      )}
    </section>
  );
}

/* ---------- Social links ---------- */

export function SocialLinksFields({ business }: { business?: Partial<Business> }) {
  const { t } = useT();
  return (
    <fieldset className="soFields">
      <legend>{t("so.title")}</legend>
      {SOCIAL_KEYS.map((key) => (
        <label key={key}>{t(SOCIAL_LABEL[key])}
          <input name={`social_${key}`} type="text" inputMode="url" autoCapitalize="off" spellCheck={false} placeholder="https://"
            defaultValue={business?.social_links?.[key] ?? ""} />
        </label>
      ))}
    </fieldset>
  );
}

export function socialLinksFromForm(form: FormData) {
  const links: Partial<Record<SocialKey, string>> = {};
  for (const key of SOCIAL_KEYS) {
    const value = String(form.get(`social_${key}`) ?? "").trim();
    if (value) links[key] = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  }
  return links;
}

/* ---------- Analytics extras ---------- */

type Insights = { website: number; directions: number; share: number; enquiry: number; enquiries_30d: number; converted_30d: number;
  popular: { id: string; type: "product" | "service"; name: string; enquiries: number }[] };

export function OwnerInsights() {
  const { t } = useT();
  const { data } = useQuery({ queryKey: ["owner-insights"], queryFn: () => apiGet<Insights>("/owner/insights/") });
  if (!data) return null;
  const tiles: { key: MessageKey; value: number }[] = [
    { key: "in.enquiries", value: data.enquiries_30d },
    { key: "in.website", value: data.website },
    { key: "in.directions", value: data.directions },
    { key: "in.shares", value: data.share },
  ];
  return (
    <section className="odCard inCard" aria-labelledby="in-title">
      <div className="odCardHead"><h2 id="in-title">{t("in.title")}</h2><Link className="odBtn small outline" to="/sobo/business-owner/enquiries">{t("en.nav")}</Link></div>
      <dl className="inTiles">
        {tiles.map((tile) => <div key={tile.key}><dt>{t(tile.key)}</dt><dd>{tile.value.toLocaleString("en-IN")}</dd></div>)}
      </dl>
      <h3 className="inSub">{t("in.popular")}</h3>
      {data.popular.length ? (
        <ol className="inPopular">
          {data.popular.map((row) => <li key={`${row.type}-${row.id}`}><span>{row.name}</span><small className="odRowMeta">{t("in.askedTimes", { n: row.enquiries })}</small></li>)}
        </ol>
      ) : <p className="mutedText">{t("in.noPopular")}</p>}
    </section>
  );
}

/* ---------- Enquiries (lead tracker) ---------- */

type EnquiryStatus = "new" | "contacted" | "follow_up" | "won" | "lost";
type Enquiry = {
  id: string; business_id: string; business: string; name: string; phone: string; message: string; status: EnquiryStatus;
  owner_note: string; follow_up_on: string | null; item: { id: string; type: string; name: string } | null; created_at: string;
};
type EnquiryList = { results: Enquiry[]; counts: Record<EnquiryStatus, number>; follow_ups_due: number };
const STATUSES: EnquiryStatus[] = ["new", "contacted", "follow_up", "won", "lost"];
const STATUS_BADGE: Record<EnquiryStatus, string> = { new: "wait", contacted: "muted", follow_up: "wait", won: "ok", lost: "muted" };

export function OwnerEnquiries({ owned, perform }: DashData) {
  const { t } = useT();
  const date = useDate();
  const queryClient = useQueryClient();
  const listingOptions = useListingOptions(owned, { showPlan: false });
  const [business, setBusiness] = useState("");
  const [status, setStatus] = useState<"" | EnquiryStatus>("");
  const params = new URLSearchParams();
  if (business) params.set("business_id", business);
  if (status) params.set("status", status);
  const key = ["owner-enquiries", business, status];
  const { data, isLoading } = useQuery({ queryKey: key, queryFn: () => apiGet<EnquiryList>(`/owner/enquiries/?${params}`) });
  const today = new Date().toISOString().slice(0, 10);

  async function save(item: Enquiry, change: Partial<Enquiry>, message: string) {
    const done = await perform(() => apiPatch<Enquiry>(`/owner/enquiries/${item.id}/`, change), message);
    if (done) void queryClient.invalidateQueries({ queryKey: ["owner-enquiries"] });
  }

  const total = data ? STATUSES.reduce((sum, value) => sum + data.counts[value], 0) : 0;
  return (
    <>
      <PageHead title={t("en.title")} copy={t("en.copy")}>
        {owned.length > 1 && (
          <label className="odInlineLabel">{t("od.selectListing")}
            <SheetSelect className="odPicker" value={business} onChange={setBusiness} label={t("od.selectListing")}
              options={[{ value: "", label: t("en.allListings") }, ...listingOptions]} />
          </label>
        )}
      </PageHead>
      {Boolean(data?.follow_ups_due) && <p className="obNote"><Icon name="clock" size={16} />{t("en.due", { n: data!.follow_ups_due })}</p>}
      <div className="ofTabs enTabs" role="tablist" aria-label={t("en.filter")}>
        <button type="button" role="tab" aria-selected={!status} className={!status ? "on" : ""} onClick={() => setStatus("")}>{t("en.all")} {total}</button>
        {STATUSES.map((value) => (
          <button key={value} type="button" role="tab" aria-selected={status === value} className={status === value ? "on" : ""} onClick={() => setStatus(value)}>
            {t(`en.s.${value}` as MessageKey)} {data?.counts[value] ?? 0}
          </button>
        ))}
      </div>
      {isLoading ? <p className="mutedText">{t("home.finding")}</p> : data?.results.length ? (
        <ul className="enList">
          {data.results.map((item) => (
            <li key={item.id} className="odCard enItem">
              <div className="enHead">
                <div>
                  <b>{item.name}</b> <span className={`odBadge ${STATUS_BADGE[item.status]}`}>{t(`en.s.${item.status}` as MessageKey)}</span>
                  <small className="odRowMeta">{date(item.created_at)}{owned.length > 1 ? ` · ${item.business}` : ""}{item.item ? ` · ${item.item.name}` : ""}</small>
                </div>
                <div className="enActions">
                  <a className="odBtn small" href={`tel:+91${item.phone}`}><Icon name="phone" size={16} />{t("en.call")}</a>
                  <a className="odBtn small outline" href={`https://wa.me/91${item.phone}`} target="_blank" rel="noopener noreferrer"><Icon name="chat" size={16} />{t("listing.whatsapp")}</a>
                </div>
              </div>
              <p className="enMessage">{item.message}</p>
              <div className="enTrack">
                <label>{t("od.status")}
                  <select value={item.status} onChange={(event) => void save(item, { status: event.target.value as EnquiryStatus }, t("en.saved"))}>
                    {STATUSES.map((value) => <option key={value} value={value}>{t(`en.s.${value}` as MessageKey)}</option>)}
                  </select>
                </label>
                <label>{t("en.followUp")}
                  <input type="date" min={item.follow_up_on && item.follow_up_on < today ? item.follow_up_on : today} defaultValue={item.follow_up_on ?? ""}
                    onChange={(event) => void save(item, { follow_up_on: event.target.value || null }, t("en.saved"))} />
                </label>
                <label className="enNote">{t("en.note")}
                  <textarea rows={2} maxLength={2000} defaultValue={item.owner_note} placeholder={t("en.notePh")}
                    onBlur={(event) => { if (event.target.value !== item.owner_note) void save(item, { owner_note: event.target.value }, t("en.saved")); }} />
                </label>
              </div>
              {item.follow_up_on && item.follow_up_on <= today && item.status !== "won" && item.status !== "lost" && (
                <small className="formError">{t("en.dueOn", { date: date(item.follow_up_on) })}</small>
              )}
            </li>
          ))}
        </ul>
      ) : <section className="odCard"><p className="mutedText">{t(status ? "en.noneHere" : "en.none")}</p></section>}
    </>
  );
}

/* ---------- Documents and the Verified tick ---------- */

type DocumentRow = { id: string; kind: string; kind_label: string; number: string; name: string; size: number; status: "pending" | "accepted" | "rejected";
  note: string; created_at: string; url: string };
type DocumentState = {
  documents: DocumentRow[]; recommended: { kind: string; label: string; industry: boolean }[]; limit: number; plan: string;
  verified: boolean; badge_requested_at: string | null; badge_note: string; can_request: boolean;
  blocked: "" | "free_plan" | "no_documents" | "requested" | "verified"; accepted_documents: number;
};
export const DOC_KINDS = ["gst", "udyam", "shop", "trade", "fssai", "drug", "clinic", "medical", "factory", "pollution", "fire", "professional", "education", "other"] as const;
const DOC_BADGE = { pending: "wait", accepted: "ok", rejected: "bad" } as const;

export function OwnerDocuments({ owned, perform }: DashData) {
  const { t } = useT();
  const date = useDate();
  const queryClient = useQueryClient();
  const listingOptions = useListingOptions(owned, { showPlan: true });
  const [selected, setSelected] = useState(() => new URLSearchParams(window.location.search).get("business") ?? "");
  const business = owned.find((item) => item.id === selected) ?? owned[0];
  const key = ["owner-documents", business?.id];
  const { data, isLoading } = useQuery({ queryKey: key, queryFn: () => apiGet<DocumentState>(`/owner/documents/?business_id=${business!.id}`), enabled: Boolean(business) });
  const [busy, setBusy] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  if (!business) return <><PageHead title={t("dc.title")} copy={t("dc.copy")} /><p className="mutedText">{t("od.addToPost")}</p></>;

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["owner-documents"] });
    void queryClient.invalidateQueries({ queryKey: ["owner-usage"] });
  };

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    form.set("business_id", business!.id);
    setBusy(true);
    const done = await perform(() => apiUpload<DocumentState>("/owner/documents/", form), t("dc.uploaded"));
    setBusy(false);
    if (done) { formRef.current?.reset(); refresh(); }
  }

  async function requestBadge() {
    const done = await perform(() => apiPost("/owner/badge/", { business_id: business!.id }), t("dc.requested"));
    if (done) refresh();
  }

  const full = data ? data.documents.length >= data.limit : false;
  const recommended = data?.recommended ?? [];
  return (
    <>
      <PageHead title={t("dc.title")} copy={t("dc.copy")}>
        {owned.length > 1 && (
          <label className="odInlineLabel">{t("od.selectListing")}
            <SheetSelect className="odPicker" value={business.id} onChange={setSelected} options={listingOptions} label={t("od.selectListing")} />
          </label>
        )}
      </PageHead>
      {isLoading || !data ? <p className="mutedText">{t("home.finding")}</p> : (
        <div className="odSplit wideLeft">
          <div className="dcMain">
            <section className="odCard dcBadge" aria-labelledby="dc-badge">
              <div className="odCardHead">
                <h2 id="dc-badge">{t("dc.badgeTitle")}</h2>
                {data.verified ? <span className="odBadge ok">✓ {t("vf.verified")}</span>
                  : data.badge_requested_at ? <span className="odBadge wait">{t("dc.waiting")}</span>
                    : <span className="odBadge muted">{t("vf.notYet")}</span>}
              </div>
              <p className="odSmall">{t("dc.badgeRule")}</p>
              {data.badge_note && !data.verified && <p className="formError">{t("dc.teamNote", { note: data.badge_note })}</p>}
              {data.blocked === "free_plan" && <p className="puUpgrade"><Icon name="card" size={16} />{t("dc.needPaid")} <Link to={PLANS_LINK}>{t("pu.seePlans")}</Link></p>}
              {data.blocked === "no_documents" && <p className="odSmall">{t("dc.needDoc")}</p>}
              {data.blocked === "requested" && <p className="odSmall">{t("dc.requestedOn", { date: date(data.badge_requested_at!) })}</p>}
              {data.can_request && <button type="button" className="odBtn" onClick={() => void requestBadge()}><Icon name="shield" size={18} />{t("dc.request")}</button>}
            </section>
            <section className="odCard">
              <div className="odCardHead"><h2>{t("dc.yours", { n: data.documents.length, limit: data.limit })}</h2></div>
              {data.documents.length ? (
                <ul className="dcList">
                  {data.documents.map((doc) => (
                    <li key={doc.id}>
                      <span className="dcIcon" aria-hidden="true"><Icon name="note" size={20} /></span>
                      <div className="dcText">
                        <b>{t(`dc.k.${doc.kind}` as MessageKey)}</b>
                        <small className="odRowMeta">{[doc.number, doc.name, `${Math.max(1, Math.round(doc.size / 1024))} KB`, date(doc.created_at)].filter(Boolean).join(" · ")}</small>
                        {doc.status === "rejected" && doc.note && <small className="formError">{doc.note}</small>}
                      </div>
                      <span className={`odBadge ${DOC_BADGE[doc.status]}`}>{t(`dc.s.${doc.status}` as MessageKey)}</span>
                      <div className="dcActions">
                        <a className="odBtn small outline" href={doc.url} target="_blank" rel="noopener noreferrer">{t("dc.open")}</a>
                        <button type="button" className="odBtn small outline danger" onClick={() => {
                          if (window.confirm(t("dc.confirmDelete"))) void perform(() => apiDelete(`/owner/documents/${doc.id}/`), t("dc.deleted")).then((done) => { if (done !== null) refresh(); });
                        }}>{t("of.delete")}</button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : <p className="mutedText">{t("dc.none")}</p>}
            </section>
          </div>
          <div className="dcSide">
            <section className="odCard">
              <h2>{t("dc.add")}</h2>
              {full ? <p className="puUpgrade"><Icon name="card" size={16} />{t("dc.full", { n: data.limit })} <Link to={PLANS_LINK}>{t("pu.seePlans")}</Link></p> : (
                <form ref={formRef} className="stackForm" onSubmit={upload}>
                  <label>{t("dc.type")} *
                    <select name="kind" required defaultValue="">
                      <option value="" disabled>{t("tk.choose")}</option>
                      {recommended.map((row) => <option key={row.kind} value={row.kind}>{t(`dc.k.${row.kind}` as MessageKey)}{row.industry ? ` · ${t("dc.forYou")}` : ""}</option>)}
                      {DOC_KINDS.filter((kind) => !recommended.some((row) => row.kind === kind)).map((kind) => <option key={kind} value={kind}>{t(`dc.k.${kind}` as MessageKey)}</option>)}
                    </select>
                  </label>
                  <label>{t("dc.number")}<input name="number" maxLength={60} autoComplete="off" /></label>
                  <label>{t("dc.file")} *<input name="file" type="file" required accept="application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png" />
                    <small className="odSmall">{t("dc.fileHint")}</small></label>
                  <button className="odBtn" type="submit" disabled={busy} aria-busy={busy}>{t(busy ? "dc.uploading" : "dc.upload")}</button>
                </form>
              )}
            </section>
            <section className="odCard">
              <h2>{t("dc.usual")}</h2>
              <ul className="dcUsual">
                {recommended.map((row) => <li key={row.kind}><Icon name="shield" size={16} />{t(`dc.k.${row.kind}` as MessageKey)}{row.industry && <small className="odRowMeta"> · {t("dc.forYou")}</small>}</li>)}
              </ul>
              <p className="odSmall">{t("dc.privacy")}</p>
            </section>
          </div>
        </div>
      )}
    </>
  );
}

/* ---------- One product or service: description, specifications, photos ---------- */

export type CatalogDetailItem = { id: string; type: "service" | "product"; name: string; description: string; specs?: Spec[]; photos?: CatalogPhoto[] };

export function CatalogItemDetails({ item, photoLimit, perform, onChanged }: {
  item: CatalogDetailItem; photoLimit: number; perform: Perform; onChanged: () => void;
}) {
  const { t } = useT();
  const [specs, setSpecs] = useState<Spec[]>(item.specs?.length ? item.specs : [{ label: "", value: "" }]);
  const [busy, setBusy] = useState(false);
  const photos = item.photos ?? [];
  const base = `/owner/catalog/${item.type}/${item.id}/`;

  async function saveDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const done = await perform(() => apiPatch(base, {
      description: String(form.get("description") ?? ""),
      specs: specs.filter((row) => row.label.trim() || row.value.trim()),
    }), t("oc.saved"));
    if (done) onChanged();
  }

  async function addPhoto(file: File | undefined) {
    if (!file) return;
    const form = new FormData();
    form.set("file", file);
    setBusy(true);
    const done = await perform(() => apiUpload(`${base}photos/`, form), t("oc.photoAdded"));
    setBusy(false);
    if (done) onChanged();
  }

  return (
    <div className="ocDetails">
      <div className="ocPhotos">
        <p className="odSmall">{t("oc.photos", { n: photos.length, limit: photoLimit })}</p>
        <ul>
          {photos.map((photo) => (
            <li key={photo.id}>
              <img src={apiUrl(photo.url)} alt="" loading="lazy" />
              <button type="button" className="odBtn small outline danger" aria-label={t("oc.removePhoto")}
                onClick={() => void perform(() => apiDelete(`${base}photos/${photo.id}/`), t("oc.photoRemoved")).then((done) => { if (done !== null) onChanged(); })}>
                <Icon name="close" size={14} />
              </button>
            </li>
          ))}
          {photos.length < photoLimit && (
            <li className="ocAddPhoto">
              <label aria-busy={busy}><Icon name="image" size={20} /><span>{t(busy ? "dc.uploading" : "oc.addPhoto")}</span>
                <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(event) => { void addPhoto(event.target.files?.[0]); event.target.value = ""; }} />
              </label>
            </li>
          )}
        </ul>
        {photos.length >= photoLimit && <small className="odSmall">{t("oc.photoFull")} <Link to={PLANS_LINK}>{t("pu.seePlans")}</Link></small>}
      </div>
      <form className="stackForm" onSubmit={saveDetails}>
        <label>{t("form.description")}<textarea name="description" rows={3} maxLength={4000} defaultValue={item.description} /></label>
        <fieldset className="ocSpecs">
          <legend>{t("oc.specs")}</legend>
          {specs.map((row, index) => (
            <div className="ocSpecRow" key={index}>
              <input aria-label={t("oc.specName")} placeholder={t("oc.specName")} maxLength={60} value={row.label}
                onChange={(event) => setSpecs((rows) => rows.map((entry, at) => (at === index ? { ...entry, label: event.target.value } : entry)))} />
              <input aria-label={t("oc.specValue")} placeholder={t("oc.specValue")} maxLength={200} value={row.value}
                onChange={(event) => setSpecs((rows) => rows.map((entry, at) => (at === index ? { ...entry, value: event.target.value } : entry)))} />
              <button type="button" className="odBtn small outline" aria-label={t("oc.removeSpec")} onClick={() => setSpecs((rows) => rows.filter((_, at) => at !== index))}><Icon name="close" size={14} /></button>
            </div>
          ))}
          {specs.length < 20 && <button type="button" className="odBtn small outline" onClick={() => setSpecs((rows) => [...rows, { label: "", value: "" }])}><Icon name="plus" size={16} />{t("oc.addSpec")}</button>}
        </fieldset>
        <button type="submit" className="odBtn small">{t("form.save")}</button>
      </form>
    </div>
  );
}
