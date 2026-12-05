import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, apiGet, apiPost } from "./services/api";
import { useT, type MessageKey } from "./i18n";
import { Flash } from "./flash";

/* Razorpay Checkout for invoices. The server creates the order and decides
   whether a payment counts: this file never marks anything paid itself. */

type CheckoutOrder = {
  key_id: string; mode: string; order_id: string; amount: number; currency: string;
  invoice: string; description: string; prefill: { name: string; email: string };
};
type RazorpaySuccess = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
type RazorpayFailure = { error?: { code?: string; description?: string; reason?: string; metadata?: { order_id?: string } } };
type RazorpayInstance = { open: () => void; on: (event: "payment.failed", handler: (response: RazorpayFailure) => void) => void };
declare global {
  interface Window { Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance }
}

let loader: Promise<void> | null = null;
function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  loader ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => { loader = null; reject(new Error("checkout")); };
    document.head.appendChild(script);
  });
  return loader;
}

export const rupees = (paise: number) =>
  `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: paise % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;

type Phase = "idle" | "opening" | "open" | "verifying";
export type PayNote = { tone: "ok" | "bad" | "info"; key: MessageKey; vars?: Record<string, string> };
type Note = PayNote;

/** "Pay online" for one open invoice. Shows only what the server confirmed. */
export function PayInvoiceButton({ invoiceId, total, onNote, autoStart = false }: { invoiceId: string; total: number; onNote: (note: PayNote | null) => void; autoStart?: boolean }) {
  const { t } = useT();
  const queryClient = useQueryClient();
  const [phase, setPhase] = useState<Phase>("idle");
  // After a failed, closed or interrupted attempt the button reads "Try again".
  const [retry, setRetry] = useState(false);
  const settled = useRef(false);
  const failed = useRef(false);
  const setNote = (note: Note | null | ((current: Note | null) => Note | null)) =>
    onNote(typeof note === "function" ? note(null) : note);

  const refresh = () => Promise.all(["owner-invoices", "owner-payments", "me"].map((key) => queryClient.invalidateQueries({ queryKey: [key] })));

  async function verify(result: RazorpaySuccess) {
    settled.current = true;
    setNote(null);
    setPhase("verifying");
    try {
      const body = await apiPost<{ outcome: string }>("/payments/razorpay/verify/", result);
      setNote(body.outcome === "duplicate_payment" ? { tone: "info", key: "pay.duplicate" } : { tone: "ok", key: "pay.verified" });
    } catch (cause) {
      // The webhook may still confirm it: say so instead of claiming success or failure.
      setNote({ tone: "info", key: "pay.checking", vars: { detail: cause instanceof Error ? cause.message : "" } });
    } finally {
      setPhase("idle");
      await refresh();
    }
  }

  async function pay() {
    if (phase !== "idle") return;
    setNote(null);
    setRetry(false);
    settled.current = false;
    failed.current = false;
    setPhase("opening");
    let order: CheckoutOrder;
    try {
      [order] = await Promise.all([apiPost<CheckoutOrder>(`/invoices/${invoiceId}/checkout/`), loadCheckout()]);
    } catch (cause) {
      setPhase("idle");
      setRetry(true);
      if (cause instanceof ApiError && cause.status === 503) setNote({ tone: "info", key: "pay.off" });
      else if (cause instanceof ApiError && cause.status === 409) { setNote({ tone: "info", key: "pay.alreadyPaid" }); void refresh(); }
      else if (cause instanceof Error && cause.message === "checkout") setNote({ tone: "bad", key: "pay.network" });
      else setNote({ tone: "bad", key: "pay.error", vars: { detail: cause instanceof Error ? cause.message : "" } });
      return;
    }
    if (!window.Razorpay) { setPhase("idle"); setRetry(true); setNote({ tone: "bad", key: "pay.network" }); return; }
    const checkout = new window.Razorpay({
      key: order.key_id,
      order_id: order.order_id,
      amount: order.amount,
      currency: order.currency,
      name: "MYSOBO",
      description: order.description,
      image: `${window.location.origin}${import.meta.env.BASE_URL}icons/icon-192.png`,
      prefill: order.prefill,
      notes: { invoice: order.invoice },
      theme: { color: "#287A4B" },
      // Card, UPI and netbanking details, bank OTP and 3-D Secure are handled inside
      // Razorpay's window; MYSOBO never sees or stores them. Let people retry there too.
      retry: { enabled: true },
      handler: (result: RazorpaySuccess) => void verify(result),
      modal: {
        confirm_close: true,
        ondismiss: () => {
          if (settled.current) return;
          setPhase("idle");
          setRetry(true);
          if (!failed.current) setNote({ tone: "info", key: "pay.closed" });
        },
      },
    });
    checkout.on("payment.failed", (response) => {
      const error = response.error ?? {};
      failed.current = true;
      setRetry(true);
      setNote({ tone: "bad", key: "pay.failed", vars: { detail: error.description || error.reason || "" } });
      // "Order is already paid" arrives here too, when an earlier attempt went through:
      // the server checks with Razorpay and settles it, then the screen shows the truth.
      void apiPost<{ status: string }>("/payments/razorpay/failed/", { razorpay_order_id: order.order_id, code: error.code ?? "", description: error.description ?? "" })
        .then((row) => {
          if (row.status === "paid") { settled.current = true; setRetry(false); setNote({ tone: "ok", key: "pay.verified" }); }
          return refresh();
        })
        .catch(() => undefined);
    });
    setPhase("open");
    setNote({ tone: "info", key: "pay.otp" });
    checkout.open();
  }

  // "Pay now" from a notification lands here with ?pay=1: open checkout once, as if the button was pressed.
  const started = useRef(false);
  useEffect(() => {
    if (!autoStart || started.current) return;
    started.current = true;
    void pay();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart]);

  const label = phase === "opening" ? t("pay.opening") : phase === "verifying" ? t("pay.verifying") : phase === "open" ? t("pay.inProgress") : retry ? t("pay.retry", { total: rupees(total) }) : t("pay.now", { total: rupees(total) });
  return (
    <button type="button" className="odBtn small" onClick={() => void pay()} disabled={phase !== "idle"} aria-busy={phase !== "idle"}>{label}</button>
  );
}

type PaymentRow = {
  id: string; invoice: string; business: string; plan: string; amount_paise: number; status: "created" | "paid" | "failed" | "cancelled";
  method: string; razorpay_order_id: string; razorpay_payment_id: string; error: string; refund_status: string;
  refunded_paise: number; created_at: string; paid_at: string | null; business_id?: string; error_code?: string;
};

const PAY_BADGE: Record<PaymentRow["status"], { cls: string; key: MessageKey }> = {
  created: { cls: "wait", key: "pay.s.created" },
  paid: { cls: "ok", key: "pay.s.paid" },
  failed: { cls: "bad", key: "pay.s.failed" },
  cancelled: { cls: "muted", key: "pay.s.cancelled" },
};

const stamp = (value: string | null) => (value ? new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—");

export function PayNoteBanner({ note, onDone }: { note: PayNote | null; onDone?: () => void }) {
  const { t } = useT();
  return <Flash message={note ? t(note.key, note.vars) : ""} tone={note?.tone ?? "info"} onDone={onDone} />;
}

/** Online payment attempts for the owner's own businesses. */
export function OwnerPayments() {
  const { t } = useT();
  const { data = [], isLoading } = useQuery({ queryKey: ["owner-payments"], queryFn: () => apiGet<PaymentRow[]>("/owner/payments/") });
  if (!isLoading && !data.length) return null;
  return (
    <section className="odCard billCard">
      <div className="odCardHead"><h2>{t("pay.history")}</h2></div>
      {isLoading ? <p className="mutedText">{t("home.finding")}</p> : (
        <div className="odTableWrap">
          <table className="odTable rTable billTable payTable">
            <thead><tr><th>{t("pay.date")}</th><th>{t("inv.number")}</th><th className="num">{t("inv.total")}</th><th>{t("od.status")}</th><th>{t("pay.reference")}</th></tr></thead>
            <tbody>
              {data.map((row) => (
                <tr key={row.id}>
                  <td data-label={t("pay.date")}>{stamp(row.paid_at ?? row.created_at)}</td>
                  <td data-label={t("inv.number")}><code>{row.invoice}</code><br /><small className="odRowMeta">{row.business}</small></td>
                  <td data-label={t("inv.total")} className="num">{rupees(row.amount_paise)}{row.method && <><br /><small className="odRowMeta">{row.method.toUpperCase()}</small></>}</td>
                  <td data-label={t("od.status")}>
                    <span className={`odBadge ${PAY_BADGE[row.status].cls}`}>{t(PAY_BADGE[row.status].key)}</span>
                    {row.refund_status && <><br /><small className="odRowMeta">{t("pay.refund", { status: row.refund_status })}</small></>}
                    {row.status === "failed" && row.error && <><br /><small className="odRowMeta">{row.error}</small></>}
                  </td>
                  <td data-label={t("pay.reference")}><code className="payRef">{row.razorpay_payment_id || row.razorpay_order_id}</code></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

type AdminPayments = {
  mode: string; enabled: boolean; test_blocked?: boolean; webhook: boolean; rows: PaymentRow[];
  summary: { count: number; paid: number; paid_paise: number; failed: number; pending: number; needs_refund: number };
};

/** Super Admin: every Razorpay payment, with search and status filter. */
export function AdminOnlinePayments() {
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const { data, isFetching } = useQuery({
    queryKey: ["admin-online-payments", status, query],
    queryFn: () => apiGet<AdminPayments>(`/admin/online-payments/?${new URLSearchParams({ ...(status && { status }), ...(query && { q: query }) })}`),
  });
  const s = data?.summary;
  const label = { created: "Started", paid: "Paid", failed: "Failed", cancelled: "Cancelled" } as const;
  return (
    <section className="odCard">
      <div className="odCardHead">
        <h2>Online payments (Razorpay)</h2>
        {data && <span className={`odBadge ${!data.enabled ? "muted" : data.mode === "live" ? "ok" : "wait"}`}>{data.test_blocked ? "Test keys blocked on the live site" : !data.enabled ? "Not configured" : data.mode === "live" ? "Live mode" : "Test mode"}</span>}
      </div>
      {data && !data.webhook && data.enabled && <p className="obNote">Webhook secret is not set: payments still verify at checkout, but closed-browser payments are not picked up until it is.</p>}
      {s && (
        <div className="payStats">
          <div><b>{s.paid}</b><span>Paid · {rupees(s.paid_paise)}</span></div>
          <div><b>{s.pending}</b><span>Started, not paid</span></div>
          <div><b>{s.failed}</b><span>Failed</span></div>
          <div className={s.needs_refund ? "warn" : ""}><b>{s.needs_refund}</b><span>Paid twice: refund</span></div>
        </div>
      )}
      <form className="auSearchRow acRow" onSubmit={(event) => { event.preventDefault(); setQuery(q.trim()); }}>
        <input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Invoice, business, order or payment id" aria-label="Search payments" />
        <select className="odSelect" value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Status">
          <option value="">Any status</option><option value="paid">Paid</option><option value="created">Started</option><option value="failed">Failed</option>
        </select>
        <span />
        <button className="odBtn small" type="submit">Search</button>
      </form>
      <p className="odRowMeta">{isFetching ? "Loading…" : `${data?.rows.length ?? 0} payments`}</p>
      {data?.rows.length ? (
        <div className="odTableWrap">
          <table className="odTable">
            <thead><tr><th>Date</th><th>Invoice</th><th>Amount</th><th>Status</th><th>Razorpay ids</th></tr></thead>
            <tbody>
              {data.rows.map((row) => (
                <tr key={row.id}>
                  <td>{stamp(row.paid_at ?? row.created_at)}</td>
                  <td><code>{row.invoice}</code><br /><small className="odRowMeta">{row.business} · {row.plan}</small></td>
                  <td>{rupees(row.amount_paise)}{row.method && <><br /><small className="odRowMeta">{row.method.toUpperCase()}</small></>}</td>
                  <td>
                    <span className={`odBadge ${PAY_BADGE[row.status].cls}`}>{label[row.status]}</span>
                    {row.refund_status && <><br /><small className="odRowMeta">Refund {row.refund_status}{row.refunded_paise ? ` · ${rupees(row.refunded_paise)}` : ""}</small></>}
                    {row.error && <><br /><small className="odRowMeta">{row.error_code ? `${row.error_code}: ` : ""}{row.error}</small></>}
                  </td>
                  <td><code className="payRef">{row.razorpay_order_id}</code>{row.razorpay_payment_id && <><br /><code className="payRef">{row.razorpay_payment_id}</code></>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : !isFetching && <p className="mutedText">No online payments yet.</p>}
      <p className="odRowMeta">Refunds are issued from the Razorpay dashboard; the signed webhook updates the status here.</p>
    </section>
  );
}
