import { useId, useRef, useState, type FormEvent } from "react";
import { showWeight, todayISO } from "../format";
import type { Entry, EntryInput, EntrySet, Unit } from "../types";
import { Segmented } from "./Segmented";

interface Row {
  key: number;
  weight: string;
  reps: string;
}

interface Props {
  /** When set, the form edits this entry instead of logging a new one. */
  initial?: Entry;
  defaultUnit: Unit;
  /** The most recent session, used for placeholders and "Repeat last session". */
  previous?: Entry;
  onSubmit: (input: EntryInput) => Promise<void>;
  onCancel?: () => void;
}

let nextKey = 1;
const blankRow = (weight = "", reps = ""): Row => ({ key: nextKey++, weight, reps });
const rowsFrom = (sets: EntrySet[]): Row[] => sets.map((s) => blankRow(String(s.weight), String(s.reps)));

export function EntryForm({ initial, defaultUnit, previous, onSubmit, onCancel }: Props) {
  const isEdit = Boolean(initial);
  const idBase = useId();
  const [performedOn, setPerformedOn] = useState(initial?.performedOn ?? todayISO());
  const [unit, setUnit] = useState<Unit>(initial?.unit ?? defaultUnit);
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [rows, setRows] = useState<Row[]>(() =>
    initial ? rowsFrom(initial.sets) : Array.from({ length: previous?.sets.length || 3 }, () => blankRow()),
  );
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const firstInputRef = useRef<HTMLInputElement>(null);

  function updateRow(key: number, patch: Partial<Row>) {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
    setStatus(null);
  }

  function addSet() {
    // A new set usually repeats the one before it, so start from those numbers.
    setRows((rs) => {
      const last = rs[rs.length - 1];
      return [...rs, blankRow(last?.weight ?? "", last?.reps ?? "")];
    });
  }

  function removeSet(key: number) {
    setRows((rs) => (rs.length > 1 ? rs.filter((r) => r.key !== key) : rs));
  }

  function repeatPrevious() {
    if (!previous) return;
    setUnit(previous.unit);
    setRows(rowsFrom(previous.sets));
    setStatus(null);
    setError(null);
  }

  function readSets(): EntrySet[] | string {
    const sets: EntrySet[] = [];
    for (const [i, row] of rows.entries()) {
      const w = row.weight.trim();
      const r = row.reps.trim();
      if (!w && !r) continue; // ignore untouched rows
      const weight = Number(w);
      const reps = Number(r);
      if (!w || !Number.isFinite(weight) || weight < 0) return `Set ${i + 1}: enter a weight of 0 or more.`;
      if (weight > 2000) return `Set ${i + 1}: weight can be at most 2000.`;
      if (!r || !Number.isInteger(reps) || reps < 1 || reps > 100) return `Set ${i + 1}: reps must be a whole number from 1 to 100.`;
      sets.push({ weight: Math.round(weight * 100) / 100, reps });
    }
    return sets.length ? sets : "Add at least one set with a weight and reps.";
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const sets = readSets();
    if (typeof sets === "string") {
      setError(sets);
      return;
    }
    if (!performedOn) {
      setError("Pick the date you did this session.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSubmit({ performedOn, unit, notes: notes.trim(), sets });
      if (!isEdit) {
        setRows(Array.from({ length: sets.length }, () => blankRow()));
        setNotes("");
        setStatus(`Session saved: ${sets.length} ${sets.length === 1 ? "set" : "sets"}.`);
        firstInputRef.current?.focus();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save the session.");
    } finally {
      setBusy(false);
    }
  }

  const placeholderFor = (i: number) => {
    const p = previous?.sets[i];
    if (!p || !previous) return { weight: "", reps: "" };
    return { weight: showWeight(p.weight, previous.unit, unit), reps: String(p.reps) };
  };

  return (
    <form className="entry-form" onSubmit={handleSubmit} noValidate>
      <div className="entry-form-top">
        <div className="field">
          <label htmlFor={`${idBase}-date`}>Date</label>
          <input
            id={`${idBase}-date`}
            type="date"
            value={performedOn}
            max={todayISO()}
            onChange={(e) => setPerformedOn(e.target.value)}
          />
        </div>
        <Segmented<Unit>
          legend="Unit"
          options={[
            { value: "lb", label: "lb" },
            { value: "kg", label: "kg" },
          ]}
          value={unit}
          onChange={setUnit}
        />
        {previous && !isEdit && (
          <button type="button" className="btn btn-secondary entry-repeat" onClick={repeatPrevious}>
            Repeat last session
          </button>
        )}
      </div>

      <table className="set-table">
        <thead>
          <tr>
            <th scope="col">Set</th>
            <th scope="col">Weight ({unit})</th>
            <th scope="col" aria-hidden="true"></th>
            <th scope="col">Reps</th>
            <th scope="col">
              <span className="visually-hidden">Remove</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => {
            const ph = placeholderFor(i);
            return (
              <tr key={row.key}>
                <th scope="row" className="set-number">
                  {i + 1}
                </th>
                <td>
                  <input
                    ref={i === 0 ? firstInputRef : undefined}
                    className="num-input"
                    inputMode="decimal"
                    aria-label={`Set ${i + 1} weight in ${unit}`}
                    value={row.weight}
                    placeholder={ph.weight}
                    onChange={(e) => updateRow(row.key, { weight: e.target.value })}
                  />
                </td>
                <td className="set-times" aria-hidden="true">
                  ×
                </td>
                <td>
                  <input
                    className="num-input num-input-reps"
                    inputMode="numeric"
                    aria-label={`Set ${i + 1} reps`}
                    value={row.reps}
                    placeholder={ph.reps}
                    onChange={(e) => updateRow(row.key, { reps: e.target.value })}
                  />
                </td>
                <td>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Remove set ${i + 1}`}
                    disabled={rows.length === 1}
                    onClick={() => removeSet(row.key)}
                  >
                    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                      <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
                    </svg>
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <button type="button" className="btn btn-quiet add-set" onClick={addSet}>
        Add set
      </button>

      {previous && !isEdit && <p className="hint">Faded numbers show what you did last session.</p>}

      <div className="field">
        <label htmlFor={`${idBase}-notes`}>Notes</label>
        <textarea
          id={`${idBase}-notes`}
          rows={2}
          maxLength={500}
          value={notes}
          placeholder="Optional: grip, tempo, how it felt"
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>

      <p className="form-error" role="alert">
        {error}
      </p>
      <p className="form-status" role="status">
        {status}
      </p>

      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Saving…" : isEdit ? "Save changes" : "Save session"}
        </button>
        {onCancel && (
          <button type="button" className="btn btn-quiet" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
