import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useT } from "./i18n";

/* A short message that slides in at the top of the screen and hides itself.
   The parent keeps the text in its own state; when the message hides, onDone
   clears it, so setting the same text again shows it again. */

export type FlashTone = "ok" | "bad" | "info";

const SHOW_MS: Record<FlashTone, number> = { ok: 4500, info: 6000, bad: 7000 };
const LEAVE_MS = 220;

export function Flash({ message, tone = "ok", onDone }: { message?: string | null; tone?: FlashTone; onDone?: () => void }) {
  const { t } = useT();
  const [shown, setShown] = useState<{ text: string; tone: FlashTone } | null>(null);
  const [leaving, setLeaving] = useState(false);
  const done = useRef(onDone);
  done.current = onDone;
  const timers = useRef<number[]>([]);

  const clearTimers = () => { timers.current.forEach((id) => window.clearTimeout(id)); timers.current = []; };
  const hide = () => {
    clearTimers();
    setLeaving(true);
    timers.current.push(window.setTimeout(() => { setShown(null); setLeaving(false); done.current?.(); }, LEAVE_MS));
  };

  useEffect(() => {
    clearTimers();
    if (!message) { setShown(null); setLeaving(false); return; }
    setShown({ text: message, tone });
    setLeaving(false);
    timers.current.push(window.setTimeout(hide, SHOW_MS[tone]));
    return clearTimers;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [message, tone]);

  if (!shown) return null;
  // Rendered on <body> so no card or panel can draw over it.
  return createPortal(
    <div className={`flash ${shown.tone}${leaving ? " leaving" : ""}`} role={shown.tone === "bad" ? "alert" : "status"} aria-live={shown.tone === "bad" ? "assertive" : "polite"}>
      <p>{shown.text}</p>
      <button type="button" className="flashClose" aria-label={t("close")} onClick={hide}><X size={16} aria-hidden="true" /></button>
    </div>,
    document.body,
  );
}
