// The signed-in candidate, kept in this browser only. Candidates are not
// recruiters: this token is never used for /api/*, only for /public/apply.

const STORAGE_KEY = "hireflow_candidate";
// Fired in this tab whenever the session is saved or cleared, so every part of
// the page (the header and the apply form) shows the same signed-in candidate.
const CHANGE_EVENT = "hireflow-candidate-session";

export interface CandidateSession {
  token: string;
  name: string;
  email: string;
}

export function readCandidateSession(): CandidateSession | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CandidateSession>;
    if (typeof parsed.token === "string" && typeof parsed.name === "string" && typeof parsed.email === "string") {
      return { token: parsed.token, name: parsed.name, email: parsed.email };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveCandidateSession(session: CandidateSession): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Storage can be blocked (private window). The page then asks to sign in again.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function clearCandidateSession(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // nothing to clear
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

// Calls back when the session changes in this tab or in another tab.
export function subscribeCandidateSession(onChange: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === STORAGE_KEY) onChange();
  };
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

// Where to go after signing in. Only the careers page and the apply page of a
// job are allowed, so a crafted ?next= link cannot send someone to another site
// or to another page of this one (a path like /apply/../jobs is refused too).
const JOB_ID_PATH = /^\/apply\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function safeNextPath(next: string | null | undefined, fallback = "/careers"): string {
  if (typeof next !== "string") return fallback;
  if (next === "/careers" || JOB_ID_PATH.test(next)) return next;
  return fallback;
}
