import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { useUser } from "../auth";
import { ConfirmButton } from "../components/ConfirmButton";
import { EntryForm } from "../components/EntryForm";
import { HistoryList } from "../components/HistoryList";
import { ProgressChart } from "../components/ProgressChart";
import {
  categoryLabel,
  convert,
  estimatedOneRepMax,
  formatDay,
  formatNumber,
  formatShortDay,
  recentPhrase,
  showWeight,
  topSet,
} from "../format";
import type { Entry, EntryInput, EntrySet, Exercise, Unit } from "../types";

export function ExercisePage() {
  const { id } = useParams();
  const exerciseId = Number(id);
  const user = useUser();
  const unit = user.preferredUnit;
  const navigate = useNavigate();

  const [exercise, setExercise] = useState<Exercise | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const [ex, list] = await Promise.all([api.getExercise(exerciseId), api.listEntries(exerciseId)]);
      setExercise(ex.exercise);
      setEntries(list.entries);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't load this exercise.");
    }
  }, [exerciseId]);

  useEffect(() => {
    setExercise(null);
    setEntries([]);
    setEditingId(null);
    void load();
  }, [load]);

  if (error && !exercise) {
    return (
      <div className="exercise-page">
        <Link to="/" className="back-link">
          All exercises
        </Link>
        <p className="form-error">{error}</p>
      </div>
    );
  }
  if (!exercise) return <p className="muted">Loading…</p>;

  const lastEntry = entries[0];

  return (
    <div className="exercise-page">
      <Link to="/" className="back-link">
        All exercises
      </Link>

      <header className="exercise-head">
        <h1>{exercise.name}</h1>
        <p className="exercise-meta">
          {categoryLabel(exercise.category)}, {exercise.muscleGroup.toLowerCase()}
          {exercise.isCustom && ", added by you"}
        </p>
      </header>

      {lastEntry ? (
        <LastSession entry={lastEntry} entries={entries} unit={unit} />
      ) : (
        <p className="empty empty-first">
          No sessions yet. Log your first one below and it will show up here next time, ready to beat.
        </p>
      )}

      <section className="panel" aria-labelledby="log-heading">
        <h2 id="log-heading" className="panel-title">
          Log a session
        </h2>
        <EntryForm
          key={exercise.id}
          defaultUnit={unit}
          previous={lastEntry}
          onSubmit={async (input) => {
            await api.createEntry(exercise.id, input);
            await load();
          }}
        />
      </section>

      {entries.length > 0 && (
        <section className="panel" aria-labelledby="progress-heading">
          <h2 id="progress-heading" className="panel-title">
            Progress
          </h2>
          <ProgressChart entries={entries} unit={unit} />
        </section>
      )}

      {entries.length > 0 && (
        <section className="panel panel-flush" aria-labelledby="history-heading">
          <h2 id="history-heading" className="panel-title">
            History <span className="count">{entries.length}</span>
          </h2>
          <HistoryList
            entries={entries}
            displayUnit={unit}
            editingId={editingId}
            onEdit={setEditingId}
            onSave={async (entryId, input: EntryInput) => {
              await api.updateEntry(entryId, input);
              setEditingId(null);
              await load();
            }}
            onDelete={async (entryId) => {
              await api.deleteEntry(entryId);
              await load();
            }}
          />
        </section>
      )}

      {exercise.isCustom && (
        <div className="danger-zone">
          <ConfirmButton
            label="Delete this exercise"
            question={
              entries.length
                ? `Delete ${exercise.name} and its ${entries.length} logged ${entries.length === 1 ? "session" : "sessions"}?`
                : `Delete ${exercise.name}?`
            }
            confirmLabel="Delete exercise"
            onConfirm={async () => {
              await api.deleteExercise(exercise.id);
              navigate("/");
            }}
          />
        </div>
      )}
    </div>
  );
}

/** The most recent session, set by set, with personal bests alongside. */
function LastSession({ entry, entries, unit }: { entry: Entry; entries: Entry[]; unit: Unit }) {
  const bests = useMemo(() => {
    let heaviest: { set: EntrySet; entry: Entry } | null = null;
    let e1rm = 0;
    for (const e of entries) {
      const top = topSet(e.sets);
      const topInUnit = convert(top.weight, e.unit, unit);
      if (!heaviest || topInUnit > convert(heaviest.set.weight, heaviest.entry.unit, unit)) {
        heaviest = { set: top, entry: e };
      }
      for (const s of e.sets) e1rm = Math.max(e1rm, convert(estimatedOneRepMax(s), e.unit, unit));
    }
    return { heaviest, e1rm };
  }, [entries, unit]);

  return (
    <section className="last-session" aria-labelledby="last-heading">
      <div className="last-main">
        <h2 id="last-heading" className="last-title">
          Last session
        </h2>
        <p className="last-date">
          <time dateTime={entry.performedOn}>{formatDay(entry.performedOn)}</time>
          {recentPhrase(entry.performedOn) && (
            <span className="last-ago"> ({recentPhrase(entry.performedOn)!.toLowerCase()})</span>
          )}
        </p>
        <ol className="last-sets">
          {entry.sets.map((s, i) => (
            <li key={i} className="last-set">
              <span className="visually-hidden">Set {i + 1}: </span>
              <span className="last-weight">{showWeight(s.weight, entry.unit, unit)}</span>
              <span className="last-reps">
                <span className="last-unit">{unit}</span> × {s.reps}
              </span>
            </li>
          ))}
        </ol>
        {entry.notes && <p className="last-notes">{entry.notes}</p>}
      </div>

      <dl className="bests">
        {bests.heaviest && (
          <div>
            <dt>Heaviest set</dt>
            <dd>
              {showWeight(bests.heaviest.set.weight, bests.heaviest.entry.unit, unit)} {unit} × {bests.heaviest.set.reps}
            </dd>
            <dd className="bests-sub">{formatShortDay(bests.heaviest.entry.performedOn)}</dd>
          </div>
        )}
        <div>
          <dt>Best estimated 1RM</dt>
          <dd>
            {formatNumber(bests.e1rm)} {unit}
          </dd>
        </div>
        <div>
          <dt>Sessions logged</dt>
          <dd>{entries.length}</dd>
        </div>
      </dl>
    </section>
  );
}
