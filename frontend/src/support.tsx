import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { loginPath } from "./auth";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleCheck, FileText, MessageCircle, Paperclip, Send, X } from "lucide-react";
import { apiGet, apiPost, apiUpload, type Business, type PortalUser } from "./services/api";
import { useT, type MessageKey } from "./i18n";

/*
 * Support: a floating chat that opens tickets (it first asks which plan the
 * person is on), ticket threads with history, and the admin queue.
 */

export type TicketEvent = { id: string; kind: "message" | "status"; body: string; staff: boolean; author: string; from_status: string; to_status: string; created_at: string };
export type Ticket = {
  id: string; code: string; subject: string; description: string; category: string; plan: string;
  status: "open" | "in_progress" | "waiting" | "resolved" | "closed"; business: string; business_id: string | null;
  created_at: string; updated_at: string; resolved_at: string | null; user?: string; user_email?: string; events?: TicketEvent[];
  attachment?: { name: string; url: string; is_image: boolean } | null;
  attachment_error?: string;
};

/** Screenshots are shrunk in the browser before upload; PDFs must already be small (hosting limit). */
const MAX_PDF_BYTES = 3_500_000;
const ATTACH_ACCEPT = "image/png,image/jpeg,image/webp,application/pdf,.pdf";

/** Sends a new ticket: JSON, or multipart when a screenshot/PDF is attached. */
async function createTicket(fields: Record<string, unknown>, file: File | null) {
  if (!file) return apiPost<Ticket>("/support/tickets/", fields);
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) if (value !== undefined && value !== null && value !== "") form.append(key, String(value));
  form.append("attachment", file, file.name);
  return apiUpload<Ticket>("/support/tickets/", form);
}

/** Optional screenshot or PDF for a new ticket. */
function AttachmentPicker({ file, onChange }: { file: File | null; onChange: (file: File | null) => void }) {
  const { t } = useT();
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  function pick(event: ChangeEvent<HTMLInputElement>) {
    const next = event.target.files?.[0] ?? null;
    event.target.value = "";
    setError("");
    if (!next) return;
    const isPdf = next.type === "application/pdf" || /\.pdf$/i.test(next.name);
    const isImage = /^image\/(png|jpeg|webp)$/.test(next.type) || /\.(png|jpe?g|webp)$/i.test(next.name);
    if (!isPdf && !isImage) { setError(t("sp.attachType")); return; }
    if (isPdf && next.size > MAX_PDF_BYTES) { setError(t("sp.attachTooBig")); return; }
    onChange(next);
  }
  return (
    <div className="tkAttach">
      <span className="tkAttachLabel">{t("sp.attach")}</span>
      {file ? (
        <span className="tkFile">
          {file.type === "application/pdf" ? <FileText size={16} /> : <Paperclip size={16} />}
          <span className="tkFileName">{file.name}</span>
          <small>{Math.max(1, Math.round(file.size / 1024))} KB</small>
          <button type="button" onClick={() => onChange(null)} aria-label={t("sp.remove")}><X size={15} /></button>
        </span>
      ) : (
        <button type="button" className="tkAttachBtn" onClick={() => input.current?.click()}><Paperclip size={16} />{t("sp.attachPick")}</button>
      )}
      <input ref={input} type="file" accept={ATTACH_ACCEPT} hidden onChange={pick} />
      <small className={error ? "formError" : "odSmall"} role={error ? "alert" : undefined}>{error || t("sp.attachHint")}</small>
    </div>
  );
}

function AttachmentLink({ attachment }: { attachment: NonNullable<Ticket["attachment"]> }) {
  const { t } = useT();
  return (
    <a className="tkAttachment" href={attachment.url} target="_blank" rel="noopener noreferrer">
      {attachment.is_image ? <img src={attachment.url} alt={attachment.name} loading="lazy" /> : <FileText size={18} />}
      <span>{t("sp.viewAttachment")}: {attachment.name}</span>
    </a>
  );
}

const PLANS = ["free", "pro", "premium", "not_sure", "resident"] as const;
const CATEGORIES = ["listing", "billing", "account", "technical", "report", "other"] as const;
export const STATUS_CLASS: Record<Ticket["status"], string> = { open: "wait", in_progress: "wait", waiting: "info", resolved: "ok", closed: "muted" };

