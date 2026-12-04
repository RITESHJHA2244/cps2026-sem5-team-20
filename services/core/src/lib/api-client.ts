/**
 * Authenticated API client for HireFlow.
 * Automatically attaches Authorization: Bearer <token> for all calls.
 * If the API responds with 401 Unauthorized, it dispatches an unauthorized event
 * to clear the session and redirect the user to /login.
 */
export async function apiFetch<T = unknown>(
  input: string | URL | Request,
  init?: RequestInit,
): Promise<{ data: T | null; response: Response }> {
  let token: string | null = null;
  if (typeof window !== "undefined") {
    try {
      token = localStorage.getItem("hireflow_token");
    } catch {
      // ignore
    }
  }

  const headers = new Headers(init?.headers);
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (!headers.has("Content-Type") && init?.body && typeof init.body === "string") {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(input, {
    ...init,
    headers,
  });

  if (response.status === 401 && typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("hireflow:unauthorized"));
  }

  let data: T | null = null;
  const contentType = response.headers.get("content-type");
  if (contentType?.includes("application/json")) {
    try {
      data = (await response.json()) as T;
    } catch {
      data = null;
    }
  }

  return { data, response };
}
