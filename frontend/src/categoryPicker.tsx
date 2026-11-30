import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronDown, Plus, Search, X } from "lucide-react";
import { apiGet, apiPost, type Category } from "./services/api";
import { useT } from "./i18n";

/*
 * Searchable category picker. One shared list for every owner: main
 * categories and their subcategories, filtered as you type. If nothing fits,
 * the owner types the missing category. Choosing the main category it belongs
 * under is optional (the server files it under "Other" when left empty); the server
 * saves it to the shared list (or returns the existing entry when the name
 * already exists in any letter case) and it is selected straight away.
 */

type Option = { categoryId: string; subcategoryId: string; label: string; path: string; search: string };
type Added = { existing: boolean; category_id: string; subcategory_id: string; name: string; category: string };

const fold = (value: string) => value.toLocaleLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();

export function CategoryPicker({ categories, categoryId, subcategoryId, onChange }: {
  categories: Category[];
  categoryId: string;
  subcategoryId: string;
  onChange: (categoryId: string, subcategoryId: string) => void;
}) {
  const { t } = useT();
  const queryClient = useQueryClient();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [parent, setParent] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const options = useMemo<Option[]>(() => categories.flatMap((category) => [
    { categoryId: category.id, subcategoryId: "", label: category.name, path: "", search: fold(category.name) },
    ...(category.subcategories ?? []).map((sub) => ({
      categoryId: category.id, subcategoryId: sub.id, label: sub.name, path: category.name,
      search: fold(`${sub.name} ${category.name}`),
    })),
  ]), [categories]);

  const words = fold(query).split(" ").filter(Boolean);
  const shown = words.length ? options.filter((option) => words.every((word) => option.search.includes(word))).slice(0, 80) : options;
  const exact = words.length > 0 && options.some((option) => fold(option.label) === fold(query));

  const current = options.find((option) => option.categoryId === categoryId && option.subcategoryId === (subcategoryId || ""))
    ?? options.find((option) => option.categoryId === categoryId && !option.subcategoryId);
  const currentSub = subcategoryId ? options.find((option) => option.subcategoryId === subcategoryId) : undefined;
  const display = currentSub ? `${currentSub.path} › ${currentSub.label}` : current?.label ?? "";

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | TouchEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("touchstart", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("touchstart", close); };
  }, [open]);
  useEffect(() => setActive(0), [query]);

  function choose(option: Option) {
    onChange(option.categoryId, option.subcategoryId);
    setOpen(false);
    setQuery("");
    setNote("");
  }

  function startAdding() {
    setAdding(true);
    setError("");
    setNewName(query.trim());
    setParent(categoryId || "");
  }

  async function add() {
    if (newName.trim().length < 2) { setError(t("cp.needName")); return; }
    setBusy(true);
    setError("");
    try {
      const added = await apiPost<Added>("/owner/categories/", parent ? { category_id: parent, name: newName } : { name: newName });
      await queryClient.invalidateQueries({ queryKey: ["categories"] });
      onChange(added.category_id, added.subcategory_id);
      setNote(added.existing ? t("cp.existing", { name: added.name }) : t("cp.added", { name: added.name }));
      setAdding(false);
      setOpen(false);
      setQuery("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("err.request"));
    } finally {
      setBusy(false);
    }
  }

  function onKey(event: React.KeyboardEvent) {
    if (event.key === "ArrowDown") { event.preventDefault(); setActive((n) => Math.min(n + 1, shown.length - 1)); }
    else if (event.key === "ArrowUp") { event.preventDefault(); setActive((n) => Math.max(n - 1, 0)); }
    else if (event.key === "Enter") { event.preventDefault(); if (shown[active]) choose(shown[active]); else if (words.length) startAdding(); }
    else if (event.key === "Escape") { event.preventDefault(); setOpen(false); }
  }

  return (
    <div className="cpField" ref={root}>
      <button type="button" className={`cpTrigger ${display ? "" : "empty"}`} aria-haspopup="listbox" aria-expanded={open} aria-controls={`${id}-list`} onClick={() => setOpen((value) => !value)}>
        <span>{display || t("form.chooseCategory")}</span>
        <ChevronDown size={18} aria-hidden="true" />
      </button>
      {note && <small className="cpNote" role="status">{note}</small>}
      {open && (
        <div className="cpPanel">
          {!adding ? (
            <>
              <div className="cpSearch">
                <Search size={16} aria-hidden="true" />
                <input
                  ref={searchRef}
                  autoFocus
                  role="combobox"
                  aria-expanded="true"
                  aria-controls={`${id}-list`}
                  aria-activedescendant={shown[active] ? `${id}-o${active}` : undefined}
                  aria-label={t("cp.search")}
                  placeholder={t("cp.search")}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={onKey}
                  enterKeyHint="search"
                />
                {query && <button type="button" className="cpClear" aria-label={t("cp.clear")} onClick={() => setQuery("")}><X size={16} /></button>}
              </div>
              <ul className="cpList" role="listbox" id={`${id}-list`} aria-label={t("form.category")}>
                {shown.map((option, index) => {
                  const selected = option.categoryId === categoryId && option.subcategoryId === (subcategoryId || "");
                  return (
                    <li
                      key={`${option.categoryId}-${option.subcategoryId}`}
                      id={`${id}-o${index}`}
                      role="option"
                      aria-selected={selected}
                      className={`${index === active ? "active" : ""} ${option.subcategoryId ? "sub" : "main"}`}
                      onMouseEnter={() => setActive(index)}
                      onClick={() => choose(option)}
                    >
                      <span><b>{option.label}</b>{option.path && <small>{option.path}</small>}</span>
                      {selected && <Check size={16} aria-hidden="true" />}
                    </li>
                  );
                })}
                {!shown.length && <li className="cpEmpty" role="presentation">{t("cp.none", { q: query.trim() })}</li>}
              </ul>
              {!exact && (
                <button type="button" className="cpAdd" onClick={startAdding}>
                  <Plus size={16} aria-hidden="true" />
                  <span><b>{t("cp.cantFind")}</b><small>{words.length ? t("cp.addNamed", { q: query.trim() }) : t("cp.addManually")}</small></span>
                </button>
              )}
            </>
          ) : (
            <div className="cpAddForm">
              <p className="cpAddTitle">{t("cp.addTitle")}</p>
              <label>{t("cp.newName")}<input value={newName} maxLength={60} autoFocus onChange={(event) => setNewName(event.target.value)} placeholder={t("cp.newNameHint")} /></label>
              <label>{t("cp.parentOptional")}
                <select value={parent} onChange={(event) => setParent(event.target.value)}>
                  <option value="">{t("cp.parentSkip")}</option>
                  {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                </select>
              </label>
              <small className="odSmall">{t("cp.shared")}</small>
              {error && <p className="formError" role="alert">{error}</p>}
              <div className="cpAddActions">
                <button type="button" className="odBtn small outline" onClick={() => { setAdding(false); setError(""); }} disabled={busy}>{t("cp.back")}</button>
                <button type="button" className="odBtn small" onClick={() => void add()} disabled={busy}>{busy ? t("cp.adding") : t("cp.addButton")}</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

type OwnerAdded = { id: string; name: string; category: string; active: boolean; listings: number; added_by: string };

/** Super Admin: categories owners added, with rename, hide and restore. */
export function OwnerAddedCategories() {
  const queryClient = useQueryClient();
  const { data = [], isLoading } = useQuery({ queryKey: ["admin-owner-categories"], queryFn: () => apiGet<OwnerAdded[]>("/admin/owner-categories/") });
  const [message, setMessage] = useState("");
  const [renaming, setRenaming] = useState<string | null>(null);
  const [name, setName] = useState("");

  async function act(body: Record<string, string>, done: string) {
    setMessage("");
    try {
      await apiPost("/admin/owner-categories/", body);
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["admin-owner-categories"] }), queryClient.invalidateQueries({ queryKey: ["categories"] })]);
      setMessage(done);
      setRenaming(null);
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "Could not save.");
    }
  }

  return (
    <section className="odCard">
      <div className="odCardHead"><h2>Categories added by owners</h2><span className="odBadge muted">{data.length}</span></div>
      <p className="odRowMeta">New categories owners add are shared with everyone straight away. Rename one to fix spelling, or hide it to stop new listings from using it.</p>
      {message && <p className="successMessage" role="status">{message}</p>}
      {isLoading ? <p className="mutedText">Loading…</p> : data.length ? (
        <div className="odTableWrap">
          <table className="odTable">
            <thead><tr><th>Name</th><th>Main category</th><th>Listings</th><th>Added by</th><th /></tr></thead>
            <tbody>
              {data.map((row) => (
                <tr key={row.id}>
                  <td>
                    {renaming === row.id ? (
                      <form className="cpRename" onSubmit={(event) => { event.preventDefault(); void act({ id: row.id, action: "rename", name }, `Renamed to ${name}.`); }}>
                        <input value={name} onChange={(event) => setName(event.target.value)} aria-label="New name" maxLength={60} />
                        <button className="odBtn small" type="submit">Save</button>
                        <button className="odBtn small outline" type="button" onClick={() => setRenaming(null)}>Cancel</button>
                      </form>
                    ) : <>{row.name}{!row.active && <> <span className="odBadge muted">Hidden</span></>}</>}
                  </td>
                  <td>{row.category}</td>
                  <td>{row.listings}</td>
                  <td><small className="payRef">{row.added_by}</small></td>
                  <td className="invActions">
                    {renaming !== row.id && <button type="button" className="odBtn small outline" onClick={() => { setRenaming(row.id); setName(row.name); }}>Rename</button>}
                    {row.active
                      ? <button type="button" className="odBtn small outline" onClick={() => void act({ id: row.id, action: "hide" }, `${row.name} is hidden.`)}>Hide</button>
                      : <button type="button" className="odBtn small" onClick={() => void act({ id: row.id, action: "restore" }, `${row.name} is back.`)}>Restore</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="mutedText">No owner-added categories yet.</p>}
    </section>
  );
}
