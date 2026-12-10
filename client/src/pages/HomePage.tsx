import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";
import { useUser } from "../auth";
import { AddExerciseForm } from "../components/AddExerciseForm";
import { Segmented } from "../components/Segmented";
import { categoryLabel, describeSets, relativeDay, showWeight } from "../format";
import { MUSCLE_GROUPS, type Entry, type Exercise } from "../types";

type Filter = "all" | "free_weight" | "machine" | "logged";

export function HomePage() {
  const user = useUser();
  const unit = user.preferredUnit;
  const navigate = useNavigate();

  const [exercises, setExercises] = useState<Exercise[] | null>(null);
  const [recent, setRecent] = useState<Entry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    Promise.all([api.listExercises(), api.recentEntries(8)])
      .then(([ex, rec]) => {
        setExercises(ex.exercises);
        setRecent(rec.entries);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  const groups = useMemo(() => {
    if (!exercises) return [];
    const q = query.trim().toLowerCase();
    const visible = exercises.filter((ex) => {
      if (q && !ex.name.toLowerCase().includes(q)) return false;
      if (filter === "logged") return ex.entryCount > 0;
      if (filter !== "all") return ex.category === filter;
      return true;
    });
    const order: string[] = [...MUSCLE_GROUPS];
    const byGroup = new Map<string, Exercise[]>();
    for (const ex of visible) {
      if (!byGroup.has(ex.muscleGroup)) byGroup.set(ex.muscleGroup, []);
      byGroup.get(ex.muscleGroup)!.push(ex);
      if (!order.includes(ex.muscleGroup)) order.push(ex.muscleGroup);
    }
    return order.filter((g) => byGroup.has(g)).map((g) => ({ group: g, items: byGroup.get(g)! }));
  }, [exercises, query, filter]);

  const loggedCount = exercises?.filter((e) => e.entryCount > 0).length ?? 0;

  return (
    <div className="home">
      <section className="home-exercises" aria-labelledby="exercises-heading">
        <div className="section-head">
          <h1 id="exercises-heading">Exercises</h1>
          {!adding && (
            <button type="button" className="btn btn-secondary" onClick={() => setAdding(true)}>
              Add an exercise
            </button>
          )}
        </div>

        {adding && (
          <div className="panel">
            <h2 className="panel-title">Add an exercise</h2>
            <AddExerciseForm
              onCreated={(ex) => navigate(`/exercises/${ex.id}`)}
              onCancel={() => setAdding(false)}
            />
          </div>
        )}

        <div className="exercise-tools">
          <div className="field field-search">
            <label htmlFor="exercise-search" className="visually-hidden">
              Search exercises
            </label>
            <input
              id="exercise-search"
              type="search"
              placeholder="Search exercises"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <Segmented<Filter>
            legend="Show"
            hideLegend
            size="small"
            options={[
              { value: "all", label: "All" },
              { value: "free_weight", label: "Free weights" },
              { value: "machine", label: "Machines" },
              { value: "logged", label: `Logged (${loggedCount})` },
            ]}
            value={filter}
            onChange={setFilter}
          />
        </div>

        {error && <p className="form-error">{error}</p>}
        {!exercises && !error && <p className="muted">Loading exercises…</p>}
        {exercises && groups.length === 0 && (
          <p className="empty">
            {filter === "logged" && !query
              ? "You haven't logged anything yet. Pick an exercise to log your first session."
              : "No exercises match. Try another search, or add it as your own exercise."}
          </p>
        )}

        {groups.map(({ group, items }) => (
          <div key={group} className="exercise-group">
            <h2 className="group-title">{group}</h2>
            <ul className="exercise-list">
              {items.map((ex) => (
                <li key={ex.id}>
                  <Link to={`/exercises/${ex.id}`} className="exercise-row">
                    <span className="exercise-name">
                      {ex.name}
                      {ex.isCustom && <span className="tag">Yours</span>}
                    </span>
                    <span className="exercise-kind">{categoryLabel(ex.category)}</span>
                    <span className="exercise-last">
                      {ex.lastPerformedOn && ex.lastTopSet ? (
                        <>
                          <span className="exercise-last-set">
                            {showWeight(ex.lastTopSet.weight, ex.lastTopSet.unit, unit)} {unit} × {ex.lastTopSet.reps}
                          </span>
                          <span className="exercise-last-date">{relativeDay(ex.lastPerformedOn)}</span>
                        </>
                      ) : (
                        <span className="muted">Not logged yet</span>
                      )}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <aside className="home-recent" aria-labelledby="recent-heading">
        <h2 id="recent-heading" className="section-title">
          Recent sessions
        </h2>
        {recent.length === 0 ? (
          <p className="empty">Nothing logged yet. Your latest sessions will appear here.</p>
        ) : (
          <ol className="recent-list">
            {recent.map((entry) => (
              <li key={entry.id} className="recent-item">
                <time dateTime={entry.performedOn} className="recent-date">
                  {relativeDay(entry.performedOn)}
                </time>
                <Link to={`/exercises/${entry.exerciseId}`} className="recent-name">
                  {entry.exerciseName}
                </Link>
                <span className="recent-sets">
                  {describeSets(entry.sets, entry.unit, unit)}{"\u00a0"}
                  <span className="unit">{unit}</span>
                </span>
              </li>
            ))}
          </ol>
        )}
      </aside>
    </div>
  );
}
