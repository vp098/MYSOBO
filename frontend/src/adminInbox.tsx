import { useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Flag, LifeBuoy, MessageSquareWarning, Search } from "lucide-react";
import { apiGet, apiPost } from "./services/api";
import { TicketThread } from "./support";

/*
 * Support & complaints: one admin module for everything people ask the team.
 * Three kinds share one list, filters and triage controls:
 *   support   - tickets about listings, billing, accounts, technical problems
 *   complaint - tickets raised as "Report a business"
 *   report    - listings residents flagged from a business page
 * Tickets open their full conversation (reply, status); reports open their
 * reason, listing link, resolution note and history.
 */

type Kind = "support" | "complaint" | "report";
type Row = {
  kind: Kind; id: string; code: string; subject: string; category: string; status: string; priority: string;
  requester: string; business: string; business_slug?: string; assigned_to: string; assigned_name: string;
  created_at: string; updated_at: string;
};
type Inbox = { rows: Row[]; staff: { id: string; name: string }[]; counts: { active: number; urgent: number } };
type ReportDetail = {
  id: string; business: string; business_slug: string; reason: string; reporter: string; status: string; priority: string;
  assigned_to: string; assigned_name: string; resolution_note: string; resolved_by: string; resolved_at: string | null; created_at: string;
};

