"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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

export interface UseFleetTelemetryOptions {
  enabled?: boolean;
  pollIntervalMs?: number;
}

export interface UseFleetTelemetryResult {
  telemetryById: Record<string, FleetVehicleTelemetry>;
  isLoading: boolean;
  refresh: () => Promise<void>;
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
 * via GET /api/motorcycles/locations para ordenação por pontuação e status de ignição.
 */
export function useFleetTelemetry(
  options?: UseFleetTelemetryOptions,
): UseFleetTelemetryResult {
  const enabled = options?.enabled ?? true;
  const pollIntervalMs = options?.pollIntervalMs ?? 15_000;

  const [telemetryById, setTelemetryById] = useState<
    Record<string, FleetVehicleTelemetry>
  >({});
  const [isLoading, setIsLoading] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);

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
          setTelemetryById(nextMap);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }

    void load(false);

    let intervalId: ReturnType<typeof setInterval> | null = null;
    if (pollIntervalMs > 0) {
      intervalId = setInterval(() => {
        void load(true);
      }, pollIntervalMs);
    }

    return () => {
      active = false;
      controllerRef.current?.abort();
      if (intervalId) clearInterval(intervalId);
    };
  }, [enabled, pollIntervalMs]);

  const refresh = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setIsLoading(true);
    try {
      const nextMap = await requestFleetTelemetry(controller.signal);
      if (nextMap && !controller.signal.aborted) {
        setTelemetryById(nextMap);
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
    refresh,
  };
}
