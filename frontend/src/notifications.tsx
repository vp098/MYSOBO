import { useEffect, useRef, useState } from "react";
import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck, X } from "lucide-react";
import { API_BASE, apiGet, apiPost } from "./services/api";
import { useT } from "./i18n";

/* In-app notifications: new invoices, payments, application updates and
   support answers. Stored on the server, so they survive refreshes and new
   sign-ins. Support notifications show the team's whole answer here, and
   "Read full response" opens the ticket with its full history. */

type Note = { id: string; kind: string; title: string; body: string; link: string; read: boolean; created_at: string };
type Inbox = { unread: number; results: Note[] };
export const NOTES_KEY = ["notifications"] as const;

function ago(iso: string, locale: string) {
  const seconds = Math.round((new Date(iso).getTime() - Date.now()) / 1000);
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [["day", 86400], ["hour", 3600], ["minute", 60]];
  for (const [unit, size] of steps) if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit);
  return rtf.format(0, "minute");
}

/** The paid invoice a notification points at (its link ends in ?invoice=<id>). */
function invoiceIdOf(link: string) {
  const id = new URLSearchParams(link.split("?")[1] ?? "").get("invoice") ?? "";
  return /^[0-9a-f-]{36}$/i.test(id) ? id : "";
}

export function NotificationBell() {
  const { t, lang } = useT();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const { data } = useQuery({
    queryKey: NOTES_KEY,
    queryFn: () => apiGet<Inbox>("/me/notifications/"),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    staleTime: 20_000,
  });
  const unread = data?.unread ?? 0;
  // The bell lists only what is still unread: once a note is read it leaves the list.
  const notes = (data?.results ?? []).filter((note) => !note.read);
  const online = useOnlinePayments(notes.some((note) => PAY_KINDS.has(note.kind)));
  useRealtimeNotes();

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | TouchEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const esc = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("touchstart", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("touchstart", close); document.removeEventListener("keydown", esc); };
  }, [open]);

  async function mark(body: { ids: string[] } | { all: true }) {
    // Stop any check already on its way: its older answer would put the badge back.
    await queryClient.cancelQueries({ queryKey: NOTES_KEY });
    // Read notes are dropped from the list at once, and the badge follows.
    const markRead = (old: Inbox | undefined, unreadLeft?: number) => old && {
      unread: unreadLeft ?? ("all" in body ? 0 : Math.max(0, old.unread - old.results.filter((n) => !n.read && body.ids.includes(n.id)).length)),
      results: "all" in body ? [] : old.results.filter((n) => !body.ids.includes(n.id)),
    };
    queryClient.setQueryData<Inbox>(NOTES_KEY, (old) => markRead(old));
    try {
      const result = await apiPost<{ marked: number; unread: number }>("/me/notifications/read/", body);
      // The server's own count, so the badge matches what was really saved.
      queryClient.setQueryData<Inbox>(NOTES_KEY, (old) => markRead(old, result.unread));
    } catch {
      void queryClient.invalidateQueries({ queryKey: NOTES_KEY });
    }
  }

  function openNote(note: Note, link = note.link) {
    if (!note.read) void mark({ ids: [note.id] });
    setOpen(false);
    if (link) navigate(link);
  }

  return (
    <>
    <ApprovalPopup notes={notes} online={online} onRead={(id) => void mark({ ids: [id] })} />
    <NewNoteToast notes={notes} onOpen={openNote} />
    <div className="ntWrap" ref={root}>
      <button type="button" className="ntBell" aria-label={unread ? t("nt.labelUnread", { n: unread }) : t("nt.label")} aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <Bell size={20} aria-hidden="true" />
        {unread > 0 && <span className="ntCount" aria-hidden="true">{unread > 9 ? "9+" : unread}</span>}
      </button>
      {open && (
        <div className="ntPanel" role="dialog" aria-label={t("nt.title")}>
          <div className="ntHead">
            <b>{t("nt.title")}</b>
            {unread > 0 && <button type="button" className="ntAll" onClick={() => void mark({ all: true })}><CheckCheck size={16} />{t("nt.readAll")}</button>}
          </div>
          {notes.length ? (
            <ul className="ntList">
              {notes.map((note) => (
                <li key={note.id} className="unread">
                  <button type="button" className="ntItem" onClick={() => openNote(note)}>
                    <span className="ntDot" aria-label={t("nt.new")} />
                    <span className="ntText"><b>{note.title}</b>{note.body && <span className={note.kind.startsWith("ticket_") ? "ntFull" : ""}>{note.body}</span>}<small>{ago(note.created_at, lang === "gu" ? "gu-IN" : lang === "hi" ? "hi-IN" : "en-IN")}</small></span>
                  </button>
                  {note.kind.startsWith("ticket_") && note.link && (
                    <div className="ntActions">
                      <button type="button" className="odBtn small" onClick={() => openNote(note)}>{t(note.kind === "ticket_resolved" ? "nt.readResponse" : "nt.openTicket")}</button>
                    </div>
                  )}
                  {note.kind === "invoice_paid" && note.link && (
                    <div className="ntActions">
                      <button type="button" className="odBtn small outline" onClick={() => openNote(note)}>{t("inv.view")}</button>
                      {invoiceIdOf(note.link) && <a className="odBtn small" href={`${API_BASE}/invoices/${invoiceIdOf(note.link)}/pdf/`} onClick={() => { void mark({ ids: [note.id] }); setOpen(false); }}>{t("inv.pdf")}</a>}
                    </div>
                  )}
                  {(note.kind === "invoice_created" || note.kind === "plan_approved") && note.link && (
                    <div className="ntActions">
                      <button type="button" className="odBtn small outline" onClick={() => openNote(note)}>{t("pay.viewRequest")}</button>
                      {online && <button type="button" className="odBtn small" onClick={() => openNote(note, `${note.link}${note.link.includes("?") ? "&" : "?"}pay=1`)}>{t("pay.proceed")}</button>}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          ) : <p className="ntEmpty">{t("nt.empty")}</p>}
        </div>
      )}
    </div>
    </>
  );
}

/* A popup for the moments an owner has to act on: the listing was approved,
   or a plan was approved and is waiting for payment. It comes from the stored
   notifications, so an owner who was offline sees it on their next visit.
   Each notification pops once per device; it stays unread in the bell until
   opened. The sound is a short chime, best effort: browsers may block it, and
   the popup works without it. */
const POPPED_KEY = "mysobo.popped";
const POP_KINDS = new Set(["application_approved", "plan_approved", "invoice_created"]);
const POP_WINDOW_MS = 14 * 86_400_000;

function popped(): string[] {
  try { return JSON.parse(localStorage.getItem(POPPED_KEY) ?? "[]") as string[]; } catch { return []; }
}
function remember(id: string) {
  try { localStorage.setItem(POPPED_KEY, JSON.stringify([id, ...popped().filter((x) => x !== id)].slice(0, 50))); } catch { /* private mode */ }
}
function chime() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [[660, 0], [880, 0.16]].forEach(([freq, at]) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + at);
      gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + 0.3);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + at);
      osc.stop(ctx.currentTime + at + 0.32);
    });
    window.setTimeout(() => void ctx.close(), 800);
  } catch { /* sound is optional */ }
}

