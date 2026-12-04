import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { useT } from "./i18n";

export type SheetOption = { value: string; label: string; sub?: string; disabled?: boolean };

/**
 * A select that opens our own list instead of the phone's system picker, so it
 * uses the app's fonts and can show a second line (area, status, plan).
 * On a phone the list is a bottom sheet; on wider screens it drops down.
 *
 * A real <select> stays in the form, so `name`, `required`, FormData and
 * saved drafts keep working exactly as before. Use it controlled (`value` +
 * `onChange`) or uncontrolled (`defaultValue`).
 */
export function SheetSelect({ options, value, defaultValue = "", onChange, name, required, placeholder, label, className = "" }: {
  options: SheetOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  name?: string;
  required?: boolean;
  placeholder?: string;
  /** Accessible name when there is no visible <label> around it. */
  label?: string;
  className?: string;
}) {
  const { t } = useT();
  const [inner, setInner] = useState(defaultValue);
  const current = value ?? inner;
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const chosen = options.find((option) => option.value === current);

  const pick = (next: string) => {
    if (value === undefined) setInner(next);
    onChange?.(next);
    setOpen(false);
    button.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => { if (box.current && !box.current.contains(event.target as Node)) setOpen(false); };
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") { setOpen(false); button.current?.focus(); } };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", key);
    // Start on the chosen row so a keyboard user can move from there.
    (list.current?.querySelector<HTMLButtonElement>("[aria-selected='true']") ?? list.current?.querySelector<HTMLButtonElement>("button:not(:disabled)"))?.focus();
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", key); };
  }, [open]);

  const move = (event: React.KeyboardEvent<HTMLUListElement>) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const buttons = [...(list.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? [])];
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    buttons[(at + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length]?.focus();
  };

  return (
    <div className={`ssBox ${className}`} ref={box}>
      <button type="button" ref={button} className="ssButton" aria-haspopup="listbox" aria-expanded={open} aria-controls={listId} aria-label={label}
        onClick={() => setOpen((was) => !was)}>
        <span className="ssText">
          <span className={chosen ? "ssLabel" : "ssLabel ssPlaceholder"}>{chosen?.label ?? placeholder ?? t("tk.choose")}</span>
          {chosen?.sub && <small>{chosen.sub}</small>}
        </span>
        <ChevronDown size={18} aria-hidden="true" />
      </button>
      {/* The real control: submits with the form, restores from drafts, and anchors "please choose" messages. */}
      <select className="ssNative" name={name} required={required} value={current} tabIndex={-1} aria-hidden="true"
        onChange={(event) => { if (value === undefined) setInner(event.target.value); onChange?.(event.target.value); }}>
        {!options.some((option) => option.value === "") && <option value="">{placeholder ?? ""}</option>}
        {options.map((option) => <option key={option.value} value={option.value} disabled={option.disabled}>{option.label}</option>)}
      </select>
      {open && (
        <>
          <div className="ssScrim" aria-hidden="true" />
          <ul className="ssList" id={listId} role="listbox" ref={list} onKeyDown={move} aria-label={label ?? placeholder}>
            {options.map((option) => (
              <li key={option.value} role="presentation">
                <button type="button" role="option" aria-selected={option.value === current} disabled={option.disabled} onClick={() => pick(option.value)}>
                  <span className="ssText"><span className="ssLabel">{option.label}</span>{option.sub && <small>{option.sub}</small>}</span>
                  {option.value === current && <Check size={18} aria-hidden="true" />}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
