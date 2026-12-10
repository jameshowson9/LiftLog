import { describeSets, formatDay, formatNumber, convert, repRange, totalVolume, weightRange } from "../format";
import type { Entry, EntryInput, Unit } from "../types";
import { ConfirmButton } from "./ConfirmButton";
import { EntryForm } from "./EntryForm";

interface Props {
  entries: Entry[];
  displayUnit: Unit;
  editingId: number | null;
  onEdit: (id: number | null) => void;
  onSave: (id: number, input: EntryInput) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
}

/** Every logged session, newest first: date, sets, rep range, weight range and volume. */
export function HistoryList({ entries, displayUnit, editingId, onEdit, onSave, onDelete }: Props) {
  return (
    <div className="history">
      <div className="history-row history-header" aria-hidden="true">
        <span>Date</span>
        <span>Sets ({displayUnit} × reps)</span>
        <span>Rep range</span>
        <span>Weight</span>
        <span>Volume</span>
        <span />
      </div>
      <ol className="history-list">
        {entries.map((entry) => {
          if (entry.id === editingId) {
            return (
              <li key={entry.id} className="history-edit">
                <h3 className="panel-title">Edit session from {formatDay(entry.performedOn)}</h3>
                <EntryForm
                  initial={entry}
                  defaultUnit={entry.unit}
                  onSubmit={(input) => onSave(entry.id, input)}
                  onCancel={() => onEdit(null)}
                />
              </li>
            );
          }
          const volume = convert(totalVolume(entry.sets), entry.unit, displayUnit);
          return (
            <li key={entry.id} className="history-row">
              <time className="history-date" dateTime={entry.performedOn}>
                {formatDay(entry.performedOn)}
              </time>
              <span className="history-sets">
                <span className="cell-label">Sets</span>
                {describeSets(entry.sets, entry.unit, displayUnit)}{"\u00a0"}
                <span className="unit">{displayUnit}</span>
              </span>
              <span className="history-stat">
                <span className="cell-label">Rep range</span>
                {repRange(entry.sets)}
              </span>
              <span className="history-stat">
                <span className="cell-label">Weight</span>
                {weightRange(entry.sets, entry.unit, displayUnit)}{"\u00a0"}
                <span className="unit">{displayUnit}</span>
              </span>
              <span className="history-stat">
                <span className="cell-label">Volume</span>
                {formatNumber(Math.round(volume))}{"\u00a0"}
                <span className="unit">{displayUnit}</span>
              </span>
              <span className="history-actions">
                <button type="button" className="btn btn-quiet btn-small" onClick={() => onEdit(entry.id)}>
                  Edit
                </button>
                <ConfirmButton
                  className="btn-small"
                  label="Delete"
                  question="Delete this session?"
                  confirmLabel="Delete"
                  onConfirm={() => onDelete(entry.id)}
                />
              </span>
              {entry.notes && <p className="history-notes">{entry.notes}</p>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
