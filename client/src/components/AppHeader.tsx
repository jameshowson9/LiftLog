import { Link } from "react-router-dom";
import { useAuth, useUser } from "../auth";
import type { Unit } from "../types";
import { Segmented } from "./Segmented";

export function AppHeader() {
  const user = useUser();
  const { logout, setPreferredUnit } = useAuth();

  return (
    <header className="topbar">
      <Link to="/" className="wordmark">
        LiftLog
      </Link>
      <div className="topbar-tools">
        <Segmented<Unit>
          legend="Show weights in"
          hideLegend
          size="small"
          options={[
            { value: "lb", label: "lb" },
            { value: "kg", label: "kg" },
          ]}
          value={user.preferredUnit}
          onChange={(unit) => void setPreferredUnit(unit)}
        />
        <span className="topbar-user" title="Signed in as">
          {user.username}
        </span>
        <button type="button" className="btn btn-quiet" onClick={() => void logout()}>
          Log out
        </button>
      </div>
    </header>
  );
}