const KIND_LABEL: Record<Kind, string> = { support: "Support request", complaint: "Complaint", report: "Reported listing" };
const KIND_ICON = { support: LifeBuoy, complaint: MessageSquareWarning, report: Flag };
const STATUS_LABEL: Record<string, string> = {
  open: "Pending", in_progress: "In progress", waiting: "Waiting for reply", resolved: "Resolved", closed: "Closed",
};
const STATUS_TONE: Record<string, string> = { open: "wait", in_progress: "info", waiting: "muted", resolved: "ok", closed: "muted" };
const PRIORITIES = ["urgent", "high", "normal", "low"] as const;
const when = (value: string | null) => (value ? new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—");

function Triage({ row, staff, onDone }: { row: Row; staff: Inbox["staff"]; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save(change: Record<string, string>) {
    setBusy(true);
    setError("");
    try {
      if (row.kind === "report") await apiPost("/admin/reports/", { report_id: row.id, ...change });
      else await apiPost(`/admin/tickets/${row.id}/`, change);
      onDone();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="ibTriage">
      <label>Priority
        <select value={row.priority} disabled={busy} onChange={(event) => void save({ priority: event.target.value })}>
          {PRIORITIES.map((value) => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}
        </select>
      </label>
      <label>Assigned to
        <select value={row.assigned_to} disabled={busy} onChange={(event) => void save({ assigned_to: event.target.value })}>
          <option value="">Unassigned</option>
          {staff.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
        </select>
      </label>
      {error && <p className="formError" role="alert">{error}</p>}
    </div>
  );
}

function ReportPanel({ id, onDone }: { id: string; onDone: () => void }) {
  const queryClient = useQueryClient();
  const { data: reports = [] } = useQuery({ queryKey: ["admin-reports-detail"], queryFn: () => apiGet<ReportDetail[]>("/admin/reports/") });
  const report = reports.find((item) => item.id === id);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!report) return <p className="mutedText">Loading report…</p>;

  async function act(event: FormEvent, nextStatus: string) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await apiPost("/admin/reports/", { report_id: id, status: nextStatus, ...(note.trim() ? { note: note.trim() } : {}) });
      setNote("");
      await queryClient.invalidateQueries({ queryKey: ["admin-reports-detail"] });
      onDone();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ibReport">
      <dl className="ibFacts">
        <div><dt>Listing</dt><dd><a className="odLink" href={`/business/${report.business_slug}`} target="_blank" rel="noreferrer">{report.business} <ExternalLink size={13} /></a></dd></div>
        <div><dt>Reported by</dt><dd>{report.reporter || "Resident"}</dd></div>
        <div><dt>Received</dt><dd>{when(report.created_at)}</dd></div>
        <div><dt>Status</dt><dd><span className={`odBadge ${STATUS_TONE[report.status] ?? "muted"}`}>{STATUS_LABEL[report.status] ?? report.status}</span></dd></div>
      </dl>
      <div className="ibReason"><b>What the resident said</b><p>{report.reason}</p></div>
      <ol className="ibHistory">
        <li><span>{when(report.created_at)}</span>Report received</li>
        {report.assigned_name && <li><span>Now</span>Assigned to {report.assigned_name}</li>}
        {report.resolved_at && <li><span>{when(report.resolved_at)}</span>Resolved by {report.resolved_by}</li>}
        {report.resolution_note && <li><span>Note</span>{report.resolution_note}</li>}
      </ol>
      <form className="ibResolve" onSubmit={(event) => act(event, report.status === "resolved" ? "open" : "resolved")}>
        <label>Resolution note (internal)
          <textarea value={note} onChange={(event) => setNote(event.target.value)} rows={4} maxLength={2000} placeholder="What you checked or changed, e.g. phone number corrected, listing hidden…" />
        </label>
        {error && <p className="formError" role="alert">{error}</p>}
        <div className="ibActions">
          {report.status === "open" && <button type="button" className="odBtn small outline" disabled={busy} onClick={(event) => act(event, "in_progress")}>Mark in progress</button>}
          <button type="submit" className="odBtn small" disabled={busy}>{report.status === "resolved" ? "Reopen" : "Mark resolved"}</button>
        </div>
      </form>
    </div>
  );
}

export function AdminInbox() {
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [kind, setKind] = useState<"all" | Kind>("all");
  const [status, setStatus] = useState(params.get("ticket") ? "all" : "active");
  const [priority, setPriority] = useState("");
  const [assigned, setAssigned] = useState("");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<{ kind: Kind; id: string } | null>(params.get("ticket") ? { kind: "support", id: params.get("ticket")! } : null);
  const search = new URLSearchParams({ type: kind, status, ...(priority && { priority }), ...(assigned && { assigned }), ...(query && { q: query }) });
  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: ["admin-inbox", search.toString()],
    queryFn: () => apiGet<Inbox>(`/admin/inbox/?${search}`),
    refetchInterval: 60_000,
  });
  const rows = data?.rows ?? [];
  const current = open ? rows.find((row) => row.id === open.id) : undefined;
  const refresh = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: ["admin-inbox"] }),
    queryClient.invalidateQueries({ queryKey: ["admin-tickets"] }),
    open ? queryClient.invalidateQueries({ queryKey: ["ticket", open.id] }) : Promise.resolve(),
  ]);
  const close = () => { setOpen(null); if (params.get("ticket")) { params.delete("ticket"); setParams(params, { replace: true }); } };

  return (
    <>
      <header className="saHead"><div><h1>Support &amp; complaints</h1><p className="mutedText">Support requests, complaints and reported listings in one place. Set priority, assign, reply and resolve. People see replies as "MYSOBO team".</p></div></header>
      <div className="ibStats">
        <div><b>{data?.counts.active ?? "–"}</b><span>Open items</span></div>
        <div className={data?.counts.urgent ? "warn" : ""}><b>{data?.counts.urgent ?? "–"}</b><span>High or urgent</span></div>
        <div><b>{rows.filter((row) => row.kind === "report").length}</b><span>Reported listings</span></div>
        <div><b>{rows.filter((row) => !row.assigned_to && !["resolved", "closed"].includes(row.status)).length}</b><span>Unassigned</span></div>
      </div>
      <div className="ibLayout">
        <section className="odCard ibListCard">
          <div className="ibKinds" role="tablist" aria-label="Request type">
            {(["all", "support", "complaint", "report"] as const).map((value) => (
              <button key={value} type="button" role="tab" aria-selected={kind === value} className={kind === value ? "on" : ""} onClick={() => setKind(value)}>
                {value === "all" ? "All" : value === "support" ? "Support" : value === "complaint" ? "Complaints" : "Reported listings"}
              </button>
            ))}
          </div>
          <form className="ibFilters" onSubmit={(event) => { event.preventDefault(); setQuery(q.trim()); }}>
            <span className="ibSearch"><Search size={16} aria-hidden="true" /><input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search subject, business, person or T-00012" aria-label="Search requests" /></span>
            <select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Status">
              <option value="active">Open (not resolved)</option><option value="all">All statuses</option>
              <option value="open">Pending</option><option value="in_progress">In progress</option><option value="waiting">Waiting for reply</option><option value="resolved">Resolved</option>
            </select>
            <select value={priority} onChange={(event) => setPriority(event.target.value)} aria-label="Priority">
              <option value="">Any priority</option>{PRIORITIES.map((value) => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}
            </select>
            <select value={assigned} onChange={(event) => setAssigned(event.target.value)} aria-label="Assigned to">
              <option value="">Anyone</option><option value="me">Assigned to me</option><option value="unassigned">Unassigned</option>
              {(data?.staff ?? []).map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
            </select>
            <button type="submit" className="odBtn small">Search</button>
          </form>
          <p className="odRowMeta">{isFetching ? "Loading…" : `${rows.length} item${rows.length === 1 ? "" : "s"}`}</p>
          {isError ? <div className="cxEmpty"><p>Could not load requests.</p><button type="button" className="odBtn small outline" onClick={() => void refetch()}>Try again</button></div>
            : rows.length ? (
              <ul className="ibList">
                {rows.map((row) => {
                  const KindIcon = KIND_ICON[row.kind];
                  return (
                    <li key={`${row.kind}-${row.id}`}>
                      <button type="button" className={`ibRow ${open?.id === row.id ? "on" : ""}`} onClick={() => setOpen({ kind: row.kind, id: row.id })}>
                        <span className={`ibKind ${row.kind}`} title={KIND_LABEL[row.kind]}><KindIcon size={16} aria-hidden="true" /></span>
                        <span className="ibMain">
                          <b>{row.subject}</b>
                          <small>{row.code} · {KIND_LABEL[row.kind]}{row.business ? ` · ${row.business}` : ""} · {row.requester}</small>
                        </span>
                        <span className="ibMeta">
                          <span className={`odBadge ${STATUS_TONE[row.status] ?? "muted"}`}>{STATUS_LABEL[row.status] ?? row.status}</span>
                          {row.priority !== "normal" && <span className={`ibPriority ${row.priority}`}>{row.priority}</span>}
                          <small>{row.assigned_name || "Unassigned"} · {new Date(row.updated_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</small>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="mutedText">Nothing here. 🎉</p>}
        </section>
        <section className={`odCard ibDetail ${open ? "open" : ""}`} aria-live="polite">
          {open && current ? (
            <>
              <div className="ibDetailHead">
                <button type="button" className="odBtn small outline ibBack" onClick={close}>← All requests</button>
                <span className={`ibKind ${current.kind}`}>{KIND_LABEL[current.kind]}</span>
              </div>
              <h2 className="ibTitle">{current.subject}</h2>
              <p className="odRowMeta">{current.code} · from {current.requester} · {when(current.created_at)}</p>
              <Triage row={current} staff={data?.staff ?? []} onDone={() => void refresh()} />
              {current.kind === "report"
                ? <ReportPanel id={current.id} onDone={() => void refresh()} />
                : <TicketThread key={current.id} ticketId={current.id} staff />}
            </>
          ) : open && !current && open.kind !== "report" ? (
            <>
              <div className="ibDetailHead"><button type="button" className="odBtn small outline ibBack" onClick={close}>← All requests</button></div>
              <TicketThread key={open.id} ticketId={open.id} staff />
            </>
          ) : <div className="ibEmpty"><LifeBuoy size={28} aria-hidden="true" /><p>Choose a request to read it, reply and resolve.</p></div>}
        </section>
      </div>
    </>
  );
}
