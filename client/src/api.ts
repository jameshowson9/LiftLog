import type { Entry, EntryInput, Exercise, NewExercise, Unit, User } from "./types";

const TOKEN_KEY = "liftlog.token";

function readToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function saveToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Storage unavailable (private mode etc.); the session lasts until reload.
  }
}

export function hasToken(): boolean {
  return readToken() !== null;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

let onUnauthorized: (() => void) | null = null;
/** Called whenever the API rejects the session, so the app can return to the login screen. */
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  const token = readToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Can't reach the server. Check that the API is running.");
  }

  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized?.();
    throw new ApiError(res.status, data.error ?? `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  signup: (username: string) =>
    request<{ token: string; user: User }>("POST", "/auth/signup", { username }),
  login: (username: string) =>
    request<{ token: string; user: User }>("POST", "/auth/login", { username }),
  logout: () => request<void>("POST", "/auth/logout"),
  me: () => request<{ user: User }>("GET", "/auth/me"),
  setPreferredUnit: (preferredUnit: Unit) =>
    request<{ user: User }>("PATCH", "/auth/me", { preferredUnit }),

  listExercises: () => request<{ exercises: Exercise[] }>("GET", "/exercises"),
  getExercise: (id: number) => request<{ exercise: Exercise }>("GET", `/exercises/${id}`),
  createExercise: (input: NewExercise) =>
    request<{ exercise: Exercise }>("POST", "/exercises", input),
  deleteExercise: (id: number) => request<void>("DELETE", `/exercises/${id}`),

  listEntries: (exerciseId: number) =>
    request<{ entries: Entry[] }>("GET", `/exercises/${exerciseId}/entries`),
  createEntry: (exerciseId: number, input: EntryInput) =>
    request<{ entry: Entry }>("POST", `/exercises/${exerciseId}/entries`, input),
  updateEntry: (entryId: number, input: EntryInput) =>
    request<{ entry: Entry }>("PUT", `/entries/${entryId}`, input),
  deleteEntry: (entryId: number) => request<void>("DELETE", `/entries/${entryId}`),
  recentEntries: (limit = 8) => request<{ entries: Entry[] }>("GET", `/entries/recent?limit=${limit}`),
};
