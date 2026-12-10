import { useState, type FormEvent } from "react";
import { api } from "../api";
import { MUSCLE_GROUPS, type Category, type Exercise, type MuscleGroup } from "../types";
import { Segmented } from "./Segmented";

interface Props {
  onCreated: (exercise: Exercise) => void;
  onCancel: () => void;
}

export function AddExerciseForm({ onCreated, onCancel }: Props) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState<Category>("free_weight");
  const [muscleGroup, setMuscleGroup] = useState<MuscleGroup>("Chest");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError("Give the exercise a name.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { exercise } = await api.createExercise({ name: name.trim(), category, muscleGroup });
      onCreated(exercise);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't add the exercise.");
      setBusy(false);
    }
  }

  return (
    <form className="add-exercise" onSubmit={handleSubmit} noValidate>
      <div className="field">
        <label htmlFor="new-exercise-name">Exercise name</label>
        <input
          id="new-exercise-name"
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Landmine press"
          autoFocus
        />
      </div>
      <div className="add-exercise-row">
        <Segmented<Category>
          legend="Equipment"
          options={[
            { value: "free_weight", label: "Free weight" },
            { value: "machine", label: "Machine" },
          ]}
          value={category}
          onChange={setCategory}
        />
        <div className="field">
          <label htmlFor="new-exercise-group">Muscle group</label>
          <select
            id="new-exercise-group"
            value={muscleGroup}
            onChange={(e) => setMuscleGroup(e.target.value as MuscleGroup)}
          >
            {MUSCLE_GROUPS.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </div>
      </div>
      <p className="form-error" role="alert">
        {error}
      </p>
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Adding…" : "Add exercise"}
        </button>
        <button type="button" className="btn btn-quiet" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
