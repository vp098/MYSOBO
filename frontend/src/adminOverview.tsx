import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPatch } from "./services/api";
import { BadgeIndianRupee, Flag, History, LifeBuoy, MousePointerClick, ReceiptText, ShieldCheck, Store, Tags, Users, type LucideIcon } from "lucide-react";
import { Flash } from "./flash";

/*
 * Admin home: ten cards, every number counted from the database when the
 * page loads (GET /api/admin/overview/). Nothing here is sample data.
 */

type Overview = {
  generated_at: string;
  businesses: { total: number; live: number; hidden: number; verified: number; new_7d: number; service: number; product: number; both: number; services: number; products: number };
  verification: { waiting: number; listing_requests: number; changes_requested: number; oldest_waiting_hours: number | null };
  users: { total: number; owners: number; residents: number; admins: number; new_7d: number; new_30d: number };
  categories: { categories: number; active: number; subcategories: number; in_use: number; top: { name: string; live: number }[] };
  offers: { live: number; pending: number; expired: number; rejected: number };
  plans: { free: number; pro: number; premium: number; pending_requests: number; ending_7d: number };
  billing: { paid_this_month_paise: number; paid_all_time_paise: number; outstanding_paise: number; outstanding: number; overdue: number; overdue_paise: number };
  support: { open: number; in_progress: number; waiting: number; resolved_7d: number; total: number };
  engagement: { views_30d: number; calls_30d: number; whatsapp_30d: number; saves_30d: number; reviews_30d: number };
  reports: { open: number; resolved: number; recent_admin_actions: { actor: string; action: string; at: string }[] };
};

const when = (value: string) => new Date(value).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

