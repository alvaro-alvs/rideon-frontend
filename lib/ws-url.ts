/**
 * Resolves the authenticated WebSocket endpoint URL for live telemetry streams,
 * supporting NEXT_PUBLIC_WS_URL, automatic HTTPS -> WSS upgrade, and LAN hostname rewriting.
 */
export function resolveWsUrl(token: string): string {
  const envWs = process.env.NEXT_PUBLIC_WS_URL;
  if (typeof window !== "undefined") {
    const isHttps = window.location.protocol === "https:";
    const protocol = isHttps ? "wss:" : "ws:";

    if (envWs) {
      try {
        const parsed = new URL(envWs, window.location.origin);
        if (
          window.location.hostname !== "localhost" &&
          window.location.hostname !== "127.0.0.1" &&
          (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
        ) {
          parsed.hostname = window.location.hostname;
        }
        if (isHttps && parsed.protocol === "ws:") {
          parsed.protocol = "wss:";
        }
        parsed.searchParams.set("token", token);
        return parsed.toString();
      } catch {
        // fallback below
      }
    }

    const host = window.location.hostname || "localhost";
    return `${protocol}//${host}:8080/ws?token=${encodeURIComponent(token)}`;
  }

  return `${envWs || "ws://localhost:8080/ws"}?token=${encodeURIComponent(token)}`;
}
