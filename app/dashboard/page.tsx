"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  BatteryCharging,
  Lock,
  MapPinOff,
  Maximize2,
  Plus,
  Radar,
  Radio,
  RefreshCw,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from "lucide-react";

import { DashboardShell } from "@/app/components/dashboard-shell";
import { ReverseAddress } from "@/app/components/reverse-address";
import { GoogleMapView, type FleetMapMarkerItem, type FleetMarkerRealtimePatch } from "@/app/dashboard/components/google-map-view";
import { FleetVehicleSelector } from "@/app/dashboard/components/fleet-vehicle-selector";
import { rankFleetVehicles } from "@/app/dashboard/components/fleet-vehicle-scoring";
import {
  DEFAULT_FLEET_MAP_CONFIG,
  FleetMapControls,
  loadFleetMapConfig,
  saveFleetMapConfig,
  type FleetMapConfig,
} from "@/app/dashboard/components/fleet-map-controls";

const LiveTelemetryModal = dynamic(
  () =>
    import("@/app/dashboard/components/live-telemetry-modal").then(
      (mod) => mod.LiveTelemetryModal,
    ),
  { ssr: false },
);

const CommandControlModal = dynamic(
  () =>
    import("@/app/dashboard/components/command-control-modal").then(
      (mod) => mod.CommandControlModal,
    ),
  { ssr: false },
);

const ShareLinkModal = dynamic(
  () =>
    import("@/app/dashboard/components/share-link-modal").then(
      (mod) => mod.ShareLinkModal,
    ),
  { ssr: false },
);

const FirstLoginPasswordModal = dynamic(
  () =>
    import("@/app/dashboard/components/first-login-password-modal").then(
      (mod) => mod.FirstLoginPasswordModal,
    ),
  { ssr: false },
);
import { useMotorcycleLocation } from "@/hooks/use-motorcycle-location";
import { useFleetTelemetry, type FleetVehicleTelemetry } from "@/hooks/use-fleet-telemetry";
import { useMotorcycle } from "@/hooks/use-motorcycle";
import { useCurrentUser } from "@/hooks/use-current-user";
import { formatVehicleDisplayName } from "@/lib/vehicle-display";
import { formatEventDateTime } from "@/lib/date-format";
import { useTenant } from "@/app/components/tenant-provider";
import { canSendCommands, isMasterAdmin, isManager } from "@/lib/auth";
import { isValidCoordinate } from "@/lib/geo";
import type { GeofenceEventItem, GeofenceItem } from "@/lib/types/protection";

const DEFAULT_FALLBACK_CENTER = {
  latitude: -23.5505,
  longitude: -46.6333,
} as const;

const EMPTY_GEOFENCES: GeofenceItem[] = [];
const EMPTY_EVENTS: GeofenceEventItem[] = [];

interface CachedProtectionSummary {
  geofences: GeofenceItem[];
  recentEvents: GeofenceEventItem[];
}

async function fetchVehicleProtection(
  vehicleId: string,
  signal?: AbortSignal,
): Promise<{
  gfData: GeofenceItem[] | null;
  evData: GeofenceEventItem[] | null;
}> {
  const [gfRes, evRes] = await Promise.all([
    fetch(`/api/geofences?motorcycle_id=${vehicleId}`, {
      cache: "no-store",
      signal,
    }),
    fetch(`/api/geofences/events?motorcycle_id=${vehicleId}&limit=5`, {
      cache: "no-store",
      signal,
    }),
  ]);

  const gfJson = gfRes.ok ? ((await gfRes.json()) as { data?: GeofenceItem[] }) : null;
  const evJson = evRes.ok ? ((await evRes.json()) as { data?: GeofenceEventItem[] }) : null;

  return {
    gfData: gfJson && Array.isArray(gfJson.data) ? gfJson.data : null,
    evData: evJson && Array.isArray(evJson.data) ? evJson.data : null,
  };
}

