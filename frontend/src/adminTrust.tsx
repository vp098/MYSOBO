import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiDelete, apiGet, apiPost } from "./services/api";

/* Super admin: the Verified tick queue (check documents, then grant or decline) and
   admin invitations by email. English only, like the rest of the admin screens. */

type Run = (action: () => Promise<unknown>, success: string) => Promise<void>;

type AdminDocument = { id: string; kind: string; kind_label: string; number: string; name: string; size: number;
  status: "pending" | "accepted" | "rejected"; note: string; created_at: string; url: string };
type BadgeRow = {
  id: string; name: string; slug: string; plan: string; category: string; phone: string; address: string; gst_number: string;
  verification_level: number; hidden: boolean; documents: AdminDocument[]; verified: boolean; badge_requested_at: string | null;
  badge_note: string; accepted_documents: number;
};
const DOC_CLASS = { pending: "wait", accepted: "ok", rejected: "bad" } as const;
const day = (value: string) => new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

export function BadgeQueue({ run }: { run: Run }) {
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ["admin-badges"], queryFn: () => apiGet<{ waiting: BadgeRow[]; verified: BadgeRow[] }>("/admin/badges/") });
  const act = async (action: () => Promise<unknown>, success: string) => {
    await run(action, success);
    void queryClient.invalidateQueries({ queryKey: ["admin-badges"] });
  };
  const waiting = data?.waiting ?? [];
  const verified = data?.verified ?? [];
  return (
    <>
      <section className="odCard">
        <div className="odCardHead"><h2>Verified tick requests</h2><span className="saCount">{waiting.length}</span></div>
        <p className="mutedText saIntro">Pro and Premium owners asking for the Verified tick. Open each document, accept the valid ones, then grant. The tick needs a paid plan and at least one accepted document; payment alone never gives it.</p>
        {waiting.length ? <ul className="saQueue">{waiting.map((row) => <BadgeItem key={row.id} row={row} act={act} />)}</ul>
          : <p className="mutedText">No requests waiting.</p>}
      </section>
      {verified.length > 0 && (
        <section className="odCard">
          <div className="odCardHead"><h2>Verified businesses</h2><span className="saCount">{verified.length}</span></div>
          <ul className="saQueue">{verified.map((row) => <BadgeItem key={row.id} row={row} act={act} />)}</ul>
        </section>
      )}
    </>
  );
}

function BadgeItem({ row, act }: { row: BadgeRow; act: Run }) {
  const [note, setNote] = useState("");
  const paid = row.plan === "pro" || row.plan === "premium";
  return (
    <li className="btItem">
      <div className="saQueueMain">
        <p className="odRowTitle">{row.name} <span className="odBadge muted" style={{ textTransform: "capitalize" }}>{row.plan}</span>{row.verified && <span className="odBadge ok">✓ Verified</span>}</p>
        <p className="odRowMeta">{[row.category, row.phone, row.gst_number && `GSTIN ${row.gst_number}`, row.badge_requested_at && `asked ${day(row.badge_requested_at)}`].filter(Boolean).join(" · ")}</p>
        {row.address && <p className="odRowMeta">{row.address}</p>}
        <ul className="btDocs">
          {row.documents.map((doc) => (
            <li key={doc.id}>
              <a className="odLink" href={doc.url} target="_blank" rel="noopener noreferrer">{doc.kind_label}</a>
              <small className="odRowMeta">{[doc.number, `${Math.max(1, Math.round(doc.size / 1024))} KB`, day(doc.created_at)].filter(Boolean).join(" · ")}</small>
              <span className={`odBadge ${DOC_CLASS[doc.status]}`}>{doc.status}</span>
              {doc.status !== "accepted" && <button type="button" className="odBtn small" onClick={() => void act(() => apiPost(`/admin/documents/${doc.id}/`, { decision: "accept" }), "Document accepted.")}>Accept</button>}
              {doc.status !== "rejected" && <button type="button" className="odBtn small outline" onClick={() => {
                const reason = window.prompt("Why is this document not accepted? The owner sees this.") ?? "";
                if (reason.trim()) void act(() => apiPost(`/admin/documents/${doc.id}/`, { decision: "reject", note: reason.trim() }), "Document not accepted.");
              }}>Reject</button>}
            </li>
          ))}
          {!row.documents.length && <li><p className="mutedText">No documents uploaded.</p></li>}
        </ul>
      </div>
      <div className="btDecide">
        {row.verified ? (
          <button type="button" className="odBtn small outline danger" onClick={() => {
            const reason = window.prompt("Reason for removing the Verified tick (the owner sees this):") ?? "";
            if (reason.trim()) void act(() => apiPost(`/admin/badges/${row.id}/`, { decision: "revoke", note: reason.trim() }), "Verified tick removed.");
          }}>Remove tick</button>
        ) : (
          <>
            <button type="button" className="odBtn small" disabled={!paid || row.accepted_documents === 0}
              title={!paid ? "Only Pro and Premium businesses can be verified." : row.accepted_documents === 0 ? "Accept a document first." : undefined}
              onClick={() => void act(() => apiPost(`/admin/badges/${row.id}/`, { decision: "grant" }), `${row.name} is now Verified.`)}>Grant Verified tick</button>
            <label className="saField">What is missing<input value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} placeholder="Shown to the owner" /></label>
            <button type="button" className="odBtn small outline" disabled={!note.trim()}
              onClick={() => void act(() => apiPost(`/admin/badges/${row.id}/`, { decision: "reject", note: note.trim() }), "Request declined.")}>Decline</button>
          </>
        )}
      </div>
    </li>
  );
}

