import { useState, type FormEvent } from "react";
import { useAuth } from "../auth";
import { Segmented } from "../components/Segmented";

type Mode = "login" | "signup";

export function LoginPage() {
  const { login, signup } = useAuth();
  const [mode, setMode] = useState<Mode>("login");
  const [username, setUsername] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const name = username.trim();
    if (!name) {
      setError("Enter a username.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await (mode === "login" ? login(name) : signup(name));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setBusy(false);
    }
  }

  const submitLabel = mode === "login" ? "Log in" : "Create account";

  return (
    <main className="login">
      <div className="login-intro">
        <h1 className="wordmark wordmark-large">LiftLog</h1>
        <p className="login-tagline">Log every set. See exactly what you lifted last time before you load the bar.</p>
      </div>

      <form className="login-form" onSubmit={handleSubmit} noValidate>
        <Segmented<Mode>
          legend="Choose"
          hideLegend
          options={[
            { value: "login", label: "Log in" },
            { value: "signup", label: "Create account" },
          ]}
          value={mode}
          onChange={(m) => {
            setMode(m);
            setError(null);
          }}
        />

        <div className="field">
          <label htmlFor="username">Username</label>
          <input
            id="username"
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={24}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            aria-describedby="username-hint"
            aria-invalid={error ? true : undefined}
            autoFocus
          />
          <p id="username-hint" className="hint">
            {mode === "signup"
              ? "3–24 letters, numbers or underscores. There's no password, so pick something others won't guess."
              : "No password needed. Usernames aren't case-sensitive."}
          </p>
        </div>

        <p className="form-error" role="alert">
          {error}
        </p>

        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? (mode === "login" ? "Logging in…" : "Creating account…") : submitLabel}
        </button>
      </form>
    </main>
  );
}