export default function DashboardPage() {
  const [isMapModalOpen, setIsMapModalOpen] = useState(false);
  const [modalInitialTab, setModalInitialTab] = useState<"telemetry" | "geofences" | "commands" | "share">("telemetry");
  const [isCommandModalOpen, setIsCommandModalOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);

  const [protectionByVehicle, setProtectionByVehicle] = useState<
    Record<string, CachedProtectionSummary>
  >({});
  const [anchorBusy, setAnchorBusy] = useState(false);
  const [actionToast, setActionToast] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const [radarScanTrigger, setRadarScanTrigger] = useState(1);
  const [isRadarScanning, setIsRadarScanning] = useState(false);
  const radarScanTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const protectionAbortRef = useRef<AbortController | null>(null);

  // Configurable multi-vehicle live fleet map state (hydrated from localStorage on client)
  const [fleetMapConfig, setFleetMapConfig] = useState<FleetMapConfig>(DEFAULT_FLEET_MAP_CONFIG);
  const [fleetFitBoundsTrigger, setFleetFitBoundsTrigger] = useState(0);
  const fleetAutoFittedRef = useRef(false);
  const fleetRealtimeUpdaterRef = useRef<((patches: FleetMarkerRealtimePatch[]) => void) | null>(null);

  const router = useRouter();
  const currentUser = useCurrentUser();
  const { tenant } = useTenant();

  const user = currentUser.status === "authenticated" ? currentUser.user : null;
  const isMaster = isMasterAdmin(user?.role);
  const isMgr = isManager(user?.role);
  const isFleetUser = isMaster || isMgr;
  const allowCommands = canSendCommands(user?.role);

  const {
    motorcycle,
    motorcycles,
    selectedVehicleId,
    setSelectedVehicleId,
    isLoading,
    isStreaming,
    streamLoaded,
    streamTotal,
    refresh,
  } = useMotorcycle({ stream: true, itemDelayMs: 85 });

  const locationState = useMotorcycleLocation(motorcycle?.id, {
    pollIntervalMs: 12_000,
    enabled: !isMapModalOpen,
  });

  const isFleetMultiMode = isFleetUser && fleetMapConfig.multiVehicle;

  // Hydrate persisted fleet map config once on client without hydration mismatch
  useEffect(() => {
    const id = window.setTimeout(() => {
      setFleetMapConfig(loadFleetMapConfig());
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  const handleFleetMapConfigChange = useCallback((next: FleetMapConfig) => {
    setFleetMapConfig(next);
    saveFleetMapConfig(next);
  }, []);

  const handleRealtimeFleetBatch = useCallback((updates: FleetVehicleTelemetry[]) => {
    const updater = fleetRealtimeUpdaterRef.current;
    if (!updater || updates.length === 0) return;

    const patches: FleetMarkerRealtimePatch[] = [];
    for (const item of updates) {
      if (!item.position || !isValidCoordinate(item.position.latitude, item.position.longitude)) {
        continue;
      }
      const speed =
        typeof item.motion?.speed === "number" && Number.isFinite(item.motion.speed)
          ? Math.max(0, item.motion.speed)
          : undefined;
      const isMoving = speed !== undefined ? speed > 2 : undefined;
      const isIgnitionOn =
        item.device?.ignition !== undefined
          ? Boolean(item.device.ignition)
          : isMoving;
      patches.push({
        id: item.motorcycle_id,
        latitude: item.position.latitude,
        longitude: item.position.longitude,
        heading: item.motion?.heading,
        speed,
        isMoving,
        isIgnitionOn,
      });
    }
    if (patches.length > 0) {
      updater(patches);
    }
  }, []);

  const {
    telemetryById: fleetTelemetryById,
    wsStatus: fleetWsStatus,
    refresh: refreshFleetTelemetry,
  } = useFleetTelemetry({
    enabled: !isMapModalOpen && Boolean(motorcycle?.id) && (isFleetUser || motorcycles.length > 1),
    pollIntervalMs: 15_000,
    realtime: isFleetMultiMode,
    onRealtimeBatch: isFleetMultiMode ? handleRealtimeFleetBatch : undefined,
  });

  const triggerRadarFeedback = useCallback(() => {
    setRadarScanTrigger((n) => n + 1);
    setIsRadarScanning(true);
    if (radarScanTimeoutRef.current) {
      clearTimeout(radarScanTimeoutRef.current);
    }
    radarScanTimeoutRef.current = setTimeout(() => {
      setIsRadarScanning(false);
      radarScanTimeoutRef.current = null;
    }, 2400);
  }, []);

  useEffect(() => {
    return () => {
      if (radarScanTimeoutRef.current) {
        clearTimeout(radarScanTimeoutRef.current);
      }
      protectionAbortRef.current?.abort();
    };
  }, []);

  const loadProtectionSummary = useCallback(async (targetId?: string) => {
    const vehicleId = targetId ?? motorcycle?.id;
    protectionAbortRef.current?.abort();

    if (!vehicleId) return;

    const controller = new AbortController();
    protectionAbortRef.current = controller;

    try {
      const { gfData, evData } = await fetchVehicleProtection(vehicleId, controller.signal);
      if (controller.signal.aborted) return;

      setProtectionByVehicle((prev) => {
        const existing = prev[vehicleId];
        return {
          ...prev,
          [vehicleId]: {
            geofences: gfData ?? existing?.geofences ?? EMPTY_GEOFENCES,
            recentEvents: evData ?? existing?.recentEvents ?? EMPTY_EVENTS,
          },
        };
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
    }
  }, [motorcycle?.id]);

  const activeMotorcycleId = motorcycle?.id;

  useEffect(() => {
    if (!activeMotorcycleId) return;

    const controller = new AbortController();
    let active = true;

    fetchVehicleProtection(activeMotorcycleId, controller.signal)
      .then(({ gfData, evData }) => {
        if (!active || controller.signal.aborted) return;
        setProtectionByVehicle((prev) => {
          const existing = prev[activeMotorcycleId];
          return {
            ...prev,
            [activeMotorcycleId]: {
              geofences: gfData ?? existing?.geofences ?? EMPTY_GEOFENCES,
              recentEvents: evData ?? existing?.recentEvents ?? EMPTY_EVENTS,
            },
          };
        });
      })
      .catch(() => {
        // AbortError ou falha transitória silenciosa
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [activeMotorcycleId]);

  const currentProtection = motorcycle?.id ? protectionByVehicle[motorcycle.id] : undefined;
  const geofences = currentProtection?.geofences ?? EMPTY_GEOFENCES;
  const recentEvents = currentProtection?.recentEvents ?? EMPTY_EVENTS;

  const handleSelectVehicle = useCallback(
    (bikeId: string) => {
      if (bikeId !== selectedVehicleId) {
        setSelectedVehicleId(bikeId);
      }
      triggerRadarFeedback();
    },
    [selectedVehicleId, setSelectedVehicleId, triggerRadarFeedback],
  );

  const hasVehicle = Boolean(motorcycle);
  const isMultiVehiclePlan = motorcycles.length > 1;
  const activeAnchor = useMemo(
    () => geofences.find((g) => g.kind === "anchor" && g.active),
    [geofences],
  );
  const activeFenceCount = useMemo(
    () => geofences.filter((g) => g.active).length,
    [geofences],
  );

  const motorcycleModel = motorcycle ? formatVehicleDisplayName(motorcycle) : "";
  const motorcyclePlate = motorcycle?.license_plate || "";

  const rawSpeed =
    locationState.status === "ok" && locationState.data.motion?.speed != null
      ? locationState.data.motion.speed
      : 0;

  const speed =
    locationState.status === "ok" && locationState.data.motion?.speed != null
      ? `${Math.round(locationState.data.motion.speed)} km/h`
      : hasVehicle
        ? "0 km/h"
        : "--";

  const battery =
    locationState.status === "ok" && locationState.data.device?.battery != null
      ? `${Math.round(locationState.data.device.battery)}%`
      : hasVehicle
        ? "100%"
        : "--";

  const isIgnitionOn =
    locationState.status === "ok" &&
    (locationState.data.device?.ignition != null
      ? locationState.data.device.ignition
      : locationState.data.motion?.speed != null && locationState.data.motion.speed > 0);

  const activeCommunicationFailure = useMemo(() => {
    if (!isFleetUser) return null;
    const candidate =
      (locationState.status === "ok" ? locationState.data.communication_failure : null) ??
      (motorcycle?.id ? fleetTelemetryById[motorcycle.id]?.communication_failure : null) ??
      motorcycle?.communication_failure ??
      null;
    return candidate && candidate.detected ? candidate : null;
  }, [isFleetUser, locationState, motorcycle, fleetTelemetryById]);

  const liveLat = locationState.status === "ok" ? locationState.data.position.latitude : undefined;
  const liveLng = locationState.status === "ok" ? locationState.data.position.longitude : undefined;
  const hasLiveCoords = isValidCoordinate(liveLat, liveLng);

  const storedLat = motorcycle?.last_position?.latitude;
  const storedLng = motorcycle?.last_position?.longitude;
  const hasStoredCoords = isValidCoordinate(storedLat, storedLng);

  const activePosition = useMemo(() => {
    if (hasLiveCoords && liveLat !== undefined && liveLng !== undefined) {
      return { latitude: liveLat, longitude: liveLng };
    }
    if (hasStoredCoords && storedLat !== undefined && storedLng !== undefined) {
      return { latitude: storedLat, longitude: storedLng };
    }
    return null;
  }, [hasLiveCoords, liveLat, liveLng, hasStoredCoords, storedLat, storedLng]);

  // Mantém a última coordenada válida da sessão durante o render (sem cascading effects)
  const [persistedMapCenter, setPersistedMapCenter] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);

  if (
    activePosition &&
    (!persistedMapCenter ||
      persistedMapCenter.latitude !== activePosition.latitude ||
      persistedMapCenter.longitude !== activePosition.longitude)
  ) {
    setPersistedMapCenter(activePosition);
  }

  const fleetInitialCenter = useMemo(() => {
    const fleetWithPos = motorcycles.find((m) =>
      isValidCoordinate(m.last_position?.latitude, m.last_position?.longitude),
    );
    if (fleetWithPos?.last_position) {
      return {
        latitude: fleetWithPos.last_position.latitude,
        longitude: fleetWithPos.last_position.longitude,
      };
    }
    return DEFAULT_FALLBACK_CENTER;
  }, [motorcycles]);

  const effectiveMapPosition = activePosition ?? persistedMapCenter ?? fleetInitialCenter;

  const activeHeading =
    locationState.status === "ok" && locationState.data.motion?.heading != null
      ? locationState.data.motion.heading
      : undefined;

  const activeTelemetryForRanking =
    locationState.status === "ok" ? locationState.data : null;

  // Build ranked & filtered fleet marker items for multi-vehicle real-time map
  const { fleetMarkers, fleetMovingCount, fleetTotalWithGpsCount } = useMemo(() => {
    if (!isFleetMultiMode || motorcycles.length === 0) {
      return {
        fleetMarkers: [] as FleetMapMarkerItem[],
        fleetMovingCount: 0,
        fleetTotalWithGpsCount: 0,
      };
    }

    const ranked = rankFleetVehicles(
      motorcycles,
      fleetTelemetryById,
      selectedVehicleId,
      activeTelemetryForRanking,
      true,
    );

    const allWithCoords: FleetMapMarkerItem[] = [];
    for (const item of ranked) {
      const vid = item.vehicle.id;
      if (!vid) continue;

      const isSelected = vid === selectedVehicleId;
      const batch = fleetTelemetryById[vid];

      let lat: number | undefined;
      let lng: number | undefined;
      let heading: number | undefined;

      if (
        isSelected &&
        activeTelemetryForRanking &&
        isValidCoordinate(
          activeTelemetryForRanking.position.latitude,
          activeTelemetryForRanking.position.longitude,
        )
      ) {
        lat = activeTelemetryForRanking.position.latitude;
        lng = activeTelemetryForRanking.position.longitude;
        heading = activeTelemetryForRanking.motion?.heading;
      } else if (
        batch?.position &&
        isValidCoordinate(batch.position.latitude, batch.position.longitude)
      ) {
        lat = batch.position.latitude;
        lng = batch.position.longitude;
        heading = batch.motion?.heading;
      } else if (
        item.vehicle.last_position &&
        isValidCoordinate(
          item.vehicle.last_position.latitude,
          item.vehicle.last_position.longitude,
        )
      ) {
        lat = item.vehicle.last_position.latitude;
        lng = item.vehicle.last_position.longitude;
        heading = batch?.motion?.heading;
      }

      if (lat === undefined || lng === undefined || !isValidCoordinate(lat, lng)) {
        continue;
      }

      allWithCoords.push({
        id: vid,
        latitude: lat,
        longitude: lng,
        heading,
        speed: item.speed,
        plate: item.plate,
        label: item.displayName,
        isMoving: item.isMoving,
        isIgnitionOn: item.isIgnitionOn,
        isOnline: item.isOnline,
        hasCommunicationFailure: item.hasCommunicationFailure,
      });
    }

    const filtered = allWithCoords.filter((m) => {
      if (fleetMapConfig.filter === "moving") return m.isMoving;
      if (fleetMapConfig.filter === "ignition") return m.isIgnitionOn || m.isMoving;
      return true;
    });

    let limited = filtered;
    const max = fleetMapConfig.maxVehicles;
    if (max > 0 && filtered.length > max) {
      limited = filtered.slice(0, max);
      if (
        selectedVehicleId &&
        !limited.some((m) => m.id === selectedVehicleId)
      ) {
        const selectedFallback = allWithCoords.find((m) => m.id === selectedVehicleId);
        if (selectedFallback) {
          limited = [...limited.slice(0, max - 1), selectedFallback];
        }
      }
    }

    const movingCount = limited.filter((m) => m.isMoving).length;

    return {
      fleetMarkers: limited,
      fleetMovingCount: movingCount,
      fleetTotalWithGpsCount: allWithCoords.length,
    };
  }, [
    isFleetMultiMode,
    motorcycles,
    fleetTelemetryById,
    selectedVehicleId,
    activeTelemetryForRanking,
    fleetMapConfig.filter,
    fleetMapConfig.maxVehicles,
  ]);

  // Auto-fit fleet bounds once when >= 2 vehicles appear in multi-vehicle mode
  useEffect(() => {
    if (!isFleetMultiMode) {
      fleetAutoFittedRef.current = false;
      return;
    }
    if (!fleetAutoFittedRef.current && fleetMarkers.length >= 2) {
      fleetAutoFittedRef.current = true;
      setFleetFitBoundsTrigger((n) => n + 1);
    }
  }, [isFleetMultiMode, fleetMarkers.length]);

  const handleFitFleet = useCallback(() => {
    setFleetFitBoundsTrigger((n) => n + 1);
  }, []);

  const handleToggleAnchor = async () => {
    if (!motorcycle?.id) return;
    setAnchorBusy(true);
    setActionToast(null);
    try {
      const res = await fetch(`/api/motorcycles/${motorcycle.id}/anchor`, {
        method: activeAnchor ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: activeAnchor ? undefined : JSON.stringify({ active: true, radius_meters: 60 }),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) {
        setActionToast({
          kind: "error",
          text: data.message || "Não foi possível alterar a Âncora Virtual.",
        });
        return;
      }
      setActionToast({
        kind: "ok",
        text: activeAnchor
          ? "Âncora Virtual desarmada com sucesso."
          : "Âncora Virtual armada (60m) na posição atual!",
      });
      await loadProtectionSummary(motorcycle.id);
    } finally {
      setAnchorBusy(false);
    }
  };

  const openCockpit = (tab: "telemetry" | "geofences" | "commands" | "share" = "telemetry") => {
    setModalInitialTab(tab);
    setIsMapModalOpen(true);
  };

  const vehicleTransitionKey = selectedVehicleId ?? motorcycle?.id ?? "default";
  const isFetchingInitialCoords = !activePosition && locationState.status === "loading";

  return (
    <DashboardShell>
      <div className="w-full space-y-4">
        <Suspense fallback={null}>
          <FirstLoginPasswordModal />
        </Suspense>

        <div className="w-full rounded-2xl border border-border/70 bg-card p-5 sm:p-7 space-y-6">
          {/* Header */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <p className="section-kicker">
                  {isMaster
                    ? "CENTRAL DE CONTROLE MASTER"
                    : isMgr
                      ? `GESTÃO DE FROTA • ${(tenant.branding?.brand_name || "EMPRESA").toUpperCase()}`
                      : "CENTRAL DO PILOTO"}
                </p>
                {hasVehicle && (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${
                      isFleetUser || isMultiVehiclePlan
                        ? "bg-primary/15 text-primary"
                        : "bg-emerald-500/15 text-emerald-400"
                    }`}
                  >
                    <ShieldCheck className="size-3.5" />
                    {isFleetUser
                      ? `Frota Ativa • ${motorcycles.length} Veículo${motorcycles.length === 1 ? "" : "s"}`
                      : isMultiVehiclePlan
                        ? `Plano Multi-Veículos • ${motorcycles.length} Veículos`
                        : "Plano Individual • 1 Veículo"}
                  </span>
                )}
                {hasVehicle && activeAnchor && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-400">
                    <Radar className="size-3 animate-pulse" /> Âncora Armada
                  </span>
                )}
              </div>
              <h1 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                {isLoading
                  ? "Carregando telemetria..."
                  : isFleetUser
                    ? hasVehicle
                      ? `Frota Conectada • ${motorcycleModel}`
                      : "Nenhum veículo cadastrado na frota"
                    : hasVehicle
                      ? "Seu veículo está monitorado e protegido"
                      : "Nenhum veículo cadastrado"}
              </h1>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                onClick={() => {
                  triggerRadarFeedback();
                  void refresh();
                  void refreshFleetTelemetry();
                  void loadProtectionSummary(motorcycle?.id);
                }}
                disabled={isLoading}
                className="inline-flex items-center gap-2 rounded-xl bg-secondary/70 px-3.5 py-2 text-xs font-semibold text-foreground transition hover:bg-secondary disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`size-3.5 ${isLoading ? "animate-spin text-primary" : ""}`} />
                <span>Sincronizar</span>
              </button>
              {hasVehicle && (
                <button
                  onClick={() => openCockpit("telemetry")}
                  className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground shadow-sm shadow-primary/20 transition hover:bg-primary/90 cursor-pointer"
                >
                  <Maximize2 className="size-3.5" />
                  <span>Cockpit Ao Vivo</span>
                </button>
              )}
            </div>
          </div>

          {/* Organized Fleet & Multi-Vehicle Selector (Score-ordered Mercosul Pills + Tenant Combobox) */}
          {(isMultiVehiclePlan || (isFleetUser && (hasVehicle || isLoading || isStreaming))) && (
            <FleetVehicleSelector
              motorcycles={motorcycles}
              telemetryById={fleetTelemetryById}
              selectedVehicleId={selectedVehicleId}
              activeTelemetry={locationState.status === "ok" ? locationState.data : null}
              onSelectVehicle={handleSelectVehicle}
              isFleetUser={isFleetUser}
              isStreaming={isLoading || isStreaming}
              streamLoaded={streamLoaded}
              streamTotal={streamTotal}
            />
          )}

          {/* Subtle communication notice for Admins & Managers (no technical jargon) */}
          {isFleetUser && activeCommunicationFailure && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/25 bg-amber-500/5 px-3 py-2 text-xs text-amber-200/85">
              <div className="flex items-center gap-2">
                <AlertTriangle className="size-3.5 shrink-0 text-amber-400/80" />
                <span>Veículo sem atualização recente.</span>
              </div>
              <Link
                href="/admin/ocorrencias"
                className="text-[11px] font-medium text-amber-300/90 hover:text-amber-200 hover:underline"
              >
                Acompanhar na Central →
              </Link>
            </div>
          )}

          {/* Embedded Persistent Map with 3D Pin, Smooth Regional Flight & Multi-Vehicle Fleet Mode */}
          <section
            onClick={() => {
              if (isFleetMultiMode) return;
              if (hasVehicle) openCockpit("telemetry");
              else router.push("/dashboard/vehicles");
            }}
            tabIndex={isFleetMultiMode ? undefined : 0}
            role={isFleetMultiMode ? undefined : "button"}
            aria-label={isFleetMultiMode ? "Mapa da frota em tempo real" : "Abrir cockpit de telemetria em tempo real"}
            onKeyDown={(e) => {
              if (isFleetMultiMode) return;
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                if (hasVehicle) openCockpit("telemetry");
                else router.push("/dashboard/vehicles");
              }
            }}
            className={`group relative h-[420px] sm:h-[490px] overflow-hidden rounded-xl bg-surface transition-all ${
              isFleetMultiMode
                ? "overscroll-contain"
                : "cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary"
            }`}
          >
            {/* Instância persistente: nunca desmonta na troca de veículos ou de modo */}
            <div className={`absolute inset-0 ${isFleetMultiMode ? "" : "pointer-events-none"}`}>
              <GoogleMapView
                position={effectiveMapPosition}
                heading={activeHeading}
                geofences={isFleetMultiMode ? [] : geofences}
                pulseMode={isFleetMultiMode ? "none" : activeAnchor ? "anchor" : "none"}
                interactive={isFleetMultiMode}
                gestureHandling="greedy"
                markerType="modern-pin"
                markerTitle={motorcycleModel || "Veículo monitorado"}
                pinVisible={!isFleetMultiMode && Boolean(activePosition)}
                transitionKey={isFleetMultiMode ? undefined : vehicleTransitionKey}
                animateOnFirstReveal={!isFleetMultiMode}
                emptyZoom={11}
                radarScanTrigger={isFleetMultiMode ? undefined : radarScanTrigger}
                followPosition={!isFleetMultiMode || fleetMapConfig.followSelected}
                fleetMarkers={isFleetMultiMode ? fleetMarkers : undefined}
                selectedFleetVehicleId={selectedVehicleId}
                showFleetLabels={fleetMapConfig.showLabels}
                onFleetMarkerClick={isFleetMultiMode ? handleSelectVehicle : undefined}
                fleetRealtimeUpdaterRef={isFleetMultiMode ? fleetRealtimeUpdaterRef : undefined}
                fitBoundsPoints={isFleetMultiMode ? fleetMarkers : null}
                fitBoundsTrigger={isFleetMultiMode ? fleetFitBoundsTrigger : undefined}
                fitBoundsPadding={{ top: 72, right: 48, bottom: 130, left: 48 }}
                showCircle={false}
                zoom={16}
              />
            </div>

            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-background/85 via-transparent to-background/25" />

            {/* Controles configuráveis de Frota Ao Vivo (exclusivo para gerentes e admins) */}
            {isFleetUser && hasVehicle && (
              <FleetMapControls
                config={fleetMapConfig}
                onChange={handleFleetMapConfigChange}
                wsStatus={fleetWsStatus}
                visibleCount={fleetMarkers.length}
                movingCount={fleetMovingCount}
                totalWithGpsCount={fleetTotalWithGpsCount}
                onFitFleet={handleFitFleet}
              />
            )}

            {/* Indicador momentâneo de varredura de radar durante troca de veículo (modo foco) */}
            {!isFleetMultiMode && hasVehicle && isRadarScanning && activePosition && (
              <div
                className={`pointer-events-none absolute left-2.5 sm:left-4 z-10 inline-flex max-w-[calc(100%-20px)] sm:max-w-none items-center gap-2 rounded-xl border border-primary/50 bg-background/90 px-2.5 sm:px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-primary backdrop-blur-md shadow-lg animate-in fade-in duration-150 ${
                  isFleetUser ? "top-13 sm:top-16" : "top-2.5 sm:top-4"
                }`}
              >
                <Radar className="size-3.5 shrink-0 animate-spin" />
                <span className="truncate">Varredura Radar • Foco Ativo</span>
              </div>
            )}

            {/* Indicador sutil enquanto o mapa vazio aguarda a primeira coordenada */}
            {!activePosition && !isFleetMultiMode && (isLoading || isStreaming || isFetchingInitialCoords) && (
              <div
                className={`pointer-events-none absolute left-2.5 sm:left-4 z-10 inline-flex max-w-[calc(100%-20px)] sm:max-w-none items-center gap-2 rounded-xl border border-border/80 bg-background/85 px-2.5 sm:px-3 py-1.5 text-[11px] font-semibold text-muted-foreground backdrop-blur-md shadow-lg animate-step-enter ${
                  isFleetUser ? "top-13 sm:top-16" : "top-2.5 sm:top-4"
                }`}
              >
                <Radar className="size-3.5 shrink-0 animate-spin text-primary" />
                <span className="truncate">
                  {isLoading && !hasVehicle
                    ? "Carregando mapa e localizando veículo..."
                    : "Localizando veículo selecionado..."}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (hasVehicle) openCockpit("telemetry");
                else router.push("/dashboard/vehicles");
              }}
              className="pointer-events-auto absolute top-2.5 right-2.5 sm:top-4 sm:right-4 z-10 flex items-center gap-1.5 sm:gap-2 whitespace-nowrap rounded-xl border border-border/80 bg-background/90 px-2.5 py-1.5 sm:px-3.5 sm:py-2 text-[11px] sm:text-xs font-semibold text-muted-foreground backdrop-blur-md shadow-lg transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground cursor-pointer"
            >
              {hasVehicle ? (
                <>
                  <Maximize2 className="size-3.5 sm:size-4 shrink-0" />
                  <span className="hidden sm:inline">Expandir Cockpit em Tempo Real</span>
                  <span className="sm:hidden">Cockpit</span>
                </>
              ) : (
                <>
                  <Plus className="size-3.5 sm:size-4 shrink-0" />
                  <span>Cadastrar Veículo</span>
                </>
              )}
            </button>

            {hasVehicle ? (
              <div
                onClick={(e) => e.stopPropagation()}
                className="animate-step-enter pointer-events-auto absolute bottom-3 left-3 right-3 sm:bottom-5 sm:left-5 sm:right-auto sm:max-w-md z-10 rounded-xl border border-border/80 bg-background/95 p-3 sm:p-4 shadow-xl backdrop-blur-md"
              >
                <div className="flex items-center justify-between gap-2 sm:gap-4">
                  <div className="flex min-w-0 items-center gap-2">
                    {activePosition ? (
                      <span className="relative flex size-2.5 shrink-0">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                        <span className="relative inline-flex size-2.5 rounded-full bg-emerald-500" />
                      </span>
                    ) : isFetchingInitialCoords ? (
                      <RefreshCw className="size-3.5 shrink-0 animate-spin text-primary" />
                    ) : (
                      <MapPinOff className="size-3.5 shrink-0 text-amber-400" />
                    )}
                    <p className="truncate text-[11px] sm:text-xs font-bold uppercase tracking-wider text-primary">
                      {activePosition
                        ? hasLiveCoords
                          ? "Localização • GPS"
                          : "Última Posição Registrada"
                        : isFetchingInitialCoords
                          ? "Sincronizando Posição..."
                          : "Aguardando Sinal GPS"}
                    </p>
                  </div>
                  <span className="shrink-0 rounded bg-secondary px-2 py-0.5 font-mono text-[11px] sm:text-xs font-bold text-foreground">
                    {motorcyclePlate || "PLACA --"}
                  </span>
                </div>
                <div className="mt-1 sm:mt-1.5 flex items-center justify-between gap-2 sm:gap-3">
                  <p className="min-w-0 font-display text-sm sm:text-base font-bold text-foreground truncate">
                    {motorcycleModel}
                  </p>
                  {isFleetMultiMode && (
                    <button
                      type="button"
                      onClick={() => openCockpit("telemetry")}
                      className="shrink-0 inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-primary/15 px-2.5 py-1 text-[11px] font-bold text-primary transition hover:bg-primary hover:text-primary-foreground cursor-pointer"
                    >
                      <Maximize2 className="size-3 shrink-0" />
                      <span>Cockpit</span>
                    </button>
                  )}
                </div>
                {activePosition ? (
                  <p className="mt-0.5 text-[11px] text-muted-foreground truncate sm:max-w-[320px]">
                    <ReverseAddress
                      latitude={activePosition.latitude}
                      longitude={activePosition.longitude}
                    />
                  </p>
                ) : (
                  !isFetchingInitialCoords && (
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      Sem coordenadas enviadas ainda — clique para abrir comandos e cercas
                    </p>
                  )
                )}
                {recentEvents[0] && (
                  <p
                    className="mt-1 text-[11px] text-amber-400"
                    title={new Date(recentEvents[0].occurred_at).toLocaleString("pt-BR")}
                  >
                    Último evento de cerca:{" "}
                    {recentEvents[0].event_type === "enter" ? "Entrada em" : "Saída de"}{" "}
                    <strong>{recentEvents[0].geofence_name}</strong> (
                    {formatEventDateTime(recentEvents[0].occurred_at)})
                  </p>
                )}
              </div>
            ) : isLoading || isStreaming ? (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-3 left-3 right-3 sm:bottom-5 sm:left-5 sm:right-auto sm:w-[260px] z-10 rounded-xl border border-border/70 bg-background/85 p-3 sm:p-4 shadow-xl backdrop-blur-md space-y-2.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="h-3 w-28 rounded bg-white/10 rideon-shimmer" />
                  <div className="h-4 w-16 rounded bg-white/10 rideon-shimmer" />
                </div>
                <div className="h-4 w-40 rounded bg-white/10 rideon-shimmer" />
                <div className="h-2.5 w-48 rounded bg-white/5 rideon-shimmer" />
              </div>
            ) : (
              <Link
                href="/dashboard/vehicles"
                onClick={(e) => e.stopPropagation()}
                className="group/btn pointer-events-auto absolute bottom-3 left-3 right-3 sm:bottom-5 sm:left-5 sm:right-auto z-10 flex items-center gap-3 sm:gap-3.5 rounded-xl border border-primary/60 bg-background/95 p-3 sm:p-4 shadow-xl backdrop-blur-md transition-all hover:border-primary hover:bg-primary hover:text-primary-foreground"
              >
                <div className="grid size-10 place-items-center rounded-full bg-primary text-primary-foreground">
                  <Plus className="size-5 stroke-[2.5]" />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-primary group-hover/btn:text-primary-foreground">
                    Cadastre seu Veículo
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground group-hover/btn:text-primary-foreground/90">
                    Vincule seu veículo para ativar cercas, bloqueio e rastreio
                  </p>
                </div>
              </Link>
            )}
          </section>

          {/* Protection Action Bar (Directly integrated below the map) */}
          {hasVehicle && motorcycle?.id ? (
            <div className="animate-step-enter rounded-xl border border-border/70 bg-background/50 p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Lock className="size-4 text-primary" />
                  <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                    Proteção Ativa & Ações Rápidas
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={anchorBusy}
                    onClick={() => void handleToggleAnchor()}
                    className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition cursor-pointer disabled:opacity-50 ${
                      activeAnchor
                        ? "border-amber-500/50 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25"
                        : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"
                    }`}
                  >
                    <Radar className={`size-3.5 ${activeAnchor ? "animate-pulse text-amber-400" : ""}`} />
                    <span>{activeAnchor ? "Âncora: Armada" : "Armar Âncora"}</span>
                  </button>

                  {allowCommands && (
                    <button
                      type="button"
                      onClick={() => setIsCommandModalOpen(true)}
                      className="inline-flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2 text-xs font-semibold text-red-400 transition hover:bg-red-500/20 cursor-pointer"
                    >
                      <ShieldAlert className="size-3.5" />
                      <span>Bloqueio & Comandos</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setIsShareModalOpen(true)}
                    className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-semibold text-foreground transition hover:border-primary/40 cursor-pointer"
                  >
                    <Share2 className="size-3.5 text-primary" />
                    <span>Compartilhar Ao Vivo</span>
                  </button>

                  <Link
                    href="/dashboard/geofences"
                    className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-semibold text-muted-foreground transition hover:border-primary/40 hover:text-foreground"
                  >
                    <ShieldCheck className="size-3.5 text-emerald-400" />
                    <span>Cercas ({geofences.length})</span>
                  </Link>
                </div>
              </div>

              {actionToast && (
                <div
                  className={`rounded-lg px-3 py-2 text-xs font-medium ${
                    actionToast.kind === "ok"
                      ? "bg-emerald-500/15 text-emerald-400"
                      : "bg-red-500/15 text-red-400"
                  }`}
                >
                  {actionToast.text}
                </div>
              )}
            </div>
          ) : isLoading ? (
            <div
              aria-hidden="true"
              className="rounded-xl border border-border/60 bg-background/40 p-3.5 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="h-4 w-44 rounded bg-white/10 rideon-shimmer" />
              <div className="flex items-center gap-2">
                <div className="h-8 w-28 rounded-xl bg-white/5 rideon-shimmer" />
                <div className="h-8 w-36 rounded-xl bg-white/5 rideon-shimmer" />
                <div className="h-8 w-24 rounded-xl bg-white/5 rideon-shimmer" />
              </div>
            </div>
          ) : null}

          {/* Telemetry KPI Strip */}
          <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">
            <div className="py-1">
              <div className="flex items-center gap-2">
                <Activity className="size-4 text-primary" />
                <span className="text-xs font-medium text-muted-foreground">Velocidade Atual</span>
              </div>
              {isLoading ? (
                <div className="mt-2 space-y-1.5" aria-hidden="true">
                  <div className="h-8 w-24 rounded bg-white/10 rideon-shimmer" />
                  <div className="h-3 w-32 rounded bg-white/5 rideon-shimmer" />
                </div>
              ) : (
                <>
                  <p className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-foreground">
                    {speed}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {speed === "0 km/h" ? "Veículo estacionado" : "Em deslocamento"}
                  </p>
                </>
              )}
            </div>

            <div className="py-1">
              <div className="flex items-center gap-2">
                <BatteryCharging className="size-4 text-emerald-400" />
                <span className="text-xs font-medium text-muted-foreground">Bateria</span>
              </div>
              {isLoading ? (
                <div className="mt-2 space-y-1.5" aria-hidden="true">
                  <div className="h-8 w-20 rounded bg-white/10 rideon-shimmer" />
                  <div className="h-3 w-36 rounded bg-white/5 rideon-shimmer" />
                </div>
              ) : (
                <>
                  <p className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-emerald-400">
                    {battery}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {hasVehicle ? "Telemetria de alimentação" : "Aguardando sinal"}
                  </p>
                </>
              )}
            </div>

            <div className="py-1">
              <div className="flex items-center gap-2">
                {activeCommunicationFailure ? (
                  <AlertTriangle className="size-4 text-amber-400" />
                ) : (
                  <Zap className={`size-4 ${isIgnitionOn ? "text-emerald-400" : "text-amber-400"}`} />
                )}
                <span className="text-xs font-medium text-muted-foreground">Ignição</span>
              </div>
              {isLoading ? (
                <div className="mt-2 space-y-1.5" aria-hidden="true">
                  <div className="h-8 w-24 rounded bg-white/10 rideon-shimmer" />
                  <div className="h-3 w-28 rounded bg-white/5 rideon-shimmer" />
                </div>
              ) : (
                <>
                  <p
                    className={`mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight ${
                      activeCommunicationFailure
                        ? "text-amber-400"
                        : isIgnitionOn
                          ? "text-emerald-400"
                          : "text-amber-400"
                    }`}
                  >
                    {hasVehicle
                      ? activeCommunicationFailure
                        ? "Sem sinal"
                        : isIgnitionOn
                          ? "Ligada"
                          : "Desligada"
                      : "--"}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {activeCommunicationFailure
                      ? "Aguardando atualização de sinal"
                      : activeAnchor
                        ? "Âncora virtual armada (60m)"
                        : `${activeFenceCount} cercas ativas`}
                  </p>
                </>
              )}
            </div>

            <div className="py-1">
              <div className="flex items-center gap-2">
                <Radio className="size-4 text-sky-400" />
                <span className="text-xs font-medium text-muted-foreground">Rastreador</span>
              </div>
              {isLoading ? (
                <div className="mt-2 space-y-1.5" aria-hidden="true">
                  <div className="h-8 w-20 rounded bg-white/10 rideon-shimmer" />
                  <div className="h-3 w-36 rounded bg-white/5 rideon-shimmer" />
                </div>
              ) : (
                <>
                  <p className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-sky-400">
                    {hasVehicle ? (motorcycle?.device?.status === "active" ? "Online" : "Vinculado") : "--"}
                  </p>
                  <p className="mt-0.5 font-mono text-xs text-muted-foreground truncate">
                    {motorcycle?.device?.serial_number
                      ? `IMEI ${motorcycle.device.serial_number}`
                      : "Conexão IoT criptografada"}
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {hasVehicle && motorcycle?.id && (
        <>
          {isMapModalOpen && (
            <LiveTelemetryModal
              isOpen={isMapModalOpen}
              onClose={() => {
                setIsMapModalOpen(false);
                void loadProtectionSummary(motorcycle.id);
              }}
              motorcycleId={motorcycle.id}
              isAdmin={isMaster}
              canSendCommands={allowCommands}
              initialTab={modalInitialTab}
              initialSpeedKmh={rawSpeed}
              motorcycleInfo={{
                model: motorcycleModel,
                licensePlate: motorcyclePlate,
              }}
            />
          )}

          {allowCommands && isCommandModalOpen && (
            <CommandControlModal
              isOpen={isCommandModalOpen}
              onClose={() => setIsCommandModalOpen(false)}
              motorcycleId={motorcycle.id}
              vehicleLabel={`${motorcycleModel} (${motorcyclePlate || "sem placa"})`}
              currentSpeedKmh={rawSpeed}
              isAdmin={isMaster}
            />
          )}

          {isShareModalOpen && (
            <ShareLinkModal
              isOpen={isShareModalOpen}
              onClose={() => setIsShareModalOpen(false)}
              motorcycleId={motorcycle.id}
              vehicleLabel={`${motorcycleModel} (${motorcyclePlate || "sem placa"})`}
            />
          )}
        </>
      )}
    </DashboardShell>
  );
}