type OpenInvoice = { id: string; status: string; total_paise: number };

/* Pay Now only makes sense when the server can take an online payment. When it
   can't (no Razorpay keys, or test keys on the live site), the buttons open the
   bill instead, where the owner reads how to pay the team by UPI or cash. */
const PAY_KINDS = new Set(["invoice_created", "plan_approved", "application_approved"]);
function useOnlinePayments(needed: boolean) {
  const { data } = useQuery({
    queryKey: ["owner-plans"],
    queryFn: () => apiGet<{ online_payments?: boolean }>("/owner/plans/"),
    enabled: needed,
    staleTime: 60_000,
  });
  return data?.online_payments === true;
}

function ApprovalPopup({ notes, online, onRead }: { notes: Note[]; online: boolean; onRead: (id: string) => void }) {
  const { t } = useT();
  const navigate = useNavigate();
  const [shown, setShown] = useState<Note | null>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (shown) return;
    const done = new Set(popped());
    // Already on the way to checkout (?pay=1): don't cover it with a "Pay now" popup.
    if (new URLSearchParams(window.location.search).get("pay") === "1") {
      notes.forEach((note) => { if (POP_KINDS.has(note.kind) && !done.has(note.id)) remember(note.id); });
      return;
    }
    const due = notes.filter((note) => !note.read && POP_KINDS.has(note.kind) && !done.has(note.id)
      && Date.now() - new Date(note.created_at).getTime() < POP_WINDOW_MS);
    if (!due.length) return;
    // One popup at a time, never a queue: the approval leads (its button finds the open bill), the rest stay in the bell.
    const next = due.find((note) => note.kind === "application_approved") ?? due.find((note) => note.kind === "plan_approved") ?? due[0];
    due.forEach((note) => remember(note.id));
    setShown(next);
    chime();
  }, [notes, shown]);

  const { data: invoices } = useQuery({
    queryKey: ["owner-invoices"],
    queryFn: () => apiGet<OpenInvoice[]>("/owner/invoices/"),
    enabled: shown?.kind === "application_approved",
  });
  const openInvoice = invoices?.find((item) => item.status === "pending" || item.status === "overdue");

  useEffect(() => {
    if (!shown) return;
    button.current?.focus();
    const esc = (event: KeyboardEvent) => { if (event.key === "Escape") setShown(null); };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [shown]);

  if (!shown) return null;
  const approved = shown.kind === "application_approved";
  // Pay Now goes to a real open bill; with none yet, the owner picks a plan first.
  const pay = online ? "&pay=1" : "";
  const target = approved
    ? (openInvoice ? `/sobo/business-owner/invoices?invoice=${openInvoice.id}${pay}` : "/sobo/business-owner/plans")
    : online ? `${shown.link}${shown.link.includes("?") ? "&" : "?"}pay=1` : shown.link;
  const go = () => { onRead(shown.id); setShown(null); navigate(target); };
  return (
    <div className="apPop" role="alertdialog" aria-modal="false" aria-labelledby="apPopTitle" aria-describedby="apPopBody">
      <button type="button" className="apClose" aria-label={t("ap.later")} onClick={() => setShown(null)}><X size={18} /></button>
      <b id="apPopTitle">{t(approved ? "ap.approvedTitle" : shown.kind === "plan_approved" ? "ap.planApprovedTitle" : "ap.planTitle")}</b>
      <p id="apPopBody">{approved ? (openInvoice ? t("ap.approvedBody") : t("ap.approvedLive")) : shown.kind === "plan_approved" ? shown.body : shown.title}</p>
      <div className="apActions">
        <button type="button" className="odBtn small outline" onClick={() => setShown(null)}>{t("ap.later")}</button>
        <button type="button" className="odBtn small" ref={button} onClick={go}>{approved && !openInvoice ? t("ap.choosePlan") : t(online ? "pay.proceed" : "pay.howTo")}</button>
      </div>
    </div>
  );
}

