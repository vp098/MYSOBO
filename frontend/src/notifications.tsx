import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck } from "lucide-react";
import { apiGet, apiPost } from "./services/api";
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

export function NotificationBell() {
  const { t, lang } = useT();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const { data } = useQuery({
    queryKey: NOTES_KEY,
    queryFn: () => apiGet<Inbox>("/me/notifications/"),
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    staleTime: 20_000,
  });
  const unread = data?.unread ?? 0;
  const notes = data?.results ?? [];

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
    queryClient.setQueryData<Inbox>(NOTES_KEY, (old) => old && {
      unread: "all" in body ? 0 : Math.max(0, old.unread - old.results.filter((n) => !n.read && body.ids.includes(n.id)).length),
      results: old.results.map((n) => ("all" in body || body.ids.includes(n.id) ? { ...n, read: true } : n)),
    });
    try { await apiPost("/me/notifications/read/", body); } finally { void queryClient.invalidateQueries({ queryKey: NOTES_KEY }); }
  }

  function openNote(note: Note, link = note.link) {
    if (!note.read) void mark({ ids: [note.id] });
    setOpen(false);
    if (link) navigate(link);
  }

  return (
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
                <li key={note.id} className={note.read ? "" : "unread"}>
                  <button type="button" className="ntItem" onClick={() => openNote(note)}>
                    {!note.read && <span className="ntDot" aria-label={t("nt.new")} />}
                    <span className="ntText"><b>{note.title}</b>{note.body && <span className={note.kind.startsWith("ticket_") ? "ntFull" : ""}>{note.body}</span>}<small>{ago(note.created_at, lang === "gu" ? "gu-IN" : lang === "hi" ? "hi-IN" : "en-IN")}</small></span>
                  </button>
                  {note.kind.startsWith("ticket_") && note.link && (
                    <div className="ntActions">
                      <button type="button" className="odBtn small" onClick={() => openNote(note)}>{t(note.kind === "ticket_resolved" ? "nt.readResponse" : "nt.openTicket")}</button>
                    </div>
                  )}
                  {note.kind === "invoice_created" && note.link && (
                    <div className="ntActions">
                      <button type="button" className="odBtn small outline" onClick={() => openNote(note)}>{t("nt.viewInvoice")}</button>
                      <button type="button" className="odBtn small" onClick={() => openNote(note, `${note.link}${note.link.includes("?") ? "&" : "?"}pay=1`)}>{t("nt.payNow")}</button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          ) : <p className="ntEmpty">{t("nt.empty")}</p>}
        </div>
      )}
    </div>
  );
}
