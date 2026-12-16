// src/components/SelectionBar.jsx
// "Select, then delete the selected" for any list.
import { useState } from "react";
import ActionButton from "../ui/custom/buttons/ActionButton";
import { typedDeleteOn } from "../lib/prefs";

const tidy = (text) => text.trim().replace(/\s+/g, " ").toLowerCase();

/**
 * selected: null when not selecting, otherwise a Set of ids.
 * rows: the rows on screen. Only these can be deleted, so nothing hidden by a filter is removed.
 */
export default function SelectionBar({ rows, selected, setSelected, noun, nameOf, onDelete }) {
  const [asking, setAsking] = useState(null); // the rows waiting for confirmation
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const chosen = selected ? rows.filter((row) => selected.has(row.id)) : [];
  const plural = (n) => `${n} ${noun}${n === 1 ? "" : "s"}`;
  const phrase = asking
    ? `DELETE ${asking.length === 1 ? nameOf(asking[0]) : plural(asking.length).toUpperCase()}`
    : "";
  const matches = typed.startsWith("DELETE ") && tidy(typed) === tidy(phrase);

  async function remove(list) {
    setBusy(true);
    try {
      for (const row of list) await onDelete(row.id);
      setSelected(null);
    } catch (error) {
      console.error(error);
      window.alert(`Some ${noun}s could not be deleted.`);
    } finally {
      setBusy(false);
      setAsking(null);
    }
  }

  function start() {
    if (typedDeleteOn()) {
      setTyped("");
      setAsking(chosen);
    } else if (window.confirm(`Delete ${plural(chosen.length)}? This cannot be undone.`)) {
      remove(chosen);
    }
  }

  if (!selected) {
    return (
      <div className="flex justify-end">
        <ActionButton size="sm" variant="secondary" onClick={() => setSelected(new Set())}>Select</ActionButton>
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-auto text-sm font-medium">{chosen.length} selected</span>
        <ActionButton size="sm" variant="secondary" onClick={() => setSelected(new Set(rows.map((row) => row.id)))}>Select all</ActionButton>
        <ActionButton size="sm" variant="secondary" onClick={() => setSelected(null)}>Cancel</ActionButton>
        <ActionButton size="sm" onClick={start} disabled={!chosen.length || busy}>Delete selected</ActionButton>
      </div>

      {asking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Confirm deletion">
          <form
            className="w-full max-w-sm space-y-3 rounded-2xl border border-border bg-surface p-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (matches && !busy) remove(asking);
            }}
          >
            <h2 className="font-semibold">Delete {plural(asking.length)}?</h2>
            <ul className="max-h-32 overflow-y-auto text-sm text-muted">
              {asking.map((row) => <li key={row.id} className="break-words">{nameOf(row)}</li>)}
            </ul>
            <label className="block space-y-1 text-sm">
              <span>This cannot be undone. Type <strong className="break-words">{phrase}</strong> to continue.</span>
              <input
                autoFocus
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                className="w-full rounded-xl border border-border bg-surface p-3 text-text"
              />
            </label>
            <div className="flex justify-end gap-2">
              <ActionButton type="button" size="sm" variant="secondary" onClick={() => setAsking(null)} disabled={busy}>Cancel</ActionButton>
              <ActionButton size="sm" type="submit" disabled={!matches || busy}>Delete</ActionButton>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

/** Adds or removes one id from the selection. */
export const toggle = (set, id) => {
  const next = new Set(set);
  if (!next.delete(id)) next.add(id);
  return next;
};