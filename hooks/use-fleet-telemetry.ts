"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { resolveWsUrl } from "@/lib/ws-url";
import { isValidCoordinate } from "@/lib/geo";
import type { CommunicationFailure } from "@/lib/types/communication";

export interface FleetVehicleTelemetry {
  motorcycle_id: string;
  online?: boolean;
  timestamp?: string;
  last_seen_at?: string;
  position?: {
    latitude: number;
    longitude: number;
    altitude?: number;
    accuracy?: number;
  };
  motion?: {
    speed?: number;
    heading?: number;
    acceleration?: number;
  };
  device?: {
    battery?: number;
    signal?: number;
    ignition?: boolean;
  };
  communication_failure?: CommunicationFailure | null;
}

export type FleetWsStatus = "idle" | "connecting" | "connected" | "error";

export interface UseFleetTelemetryOptions {
  enabled?: boolean;
  pollIntervalMs?: number;
  /** Enables WebSocket streaming of all accessible fleet vehicles with 400ms batched React state flushes. */
  realtime?: boolean;
  /** Optional imperative callback fired on the next animation frame when live WS updates arrive. */
  onRealtimeBatch?: (updates: FleetVehicleTelemetry[]) => void;
}

export interface UseFleetTelemetryResult {
  telemetryById: Record<string, FleetVehicleTelemetry>;
  isLoading: boolean;
  wsStatus: FleetWsStatus;
  refresh: () => Promise<void>;
}

const WS_STATE_FLUSH_MS = 400;
const MAX_WS_RETRIES = 6;

const IGNORED_EVENT_TYPES = new Set([
  "geofence_event",
  "payment_received",
  "occurrence_created",
  "occurrence_updated",
  "occurrence_escalated",
  "occurrence_resolved",
]);

function toFiniteNumber(val: unknown): number | undefined {
  const n = Number(val);
  return Number.isFinite(n) ? n : undefined;
}

function mapRawTelemetryItem(raw: Record<string, unknown>): FleetVehicleTelemetry | null {
  const eventType = typeof raw.event_type === "string" ? raw.event_type : undefined;
  if (eventType && IGNORED_EVENT_TYPES.has(eventType)) {
    return null;
  }

  const motoIdRaw = raw.MotorcycleID ?? raw.motorcycle_id ?? raw.motorcycleId;
  if (typeof motoIdRaw !== "string" || !motoIdRaw.trim()) {
    return null;
  }

  const pos = (raw.Position ?? raw.position) as Record<string, unknown> | undefined;
  if (!pos) {
    return null;
  }

  const lat = toFiniteNumber(pos.Latitude ?? pos.latitude);
  const lng = toFiniteNumber(pos.Longitude ?? pos.longitude);
  if (lat === undefined || lng === undefined || !isValidCoordinate(lat, lng)) {
    return null;
  }

  const motion = (raw.Motion ?? raw.motion) as Record<string, unknown> | undefined;
  const device = (raw.Device ?? raw.device) as Record<string, unknown> | undefined;
  const timestamp = (raw.Timestamp ?? raw.timestamp) as string | undefined;
  const lastSeenAt = (raw.LastSeenAt ?? raw.last_seen_at ?? timestamp) as string | undefined;
  const onlineRaw = raw.Online ?? raw.online;
  const ignitionRaw = device ? (device.Ignition ?? device.ignition) : undefined;

  return {
    motorcycle_id: motoIdRaw.trim(),
    online: typeof onlineRaw === "boolean" ? onlineRaw : true,
    timestamp,
    last_seen_at: lastSeenAt,
    position: {
      latitude: lat,
      longitude: lng,
      altitude: toFiniteNumber(pos.Altitude ?? pos.altitude),
      accuracy: toFiniteNumber(pos.Accuracy ?? pos.accuracy),
    },
    motion: motion
      ? {
          speed: toFiniteNumber(motion.Speed ?? motion.speed),
          heading: toFiniteNumber(motion.Heading ?? motion.heading),
          acceleration: toFiniteNumber(motion.Acceleration ?? motion.acceleration),
        }
      : undefined,
    device: device
      ? {
          battery: toFiniteNumber(device.Battery ?? device.battery),
          signal: toFiniteNumber(device.Signal ?? device.signal),
          ignition: typeof ignitionRaw === "boolean" ? ignitionRaw : undefined,
        }
      : undefined,
    communication_failure:
      raw.communication_failure !== undefined
        ? (raw.communication_failure as CommunicationFailure | null)
        : undefined,
  };
}

