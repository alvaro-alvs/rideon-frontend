import { useEffect, useState } from "react";
import { getUserRole, type UserRole } from "@/lib/auth";

export type CurrentUser = {
  id: string | null;
  email: string | null;
  role: UserRole;
  status: string | null;
};

type State =
  | { status: "loading" }
  | { status: "authenticated"; user: CurrentUser }
  | { status: "unauthenticated" };

const AUTH_SYNC_KEY = "rideon_auth_sync";
const HEARTBEAT_INTERVAL_MS = 1000 * 60 * 4; // 4 minutes
const ME_TIMEOUT_MS = 25_000;
const SESSION_CHECK_EVENT = "rideon:session-check";

/**
 * Asks every mounted useCurrentUser() to re-validate the session right away.
 */
export function requestSessionCheck() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(SESSION_CHECK_EVENT));
}

/**
 * Wraps window.fetch so that any same-origin /api/* call answered with 401
 * triggers an immediate session re-check. Without this, pages that swallow
 * 401s kept rendering an empty, unresponsive dashboard until the next
 * heartbeat (up to 4 minutes) — or forever when the tab stays in background.
 */
export function installSessionExpiryGuard(): () => void {
  if (typeof window === "undefined") return () => {};
  const originalFetch = window.fetch;
  const guarded: typeof fetch = async (input, init) => {
    const res = await originalFetch(input, init);
    if (res.status === 401) {
      try {
        const raw =
          typeof input === "string"
            ? input
            : input instanceof URL
              ? input.href
              : input.url;
        const url = new URL(raw, window.location.origin);
        if (
          url.origin === window.location.origin &&
          url.pathname.startsWith("/api/") &&
          !url.pathname.startsWith("/api/auth/") &&
          !url.pathname.startsWith("/api/public/")
        ) {
          requestSessionCheck();
        }
      } catch {
        // Ignore URL parsing issues
      }
    }
    return res;
  };
  window.fetch = guarded;
  return () => {
    if (window.fetch === guarded) window.fetch = originalFetch;
  };
}

/**
 * Checks synchronously whether the client session cookie is active.
 */
export function isClientSessionActive(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie.split(";").some((c) => c.trim().startsWith("rideon_session_active=1"));
}

/**
 * Broadcasts an auth state change across browser tabs.
 */
export function notifyAuthChange(action: "login" | "logout" | "refresh") {
  if (typeof window === "undefined") return;
  try {
    if (action === "login" || action === "logout") {
      sessionStorage.removeItem("rideon_active_shares_popup_dismissed");
    }
    localStorage.setItem(AUTH_SYNC_KEY, `${action}:${Date.now()}`);
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Fetches the current user's profile from GET /api/auth/me.
 * Monitors cookie presence, handles multi-tab synchronization,
 * tab visibility changes, and proactive heartbeat session retention.
 */
export function useCurrentUser(): State {
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let isMounted = true;
    let inFlight = false;

    const runFetch = () => {
      if (!isClientSessionActive()) {
        if (isMounted) {
          setState({ status: "unauthenticated" });
        }
        return;
      }
      if (inFlight) return;
      inFlight = true;

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), ME_TIMEOUT_MS);

      fetch("/api/auth/me", {
        credentials: "same-origin",
        cache: "no-store",
        signal: controller.signal,
      })
        .then(async (res) => {
          if (!isMounted) return;
          if (!res.ok) {
            // Only 401/403 mean the session is really gone. Transient failures
            // (502, timeouts) must not kick an already authenticated user out.
            if (res.status === 401 || res.status === 403) {
              setState({ status: "unauthenticated" });
            } else {
              setState((prev) =>
                prev.status === "authenticated" ? prev : { status: "unauthenticated" },
              );
            }
            return;
          }

          const data = (await res.json()) as {
            id: string | null;
            email: string | null;
            role: string;
            status: string | null;
          };

          if (!isMounted) return;
          setState({
            status: "authenticated",
            user: {
              id: data.id ?? null,
              email: data.email ?? null,
              role: getUserRole(data),
              status: data.status ?? null,
            },
          });
        })
        .catch(() => {
          if (isMounted) {
            setState((prev) =>
              prev.status === "authenticated" ? prev : { status: "unauthenticated" },
            );
          }
        })
        .finally(() => {
          clearTimeout(timeout);
          inFlight = false;
        });
    };

    runFetch();

    // 1. Re-check on tab visibility change or focus
    const handleVisibilityOrFocus = () => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        runFetch();
      }
    };

    window.addEventListener("focus", handleVisibilityOrFocus);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);

    // 2. Synchronize across tabs via storage event
    const handleStorage = (event: StorageEvent) => {
      if (event.key === AUTH_SYNC_KEY) {
        runFetch();
      }
    };
    window.addEventListener("storage", handleStorage);

    // 2b. Explicit re-check requests (e.g. an API call returned 401)
    window.addEventListener(SESSION_CHECK_EVENT, runFetch);

    // 3. Heartbeat: periodically ping /api/auth/me to keep access token fresh
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        runFetch();
      }
    }, HEARTBEAT_INTERVAL_MS);

    return () => {
      isMounted = false;
      window.removeEventListener("focus", handleVisibilityOrFocus);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(SESSION_CHECK_EVENT, runFetch);
      clearInterval(interval);
    };
  }, []);

  return state;
}


