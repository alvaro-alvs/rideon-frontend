import { useEffect, useSyncExternalStore } from "react";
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
const FRESH_SESSION_TTL_MS = 15_000;

const SERVER_SNAPSHOT: State = { status: "loading" };

let storeState: State = { status: "loading" };
let lastValidatedAt = 0;
let inFlight = false;
let listenersSetup = false;
let subscriberCount = 0;
let cleanupGlobalListeners: (() => void) | null = null;
const subscribers = new Set<() => void>();

function emit(next: State) {
  storeState = next;
  subscribers.forEach((listener) => listener());
}

/**
 * Checks synchronously whether the client session cookie is active.
 */
export function isClientSessionActive(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie.split(";").some((c) => c.trim().startsWith("rideon_session_active=1"));
}

/**
 * Pre-populates the shared session store right after login so /dashboard
 * renders immediately on navigation without waiting for an extra /api/auth/me
 * round-trip.
 */
export function seedCurrentUser(user: {
  id?: string | null;
  email?: string | null;
  role?: string | null;
  status?: string | null;
}) {
  lastValidatedAt = Date.now();
  emit({
    status: "authenticated",
    user: {
      id: user.id ?? null,
      email: user.email ?? null,
      role: getUserRole(user),
      status: user.status ?? null,
    },
  });
}

/**
 * Clears the shared session store immediately on logout or session expiry.
 */
export function clearCurrentUser() {
  lastValidatedAt = 0;
  emit({ status: "unauthenticated" });
}

function fetchCurrentUser(opts?: { force?: boolean }) {
  if (typeof window === "undefined") return;

  if (!isClientSessionActive()) {
    lastValidatedAt = 0;
    if (storeState.status !== "unauthenticated") {
      emit({ status: "unauthenticated" });
    }
    return;
  }

  if (
    !opts?.force &&
    storeState.status === "authenticated" &&
    Date.now() - lastValidatedAt < FRESH_SESSION_TTL_MS
  ) {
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
      if (!res.ok) {
        // Only 401/403 mean the session is really gone. Transient failures
        // (502, timeouts) must not kick an already authenticated user out.
        if (res.status === 401 || res.status === 403) {
          lastValidatedAt = 0;
          emit({ status: "unauthenticated" });
        } else if (storeState.status !== "authenticated") {
          emit({ status: "unauthenticated" });
        }
        return;
      }

      const data = (await res.json()) as {
        id: string | null;
        email: string | null;
        role: string;
        status: string | null;
      };

      lastValidatedAt = Date.now();
      emit({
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
      if (storeState.status !== "authenticated") {
        emit({ status: "unauthenticated" });
      }
    })
    .finally(() => {
      clearTimeout(timeout);
      inFlight = false;
    });
}

function ensureGlobalListeners() {
  if (listenersSetup || typeof window === "undefined") return;
  listenersSetup = true;

  const handleVisibilityOrFocus = () => {
    if (typeof document !== "undefined" && document.visibilityState === "visible") {
      fetchCurrentUser();
    }
  };

  const handleStorage = (event: StorageEvent) => {
    if (event.key === AUTH_SYNC_KEY) {
      fetchCurrentUser({ force: true });
    }
  };

  const handleSessionCheck = () => {
    fetchCurrentUser({ force: true });
  };

  window.addEventListener("focus", handleVisibilityOrFocus);
  document.addEventListener("visibilitychange", handleVisibilityOrFocus);
  window.addEventListener("storage", handleStorage);
  window.addEventListener(SESSION_CHECK_EVENT, handleSessionCheck);

  const interval = setInterval(() => {
    if (typeof document !== "undefined" && document.visibilityState === "visible") {
      fetchCurrentUser({ force: true });
    }
  }, HEARTBEAT_INTERVAL_MS);

  cleanupGlobalListeners = () => {
    window.removeEventListener("focus", handleVisibilityOrFocus);
    document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(SESSION_CHECK_EVENT, handleSessionCheck);
    clearInterval(interval);
    listenersSetup = false;
    cleanupGlobalListeners = null;
  };
}

function subscribe(listener: () => void) {
  subscribers.add(listener);
  subscriberCount += 1;
  ensureGlobalListeners();
  return () => {
    subscribers.delete(listener);
    subscriberCount = Math.max(0, subscriberCount - 1);
    if (subscriberCount === 0) {
      cleanupGlobalListeners?.();
    }
  };
}

function getSnapshot(): State {
  return storeState;
}

function getServerSnapshot(): State {
  return SERVER_SNAPSHOT;
}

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
 * Broadcasts an auth state change across browser tabs.
 */
export function notifyAuthChange(action: "login" | "logout" | "refresh") {
  if (typeof window === "undefined") return;
  try {
    if (action === "logout") {
      clearCurrentUser();
    }
    if (action === "login" || action === "logout") {
      sessionStorage.removeItem("rideon_active_shares_popup_dismissed");
    }
    localStorage.setItem(AUTH_SYNC_KEY, `${action}:${Date.now()}`);
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Shared hook that fetches the current user's profile from GET /api/auth/me.
 * Deduplicates concurrent requests across all mounted components, keeps the
 * authenticated state warm across client-side navigations, and handles
 * multi-tab synchronization, tab visibility changes, and heartbeat refresh.
 */
export function useCurrentUser(): State {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  useEffect(() => {
    fetchCurrentUser();
  }, []);

  return state;
}