async function requestFleetTelemetry(
  signal: AbortSignal,
): Promise<Record<string, FleetVehicleTelemetry> | null> {
  const res = await fetch("/api/motorcycles/locations", {
    cache: "no-store",
    signal,
  });

  if (!res.ok || signal.aborted) {
    return null;
  }

  const raw = (await res.json().catch(() => null)) as {
    by_id?: Record<string, FleetVehicleTelemetry>;
    data?: FleetVehicleTelemetry[];
  } | null;

  if (!raw || signal.aborted) return null;

  if (raw.by_id && typeof raw.by_id === "object") {
    return raw.by_id;
  }

  if (Array.isArray(raw.data)) {
    const mapped: Record<string, FleetVehicleTelemetry> = {};
    for (const item of raw.data) {
      if (item?.motorcycle_id) {
        mapped[item.motorcycle_id] = item;
      }
    }
    return mapped;
  }

  return null;
}

/**
 * Busca em lote (MGET) o snapshot de telemetria ao vivo de toda a frota acessível
 * via GET /api/motorcycles/locations e, opcionalmente, assina o stream WebSocket
 * com batching throttled (400ms) para renderização performática de múltiplos veículos.
 */
export function useFleetTelemetry(
  options?: UseFleetTelemetryOptions,
): UseFleetTelemetryResult {
  const enabled = options?.enabled ?? true;
  const pollIntervalMs = options?.pollIntervalMs ?? 15_000;
  const realtime = options?.realtime ?? false;
  const onRealtimeBatch = options?.onRealtimeBatch;

  const [telemetryById, setTelemetryById] = useState<
    Record<string, FleetVehicleTelemetry>
  >({});
  const [isLoading, setIsLoading] = useState(false);
  const [wsStatus, setWsStatus] = useState<FleetWsStatus>("idle");

  const controllerRef = useRef<AbortController | null>(null);
  const wsStatusRef = useRef<FleetWsStatus>("idle");
  const onRealtimeBatchRef = useRef(onRealtimeBatch);
  const pendingStateRef = useRef<Map<string, FleetVehicleTelemetry>>(new Map());
  const pendingRafRef = useRef<Map<string, FleetVehicleTelemetry>>(new Map());
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rafIdRef = useRef<number>(0);

  useEffect(() => {
    onRealtimeBatchRef.current = onRealtimeBatch;
  }, [onRealtimeBatch]);

  useEffect(() => {
    wsStatusRef.current = wsStatus;
  }, [wsStatus]);

  // Adaptive HTTP MGET polling (slows down to >=30s when WS is connected)
  const effectivePollMs =
    realtime && wsStatus === "connected"
      ? Math.max(pollIntervalMs, 30_000)
      : pollIntervalMs;

  useEffect(() => {
    if (!enabled) return;

    let active = true;

    async function load(isBackgroundPoll: boolean) {
      if (
        isBackgroundPoll &&
        typeof document !== "undefined" &&
        document.visibilityState !== "visible"
      ) {
        return;
      }

      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;

      try {
        const nextMap = await requestFleetTelemetry(controller.signal);
        if (active && nextMap && !controller.signal.aborted) {
          setTelemetryById((prev) => ({
            ...prev,
            ...nextMap,
          }));
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }

    void load(false);

    let intervalId: ReturnType<typeof setInterval> | null = null;
    if (effectivePollMs > 0) {
      intervalId = setInterval(() => {
        void load(true);
      }, effectivePollMs);
    }

    return () => {
      active = false;
      controllerRef.current?.abort();
      if (intervalId) clearInterval(intervalId);
    };
  }, [enabled, effectivePollMs]);

  // Optional real-time WebSocket subscription with throttled state flushes
  useEffect(() => {
    if (!enabled || !realtime) {
      return;
    }

    let isMounted = true;
    let intentionalClose = false;
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let retryCount = 0;

    const flushStateBatch = () => {
      flushTimerRef.current = null;
      if (!isMounted || pendingStateRef.current.size === 0) return;

      const updates = Array.from(pendingStateRef.current.values());
      pendingStateRef.current.clear();

      setTelemetryById((prev) => {
        const next = { ...prev };
        for (const item of updates) {
          const existing = prev[item.motorcycle_id];
          next[item.motorcycle_id] = {
            ...existing,
            ...item,
            position: item.position ?? existing?.position,
            motion: item.motion ?? existing?.motion,
            device: item.device
              ? {
                  ...existing?.device,
                  ...item.device,
                  ignition:
                    item.device.ignition !== undefined
                      ? item.device.ignition
                      : existing?.device?.ignition,
                }
              : existing?.device,
            communication_failure:
              item.communication_failure !== undefined
                ? item.communication_failure
                : existing?.communication_failure,
          };
        }
        return next;
      });
    };

    const flushRafBatch = () => {
      rafIdRef.current = 0;
      if (!isMounted || pendingRafRef.current.size === 0) return;
      const updates = Array.from(pendingRafRef.current.values());
      pendingRafRef.current.clear();
      onRealtimeBatchRef.current?.(updates);
    };

    const enqueueUpdates = (items: FleetVehicleTelemetry[]) => {
      if (items.length === 0) return;

      for (const item of items) {
        pendingStateRef.current.set(item.motorcycle_id, item);
        if (onRealtimeBatchRef.current) {
          pendingRafRef.current.set(item.motorcycle_id, item);
        }
      }

      if (flushTimerRef.current === null) {
        flushTimerRef.current = setTimeout(flushStateBatch, WS_STATE_FLUSH_MS);
      }

      if (onRealtimeBatchRef.current && rafIdRef.current === 0 && typeof window !== "undefined") {
        rafIdRef.current = window.requestAnimationFrame(flushRafBatch);
      }
    };

    async function connect() {
      if (!isMounted || intentionalClose) return;
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }

      setWsStatus("connecting");

      try {
        const res = await fetch("/api/auth/token", { cache: "no-store" });
        if (!isMounted || intentionalClose) return;
        if (!res.ok) {
          setWsStatus("error");
          return;
        }
        const data = (await res.json()) as { token?: string };
        if (!isMounted || intentionalClose || !data.token) {
          setWsStatus("error");
          return;
        }

        const socket = new WebSocket(resolveWsUrl(data.token));
        ws = socket;

        socket.onopen = () => {
          if (!isMounted || intentionalClose) return;
          retryCount = 0;
          setWsStatus("connected");
        };

        socket.onmessage = (event) => {
          if (!isMounted) return;
          try {
            const payload = JSON.parse(event.data) as Record<string, unknown>;
            if (payload.event_type === "initial_snapshot" && Array.isArray(payload.items)) {
              const mappedItems: FleetVehicleTelemetry[] = [];
              for (const rawItem of payload.items) {
                if (rawItem && typeof rawItem === "object") {
                  const mapped = mapRawTelemetryItem(rawItem as Record<string, unknown>);
                  if (mapped) mappedItems.push(mapped);
                }
              }
              enqueueUpdates(mappedItems);
              return;
            }

            const mapped = mapRawTelemetryItem(payload);
            if (mapped) {
              enqueueUpdates([mapped]);
            }
          } catch {
            // ignore malformed payloads
          }
        };

        socket.onerror = () => {
          if (!isMounted || intentionalClose) return;
          setWsStatus("error");
        };

        socket.onclose = () => {
          if (!isMounted || intentionalClose) return;
          setWsStatus("error");
          if (retryCount < MAX_WS_RETRIES) {
            const delay = Math.min(1500 * Math.pow(1.8, retryCount), 15_000);
            retryCount += 1;
            reconnectTimer = setTimeout(() => {
              void connect();
            }, delay);
          }
        };
      } catch {
        if (!isMounted || intentionalClose) return;
        setWsStatus("error");
      }
    }

    void connect();

    const pendingState = pendingStateRef.current;
    const pendingRaf = pendingRafRef.current;

    return () => {
      isMounted = false;
      intentionalClose = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (flushTimerRef.current !== null) {
        clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
      if (rafIdRef.current !== 0 && typeof window !== "undefined") {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = 0;
      }
      pendingState.clear();
      pendingRaf.clear();
      if (ws) {
        ws.onopen = null;
        ws.onmessage = null;
        ws.onerror = null;
        ws.onclose = null;
        ws.close();
        ws = null;
      }
    };
  }, [enabled, realtime]);

  const refresh = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setIsLoading(true);
    try {
      const nextMap = await requestFleetTelemetry(controller.signal);
      if (nextMap && !controller.signal.aborted) {
        setTelemetryById((prev) => ({
          ...prev,
          ...nextMap,
        }));
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  return {
    telemetryById,
    isLoading,
    wsStatus: enabled && realtime ? wsStatus : "idle",
    refresh,
  };
}
