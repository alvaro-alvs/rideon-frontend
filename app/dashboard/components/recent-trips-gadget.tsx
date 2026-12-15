"use client";

import { memo, useEffect, useState } from "react";
import { ChevronDown, ChevronUp, Route } from "lucide-react";

import {
  formatCompactDistance,
  formatRelativeTripTime,
  type TripItem,
} from "@/lib/trip-format";

export interface RecentTripsGadgetProps {
  motorcycleId?: string;
  activeTripId: string | null;
  isStreaming: boolean;
  onSelectTrip: (trip: TripItem) => void;
}

function RecentTripsGadgetInner({
  motorcycleId,
  activeTripId,
  isStreaming,
  onSelectTrip,
}: RecentTripsGadgetProps) {
  const [trips, setTrips] = useState<TripItem[]>([]);
  const [loading, setLoading] = useState(() => Boolean(motorcycleId));
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    if (!motorcycleId) {
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    let idleHandle: number | null = null;
    let timeoutHandle: ReturnType<typeof setTimeout> | null = null;

    const loadRecentTrips = async () => {
      try {
        const qs = new URLSearchParams({
          motorcycle_id: motorcycleId,
          limit: "3",
          offset: "0",
        });
        const res = await fetch(`/api/trips?${qs.toString()}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as { data?: TripItem[] };
        if (cancelled) return;
        const list = Array.isArray(json.data) ? json.data.slice(0, 3) : [];
        setTrips(list);
      } catch {
        // Silent fail — gadget is non-blocking enhancement on live map
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    // Defer fetch slightly so live map & WebSocket telemetry take priority
    if (typeof window !== "undefined" && "requestIdleCallback" in window) {
      idleHandle = window.requestIdleCallback(
        () => {
          void loadRecentTrips();
        },
        { timeout: 450 },
      );
    } else {
      timeoutHandle = setTimeout(() => {
        void loadRecentTrips();
      }, 180);
    }

    return () => {
      cancelled = true;
      controller.abort();
      if (idleHandle !== null && typeof window !== "undefined" && "cancelIdleCallback" in window) {
        window.cancelIdleCallback(idleHandle);
      }
      if (timeoutHandle !== null) {
        clearTimeout(timeoutHandle);
      }
    };
  }, [motorcycleId]);

  if (!motorcycleId) {
    return null;
  }

  if (loading) {
    return (
      <div
        aria-label="Carregando últimos trajetos"
        className="pointer-events-none absolute top-3 left-3 z-20 flex flex-col items-start gap-1.5"
      >
        <div className="h-7 w-40 rounded-full border border-white/10 bg-zinc-950/65 backdrop-blur-md animate-pulse" />
        <div className="h-7 w-44 rounded-full border border-white/10 bg-zinc-950/55 backdrop-blur-md animate-pulse" />
        <div className="h-7 w-36 rounded-full border border-white/10 bg-zinc-950/45 backdrop-blur-md animate-pulse" />
      </div>
    );
  }

  if (trips.length === 0) {
    return null;
  }

  return (
    <div className="pointer-events-none absolute top-3 left-3 z-20 flex max-w-[calc(100%-24px)] flex-col items-start gap-1.5">
      {collapsed ? (
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          title="Mostrar últimos trajetos"
          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-zinc-950/80 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 shadow-lg backdrop-blur-md transition hover:border-primary/50 hover:bg-zinc-900/90 cursor-pointer"
        >
          <Route className="size-3 text-primary" />
          <span>Trajetos ({trips.length})</span>
          <ChevronDown className="size-3 text-zinc-400" />
        </button>
      ) : (
        <>
          <div className="pointer-events-auto flex items-center gap-1">
            <span className="rounded-full border border-white/10 bg-zinc-950/75 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-400 backdrop-blur-md">
              Últimos trajetos
            </span>
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              title="Recolher últimos trajetos"
              aria-label="Recolher últimos trajetos"
              className="flex size-5 items-center justify-center rounded-full border border-white/10 bg-zinc-950/75 text-zinc-400 backdrop-blur-md transition hover:border-white/20 hover:text-zinc-100 cursor-pointer"
            >
              <ChevronUp className="size-3" />
            </button>
          </div>

          <div className="flex flex-col items-start gap-1">
            {trips.map((trip) => {
              const isActive = activeTripId === trip.id;
              const isThisStreaming = isActive && isStreaming;
              const whenLabel = formatRelativeTripTime(trip.ended_at || trip.started_at);
              const distLabel = formatCompactDistance(trip.distance_meters);

              return (
                <button
                  key={trip.id}
                  type="button"
                  onClick={() => onSelectTrip(trip)}
                  title={
                    isActive
                      ? "Clique para voltar ao modo ao vivo"
                      : `Reproduzir trajeto (${whenLabel} • ${distLabel})`
                  }
                  className={`pointer-events-auto group inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[11px] shadow-md backdrop-blur-md transition-all cursor-pointer ${
                    isActive
                      ? "border-sky-400/70 bg-sky-950/85 text-white ring-1 ring-sky-400/30"
                      : "border-white/10 bg-zinc-950/80 text-zinc-200 hover:border-primary/50 hover:bg-zinc-900/90"
                  }`}
                >
                  <Route
                    className={`size-3 shrink-0 transition-colors ${
                      isActive ? "text-sky-400" : "text-primary group-hover:text-primary"
                    }`}
                  />
                  <span className="whitespace-nowrap font-medium tracking-tight">
                    {whenLabel}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                      isActive
                        ? "bg-sky-400/20 text-sky-200"
                        : "bg-white/5 text-zinc-300 group-hover:bg-primary/15 group-hover:text-white"
                    }`}
                  >
                    <span className="relative flex size-1.5 shrink-0">
                      <span
                        className={`absolute inline-flex h-full w-full rounded-full ${
                          isThisStreaming
                            ? "animate-ping bg-sky-400 opacity-85"
                            : isActive
                              ? "bg-sky-400 opacity-40"
                              : "bg-emerald-400 opacity-50 group-hover:animate-ping"
                        }`}
                      />
                      <span
                        className={`relative inline-flex size-1.5 rounded-full ${
                          isActive ? "bg-sky-400" : "bg-emerald-400"
                        }`}
                      />
                    </span>
                    <span>{distLabel}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

export const RecentTripsGadget = memo(RecentTripsGadgetInner);
