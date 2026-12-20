"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  History,
  Loader2,
  RefreshCw,
  Route,
  Zap,
} from "lucide-react";

import { DashboardShell } from "@/app/components/dashboard-shell";
import { useCurrentUser } from "@/hooks/use-current-user";
import { useMotorcycle } from "@/hooks/use-motorcycle";
import {
  getHistoryAlertMeta,
  isRelevantHistoryAlert,
  type HistoryAlertItem,
} from "@/lib/alert-meta";
import { isPlatformOrTenantAdmin } from "@/lib/auth";
import { isValidCoordinate } from "@/lib/geo";
import { consumeNdjsonStream } from "@/lib/ndjson-stream";
import type { TripItem, TripPoint } from "@/lib/trip-format";
import {
  groupTripsByVehicle,
  isTimestampInRange,
  resolveDateFilterRange,
  type CustomDateRange,
  type DateFilterPreset,
} from "@/lib/trip-grouping";
import { formatVehicleDisplayName } from "@/lib/vehicle-display";

import { HistoryEventsList } from "./components/history-events-list";
import { HistoryFilters } from "./components/history-filters";
import { TripStreamModal } from "./components/trip-stream-modal";
import {
  VehicleTripsSection,
  type SelectedTripContext,
} from "./components/vehicle-trips-section";

const TRIPS_PAGE_SIZE = 50;

type HistoryTab = "trips" | "events";
type EventCategoryFilter = "all" | "ignition" | "alert" | "telemetry";

