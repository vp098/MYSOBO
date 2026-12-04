import { useState, type FormEvent } from "react";
import { apiPost, SOCIAL_KEYS, type Business, type SocialKey } from "./services/api";
import { useT, type MessageKey } from "./i18n";

/* Small pieces of the public listing page that the owner dashboard also uses:
   social links and the "Send enquiry" form. Kept apart so the listing page does
   not load the owner dashboard. */

export const SOCIAL_LABEL: Record<SocialKey, MessageKey> = {
  instagram: "so.instagram", facebook: "so.facebook", youtube: "so.youtube", google: "so.google", x: "so.x", linkedin: "so.linkedin",
};

/** Links shown on the public listing. */
export function SocialLinks({ links, onOpen }: { links?: Business["social_links"]; onOpen?: () => void }) {
  const { t } = useT();
  const shown = SOCIAL_KEYS.filter((key) => links?.[key] && /^https?:\/\//i.test(links[key]!));
  if (!shown.length) return null;
  return (
    <ul className="soList">
      {shown.map((key) => (
        <li key={key}><a className="lvLink" href={links![key]} target="_blank" rel="noopener noreferrer nofollow" onClick={onOpen}>{t(SOCIAL_LABEL[key])}</a></li>
      ))}
    </ul>
  );
}

/** "Send enquiry" on a listing: signed-in residents only (the button asks guests to sign in). */
export function EnquiryForm({ businessId, items, defaultName, onClose, onSent }: {
  businessId: string; items: { id: string; type: "product" | "service"; name: string }[]; defaultName?: string;
  onClose: () => void; onSent: () => void;
}) {
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const [type, id] = String(form.get("item") ?? "").split(":");
    setBusy(true);
    setError("");
    try {
      await apiPost(`/businesses/${businessId}/enquiries/`, {
        name: form.get("name"), phone: form.get("phone"), message: form.get("message"),
        ...(type === "product" ? { product_id: id } : type === "service" ? { service_id: id } : {}),
      });
      onSent();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("err.request"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="stackForm enForm" onSubmit={send}>
      <label>{t("en.yourName")} *<input name="name" required minLength={2} maxLength={120} defaultValue={defaultName ?? ""} autoComplete="name" /></label>
      <label>{t("en.yourPhone")} *<input name="phone" required inputMode="tel" autoComplete="tel" pattern="[0-9+ ]{10,15}" /></label>
      {items.length > 0 && (
        <label>{t("en.about")}
          <select name="item" defaultValue="">
            <option value="">{t("en.general")}</option>
            {items.map((item) => <option key={`${item.type}:${item.id}`} value={`${item.type}:${item.id}`}>{item.name}</option>)}
          </select>
        </label>
      )}
      <label>{t("en.message")} *<textarea name="message" required minLength={5} maxLength={1000} rows={4} placeholder={t("en.messagePh")} /></label>
      {error && <p className="formError" role="alert">{error}</p>}
      <div className="enFormActions">
        <button type="button" className="odBtn outline" onClick={onClose}>{t("close")}</button>
        <button type="submit" className="odBtn" disabled={busy} aria-busy={busy}>{t(busy ? "en.sending" : "en.send")}</button>
      </div>
    </form>
  );
}

