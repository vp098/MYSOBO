import { useCallback, useRef, useState } from "react";
import { useT } from "./i18n";

/*
 * Keeps what someone has typed into a form across a page refresh.
 * Drafts live in sessionStorage (this tab only, gone when the tab closes)
 * and never include passwords, OTPs, card details, files or hidden fields.
 */
const SKIP_TYPES = new Set(["password", "file", "hidden", "submit", "button"]);
const SKIP_NAME = /pass|otp|code|card|cvv|cvc|pin|token|secret/i;
type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

function fields(form: HTMLFormElement): Field[] {
  return Array.from(form.elements).filter((el): el is Field => {
    if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement)) return false;
    if (!el.name || SKIP_NAME.test(el.name)) return false;
    return !(el instanceof HTMLInputElement && SKIP_TYPES.has(el.type));
  });
}

function read(key: string): Record<string, string | boolean> | null {
  try { return JSON.parse(sessionStorage.getItem(key) ?? "null"); } catch { return null; }
}

/** `bind` goes on the form's ref; call `clear()` after a successful submit. */
export function useFormDraft(key: string | null) {
  const [restored, setRestored] = useState(false);
  const formRef = useRef<HTMLFormElement | null>(null);
  const cleanup = useRef<(() => void) | null>(null);

  const bind = useCallback((form: HTMLFormElement | null) => {
    cleanup.current?.();
    cleanup.current = null;
    formRef.current = form;
    if (!form || !key) return;
    const saved = read(key);
    if (saved) {
      let any = false;
      for (const el of fields(form)) {
        if (!(el.name in saved)) continue;
        const value = saved[el.name];
        if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) {
          if (el.type === "checkbox") el.checked = Boolean(value);
          else el.checked = el.value === value;
        } else if (typeof value === "string") {
          if (value !== el.value) {
            el.value = value;
            // Controlled pickers (SheetSelect) follow their <select> through its change event.
            if (el instanceof HTMLSelectElement) el.dispatchEvent(new Event("change", { bubbles: true }));
          }
          // Typed text that differs from the form's own starting value counts as a draft.
          if (!(el instanceof HTMLSelectElement) && value !== "" && value !== el.defaultValue) any = true;
        }
      }
      setRestored(any);
    }
    const save = () => {
      const data: Record<string, string | boolean> = {};
      for (const el of fields(form)) {
        if (el instanceof HTMLInputElement && el.type === "checkbox") data[el.name] = el.checked;
        else if (el instanceof HTMLInputElement && el.type === "radio") { if (el.checked) data[el.name] = el.value; }
        else data[el.name] = el.value;
      }
      try { sessionStorage.setItem(key, JSON.stringify(data)); } catch { /* storage full or blocked */ }
    };
    form.addEventListener("input", save);
    form.addEventListener("change", save);
    cleanup.current = () => { form.removeEventListener("input", save); form.removeEventListener("change", save); };
  }, [key]);

  const clear = useCallback(() => {
    if (key) { try { sessionStorage.removeItem(key); } catch { /* ignore */ } }
    setRestored(false);
  }, [key]);

  const discard = useCallback(() => {
    clear();
    formRef.current?.reset();
  }, [clear]);

  return { bind, clear, discard, restored };
}

/** One quiet line above a form whose draft came back after a refresh. */
export function DraftNote({ show, onDiscard }: { show: boolean; onDiscard: () => void }) {
  const { t } = useT();
  if (!show) return null;
  return <p className="draftNote" role="status">{t("draft.restored")} <button type="button" className="spLink" onClick={onDiscard}>{t("draft.discard")}</button></p>;
}