type Invite = { id: string; email: string; role: string; invited_by: string; created_at: string; accepted_at: string | null; emailed?: boolean };

export function AdminInvites({ run }: { run: Run }) {
  const queryClient = useQueryClient();
  const { data = [] } = useQuery({ queryKey: ["admin-invites"], queryFn: () => apiGet<Invite[]>("/admin/invites/") });
  const [email, setEmail] = useState("");
  async function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = email.trim();
    if (!value) return;
    await run(() => apiPost<Invite>("/admin/invites/", { email: value }), `Invitation saved for ${value}. They become an admin when they sign in with Google using this email.`);
    setEmail("");
    void queryClient.invalidateQueries({ queryKey: ["admin-invites"] });
    void queryClient.invalidateQueries({ queryKey: ["admin-users"] });
  }
  return (
    <section className="odCard">
      <div className="odCardHead"><h2>Invite an admin</h2></div>
      <p className="mutedText saIntro">Enter the person's Google email. They get Super Admin access the first time they sign in with Google using that address (at once, if they already have an account). An email is sent when outgoing mail is set up.</p>
      <form className="aiForm" onSubmit={invite}>
        <label className="saField">Email<input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="off" placeholder="name@gmail.com" /></label>
        <button className="odBtn" type="submit">Invite</button>
      </form>
      {data.length > 0 && (
        <ul className="odRows">
          {data.map((item) => (
            <li key={item.id}>
              <div className="odRowText"><p className="odRowTitle">{item.email}</p>
                <p className="odRowMeta">{item.accepted_at ? `Joined ${day(item.accepted_at)}` : `Invited ${day(item.created_at)}${item.invited_by ? ` by ${item.invited_by}` : ""}`}</p></div>
              {item.accepted_at ? <span className="odBadge ok">Admin</span> : (
                <button type="button" className="odBtn small outline" onClick={() => void run(() => apiDelete(`/admin/invites/${item.id}/`), "Invitation cancelled.")
                  .then(() => queryClient.invalidateQueries({ queryKey: ["admin-invites"] }))}>Cancel</button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

type ListingDocs = { plan: string; paid: boolean; requested_plan: string; verified: boolean; documents: AdminDocument[] };

/** The documents an owner sent with a listing, inside the approval queue: open, accept or reject
    each one. Approving a Pro or Premium listing with an accepted document gives the Verified tick. */
export function ListingDocuments({ businessId, run }: { businessId: string; run: Run }) {
  const queryClient = useQueryClient();
  const key = ["admin-listing-docs", businessId];
  const { data } = useQuery({ queryKey: key, queryFn: () => apiGet<ListingDocs>(`/admin/businesses/${businessId}/documents/`) });
  if (!data) return null;
  const act = async (action: () => Promise<unknown>, success: string) => {
    await run(action, success);
    void queryClient.invalidateQueries({ queryKey: key });
    void queryClient.invalidateQueries({ queryKey: ["admin-badges"] });
  };
  const accepted = data.documents.some((doc) => doc.status === "accepted");
  return (
    <div className="btListing">
      <p className="odRowMeta"><b>Documents</b> · {data.documents.length ? `${data.documents.length} sent` : "none sent"}
        {" · "}{!data.paid ? (data.requested_plan && data.requested_plan !== "free"
          ? `${data.requested_plan[0].toUpperCase()}${data.requested_plan.slice(1)} asked for: the tick can be granted under Verified tick requests once it is paid`
          : "Free plan: no Verified tick") : accepted ? "Approving also gives the Verified tick" : "Accept a document to give the Verified tick on approval"}</p>
      {data.documents.length > 0 && (
        <ul className="btDocs">
          {data.documents.map((doc) => (
            <li key={doc.id}>
              <a className="odLink" href={doc.url} target="_blank" rel="noopener noreferrer">{doc.kind_label}</a>
              <small className="odRowMeta">{[doc.number, `${Math.max(1, Math.round(doc.size / 1024))} KB`].filter(Boolean).join(" · ")}</small>
              <span className={`odBadge ${DOC_CLASS[doc.status]}`}>{doc.status}</span>
              {doc.status !== "accepted" && <button type="button" className="odBtn small" onClick={() => void act(() => apiPost(`/admin/documents/${doc.id}/`, { decision: "accept" }), "Document accepted.")}>Accept</button>}
              {doc.status !== "rejected" && <button type="button" className="odBtn small outline" onClick={() => {
                const reason = window.prompt("Why is this document not accepted? The owner sees this.") ?? "";
                if (reason.trim()) void act(() => apiPost(`/admin/documents/${doc.id}/`, { decision: "reject", note: reason.trim() }), "Document not accepted.");
              }}>Reject</button>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
