import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, hasToken, saveToken, setUnauthorizedHandler } from "./api";
import type { Unit, User } from "./types";

interface AuthState {
  user: User | null;
  /** True while an existing session is being checked on page load. */
  checking: boolean;
  login: (username: string) => Promise<void>;
  signup: (username: string) => Promise<void>;
  logout: () => Promise<void>;
  setPreferredUnit: (unit: Unit) => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(hasToken);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      saveToken(null);
      setUser(null);
    });
    if (hasToken()) {
      api
        .me()
        .then(({ user }) => setUser(user))
        .catch(() => saveToken(null))
        .finally(() => setChecking(false));
    }
    return () => setUnauthorizedHandler(null);
  }, []);

  const login = useCallback(async (username: string) => {
    const { token, user } = await api.login(username);
    saveToken(token);
    setUser(user);
  }, []);

  const signup = useCallback(async (username: string) => {
    const { token, user } = await api.signup(username);
    saveToken(token);
    setUser(user);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      saveToken(null);
      setUser(null);
    }
  }, []);

  const setPreferredUnit = useCallback(async (unit: Unit) => {
    setUser((u) => (u ? { ...u, preferredUnit: unit } : u)); // optimistic
    const { user } = await api.setPreferredUnit(unit);
    setUser(user);
  }, []);

  const value = useMemo(
    () => ({ user, checking, login, signup, logout, setPreferredUnit }),
    [user, checking, login, signup, logout, setPreferredUnit],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}

/** The signed-in user. Only use inside routes that require login. */
export function useUser(): User {
  const { user } = useAuth();
  if (!user) throw new Error("useUser called without a signed-in user");
  return user;
}