export default function HistoryPage() {
  const currentUser = useCurrentUser();
  const userRole = currentUser.status === "authenticated" ? currentUser.user.role : "rider";
  const isAdmin = isPlatformOrTenantAdmin(userRole);

  const { motorcycles, setSelectedVehicleId, isLoading: loadingMotos } = useMotorcycle();

  const [activeTab, setActiveTab] = useState<HistoryTab>("trips");
  const [eventFilter, setEventFilter] = useState<EventCategoryFilter>("all");
  const [filterMotoId, setFilterMotoId] = useState<string>("all");
  const [datePreset, setDatePreset] = useState<DateFilterPreset>("all");
  const [customDateRange, setCustomDateRange] = useState<CustomDateRange>({
    from: "",
    to: "",
  });
  const [groupRoundTripsEnabled, setGroupRoundTripsEnabled] = useState(true);
  const [refreshTick, setRefreshTick] = useState(0);

  // Trips state (paginated lazy loading)
  const [trips, setTrips] = useState<TripItem[]>([]);
  const [tripsTotal, setTripsTotal] = useState<number>(0);
  const [loadingTrips, setLoadingTrips] = useState(true);
  const [loadingMoreTrips, setLoadingMoreTrips] = useState(false);
  const [hasMoreTrips, setHasMoreTrips] = useState(false);
  const [tripsError, setTripsError] = useState("");

  // Ignition & Alerts state
  const [events, setEvents] = useState<HistoryAlertItem[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [eventsError, setEventsError] = useState("");

  // Selected trip, round-trip pair, event location, or raw telemetry stream modal state
  const [selectedTrip, setSelectedTrip] = useState<TripItem | null>(null);
  const [roundTripPair, setRoundTripPair] = useState<
    SelectedTripContext["roundTripPair"] | null
  >(null);
  const [streamModeTitle, setStreamModeTitle] = useState<string | null>(null);
  const [streamCoords, setStreamCoords] = useState<TripPoint[]>([]);
  const [streamStatus, setStreamStatus] = useState<"idle" | "streaming" | "done" | "error">("idle");
  const [streamProgress, setStreamProgress] = useState<{ loaded: number; total: number }>({
    loaded: 0,
    total: 0,
  });
  const [streamError, setStreamError] = useState("");
  const [focusedPoint, setFocusedPoint] = useState<TripPoint | null>(null);

  const streamAbortRef = useRef<AbortController | null>(null);
  const userFocusedRef = useRef(false);
  const tripsSentinelRef = useRef<HTMLDivElement | null>(null);
  const loadingMoreTripsRef = useRef(false);

  const effectiveMotoId =
    motorcycles.length === 1 && motorcycles[0]?.id ? motorcycles[0].id : filterMotoId;

  const resolvedDateRange = useMemo(
    () => resolveDateFilterRange(datePreset, customDateRange),
    [datePreset, customDateRange],
  );

  // Fetch initial page of Trips
  useEffect(() => {
    let cancelled = false;

    const qs = new URLSearchParams({ limit: String(TRIPS_PAGE_SIZE), offset: "0" });
    if (effectiveMotoId && effectiveMotoId !== "all") {
      qs.set("motorcycle_id", effectiveMotoId);
    }
    if (resolvedDateRange.from) {
      qs.set("from", resolvedDateRange.from);
    }
    if (resolvedDateRange.to) {
      qs.set("to", resolvedDateRange.to);
    }

    fetch(`/api/trips?${qs.toString()}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => null);
          throw new Error(body?.message || "Erro ao carregar trajetos.");
        }
        return res.json();
      })
      .then((data) => {
        if (cancelled) return;
        const list = Array.isArray(data?.data) ? (data.data as TripItem[]) : [];
        const total = typeof data?.total === "number" ? data.total : list.length;
        setTrips(list);
        setTripsTotal(total);
        setHasMoreTrips(list.length < total && list.length >= TRIPS_PAGE_SIZE);
        setTripsError("");
      })
      .catch((err) => {
        if (cancelled) return;
        setTripsError(err instanceof Error ? err.message : "Erro ao carregar trajetos.");
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingTrips(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [effectiveMotoId, resolvedDateRange.from, resolvedDateRange.to, refreshTick]);

  // Lazy-load next page of Trips
  const loadMoreTrips = useCallback(async () => {
    if (loadingTrips || loadingMoreTripsRef.current || !hasMoreTrips) return;
    loadingMoreTripsRef.current = true;
    setLoadingMoreTrips(true);

    try {
      const qs = new URLSearchParams({
        limit: String(TRIPS_PAGE_SIZE),
        offset: String(trips.length),
      });
      if (effectiveMotoId && effectiveMotoId !== "all") {
        qs.set("motorcycle_id", effectiveMotoId);
      }
      if (resolvedDateRange.from) {
        qs.set("from", resolvedDateRange.from);
      }
      if (resolvedDateRange.to) {
        qs.set("to", resolvedDateRange.to);
      }

      const res = await fetch(`/api/trips?${qs.toString()}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const nextList = Array.isArray(data?.data) ? (data.data as TripItem[]) : [];
      const total = typeof data?.total === "number" ? data.total : trips.length + nextList.length;

      setTrips((prev) => {
        const seen = new Set(prev.map((t) => t.id));
        const unique = nextList.filter((t) => !seen.has(t.id));
        const merged = [...prev, ...unique];
        setHasMoreTrips(nextList.length >= TRIPS_PAGE_SIZE && merged.length < total);
        return merged;
      });
      setTripsTotal(total);
    } catch {
      // Ignore transient pagination error; user can retry via scroll/button
    } finally {
      loadingMoreTripsRef.current = false;
      setLoadingMoreTrips(false);
    }
  }, [
    effectiveMotoId,
    hasMoreTrips,
    loadingTrips,
    resolvedDateRange.from,
    resolvedDateRange.to,
    trips.length,
  ]);

  useEffect(() => {
    const sentinel = tripsSentinelRef.current;
    if (!sentinel || activeTab !== "trips" || !hasMoreTrips || loadingTrips) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          void loadMoreTrips();
        }
      },
      { rootMargin: "160px" },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [activeTab, hasMoreTrips, loadingTrips, loadMoreTrips]);

  // Fetch Ignition & Alerts events
  useEffect(() => {
    let cancelled = false;

    const qs = new URLSearchParams({ limit: "80" });
    if (effectiveMotoId && effectiveMotoId !== "all") {
      qs.set("motorcycle_id", effectiveMotoId);
    } else if (isAdmin) {
      qs.set("all_vehicles", "true");
    }

    fetch(`/api/notifications?${qs.toString()}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => null);
          throw new Error(body?.message || "Erro ao carregar eventos de ignição e alertas.");
        }
        return res.json();
      })
      .then((data) => {
        if (cancelled) return;
        const rawList = Array.isArray(data?.data) ? (data.data as HistoryAlertItem[]) : [];
        setEvents(rawList.filter(isRelevantHistoryAlert));
        setEventsError("");
      })
      .catch((err) => {
        if (cancelled) return;
        setEventsError(
          err instanceof Error ? err.message : "Erro ao carregar eventos de ignição e alertas.",
        );
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingEvents(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [effectiveMotoId, isAdmin, refreshTick]);

  // Abort any in-flight stream on unmount
  useEffect(() => {
    return () => {
      streamAbortRef.current?.abort();
    };
  }, []);

  const closeModal = useCallback(() => {
    streamAbortRef.current?.abort();
    streamAbortRef.current = null;
    setSelectedTrip(null);
    setRoundTripPair(null);
    setStreamModeTitle(null);
    setStreamCoords([]);
    setStreamStatus("idle");
    setStreamError("");
    setFocusedPoint(null);
  }, []);

  const cancelAndReturnToTripsMenu = useCallback(() => {
    closeModal();
    setActiveTab("trips");
  }, [closeModal]);

  const runProgressiveStream = useCallback(
    async (
      url: string,
      initialTrip: TripItem | null,
      titleLabel: string | null,
      pair: SelectedTripContext["roundTripPair"] | null = null,
    ) => {
      streamAbortRef.current?.abort();
      const controller = new AbortController();
      streamAbortRef.current = controller;
      userFocusedRef.current = false;

      setSelectedTrip(initialTrip);
      setRoundTripPair(pair);
      setStreamModeTitle(titleLabel);
      setStreamCoords([]);
      setStreamStatus("streaming");
      setStreamProgress({ loaded: 0, total: initialTrip?.point_count ?? 0 });
      setStreamError("");
      setFocusedPoint(initialTrip?.origin ?? null);

      try {
        await consumeNdjsonStream(url, {
          signal: controller.signal,
          frameDelayMs: 26,
          onFrame: (frame) => {
            if (frame.type === "meta") {
              if (frame.trip) {
                setSelectedTrip(frame.trip);
              }
              setStreamProgress((prev) => ({
                loaded: prev.loaded,
                total: frame.total ?? prev.total,
              }));
              return;
            }

            if (frame.type === "chunk" && Array.isArray(frame.points) && frame.points.length > 0) {
              const incoming = frame.points;
              setStreamCoords((prev) => [...prev, ...incoming]);
              setStreamProgress((prev) => ({
                loaded: frame.loaded ?? prev.loaded + incoming.length,
                total: Math.max(frame.total ?? prev.total, frame.loaded ?? 0),
              }));
              if (!userFocusedRef.current) {
                setFocusedPoint(incoming[incoming.length - 1]);
              }
              return;
            }

            if (frame.type === "done") {
              setStreamStatus("done");
              setStreamProgress((prev) => ({
                loaded: frame.loaded ?? prev.loaded,
                total: frame.total ?? prev.total,
              }));
              return;
            }

            if (frame.type === "error") {
              setStreamError(frame.message || "Falha durante o streaming.");
              setStreamStatus("error");
            }
          },
        });

        if (!controller.signal.aborted) {
          setStreamStatus((prev) => (prev === "streaming" ? "done" : prev));
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        setStreamError(
          err instanceof Error ? err.message : "Não foi possível carregar os dados por streaming.",
        );
        setStreamStatus("error");
      }
    },
    [],
  );

  const handleSelectTrip = useCallback(
    (ctx: SelectedTripContext) => {
      void runProgressiveStream(
        `/api/trips/${encodeURIComponent(ctx.trip.id)}/stream?batch_size=12`,
        ctx.trip,
        null,
        ctx.roundTripPair ?? null,
      );
    },
    [runProgressiveStream],
  );

  const handleSwitchRoundTripLeg = useCallback(
    (leg: "outbound" | "return") => {
      if (!roundTripPair) return;
      const targetTrip = leg === "outbound" ? roundTripPair.outbound : roundTripPair.returnTrip;
      void runProgressiveStream(
        `/api/trips/${encodeURIComponent(targetTrip.id)}/stream?batch_size=12`,
        targetTrip,
        null,
        {
          ...roundTripPair,
          activeLeg: leg,
        },
      );
    },
    [roundTripPair, runProgressiveStream],
  );

  const handleEventClick = useCallback((ev: HistoryAlertItem) => {
    if (!ev.location || !isValidCoordinate(ev.location.latitude, ev.location.longitude)) {
      return;
    }
    streamAbortRef.current?.abort();
    const meta = getHistoryAlertMeta(ev);
    const pt: TripPoint = {
      latitude: ev.location.latitude,
      longitude: ev.location.longitude,
      speed: ev.location.speed ?? 0,
      heading: ev.location.heading ?? 0,
      timestamp: ev.created_at,
    };
    const plate = ev.vehicle_plate ? ` • ${ev.vehicle_plate}` : "";
    setSelectedTrip(null);
    setRoundTripPair(null);
    setStreamModeTitle(`${meta.title}${plate}`);
    setStreamCoords([pt]);
    setStreamProgress({ loaded: 1, total: 1 });
    setStreamStatus("done");
    setStreamError("");
    setFocusedPoint(pt);
  }, []);

  const handleOpenVehicleStream = useCallback(
    (vehicleId: string, vehicleLabel?: string) => {
      const moto = motorcycles.find((m) => m.id === vehicleId);
      const labelName =
        vehicleLabel ||
        (moto
          ? moto.nickname?.trim() || moto.license_plate || formatVehicleDisplayName(moto)
          : "Veículo");

      const qs = new URLSearchParams({ limit: "5000", batch_size: "35" });
      if (resolvedDateRange.from) qs.set("from", resolvedDateRange.from);
      if (resolvedDateRange.to) qs.set("to", resolvedDateRange.to);

      void runProgressiveStream(
        `/api/motorcycles/${encodeURIComponent(vehicleId)}/telemetry/stream?${qs.toString()}`,
        null,
        `Stream de Posições • ${labelName}`,
        null,
      );
    },
    [motorcycles, resolvedDateRange.from, resolvedDateRange.to, runProgressiveStream],
  );

  const handleOpenHeaderTelemetryStream = () => {
    const targetId = effectiveMotoId !== "all" ? effectiveMotoId : motorcycles[0]?.id;
    if (!targetId) return;
    handleOpenVehicleStream(targetId);
  };

  const handleRefresh = useCallback(() => {
    setLoadingTrips(true);
    setHasMoreTrips(false);
    setLoadingEvents(true);
    setRefreshTick((t) => t + 1);
  }, []);

  const handleSelectVehicleFilter = (id: string) => {
    setLoadingTrips(true);
    setHasMoreTrips(false);
    setLoadingEvents(true);
    setFilterMotoId(id);
    if (id !== "all") {
      setSelectedVehicleId(id);
    }
  };

  const handleDatePresetChange = (preset: DateFilterPreset) => {
    setLoadingTrips(true);
    setHasMoreTrips(false);
    setDatePreset(preset);
  };

  const handleCustomDateRangeChange = (next: CustomDateRange) => {
    setLoadingTrips(true);
    setHasMoreTrips(false);
    setCustomDateRange(next);
  };

  const vehicleGroups = useMemo(
    () => groupTripsByVehicle(trips, motorcycles, groupRoundTripsEnabled),
    [trips, motorcycles, groupRoundTripsEnabled],
  );

  const filteredEvents = useMemo(
    () =>
      events.filter((ev) => {
        if (eventFilter !== "all" && getHistoryAlertMeta(ev).category !== eventFilter) {
          return false;
        }
        return isTimestampInRange(ev.created_at, resolvedDateRange);
      }),
    [events, eventFilter, resolvedDateRange],
  );

  const isLoadingCurrent = activeTab === "trips" ? loadingTrips : loadingEvents;
  const isModalOpen = Boolean(selectedTrip || streamModeTitle);

  return (
    <DashboardShell>
      <div className="w-full space-y-4">
        <div className="w-full rounded-2xl border border-border/70 bg-card p-5 sm:p-7 space-y-5">
          {/* Header */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="section-kicker">HISTÓRICO DE ROTAS & EVENTOS</p>
              <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                {activeTab === "trips" ? "Rotas & Trajetos" : "Ignição & Alertas"}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              {motorcycles.length > 0 && activeTab === "trips" && (
                <button
                  type="button"
                  onClick={handleOpenHeaderTelemetryStream}
                  className="inline-flex items-center gap-2 rounded-xl border border-primary/40 bg-primary/10 px-3.5 py-2 text-xs font-semibold text-primary transition hover:bg-primary/20 cursor-pointer"
                >
                  <Activity className="size-3.5" />
                  <span>Stream de Posições</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleRefresh}
                disabled={isLoadingCurrent}
                className="inline-flex items-center gap-2 rounded-xl bg-secondary/70 px-3.5 py-2 text-xs font-semibold text-foreground transition hover:bg-secondary disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw
                  className={`size-3.5 ${isLoadingCurrent ? "animate-spin text-primary" : ""}`}
                />
                <span>Atualizar</span>
              </button>
            </div>
          </div>

          {/* Primary Tabs: Trajetos vs Ignição & Alertas */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-3">
            <div className="inline-flex items-center gap-1.5 rounded-xl bg-background/70 p-1 border border-border/60">
              <button
                type="button"
                onClick={() => setActiveTab("trips")}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                  activeTab === "trips"
                    ? "bg-primary text-primary-foreground shadow-sm shadow-primary/25"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Route className="size-3.5" />
                <span>Trajetos</span>
                {(tripsTotal > 0 || trips.length > 0) && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                      activeTab === "trips"
                        ? "bg-black/25 text-white"
                        : "bg-secondary text-muted-foreground"
                    }`}
                  >
                    {Math.max(tripsTotal, trips.length)}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("events")}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                  activeTab === "events"
                    ? "bg-primary text-primary-foreground shadow-sm shadow-primary/25"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Zap className="size-3.5" />
                <span>Ignição & Alertas</span>
                {filteredEvents.length > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                      activeTab === "events"
                        ? "bg-black/25 text-white"
                        : "bg-secondary text-muted-foreground"
                    }`}
                  >
                    {filteredEvents.length}
                  </span>
                )}
              </button>
            </div>

            {/* Event Sub-Filters when on Ignição & Alertas tab */}
            {activeTab === "events" && (
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: "all", label: "Todos" },
                    { id: "ignition", label: "Ignição" },
                    { id: "alert", label: "Alertas" },
                    { id: "telemetry", label: "Telemetria" },
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setEventFilter(cat.id)}
                    className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                      eventFilter === cat.id
                        ? "bg-secondary text-foreground ring-1 ring-primary/40"
                        : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground"
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Date, Vehicle & Round-Trip Filters */}
          <HistoryFilters
            datePreset={datePreset}
            onDatePresetChange={handleDatePresetChange}
            customDateRange={customDateRange}
            onCustomDateRangeChange={handleCustomDateRangeChange}
            resolvedDateRange={resolvedDateRange}
            motorcycles={motorcycles}
            loadingMotorcycles={loadingMotos}
            effectiveMotoId={effectiveMotoId}
            onSelectVehicle={handleSelectVehicleFilter}
            showRoundTripToggle={activeTab === "trips"}
            groupRoundTripsEnabled={groupRoundTripsEnabled}
            onToggleGroupRoundTrips={() => setGroupRoundTripsEnabled((prev) => !prev)}
          />

          {/* TAB 1: TRAJETOS (SEPARADOS POR VEÍCULO + IDA E VOLTA) */}
          {activeTab === "trips" && (
            <>
              {tripsError && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs font-medium text-red-400">
                  {tripsError}
                </div>
              )}

              {loadingTrips ? (
                <div className="space-y-4">
                  {[1, 2].map((section) => (
                    <div
                      key={section}
                      className="rounded-2xl border border-border/50 bg-background/30 p-4 space-y-3"
                    >
                      <div className="h-10 w-56 animate-pulse rounded-xl bg-secondary/50" />
                      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                        {[1, 2, 3].map((n) => (
                          <div
                            key={n}
                            className="h-28 animate-pulse rounded-xl border border-border/50 bg-background/40"
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : vehicleGroups.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border/70 bg-background/30 py-14 px-6 text-center">
                  <div className="flex size-12 items-center justify-center rounded-full bg-secondary text-muted-foreground">
                    <History className="size-6" />
                  </div>
                  <h2 className="mt-4 font-display text-base font-bold text-foreground">
                    {datePreset === "all"
                      ? "Nenhum trajeto registrado"
                      : "Nenhum trajeto neste período"}
                  </h2>
                  <p className="mt-1 max-w-md text-xs text-muted-foreground">
                    {datePreset === "all"
                      ? "Quando o veículo se deslocar e parar por completo (3–5 minutos), o trajeto será salvo automaticamente aqui."
                      : `Não encontramos rotas registradas para "${resolvedDateRange.label}". Tente selecionar outro período ou limpar o filtro.`}
                  </p>
                  {datePreset !== "all" && (
                    <button
                      type="button"
                      onClick={() => handleDatePresetChange("all")}
                      className="mt-4 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition hover:opacity-90 cursor-pointer"
                    >
                      Ver todos os períodos
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <div className="space-y-4">
                    {vehicleGroups.map((group) => (
                      <VehicleTripsSection
                        key={group.vehicleId}
                        group={group}
                        onSelectTrip={handleSelectTrip}
                        onOpenVehicleStream={handleOpenVehicleStream}
                      />
                    ))}
                  </div>

                  {(hasMoreTrips || loadingMoreTrips) && (
                    <div
                      ref={tripsSentinelRef}
                      className="flex flex-col items-center justify-center gap-2 pt-3"
                    >
                      {loadingMoreTrips ? (
                        <div className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                          <Loader2 className="size-4 animate-spin text-primary" />
                          <span>Carregando mais trajetos...</span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void loadMoreTrips()}
                          className="inline-flex items-center gap-2 rounded-xl border border-border/70 bg-background/60 px-4 py-2 text-xs font-semibold text-foreground transition hover:border-primary/50 hover:bg-secondary/70 cursor-pointer"
                        >
                          <span>
                            Carregar mais trajetos ({trips.length} de{" "}
                            {Math.max(tripsTotal, trips.length)})
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                </>
              )}
            </>
          )}

          {/* TAB 2: IGNIÇÃO & ALERTAS */}
          {activeTab === "events" && (
            <HistoryEventsList
              events={filteredEvents}
              loading={loadingEvents}
              error={eventsError}
              onEventClick={handleEventClick}
            />
          )}
        </div>
      </div>

      {/* Progressive Streaming Coordinates Modal */}
      <TripStreamModal
        isOpen={isModalOpen}
        selectedTrip={selectedTrip}
        roundTripPair={roundTripPair}
        streamModeTitle={streamModeTitle}
        streamCoords={streamCoords}
        streamStatus={streamStatus}
        streamProgress={streamProgress}
        streamError={streamError}
        focusedPoint={focusedPoint}
        onFocusPoint={(pt) => {
          userFocusedRef.current = true;
          setFocusedPoint(pt);
        }}
        onSwitchRoundTripLeg={handleSwitchRoundTripLeg}
        onClose={closeModal}
        onCancelAndReturn={cancelAndReturnToTripsMenu}
      />
    </DashboardShell>
  );
}