function Panel({ icon: PanelIcon, title, to, lead, leadLabel, rows, alert }: {
  icon: LucideIcon; title: string; to: string; lead: string | number; leadLabel: string;
  rows: [string, string | number][]; alert?: boolean;
}) {
  return (
    <Link to={to} className={`aoPanel ${alert ? "alert" : ""}`}>
      <p className="aoTitle"><PanelIcon size={18} strokeWidth={1.75} aria-hidden="true" />{title}</p>
      <p className="aoLead"><strong>{lead}</strong><small>{leadLabel}</small></p>
      <dl>{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    </Link>
  );
}

export function AdminOverview({ base }: { base: (path: string) => string }) {
  const { data: o, isLoading, isError, refetch, isFetching } = useQuery({ queryKey: ["admin-overview"], queryFn: () => apiGet<Overview>("/admin/overview/") });
  if (isLoading) return <p className="mutedText">Counting…</p>;
  if (isError || !o) return <p className="formError">Could not load the numbers. <button type="button" className="spLink" onClick={() => void refetch()}>Try again</button></p>;
  const lastAction = o.reports.recent_admin_actions[0];
  return (
    <section aria-label="Platform overview">
      <p className="aoMeta">Updated {when(o.generated_at)} <button type="button" className="spLink" disabled={isFetching} onClick={() => void refetch()}>{isFetching ? "Refreshing…" : "Refresh"}</button></p>
      <div className="aoGrid">
        <Panel icon={Store} title="Businesses" to={base("businesses")} lead={o.businesses.live} leadLabel="live listings" rows={[
          ["Verified", o.businesses.verified], ["Hidden", o.businesses.hidden], ["New in 7 days", o.businesses.new_7d],
        ]} />
        <Panel icon={ShieldCheck} title="Verification queue" to={base("verification")} lead={o.verification.waiting} leadLabel="waiting for approval" alert={o.verification.waiting > 0} rows={[
          ["Listing requests", o.verification.listing_requests], ["Sent back for changes", o.verification.changes_requested],
          ["Oldest waiting", o.verification.oldest_waiting_hours === null ? "–" : `${o.verification.oldest_waiting_hours} h`],
        ]} />
        <Panel icon={Users} title="People" to={base("users")} lead={o.users.total} leadLabel="accounts" rows={[
          ["Residents", o.users.residents], ["Business owners", o.users.owners], ["New in 7 days", o.users.new_7d],
        ]} />
        <Panel icon={Tags} title="Categories & offers" to={base("offers")} lead={o.offers.live} leadLabel="offers live now" alert={o.offers.pending > 0} rows={[
          ["Offers pending", o.offers.pending], ["Categories in use", `${o.categories.in_use} of ${o.categories.active}`], ["Subcategories", o.categories.subcategories],
        ]} />
        <Panel icon={BadgeIndianRupee} title="Plans" to={base("plan-requests")} lead={o.plans.pro + o.plans.premium} leadLabel="on a paid plan" alert={o.plans.pending_requests > 0} rows={[
          ["Free / Pro / Premium", `${o.plans.free} / ${o.plans.pro} / ${o.plans.premium}`], ["Requests waiting", o.plans.pending_requests],
          ["Ending in 7 days", o.plans.ending_7d],
        ]} />
        <Panel icon={ReceiptText} title="Invoices" to={base("payments")} lead={o.billing.outstanding} leadLabel="awaiting payment" alert={o.billing.overdue > 0} rows={[
          ["Overdue", o.billing.overdue],
        ]} />
        <Panel icon={LifeBuoy} title="Support" to={base("support")} lead={o.support.open} leadLabel="new tickets" alert={o.support.open > 0} rows={[
          ["In progress", o.support.in_progress], ["Waiting for the person", o.support.waiting], ["Resolved in 7 days", o.support.resolved_7d],
        ]} />
        <Panel icon={MousePointerClick} title="Engagement" to={base("businesses")} lead={o.engagement.views_30d} leadLabel="listing views, 30 days" rows={[
          ["Calls", o.engagement.calls_30d], ["WhatsApp", o.engagement.whatsapp_30d], ["Saves", o.engagement.saves_30d],
        ]} />
        <Panel icon={Flag} title="Reports" to={base("support")} lead={o.reports.open} leadLabel="open reports" alert={o.reports.open > 0} rows={[
          ["Resolved", o.reports.resolved],
        ]} />
        <Panel icon={History} title="Admin activity" to={base("audit")} lead={o.reports.recent_admin_actions.length} leadLabel="recent actions" rows={
          lastAction ? [["Latest", `${lastAction.action.replace(/_/g, " ")} · ${lastAction.actor || "System"}`], ["When", when(lastAction.at)]] : [["Latest", "–"]]
        } />
      </div>
    </section>
  );
}

type UserRow = { id: string; name: string; email: string; mobile: string; account_type: string; profile_type: string; super_admin: boolean; businesses: number; tickets_open: number; joined: string; last_login: string | null; active: boolean };

export function AdminUsers({ me }: { me?: string }) {
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function update(row: UserRow, data: Record<string, unknown>, text: string) {
    setMessage(""); setError("");
    try {
      await apiPatch(`/admin/users/${row.id}/`, data);
      setMessage(text);
      await queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The change failed.");
    }
  }
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [type, setType] = useState("");
  const { data: rows = [], isFetching } = useQuery({
    queryKey: ["admin-users", query, type],
    queryFn: () => apiGet<UserRow[]>(`/admin/users/?q=${encodeURIComponent(query)}${type ? `&type=${type}` : ""}`),
  });
  const day = (value: string | null) => value ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "–";
  return (
    <>
      <header className="saHead"><div><h1>People</h1><p className="mutedText">Every account, newest first. Read-only: people manage their own details.</p></div></header>
      <section className="odCard">
        <form className="auSearchRow" onSubmit={(event) => { event.preventDefault(); setQuery(q.trim()); }}>
          <input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search name, email or mobile" aria-label="Search people" />
          <select className="odSelect" value={type} onChange={(event) => setType(event.target.value)} aria-label="Account type">
            <option value="">Everyone</option><option value="resident">Residents</option><option value="business_owner">Business owners</option><option value="admin">Admins</option>
          </select>
          <button className="odBtn small" type="submit">Search</button>
        </form>
        <p className="odRowMeta">{isFetching ? "Loading…" : `${rows.length} ${rows.length === 1 ? "person" : "people"}${rows.length === 200 ? " (first 200)" : ""}`}</p>
        <Flash message={message} onDone={() => setMessage("")} />
        <Flash message={error} tone="bad" onDone={() => setError("")} />
        <div className="odTableWrap">
          <table className="odTable">
            <thead><tr><th>Name</th><th>Email / mobile</th><th>Type</th><th>Listings</th><th>Open tickets</th><th>Joined</th><th>Last login</th><th>Actions</th></tr></thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.name}{!row.active && <span className="odBadge muted"> inactive</span>}</td>
                  <td>{row.email}{row.mobile && <><br /><small className="odRowMeta">{row.mobile}</small></>}</td>
                  <td>{row.account_type === "business_owner" ? "Business owner" : row.account_type === "admin" ? "Admin" : "Resident"}</td>
                  <td>{row.businesses}</td>
                  <td>{row.tickets_open}</td>
                  <td>{day(row.joined)}</td>
                  <td>{day(row.last_login)}</td>
                  <td className="biActions">
                    {row.id !== me && <>
                      <select className="odSelect small" value={row.profile_type} aria-label={`Account type for ${row.name}`}
                        onChange={(event) => void update(row, { account_type: event.target.value }, `${row.name} is now a ${event.target.value === "business_owner" ? "business owner" : "resident"}.`)}>
                        <option value="resident">Resident</option><option value="business_owner">Business owner</option>
                      </select>
                      <button type="button" className={`saBtn small ${row.active ? "dangerOutline" : "ok"}`}
                        onClick={() => { if (window.confirm(`${row.active ? "Deactivate" : "Reactivate"} ${row.name}?${row.active ? " They will be signed out and cannot sign in." : ""}`)) void update(row, { active: !row.active }, `${row.name} ${row.active ? "deactivated" : "reactivated"}.`); }}>
                        {row.active ? "Deactivate" : "Reactivate"}
                      </button>
                      <button type="button" className="saBtn ghost small"
                        onClick={() => { if (window.confirm(row.super_admin ? `Remove Super Admin from ${row.name}?` : `Make ${row.name} a Super Admin? They will control the whole platform.`)) void update(row, { super_admin: !row.super_admin }, `${row.name} ${row.super_admin ? "is no longer" : "is now"} a Super Admin.`); }}>
                        {row.super_admin ? "Remove admin" : "Make admin"}
                      </button>
                    </>}
                    {row.id === me && <small className="odRowMeta">You</small>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}


type CatalogRow = { id: string; type: "service" | "product"; name: string; business: string; business_slug: string; category: string; active: boolean; available: boolean; price?: string | null; price_min?: string | null; updated_at: string };

/** Every service and product: search, filter and switch inappropriate or duplicate entries off. */
export function AdminCatalog({ run }: { run: (action: () => Promise<unknown>, success: string) => Promise<void> }) {
  const [type, setType] = useState("");
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const { data: rows = [], isFetching } = useQuery({
    queryKey: ["admin-catalog", type, status, query],
    queryFn: () => apiGet<CatalogRow[]>(`/admin/catalog/?${new URLSearchParams({ ...(type && { type }), ...(status && { status }), ...(query && { q: query }) })}`),
  });
  return (
    <>
      <header className="saHead compact"><div><h1>Products & services</h1><p className="mutedText">Everything owners list. Switch off anything inappropriate or duplicated; the owner sees it as hidden.</p></div></header>
      <div className="acStats">
        <div><b>{rows.length}</b><span>{query || type || status ? "Matching items" : "All items"}</span></div>
        <div><b>{rows.filter((row) => row.type === "service").length}</b><span>Services</span></div>
        <div><b>{rows.filter((row) => row.type === "product").length}</b><span>Products</span></div>
        <div className={rows.some((row) => !row.active) ? "warn" : ""}><b>{rows.filter((row) => !row.active).length}</b><span>Switched off</span></div>
      </div>
      <section className="odCard acCard">
        <form className="auSearchRow acRow" onSubmit={(event) => { event.preventDefault(); setQuery(q.trim()); }}>
          <input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search name, business or category" aria-label="Search products and services" />
          <select className="odSelect" value={type} onChange={(event) => setType(event.target.value)} aria-label="Type"><option value="">Services and products</option><option value="service">Services</option><option value="product">Products</option></select>
          <select className="odSelect" value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Status"><option value="">Any status</option><option value="active">Shown</option><option value="inactive">Switched off</option></select>
          <button className="odBtn small" type="submit">Search</button>
        </form>
        <p className="odRowMeta">{isFetching ? "Loading…" : `${rows.length} items`}</p>
        <div className="odTableWrap">
          <table className="odTable rTable acTable">
            <colgroup><col className="cItem" /><col className="cBiz" /><col className="cCat" /><col className="cPrice" /><col className="cStatus" /><col className="cAct" /></colgroup>
            <thead><tr><th>Item</th><th>Business</th><th>Category</th><th className="num">Price</th><th>Status</th><th aria-label="Actions" /></tr></thead>
            <tbody>
              {rows.map((row) => (
                <tr key={`${row.type}-${row.id}`}>
                  <td data-label="Item"><span className="acName"><b>{row.name}</b><span className={`acType ${row.type}`}>{row.type === "service" ? "Service" : "Product"}</span></span></td>
                  <td data-label="Business"><a className="odLink" href={`/business/${row.business_slug}`}>{row.business}</a></td>
                  <td data-label="Category">{row.category || "—"}</td>
                  <td data-label="Price" className="num">{(row.type === "service" ? row.price_min : row.price) ? `₹${Number(row.type === "service" ? row.price_min : row.price).toLocaleString("en-IN")}` : "—"}</td>
                  <td data-label="Status"><span className={`odBadge ${row.active ? "ok" : "muted"}`}>{row.active ? "Shown" : "Switched off"}</span></td>
                  <td className="rActions">
                    <button type="button" className={`saBtn small ${row.active ? "dangerOutline" : "ok"}`}
                      onClick={() => run(() => apiPatch(`/admin/catalog/${row.type}/${row.id}/`, { active: !row.active }), `${row.name} ${row.active ? "switched off" : "shown again"}.`)}>
                      {row.active ? "Switch off" : "Show again"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
