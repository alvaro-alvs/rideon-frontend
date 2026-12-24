"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CommunicationFailure } from "@/lib/types/communication";

export type Motorcycle = {
  id?: string;
  tenant_id?: string;
  rider_id?: string;
  rider_name?: string;
  brand?: string;
  model?: string;
  nickname?: string;
  year?: number;
  color?: string;
  license_plate?: string;
  status?: string;
  device?: {
    id?: string;
    serial_number?: string;
    protocol?: string;
    firmware_version?: string;
    status?: string;
    last_communication?: string;
    last_seen_at?: string | null;
  } | null;
  has_position?: boolean;
  last_position?: {
    latitude: number;
    longitude: number;
    speed?: number;
    timestamp: string;
  } | null;
  communication_failure?: CommunicationFailure | null;
};

export type UseMotorcycleOptions = {
  /** Quando true, consome /api/vehicles/stream e revela os veículos um a um com delay. */
  stream?: boolean;
  /** Delay base (ms) entre a exibição de cada veículo vindo do stream. */
  itemDelayMs?: number;
};

export type UseMotorcycleResult = {
  motorcycle: Motorcycle | null;
  motorcycles: Motorcycle[];
  selectedVehicleId: string | null;
  setSelectedVehicleId: (id: string) => void;
  isLoading: boolean;
  isStreaming: boolean;
  streamLoaded: number;
  streamTotal: number | null;
  error: string | null;
  refresh: () => Promise<void>;
};

interface VehicleStreamFrame {
  type: "meta" | "item" | "done" | "error";
  vehicle?: Motorcycle;
  loaded?: number;
  total?: number;
  message?: string;
}

function waitStreamDelay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (ms <= 0 || signal?.aborted) {
      resolve();
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true },
    );
  });
}