function useWhen() {
  const { lang } = useT();
  const locale = lang === "gu" ? "gu-IN" : lang === "hi" ? "hi-IN" : "en-IN";
  return (value: string) => new Date(value).toLocaleString(locale, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

export function TicketStatus({ status }: { status: Ticket["status"] }) {
  const { t } = useT();
  return <span className={`odBadge ${STATUS_CLASS[status]}`}>{t(`sp.st.${status}` as MessageKey)}</span>;
}

/** One ticket's history with a reply box. `staff` switches to the admin reply endpoint. */
export function TicketThread({ ticketId, staff = false, onBack }: { ticketId: string; staff?: boolean; onBack?: () => void }) {
  const { t } = useT();
  const when = useWhen();
  const queryClient = useQueryClient();
  const [body, setBody] = useState("");
  const [nextStatus, setNextStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const { data: ticket } = useQuery({ queryKey: ["ticket", ticketId], queryFn: () => apiGet<Ticket>(`/support/tickets/${ticketId}/`), refetchInterval: 30_000 });
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [ticket?.events?.length]);

  async function send(extra: Record<string, unknown> = {}) {
    setBusy(true);
    setError("");
    try {
      const payload = { ...(body.trim() ? { body: body.trim() } : {}), ...extra };
      const updated = staff
        ? await apiPost<Ticket>(`/admin/tickets/${ticketId}/`, payload)
        : await apiPost<Ticket>(`/support/tickets/${ticketId}/reply/`, payload);
      queryClient.setQueryData(["ticket", ticketId], updated);
      await queryClient.invalidateQueries({ queryKey: [staff ? "admin-tickets" : "my-tickets"] });
      setBody("");
      setNextStatus("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("err.request"));
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (staff) void send(nextStatus ? { status: nextStatus } : {});
    else if (body.trim()) void send();
  }

  function sendAndResolve() {
    if (!body.trim()) { setError("Write the solution for the user first. They receive it in their notification."); return; }
    void send({ status: "resolved" });
  }

  if (!ticket) return <p className="mutedText">{t("home.finding")}</p>;
  const closed = ticket.status === "closed";
  return (
    <div className="spThread">
      <div className="spThreadHead">
        {onBack && <button type="button" className="spLink" onClick={onBack}>← {t("sp.back")}</button>}
        <div>
          <p className="spCode">{ticket.code} · {t(`sp.cat.${ticket.category}` as MessageKey)}{ticket.business ? ` · ${ticket.business}` : ""}</p>
          <h3>{ticket.subject}</h3>
          {staff && <p className="odRowMeta">{ticket.user} · {ticket.user_email} · {t(`sp.plan.${ticket.plan}` as MessageKey)}</p>}
        </div>
        <TicketStatus status={ticket.status} />
      </div>
      <div className="spEvents">
        <div className={`spMsg ${staff ? "theirs" : "mine"}`}>
          {staff && <b>{ticket.user}</b>}
          <p>{ticket.description}</p>
          {ticket.attachment && <AttachmentLink attachment={ticket.attachment} />}
          <small>{when(ticket.created_at)}</small>
        </div>
        {(ticket.events ?? []).map((event) => event.kind === "status" ? (
          <p key={event.id} className="spStatusLine">{t("sp.statusChanged", { status: t(`sp.st.${event.to_status}` as MessageKey) })} · {when(event.created_at)}</p>
        ) : (
          <div key={event.id} className={`spMsg ${event.staff === staff ? "mine" : "theirs"} ${event.staff ? "team" : ""}`}>
            {event.staff !== staff && <b>{event.author}</b>}
            <p>{event.body}</p>
            <small>{when(event.created_at)}</small>
          </div>
        ))}
        <div ref={end} />
      </div>
      {closed && !staff ? <p className="mutedText">{t("sp.closedNote")}</p> : staff ? (
        <form className="spReply spAdminReply" onSubmit={submit}>
          <label htmlFor={`reply-${ticketId}`}>Response to the user</label>
          <textarea id={`reply-${ticketId}`} value={body} onChange={(event) => setBody(event.target.value)} rows={4} maxLength={4000}
            placeholder="Write the solution or reply. When you resolve, the user gets this answer in an in-app notification." />
          <div className="spStatusPick" role="radiogroup" aria-label="Set status">
            {(["open", "in_progress", "resolved"] as const).map((value) => (
              <button key={value} type="button" role="radio" aria-checked={nextStatus === value} className={`${nextStatus === value ? "on" : ""} ${ticket.status === value ? "current" : ""}`}
                onClick={() => setNextStatus(nextStatus === value ? "" : value)}>{t(`sp.st.${value}` as MessageKey)}</button>
            ))}
            <select value={["open", "in_progress", "resolved"].includes(nextStatus) ? "" : nextStatus} onChange={(event) => setNextStatus(event.target.value)} aria-label="Other status">
              <option value="">More…</option>
              <option value="waiting">{t("sp.st.waiting")}</option>
              <option value="closed">{t("sp.st.closed")}</option>
            </select>
          </div>
          <div className="spReplyRow">
            <button type="submit" className="odBtn small outline" disabled={busy || (!body.trim() && !nextStatus)}><Send size={15} />{nextStatus ? "Save" : "Send reply"}</button>
            <button type="button" className="odBtn small" disabled={busy} onClick={sendAndResolve}><CircleCheck size={15} />Send &amp; mark resolved</button>
          </div>
        </form>
      ) : (
        <form className="spReply" onSubmit={submit}>
          <textarea value={body} onChange={(event) => setBody(event.target.value)} rows={2} maxLength={4000}
            placeholder={ticket.status === "resolved" ? t("sp.reopenHint") : t("sp.replyPh")} aria-label={t("sp.replyPh")} />
          <div className="spReplyRow">
            <button type="button" className="spLink" disabled={busy} onClick={() => void send({ close: true })}>{t("sp.close")}</button>
            <button type="submit" className="odBtn small" disabled={busy || !body.trim()}><Send size={15} />{t("sp.send")}</button>
          </div>
        </form>
      )}
      {error && <p className="formError">{error}</p>}
    </div>
  );
}

/** The person's own tickets: a list, and the thread of the one picked. */
export function MyTickets({ initial }: { initial?: string }) {
  const { t } = useT();
  const when = useWhen();
  const [params] = useSearchParams();
  const linked = params.get("ticket") ?? "";
  const [open, setOpen] = useState(initial || linked);
  // Opening a notification link (?ticket=<id>) shows that ticket, even if this list is already on screen.
  useEffect(() => { if (linked) setOpen(linked); }, [linked]);
  const { data: tickets = [], isLoading } = useQuery({ queryKey: ["my-tickets"], queryFn: () => apiGet<Ticket[]>("/support/tickets/") });
  if (open) return <TicketThread ticketId={open} onBack={() => setOpen("")} />;
  if (isLoading) return <p className="mutedText">{t("home.finding")}</p>;
  if (!tickets.length) return <p className="mutedText">{t("sp.none")}</p>;
  return (
    <ul className="spList">
      {tickets.map((ticket) => (
        <li key={ticket.id}>
          <button type="button" onClick={() => setOpen(ticket.id)}>
            <span><b>{ticket.subject}</b><small>{ticket.code} · {when(ticket.updated_at)}</small></span>
            <TicketStatus status={ticket.status} />
          </button>
        </li>
      ))}
    </ul>
  );
}

type Step = "plan" | "category" | "details" | "done";

/** Conversation that opens a ticket. It always starts by asking about the plan. */
function NewRequest({ onCreated }: { onCreated: (ticket: Ticket) => void }) {
  const { t } = useT();
  const queryClient = useQueryClient();
  const [step, setStep] = useState<Step>("plan");
  const [plan, setPlan] = useState("");
  const [category, setCategory] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const { data: owned = [] } = useQuery({ queryKey: ["owner-businesses"], queryFn: () => apiGet<Business[]>("/owner/businesses/") });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const ticket = await createTicket({
        plan, category,
        subject: form.get("subject"), description: form.get("description"),
        business_id: form.get("business_id") || undefined,
      }, file);
      await queryClient.invalidateQueries({ queryKey: ["my-tickets"] });
      onCreated(ticket);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("err.request"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="spChat">
      <div className="spMsg theirs team"><b>{t("sp.team")}</b><p>{t("sp.hello")}</p></div>
      <div className="spMsg theirs team"><p>{t("sp.askPlan")}</p></div>
      {step === "plan" ? (
        <div className="spChips">{PLANS.map((value) => <button key={value} type="button" onClick={() => { setPlan(value); setStep("category"); }}>{t(`sp.plan.${value}` as MessageKey)}</button>)}</div>
      ) : <div className="spMsg mine"><p>{t(`sp.plan.${plan}` as MessageKey)}</p></div>}
      {step !== "plan" && <div className="spMsg theirs team"><p>{t("sp.askCategory")}</p></div>}
      {step === "category" && (
        <div className="spChips">{CATEGORIES.map((value) => <button key={value} type="button" onClick={() => { setCategory(value); setStep("details"); }}>{t(`sp.cat.${value}` as MessageKey)}</button>)}</div>
      )}
      {step === "details" && (
        <>
          <div className="spMsg mine"><p>{t(`sp.cat.${category}` as MessageKey)}</p></div>
          <div className="spMsg theirs team"><p>{t("sp.askDetails")}</p></div>
          <form className="spForm" onSubmit={submit}>
            {owned.length > 0 && (
              <label>{t("owner.business")}
                <select name="business_id" defaultValue={owned.length === 1 ? owned[0].id : ""}><option value="">{t("sp.noListing")}</option>{owned.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
              </label>
            )}
            <label>{t("sp.subject")}<input name="subject" required minLength={4} maxLength={150} /></label>
            <label>{t("sp.description")}<textarea name="description" required minLength={10} maxLength={4000} rows={4} /></label>
            <AttachmentPicker file={file} onChange={setFile} />
            {error && <p className="formError">{error}</p>}
            <div className="spReplyRow">
              <button type="button" className="spLink" onClick={() => setStep("plan")}>{t("sp.startOver")}</button>
              <button type="submit" className="odBtn small" disabled={busy}><Send size={15} />{t("sp.submit")}</button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}

/** Floating help button and chat panel, on every page for residents and owners. */
export function SupportChat({ user }: { user?: PortalUser }) {
  const { t } = useT();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"new" | "mine">("new");
  const [created, setCreated] = useState<Ticket | null>(null);
  const [focusTicket, setFocusTicket] = useState("");
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  if (user?.is_superadmin) return null;

  function login() {
    navigate(loginPath(`${location.pathname}${location.search}`));
  }

  return (
    <>
      <button type="button" className={`spFab ${open ? "on" : ""}`} aria-expanded={open} aria-controls="support-panel"
        onClick={() => setOpen((value) => !value)} aria-label={open ? t("close") : t("sp.open")}>
        {open ? <X size={24} /> : <MessageCircle size={24} />}
        {!open && <span>{t("sp.fab")}</span>}
      </button>
      {open && (
        <section id="support-panel" className="spPanel" role="dialog" aria-label={t("sp.title")}>
          <header className="spPanelHead">
            <div><b>{t("sp.title")}</b><small>{t("sp.replyTime")}</small></div>
            <button type="button" className="spIcon" onClick={() => setOpen(false)} aria-label={t("close")}><X size={18} /></button>
          </header>
          {!user ? (
            <div className="spChat">
              <div className="spMsg theirs team"><b>{t("sp.team")}</b><p>{t("sp.hello")}</p></div>
              <div className="spMsg theirs team"><p>{t("sp.loginFirst")}</p></div>
              <button type="button" className="odBtn" onClick={login}>{t("nav.login")}</button>
            </div>
          ) : (
            <>
              <div className="spTabs" role="tablist">
                <button type="button" role="tab" aria-selected={tab === "new"} className={tab === "new" ? "on" : ""} onClick={() => { setTab("new"); setCreated(null); }}>{t("sp.newTab")}</button>
                <button type="button" role="tab" aria-selected={tab === "mine"} className={tab === "mine" ? "on" : ""} onClick={() => { setTab("mine"); setFocusTicket(""); }}>{t("sp.mineTab")}</button>
              </div>
              <div className="spBody">
                {tab === "new" && !created && <NewRequest onCreated={setCreated} />}
                {tab === "new" && created && (
                  <div className="spChat">
                    <div className="spMsg theirs team"><b>{t("sp.team")}</b><p>{t("sp.created", { code: created.code })}</p></div>
                    {created.attachment_error && <p className="formError">{t("sp.attachFailed")}</p>}
                    <button type="button" className="odBtn small" onClick={() => { setFocusTicket(created.id); setTab("mine"); setCreated(null); }}>{t("sp.viewTicket")}</button>
                  </div>
                )}
                {tab === "mine" && <MyTickets key={focusTicket} initial={focusTicket} />}
              </div>
            </>
          )}
        </section>
      )}
    </>
  );
}

/** Admin queue: filter, open a ticket, reply and resolve. */
export function AdminTickets() {
  const { t } = useT();
  const when = useWhen();
  const [params] = useSearchParams();
  const [status, setStatus] = useState(params.get("ticket") ? "" : "active");
  const [open, setOpen] = useState(params.get("ticket") ?? "");
  const { data: tickets = [] } = useQuery({ queryKey: ["admin-tickets", status], queryFn: () => apiGet<Ticket[]>(`/admin/tickets/?status=${status}`), refetchInterval: 60_000 });
  return (
    <>
      <header className="saHead"><div><h1>Support tickets</h1><p className="mutedText">Every ticket users raise lands here. Read the problem, set Pending / In progress / Resolved, and write the solution. When you resolve, the user gets an in-app notification with your answer. Users see "MySobo team", not your name.</p></div></header>
      <div className="odSplit wideLeft spAdmin">
        <section className="odCard">
          <div className="odCardHead">
            <h2>Queue</h2>
            <select className="odSelect" value={status} onChange={(event) => { setStatus(event.target.value); setOpen(""); }} aria-label="Filter tickets">
              <option value="active">Needs attention</option><option value="">All tickets</option>
              {(["open", "in_progress", "waiting", "resolved", "closed"] as const).map((value) => <option key={value} value={value}>{t(`sp.st.${value}` as MessageKey)}</option>)}
            </select>
          </div>
          {tickets.length ? (
            <ul className="spList">
              {tickets.map((ticket) => (
                <li key={ticket.id} className={open === ticket.id ? "on" : ""}>
                  <button type="button" onClick={() => setOpen(ticket.id)}>
                    <span><b>{ticket.subject}</b><small>{ticket.code} · {ticket.user} · {t(`sp.plan.${ticket.plan}` as MessageKey)} · {t(`sp.cat.${ticket.category}` as MessageKey)} · {when(ticket.updated_at)}</small></span>
                    <TicketStatus status={ticket.status} />
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className="mutedText">No tickets here.</p>}
        </section>
        <section className="odCard">
          {open ? <TicketThread key={open} ticketId={open} staff /> : <p className="mutedText">Pick a ticket to read and reply.</p>}
        </section>
      </div>
    </>
  );
}


/** Help page form: plan, topic, subject and description in one place. Creates a real ticket. */
export function TicketForm({ onCreated }: { onCreated?: (ticket: Ticket) => void }) {
  const { t } = useT();
  const queryClient = useQueryClient();
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");
  const [created, setCreated] = useState<Ticket | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const { data: owned = [] } = useQuery({ queryKey: ["owner-businesses"], queryFn: () => apiGet<Business[]>("/owner/businesses/") });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setState("sending");
    setError("");
    try {
      const ticket = await createTicket({
        plan: form.get("plan"), category: form.get("category"),
        subject: form.get("subject"), description: form.get("description"),
        business_id: form.get("business_id") || undefined,
      }, file);
      await queryClient.invalidateQueries({ queryKey: ["my-tickets"] });
      setCreated(ticket);
      setState("done");
      setFile(null);
      setFormKey((key) => key + 1);
      onCreated?.(ticket);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("err.request"));
      setState("idle");
    }
  }

  return (
    <section className="odCard tkCard" aria-labelledby="tk-title">
      <h2 id="tk-title">{t("tk.title")}</h2>
      <p className="odSmall">{t("sp.replyTime")}</p>
      {state === "done" && created && (
        <div className="tkDone" role="status">
          <span className="tkDoneIcon"><CircleCheck size={22} /></span>
          <div>
            <b>{t("sp.createdTitle")}</b>
            <p>{t("sp.created", { code: created.code })}</p>
            <p className="tkDoneId">{t("sp.ticketId")}: <code>{created.code}</code></p>
            {created.attachment_error && <p className="formError">{t("sp.attachFailed")}</p>}
            <button type="button" className="odBtn small outline" onClick={() => navigate(`${location.pathname}?ticket=${created.id}`)}>{t("sp.track")}</button>
          </div>
        </div>
      )}
      <form key={formKey} className="spForm tkForm" onSubmit={submit}>
        <label>{t("sp.askPlan")}
          <select name="plan" required defaultValue="">
            <option value="" disabled>{t("tk.choose")}</option>
            {PLANS.map((value) => <option key={value} value={value}>{t(`sp.plan.${value}` as MessageKey)}</option>)}
          </select>
        </label>
        <label>{t("tk.category")}
          <select name="category" required defaultValue="">
            <option value="" disabled>{t("tk.choose")}</option>
            {CATEGORIES.map((value) => <option key={value} value={value}>{t(`sp.cat.${value}` as MessageKey)}</option>)}
          </select>
        </label>
        {owned.length > 0 && (
          <label className="tkWide">{t("owner.business")}
            <select name="business_id" defaultValue={owned.length === 1 ? owned[0].id : ""}><option value="">{t("sp.noListing")}</option>{owned.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
          </label>
        )}
        <label className="tkWide">{t("sp.subject")}<input name="subject" required minLength={4} maxLength={150} placeholder={t("tk.subjectPh")} /></label>
        <label className="tkWide">{t("tk.description")}<textarea name="description" required minLength={10} maxLength={4000} rows={5} placeholder={t("tk.descriptionPh")} /></label>
        <div className="tkWide"><AttachmentPicker file={file} onChange={setFile} /></div>
        {error && <p className="formError tkWide" role="alert">{error}</p>}
        <div className="tkWide tkActions"><button type="submit" className="odBtn" disabled={state === "sending"}><Send size={15} />{state === "sending" ? t("tk.sending") : t("tk.submit")}</button></div>
      </form>
    </section>
  );
}