/* Live delivery. The bell's query above is the source of truth (stored on the
   server, so nothing is lost offline). When Supabase Realtime is configured,
   a new row for this person triggers an immediate refetch instead of waiting
   for the next 30-second check. The token is short-lived and only lets this
   person see their own rows (see backend accounts/realtime.py). */
type RealtimeConfig = { enabled: false } | { enabled: true; url: string; key: string; token: string; expires_at: number; user_id: string; table: string };

function useRealtimeNotes() {
  const queryClient = useQueryClient();
  const { data: config } = useQuery({
    queryKey: ["notifications-realtime"],
    queryFn: () => apiGet<RealtimeConfig>("/me/notifications/realtime-token/"),
    staleTime: 45 * 60_000, // tokens last an hour; refetch well before that
    refetchInterval: 45 * 60_000,
    retry: false,
  });
  const client = useRef<SupabaseClient | null>(null);
  const channel = useRef<RealtimeChannel | null>(null);

  useEffect(() => {
    if (!config?.enabled) return;
    let cancelled = false;
    void (async () => {
      try {
        const { createClient } = await import("@supabase/supabase-js");
        if (cancelled) return;
        if (!client.current) {
          client.current = createClient(config.url, config.key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
        }
        await client.current.realtime.setAuth(config.token);
        if (channel.current || cancelled) return;
        channel.current = client.current
          .channel(`notes-${config.user_id}`)
          .on("postgres_changes", { event: "INSERT", schema: "public", table: config.table, filter: `user_id=eq.${config.user_id}` },
            // A new note means something changed on the server (a listing approved, a plan
            // paid, a request waiting): refresh what is on screen now, not just the bell.
            () => { void queryClient.invalidateQueries({ refetchType: "active", predicate: (query) => query.queryKey[0] !== "notifications-realtime" }); })
          .subscribe((status) => {
            // Back online after a drop: catch up on anything missed meanwhile.
            if (status === "SUBSCRIBED") void queryClient.invalidateQueries({ queryKey: NOTES_KEY });
          });
      } catch {
        /* Realtime is a bonus; the regular check keeps working */
      }
    })();
    return () => { cancelled = true; };
  }, [config, queryClient]);

  useEffect(() => () => {
    if (channel.current && client.current) void client.current.removeChannel(channel.current);
    channel.current = null;
    client.current = null;
  }, []);
}

/* A short popup for anything new that arrives while the app is open (the
   approval and payment popups above handle their own kinds). Notes that were
   already there when the page loaded never pop. */
const TOAST_MS = 8000;

function NewNoteToast({ notes, onOpen }: { notes: Note[]; onOpen: (note: Note) => void }) {
  const { t } = useT();
  const known = useRef<Set<string> | null>(null);
  const [toast, setToast] = useState<Note | null>(null);
  const [leaving, setLeaving] = useState(false);
  // Slide out, then remove (the slide is skipped with reduced motion).
  const close = () => { setLeaving(true); window.setTimeout(() => { setToast(null); setLeaving(false); }, 220); };

  useEffect(() => {
    if (!notes.length && known.current === null) return;
    if (known.current === null) { known.current = new Set(notes.map((note) => note.id)); return; }
    const fresh = notes.filter((note) => !note.read && !known.current!.has(note.id) && !POP_KINDS.has(note.kind));
    notes.forEach((note) => known.current!.add(note.id));
    if (fresh.length) { setLeaving(false); setToast(fresh[0]); chime(); }
  }, [notes]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(close, TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [toast]);

  if (!toast) return null;
  return (
    <div className={`ntToast${leaving ? " leaving" : ""}`} role="status" aria-live="polite">
      <Bell size={18} aria-hidden="true" />
      <div className="ntToastText"><b>{toast.title}</b>{toast.body && <span>{toast.body}</span>}</div>
      {toast.link && <button type="button" className="odBtn small" onClick={() => { onOpen(toast); close(); }}>{t("nt.open")}</button>}
      <button type="button" className="ntToastClose" aria-label={t("close")} onClick={close}><X size={16} /></button>
    </div>
  );
}