export function useMotorcycle(options?: UseMotorcycleOptions): UseMotorcycleResult {
  const enableStream = options?.stream ?? false;
  const itemDelayMs = options?.itemDelayMs ?? 80;

  const [motorcycles, setMotorcycles] = useState<Motorcycle[]>([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamLoaded, setStreamLoaded] = useState(0);
  const [streamTotal, setStreamTotal] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const fetchBatch = useCallback(async (signal: AbortSignal) => {
    const response = await fetch("/api/vehicles", { cache: "no-store", signal });
    if (!response.ok) {
      if (response.status === 401) {
        if (typeof window !== "undefined") {
          window.location.replace("/login?expired=1&from=" + encodeURIComponent("/dashboard"));
        }
        return;
      }
      throw new Error("Falha ao carregar veículos.");
    }

    const data = (await response.json()) as {
      motorcycles?: Motorcycle[];
    };

    if (signal.aborted) return;

    const list = Array.isArray(data.motorcycles) ? data.motorcycles : [];
    setMotorcycles(list);
    setStreamLoaded(list.length);
    setStreamTotal(list.length);

    if (list.length > 0) {
      setSelectedVehicleId((prev) => {
        if (prev && list.some((m) => m.id === prev)) {
          return prev;
        }
        return list[0].id ?? null;
      });
    } else {
      setSelectedVehicleId(null);
    }
  }, []);

  const fetchStream = useCallback(
    async (signal: AbortSignal) => {
      const response = await fetch("/api/vehicles/stream", {
        method: "GET",
        headers: { Accept: "application/x-ndjson" },
        cache: "no-store",
        signal,
      });

      if (!response.ok) {
        if (response.status === 401) {
          if (typeof window !== "undefined") {
            window.location.replace("/login?expired=1&from=" + encodeURIComponent("/dashboard"));
          }
          return;
        }
        throw new Error("Falha ao carregar veículos via stream.");
      }

      if (!response.body) {
        await fetchBatch(signal);
        return;
      }

      setIsStreaming(true);
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let totalHint: number | null = null;
      let loadedCount = 0;
      const accumulated: Motorcycle[] = [];

      const getStepDelay = () => {
        if (totalHint && totalHint > 20) {
          return Math.max(24, Math.min(itemDelayMs, Math.floor(1600 / totalHint)));
        }
        return itemDelayMs;
      };

      const processLine = async (line: string) => {
        const trimmed = line.trim();
        if (!trimmed || signal.aborted) return;
        const frame = JSON.parse(trimmed) as VehicleStreamFrame;

        if (frame.type === "meta") {
          if (typeof frame.total === "number") {
            totalHint = frame.total;
            setStreamTotal(frame.total);
          }
          return;
        }

        if (frame.type === "error") {
          throw new Error(frame.message || "Falha ao carregar veículos.");
        }

        if (frame.type === "item" && frame.vehicle) {
          accumulated.push(frame.vehicle);
          loadedCount += 1;
          const snapshot = accumulated.slice();
          setMotorcycles(snapshot);
          setStreamLoaded(loadedCount);

          if (loadedCount === 1) {
            // Libera o primeiro veículo imediatamente para o mapa animar até ele
            setIsLoading(false);
            setSelectedVehicleId((prev) => prev ?? frame.vehicle?.id ?? null);
          }

          if (typeof frame.total === "number") {
            totalHint = frame.total;
            setStreamTotal(frame.total);
          }

          const delay = loadedCount === 1 ? Math.min(itemDelayMs, 60) : getStepDelay();
          const hasMore = totalHint === null || loadedCount < totalHint;
          if (hasMore && delay > 0) {
            await waitStreamDelay(delay, signal);
          }
          return;
        }

        if (frame.type === "done") {
          const finalTotal = typeof frame.total === "number" ? frame.total : accumulated.length;
          setStreamTotal(finalTotal);
          setStreamLoaded(accumulated.length);
          if (accumulated.length > 0) {
            setSelectedVehicleId((prev) => {
              if (prev && accumulated.some((m) => m.id === prev)) {
                return prev;
              }
              return accumulated[0].id ?? null;
            });
          } else {
            setSelectedVehicleId(null);
          }
        }
      };

      try {
        while (true) {
          if (signal.aborted) {
            await reader.cancel().catch(() => {});
            return;
          }

          const { value, done } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          let newlineIdx = buffer.indexOf("\n");
          while (newlineIdx !== -1) {
            const line = buffer.slice(0, newlineIdx);
            buffer = buffer.slice(newlineIdx + 1);
            await processLine(line);
            if (signal.aborted) {
              await reader.cancel().catch(() => {});
              return;
            }
            newlineIdx = buffer.indexOf("\n");
          }
        }

        buffer += decoder.decode();
        if (buffer.trim() && !signal.aborted) {
          await processLine(buffer);
        }
      } finally {
        if (!signal.aborted) {
          setIsStreaming(false);
        }
      }
    },
    [fetchBatch, itemDelayMs],
  );

  const runFetch = useCallback(
    async (signal: AbortSignal, resetLoadingState: boolean) => {
      try {
        if (resetLoadingState) {
          setIsLoading(true);
          setError(null);
          setStreamLoaded(0);
          setStreamTotal(null);
        }

        if (enableStream) {
          await fetchStream(signal);
        } else {
          await fetchBatch(signal);
        }
      } catch (err) {
        if (signal.aborted || (err instanceof DOMException && err.name === "AbortError")) {
          return;
        }
        setError(err instanceof Error ? err.message : "Erro desconhecido");
        setMotorcycles([]);
        setSelectedVehicleId(null);
        setIsStreaming(false);
      } finally {
        if (!signal.aborted) {
          setIsLoading(false);
          setIsStreaming(false);
        }
      }
    },
    [enableStream, fetchBatch, fetchStream],
  );

  const fetchMotorcycles = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    await runFetch(controller.signal, true);
  }, [runFetch]);

  useEffect(() => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    let active = true;
    async function load() {
      try {
        if (enableStream) {
          await fetchStream(controller.signal);
        } else {
          await fetchBatch(controller.signal);
        }
      } catch (err) {
        if (
          !active ||
          controller.signal.aborted ||
          (err instanceof DOMException && err.name === "AbortError")
        ) {
          return;
        }
        setError(err instanceof Error ? err.message : "Erro desconhecido");
        setMotorcycles([]);
        setSelectedVehicleId(null);
        setIsStreaming(false);
      } finally {
        if (active && !controller.signal.aborted) {
          setIsLoading(false);
          setIsStreaming(false);
        }
      }
    }

    void load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [enableStream, fetchBatch, fetchStream]);

  const activeMotorcycle =
    motorcycles.find((m) => m.id === selectedVehicleId) ||
    (motorcycles.length > 0 ? motorcycles[0] : null);

  return {
    motorcycle: activeMotorcycle,
    motorcycles,
    selectedVehicleId,
    setSelectedVehicleId,
    isLoading,
    isStreaming,
    streamLoaded,
    streamTotal,
    error,
    refresh: fetchMotorcycles,
  };
}
