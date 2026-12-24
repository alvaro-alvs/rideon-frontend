"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  Activity,
  BatteryCharging,
  Compass,
  Info,
  Loader2,
  LocateFixed,
  MapPin,
  MapPinOff,
  PanelRightClose,
  PanelRightOpen,
  Radar,
  Radio,
  RefreshCw,
  Route,
  Share2,
  ShieldAlert,
  Wifi,
  WifiOff,
  X,
  Zap,
} from "lucide-react";

import { GoogleMapView } from "./google-map-view";
import { ReverseAddress } from "@/app/components/reverse-address";
import { CommandControlPanel } from "./command-control-modal";
import { ShareLinkPanel } from "./share-link-modal";
import { GeofenceQuickPanel } from "./geofence-panel";
import { useMotorcycleLocation } from "@/hooks/use-motorcycle-location";
import { calculateDistanceMeters, isValidCoordinate } from "@/lib/geo";
import { consumeNdjsonStream } from "@/lib/ndjson-stream";
import { resolveWsUrl } from "@/lib/ws-url";
import { formatCompactDistance, formatTimeShort, type TripItem, type TripPoint } from "@/lib/trip-format";
import type { GeofenceEventItem, GeofenceItem } from "@/lib/types/protection";
import type { CommunicationFailure } from "@/lib/types/communication";
import type { TripPlaybackStatus } from "./trip-playback-overlay";

const RecentTripsGadget = dynamic(
  () => import("./recent-trips-gadget").then((mod) => mod.RecentTripsGadget),
  { ssr: false },
);

const TripPlaybackOverlay = dynamic(
  () => import("./trip-playback-overlay").then((mod) => mod.TripPlaybackOverlay),
  { ssr: false },
);

const EMPTY_GEOFENCES: ReadonlyArray<GeofenceItem> = [];
const EMPTY_HISTORY: ReadonlyArray<{ latitude: number; longitude: number }> = [];
const PLAYBACK_FIT_PADDING = { top: 76, right: 56, bottom: 215, left: 56 };
const CURRENT_ROUTE_FIT_PADDING = { top: 72, right: 56, bottom: 110, left: 56 };
const MOVING_SPEED_THRESHOLD_KMH = 3;
const MAX_CURRENT_ROUTE_POINTS = 5000;

interface CurrentRoutePoint {
  latitude: number;
  longitude: number;
  speed?: number;
  heading?: number;
  timestamp?: string;
}

interface CurrentTripApiResponse {
  active?: boolean;
  in_motion?: boolean;
  source?: string;
  trip?: TripItem | null;
}

interface LiveTelemetryModalProps {
  isOpen: boolean;
  onClose: () => void;
  motorcycleId?: string;
  isAdmin?: boolean;
  canSendCommands?: boolean;
  initialTab?: "telemetry" | "geofences" | "commands" | "share";
  initialSpeedKmh?: number;
  motorcycleInfo?: {
    model: string;
    licensePlate: string;
  };
}

export interface TelemetryPoint {
  event_id?: string;
  device_id?: string;
  motorcycle_id?: string;
  imei?: string;
  timestamp?: string;
  position: {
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

const NEUTRAL_POSITION: TelemetryPoint = {
  position: { latitude: 0, longitude: 0 },
};

function formatLastCommunication(timestamp?: string): string | null {
  if (!timestamp) return null;
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function LiveTelemetryModal(props: LiveTelemetryModalProps) {
  if (!props.isOpen) return null;
  return <LiveTelemetryModalContent {...props} />;
}

function LiveTelemetryModalContent({
  onClose,
  motorcycleId,
  isAdmin = false,
  canSendCommands = false,
  initialTab = "telemetry",
  initialSpeedKmh = 0,
  motorcycleInfo = { model: "Honda CG 160", licensePlate: "ABC1234" },
}: LiveTelemetryModalProps) {
  const locationState = useMotorcycleLocation(motorcycleId);

  const [connectionStatus, setConnectionStatus] = useState<
    "connecting" | "connected" | "disconnected" | "error"
  >("connecting");

  const [telemetry, setTelemetry] = useState<TelemetryPoint>(NEUTRAL_POSITION);
  const [geofences, setGeofences] = useState<GeofenceItem[]>([]);
  const [events, setEvents] = useState<GeofenceEventItem[]>([]);
  const [breachBanner, setBreachBanner] = useState<string | null>(null);
  const [anchorBusy, setAnchorBusy] = useState(false);
  const [activeTab, setActiveTab] = useState<"telemetry" | "geofences" | "commands" | "share">(
    initialTab === "commands" && !canSendCommands ? "telemetry" : initialTab,
  );
  const effectiveTab = !canSendCommands && activeTab === "commands" ? "telemetry" : activeTab;
  const [panelOpen, setPanelOpen] = useState(true);
  const seededRef = useRef(false);

  // Current route since last stop state (auto-enabled when opened in motion)
  const [showCurrentRoute, setShowCurrentRoute] = useState<boolean>(
    (initialSpeedKmh ?? 0) >= MOVING_SPEED_THRESHOLD_KMH,
  );
  const userToggledCurrentRouteRef = useRef(false);
  const currentRouteFetchedRef = useRef(false);
  const [currentRouteLoading, setCurrentRouteLoading] = useState(false);
  const [currentRoutePoints, setCurrentRoutePoints] = useState<CurrentRoutePoint[]>([]);
  const [currentRouteOrigin, setCurrentRouteOrigin] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [currentRouteStartedAt, setCurrentRouteStartedAt] = useState<string | null>(null);
  const [currentRouteDistanceMeters, setCurrentRouteDistanceMeters] = useState(0);
  const [currentRouteFitTrigger, setCurrentRouteFitTrigger] = useState(0);
  const [currentRouteInMotion, setCurrentRouteInMotion] = useState(
    (initialSpeedKmh ?? 0) >= MOVING_SPEED_THRESHOLD_KMH,
  );
  const currentRouteAbortRef = useRef<AbortController | null>(null);
  const liveBufferedPointsRef = useRef<CurrentRoutePoint[]>([]);

  const appendCurrentRoutePoint = useCallback((point: TelemetryPoint) => {
    const lat = point.position?.latitude;
    const lng = point.position?.longitude;
    if (!isValidCoordinate(lat, lng)) return;

    const entry: CurrentRoutePoint = {
      latitude: lat,
      longitude: lng,
      speed: point.motion?.speed,
      heading: point.motion?.heading,
      timestamp: point.timestamp,
    };

    const buf = liveBufferedPointsRef.current;
    const lastBuf = buf[buf.length - 1];
    if (!lastBuf || lastBuf.latitude !== lat || lastBuf.longitude !== lng) {
      buf.push(entry);
      if (buf.length > 500) buf.shift();
    }

    setCurrentRoutePoints((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.latitude === lat && last.longitude === lng) {
        return prev;
      }
      if (last) {
        const d = calculateDistanceMeters(last.latitude, last.longitude, lat, lng);
        if (d >= 1 && d < 50_000) {
          setCurrentRouteDistanceMeters((curr) => curr + d);
        }
      }
      const next = prev.length >= MAX_CURRENT_ROUTE_POINTS ? prev.slice(-(MAX_CURRENT_ROUTE_POINTS - 1)) : prev;
      return [...next, entry];
    });

    setCurrentRouteOrigin((prev) => prev ?? { latitude: lat, longitude: lng });
    if (point.motion?.speed != null && point.motion.speed >= MOVING_SPEED_THRESHOLD_KMH) {
      setCurrentRouteInMotion(true);
      if (!userToggledCurrentRouteRef.current) {
        setShowCurrentRoute(true);
      }
    }
  }, []);

  const fetchCurrentRoute = useCallback(
    async (targetId: string) => {
      currentRouteAbortRef.current?.abort();
      const controller = new AbortController();
      currentRouteAbortRef.current = controller;
      setCurrentRouteLoading(true);
      currentRouteFetchedRef.current = true;

      try {
        const res = await fetch(
          `/api/motorcycles/${encodeURIComponent(targetId)}/trips/current`,
          { cache: "no-store", signal: controller.signal },
        );
        if (!res.ok || controller.signal.aborted) return;

        const payload = (await res.json()) as CurrentTripApiResponse;
        if (controller.signal.aborted) return;

        const inMotion = Boolean(payload.in_motion);
        setCurrentRouteInMotion(inMotion);

        if (payload.active && payload.trip) {
          const t = payload.trip;
          const rawCoords =
            Array.isArray(t.coordinates) && t.coordinates.length > 0
              ? t.coordinates
              : [t.origin, t.destination].filter(Boolean);

          const basePoints: CurrentRoutePoint[] = rawCoords
            .filter((p): p is TripPoint => Boolean(p) && isValidCoordinate(p.latitude, p.longitude))
            .map((p) => ({
              latitude: p.latitude,
              longitude: p.longitude,
              speed: p.speed,
              heading: p.heading,
              timestamp: p.timestamp,
            }));

          // Merge any live packets received while the request was in flight
          const lastBase = basePoints[basePoints.length - 1];
          const lastBaseTs = lastBase?.timestamp ? Date.parse(lastBase.timestamp) : 0;
          let extraDist = 0;

          for (const livePt of liveBufferedPointsRef.current) {
            const liveTs = livePt.timestamp ? Date.parse(livePt.timestamp) : 0;
            if (lastBaseTs > 0 && liveTs > 0 && liveTs <= lastBaseTs) continue;
            const prev = basePoints[basePoints.length - 1];
            if (prev && prev.latitude === livePt.latitude && prev.longitude === livePt.longitude) {
              continue;
            }
            if (prev) {
              const d = calculateDistanceMeters(prev.latitude, prev.longitude, livePt.latitude, livePt.longitude);
              if (d >= 1 && d < 50_000) extraDist += d;
            }
            basePoints.push(livePt);
          }

          if (basePoints.length > 0) {
            setCurrentRoutePoints(basePoints.slice(-MAX_CURRENT_ROUTE_POINTS));
            setCurrentRouteOrigin({
              latitude: basePoints[0].latitude,
              longitude: basePoints[0].longitude,
            });
            setCurrentRouteStartedAt(t.started_at || basePoints[0].timestamp || null);
            setCurrentRouteDistanceMeters(Math.max(0, (t.distance_meters ?? 0) + extraDist));
          }

          if (!userToggledCurrentRouteRef.current && inMotion) {
            setShowCurrentRoute(true);
          }
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      } finally {
        if (!controller.signal.aborted) {
          setCurrentRouteLoading(false);
        }
      }
    },
    [],
  );

  const handleToggleCurrentRoute = useCallback(() => {
    userToggledCurrentRouteRef.current = true;
    setShowCurrentRoute((prev) => {
      const next = !prev;
      if (next && motorcycleId && !currentRouteFetchedRef.current) {
        void fetchCurrentRoute(motorcycleId);
      } else if (next && currentRoutePoints.length === 0 && motorcycleId) {
        void fetchCurrentRoute(motorcycleId);
      }
      return next;
    });
  }, [motorcycleId, currentRoutePoints.length, fetchCurrentRoute]);

  useEffect(() => {
    if (!motorcycleId) return;
    currentRouteFetchedRef.current = false;
    liveBufferedPointsRef.current = [];
    const timer = window.setTimeout(() => {
      void fetchCurrentRoute(motorcycleId);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      currentRouteAbortRef.current?.abort();
    };
  }, [motorcycleId, fetchCurrentRoute]);

  // Trip streaming playback state (reuses the live GoogleMapView instance)
  const [activeTrip, setActiveTrip] = useState<TripItem | null>(null);
  const [playbackPoints, setPlaybackPoints] = useState<TripPoint[]>([]);
  const [playbackStatus, setPlaybackStatus] = useState<TripPlaybackStatus>("idle");
  const [playbackProgress, setPlaybackProgress] = useState<{ loaded: number; total: number }>({
    loaded: 0,
    total: 0,
  });
  const [playbackError, setPlaybackError] = useState("");
  const [showTripInsights, setShowTripInsights] = useState(false);
  const [fitBoundsTrigger, setFitBoundsTrigger] = useState(0);
  const [liveReturnTrigger, setLiveReturnTrigger] = useState(0);
  const playbackAbortRef = useRef<AbortController | null>(null);

  const stopTripPlayback = useCallback(() => {
    playbackAbortRef.current?.abort();
    playbackAbortRef.current = null;
    setActiveTrip(null);
    setPlaybackPoints([]);
    setPlaybackStatus("idle");
    setPlaybackProgress({ loaded: 0, total: 0 });
    setPlaybackError("");
    setShowTripInsights(false);
    setLiveReturnTrigger((n) => n + 1);
  }, []);

  const startTripStream = useCallback(async (trip: TripItem) => {
    playbackAbortRef.current?.abort();
    const controller = new AbortController();
    playbackAbortRef.current = controller;

    setActiveTrip(trip);
    setPlaybackPoints([]);
    setPlaybackStatus("streaming");
    setPlaybackProgress({ loaded: 0, total: trip.point_count ?? 0 });
    setPlaybackError("");
    setShowTripInsights(false);

    let finishedWithError = false;

    try {
      await consumeNdjsonStream(
        `/api/trips/${encodeURIComponent(trip.id)}/stream?batch_size=12`,
        {
          signal: controller.signal,
          frameDelayMs: 28,
          onFrame: (frame) => {
            if (frame.type === "meta") {
              if (frame.trip) {
                setActiveTrip(frame.trip);
              }
              setPlaybackProgress((prev) => ({
                loaded: prev.loaded,
                total: frame.total ?? prev.total,
              }));
              return;
            }

            if (frame.type === "chunk" && Array.isArray(frame.points) && frame.points.length > 0) {
              const incoming = frame.points;
              setPlaybackPoints((prev) => [...prev, ...incoming]);
              setPlaybackProgress((prev) => ({
                loaded: frame.loaded ?? prev.loaded + incoming.length,
                total: Math.max(frame.total ?? prev.total, frame.loaded ?? 0),
              }));
              return;
            }

            if (frame.type === "done") {
              setPlaybackStatus("done");
              setPlaybackProgress((prev) => ({
                loaded: frame.loaded ?? prev.loaded,
                total: frame.total ?? prev.total,
              }));
              setShowTripInsights(true);
              setFitBoundsTrigger((n) => n + 1);
              return;
            }

            if (frame.type === "error") {
              finishedWithError = true;
              setPlaybackError(frame.message || "Falha ao reproduzir trajeto.");
              setPlaybackStatus("error");
            }
          },
        },
      );

      if (!controller.signal.aborted && !finishedWithError) {
        setPlaybackStatus((prev) => {
          if (prev === "streaming") {
            setShowTripInsights(true);
            setFitBoundsTrigger((n) => n + 1);
            return "done";
          }
          return prev;
        });
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      setPlaybackError(
        err instanceof Error ? err.message : "Não foi possível reproduzir o trajeto.",
      );
      setPlaybackStatus("error");
    }
  }, []);

  const handleSelectRecentTrip = useCallback(
    (trip: TripItem) => {
      if (activeTrip?.id === trip.id) {
        stopTripPlayback();
        return;
      }
      void startTripStream(trip);
    },
    [activeTrip?.id, startTripStream, stopTripPlayback],
  );

  const handleReplayActiveTrip = useCallback(() => {
    if (!activeTrip) return;
    void startTripStream(activeTrip);
  }, [activeTrip, startTripStream]);

  useEffect(() => {
    return () => {
      playbackAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (locationState.status === "ok" && !seededRef.current) {
      seededRef.current = true;
      setTelemetry(locationState.data);
      const speed = locationState.data.motion?.speed ?? 0;
      if (speed >= MOVING_SPEED_THRESHOLD_KMH && !userToggledCurrentRouteRef.current) {
        setShowCurrentRoute(true);
        setCurrentRouteInMotion(true);
      }
      if (isValidCoordinate(locationState.data.position.latitude, locationState.data.position.longitude)) {
        appendCurrentRoutePoint(locationState.data);
      }
    }
  }, [locationState, appendCurrentRoutePoint]);

  const loadGeofenceData = useCallback(async () => {
    if (!motorcycleId) return;
    const [gfRes, evRes] = await Promise.all([
      fetch(`/api/geofences?motorcycle_id=${motorcycleId}`, { cache: "no-store" }),
      fetch(`/api/geofences/events?motorcycle_id=${motorcycleId}&limit=15`, { cache: "no-store" }),
    ]);
    if (gfRes.ok) {
      const data = (await gfRes.json()) as { data?: GeofenceItem[] };
      setGeofences(Array.isArray(data.data) ? data.data : []);
    }
    if (evRes.ok) {
      const data = (await evRes.json()) as { data?: GeofenceEventItem[] };
      setEvents(Array.isArray(data.data) ? data.data : []);
    }
  }, [motorcycleId]);

  useEffect(() => {
    void loadGeofenceData();
  }, [loadGeofenceData]);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const intentionalCloseRef = useRef(false);
  const retryCountRef = useRef(0);
  const [reconnectTrigger, setReconnectTrigger] = useState(0);

  function mapToTelemetry(raw: Record<string, unknown>): TelemetryPoint | null {
    const pos = (raw.Position || raw.position) as Record<string, unknown> | undefined;
    if (!pos) return null;

    const motion = (raw.Motion || raw.motion) as Record<string, unknown> | undefined;
    const device = (raw.Device || raw.device) as Record<string, unknown> | undefined;

    const toNum = (val: unknown, fallback = 0): number => {
      const n = Number(val);
      return Number.isFinite(n) ? n : fallback;
    };

    return {
      event_id: (raw.EventID || raw.event_id || raw.eventId) as string | undefined,
      device_id: (raw.DeviceID || raw.device_id || raw.deviceId) as string | undefined,
      motorcycle_id: (raw.MotorcycleID || raw.motorcycle_id || raw.motorcycleId) as string | undefined,
      imei: (raw.IMEI || raw.imei) as string | undefined,
      timestamp: (raw.Timestamp || raw.timestamp) as string | undefined,
      position: {
        latitude: toNum(pos.Latitude ?? pos.latitude),
        longitude: toNum(pos.Longitude ?? pos.longitude),
        altitude: toNum(pos.Altitude ?? pos.altitude),
        accuracy: toNum(pos.Accuracy ?? pos.accuracy),
      },
      motion: motion
        ? {
            speed: toNum(motion.Speed ?? motion.speed),
            heading: toNum(motion.Heading ?? motion.heading),
            acceleration: toNum(motion.Acceleration ?? motion.acceleration),
          }
        : undefined,
      device: device
        ? {
            battery: toNum(device.Battery ?? device.battery),
            signal: toNum(device.Signal ?? device.signal),
            ignition:
              typeof (device.Ignition ?? device.ignition) === "boolean"
                ? ((device.Ignition ?? device.ignition) as boolean)
                : undefined,
          }
        : undefined,
    };
  }

  useEffect(() => {
    let isMounted = true;
    intentionalCloseRef.current = false;

    async function connect() {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }
      setConnectionStatus("connecting");

      try {
        const res = await fetch("/api/auth/token", { cache: "no-store" });
        if (!isMounted) return;
        if (!res.ok) {
          setConnectionStatus("error");
          return;
        }
        const data = await res.json();
        if (!isMounted || !data.token) {
          setConnectionStatus("error");
          return;
        }

        const wsUrl = resolveWsUrl(data.token);
        if (wsRef.current) {
          const oldWs = wsRef.current;
          wsRef.current = null;
          oldWs.onopen = null;
          oldWs.onmessage = null;
          oldWs.onerror = null;
          oldWs.onclose = null;
          oldWs.close();
        }

        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          if (!isMounted) return;
          retryCountRef.current = 0;
          setConnectionStatus("connected");
        };

        ws.onmessage = (event) => {
          try {
            const rawData = JSON.parse(event.data) as Record<string, unknown>;
            if (rawData.event_type === "geofence_event") {
              const evMoto = String(rawData.motorcycle_id || "").toLowerCase();
              if (!motorcycleId || evMoto === motorcycleId.toLowerCase()) {
                const ev = rawData.event as GeofenceEventItem | undefined;
                if (ev) {
                  setEvents((prev) => [ev, ...prev].slice(0, 20));
                  if (ev.event_type === "exit") {
                    setBreachBanner(`Alerta de Cerca: saiu de "${ev.geofence_name}"`);
                    setTimeout(() => setBreachBanner(null), 12000);
                  }
                }
              }
              return;
            }

            const mapped = mapToTelemetry(rawData);
            if (!mapped || !isMounted) return;

            const activeId = (motorcycleId || "").toLowerCase();
            const eventMotoId = (mapped.motorcycle_id || "").toLowerCase();
            if (activeId && eventMotoId && eventMotoId !== activeId) {
              return;
            }

            setTelemetry(mapped);
            if (isValidCoordinate(mapped.position.latitude, mapped.position.longitude)) {
              appendCurrentRoutePoint(mapped);
            }
          } catch {
            // ignore parse noise
          }
        };

        ws.onerror = () => {
          if (!isMounted || intentionalCloseRef.current) return;
          setConnectionStatus("error");
        };

        ws.onclose = () => {
          if (!isMounted) return;
          if (intentionalCloseRef.current) {
            setConnectionStatus("disconnected");
            return;
          }
          setConnectionStatus("error");
          if (retryCountRef.current < 5) {
            const delay = Math.min(1500 * Math.pow(1.8, retryCountRef.current), 10000);
            retryCountRef.current += 1;
            reconnectTimeoutRef.current = setTimeout(() => {
              if (isMounted && !intentionalCloseRef.current) {
                void connect();
              }
            }, delay);
          }
        };
      } catch {
        if (!isMounted || intentionalCloseRef.current) return;
        setConnectionStatus("error");
      }
    }

    void connect();
    return () => {
      isMounted = false;
      intentionalCloseRef.current = true;
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (wsRef.current) {
        const ws = wsRef.current;
        wsRef.current = null;
        ws.onopen = null;
        ws.onmessage = null;
        ws.onerror = null;
        ws.onclose = null;
        ws.close();
      }
    };
  }, [motorcycleId, reconnectTrigger, appendCurrentRoutePoint]);

  useEffect(() => {
    if (!motorcycleId) return;
    let active = true;

    const pollLocation = async () => {
      try {
        const res = await fetch(`/api/motorcycles/${motorcycleId}/location`, {
          cache: "no-store",
        });
        if (!active || !res.ok) return;
        const data = (await res.json()) as Record<string, unknown>;
        const mapped = mapToTelemetry(data);
        if (!active || !mapped) return;

        if (isValidCoordinate(mapped.position.latitude, mapped.position.longitude)) {
          setTelemetry((prev) => {
            const prevTime = prev.timestamp ? new Date(prev.timestamp).getTime() : 0;
            const nextTime = mapped.timestamp ? new Date(mapped.timestamp).getTime() : Date.now();
            return nextTime >= prevTime ? mapped : prev;
          });
          appendCurrentRoutePoint(mapped);
        }
      } catch {
        // silent
      }
    };

    void pollLocation();
    const interval = setInterval(() => void pollLocation(), 3500);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [motorcycleId, appendCurrentRoutePoint]);

  const handleToggleAnchor = async () => {
    if (!motorcycleId) return;
    setAnchorBusy(true);
    const activeAnchor = geofences.find((g) => g.kind === "anchor" && g.active);
    try {
      const res = await fetch(`/api/motorcycles/${motorcycleId}/anchor`, {
        method: activeAnchor ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: activeAnchor ? undefined : JSON.stringify({ active: true, radius_meters: 60 }),
      });
      if (res.ok) {
        await loadGeofenceData();
      }
    } finally {
      setAnchorBusy(false);
    }
  };

  const handleToggleFenceActive = async (fence: GeofenceItem) => {
    const res = await fetch(`/api/geofences/${fence.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !fence.active }),
    });
    if (res.ok) {
      await loadGeofenceData();
    }
  };

  const hasValidLocation = Boolean(
    telemetry && isValidCoordinate(telemetry.position?.latitude, telemetry.position?.longitude),
  );
  const isLoadingLocation =
    (locationState.status === "loading" || locationState.status === "idle") &&
    !seededRef.current &&
    !hasValidLocation;

  const currentSpeed = telemetry.motion?.speed ?? 0;
  const currentBattery = telemetry.device?.battery ?? 0;
  const currentSignal = telemetry.device?.signal ?? 0;
  const currentHeading = telemetry.motion?.heading ?? 0;
  const lastCommunication = formatLastCommunication(telemetry.timestamp);
  const hasActiveAnchor = geofences.some((g) => g.kind === "anchor" && g.active);
  const pulseMode = breachBanner ? "breach" : hasActiveAnchor ? "anchor" : "none";

  const isPlaybackActive = activeTrip !== null;
  const playbackLatestPoint =
    playbackPoints.length > 0 ? playbackPoints[playbackPoints.length - 1] : null;
  const playbackOriginPoint = useMemo(() => {
    if (!activeTrip) return null;
    if (playbackPoints.length > 0 && isValidCoordinate(playbackPoints[0].latitude, playbackPoints[0].longitude)) {
      return { latitude: playbackPoints[0].latitude, longitude: playbackPoints[0].longitude };
    }
    if (activeTrip.origin && isValidCoordinate(activeTrip.origin.latitude, activeTrip.origin.longitude)) {
      return { latitude: activeTrip.origin.latitude, longitude: activeTrip.origin.longitude };
    }
    return null;
  }, [activeTrip, playbackPoints]);

  const mapPosition = useMemo(() => {
    if (!isPlaybackActive) return telemetry.position;
    if (
      playbackLatestPoint &&
      isValidCoordinate(playbackLatestPoint.latitude, playbackLatestPoint.longitude)
    ) {
      return {
        latitude: playbackLatestPoint.latitude,
        longitude: playbackLatestPoint.longitude,
      };
    }
    if (
      activeTrip &&
      activeTrip.origin &&
      isValidCoordinate(activeTrip.origin.latitude, activeTrip.origin.longitude)
    ) {
      return {
        latitude: activeTrip.origin.latitude,
        longitude: activeTrip.origin.longitude,
      };
    }
    return telemetry.position;
  }, [isPlaybackActive, playbackLatestPoint, activeTrip, telemetry.position]);

  const mapHeading = isPlaybackActive
    ? (playbackLatestPoint?.heading ?? activeTrip?.origin?.heading ?? 0)
    : currentHeading;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-2 md:p-5 animate-in fade-in duration-200">
      <div className="relative flex h-full w-full max-w-7xl flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xl">
        {/* Modal Header */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-border bg-card px-4 md:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Radio className="size-5 animate-pulse" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="section-kicker">Cockpit em Tempo Real</span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                    connectionStatus === "connected"
                      ? "bg-emerald-500/10 text-emerald-500 border border-emerald-500/30"
                      : connectionStatus === "connecting"
                        ? "bg-amber-500/10 text-amber-500 border border-amber-500/30"
                        : "bg-red-500/10 text-red-500 border border-red-500/30"
                  }`}
                >
                  {connectionStatus === "connected" ? (
                    <>
                      <Wifi className="size-3" /> Ao Vivo
                    </>
                  ) : connectionStatus === "connecting" ? (
                    <>
                      <Zap className="size-3 animate-spin" /> Conectando
                    </>
                  ) : (
                    <>
                      <WifiOff className="size-3" /> Offline
                    </>
                  )}
                </span>
                {hasActiveAnchor && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-400">
                    <Radar className="size-3 animate-pulse" /> Âncora Armada
                  </span>
                )}
                {(connectionStatus === "error" || connectionStatus === "disconnected") && (
                  <button
                    type="button"
                    onClick={() => {
                      retryCountRef.current = 0;
                      intentionalCloseRef.current = false;
                      setReconnectTrigger((n) => n + 1);
                    }}
                    className="inline-flex items-center gap-1 rounded border border-red-500/40 bg-red-500/10 px-2 py-0.5 text-[10px] font-bold text-red-400 hover:bg-red-500/20 cursor-pointer"
                  >
                    <RefreshCw className="size-2.5" /> Reconectar
                  </button>
                )}
              </div>
              <h2 className="truncate text-sm font-bold uppercase text-foreground md:text-base">
                {motorcycleInfo.model} •{" "}
                <span className="text-muted-foreground">{motorcycleInfo.licensePlate}</span>
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPanelOpen((v) => !v)}
              title={panelOpen ? "Recolher painel tático" : "Abrir painel tático"}
              className="hidden lg:inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
            >
              {panelOpen ? <PanelRightClose className="size-4" /> : <PanelRightOpen className="size-4" />}
              <span>{panelOpen ? "Ocultar Painel" : "Controles"}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex size-10 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
              aria-label="Fechar monitoramento"
            >
              <X className="size-5" />
            </button>
          </div>
        </div>

        {/* Split Content: Map + Tactical Side Panel */}
        <div className="flex flex-1 flex-col lg:flex-row overflow-hidden">
          {/* Map Area */}
          <div className="relative flex-1 bg-black overflow-hidden min-h-[300px]">
            {breachBanner && (
              <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 rounded-full border border-red-500 bg-red-600/95 px-4 py-2 text-xs font-bold text-white shadow-2xl animate-bounce">
                <ShieldAlert className="size-4" />
                <span>{breachBanner}</span>
              </div>
            )}

            {isLoadingLocation ? (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-background/90 backdrop-blur-sm">
                <span className="relative flex size-10">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-40" />
                  <span className="relative inline-flex size-10 items-center justify-center rounded-full bg-primary/10">
                    <MapPin className="size-5 text-primary" />
                  </span>
                </span>
                <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                  Consultando última localização...
                </p>
              </div>
            ) : !hasValidLocation ? (
              <div className="relative flex h-full w-full flex-col items-center justify-center p-6 text-center bg-card/40 overflow-y-auto">
                <div className="relative mb-4 flex size-16 items-center justify-center rounded-2xl border border-primary/30 bg-primary/10 text-primary">
                  <MapPinOff className="size-8" />
                </div>
                <h3 className="text-lg font-bold uppercase text-foreground">
                  Rastreador aguardando sinal GPS
                </h3>
                <p className="mt-2 max-w-md text-xs text-muted-foreground">
                  Assim que o equipamento enviar coordenadas ao ar livre, o mapa e as cercas aparecerão aqui em tempo real.
                </p>
                <div className="mt-4 flex items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-2 text-[11px] text-muted-foreground">
                  <Info className="size-4 text-primary shrink-0" />
                  <span>
                    {canSendCommands
                      ? "Os comandos e compartilhamento seguem disponíveis no painel ao lado."
                      : "As cercas e compartilhamento seguem disponíveis no painel ao lado."}
                  </span>
                </div>
              </div>
            ) : (
              <>
                <GoogleMapView
                  position={mapPosition}
                  heading={mapHeading}
                  originPosition={
                    isPlaybackActive
                      ? playbackOriginPoint
                      : showCurrentRoute
                        ? currentRouteOrigin
                        : null
                  }
                  originTitle={
                    isPlaybackActive
                      ? "Partida do trajeto"
                      : "Ponto de partida (última parada)"
                  }
                  history={
                    isPlaybackActive
                      ? playbackPoints
                      : showCurrentRoute
                        ? currentRoutePoints
                        : EMPTY_HISTORY
                  }
                  geofences={isPlaybackActive ? EMPTY_GEOFENCES : geofences}
                  pulseMode={isPlaybackActive ? "none" : pulseMode}
                  polylineColor={isPlaybackActive ? "#38bdf8" : "#ef251b"}
                  followPosition={!isPlaybackActive || playbackStatus === "streaming"}
                  fitBoundsPoints={
                    isPlaybackActive
                      ? playbackPoints
                      : showCurrentRoute
                        ? currentRoutePoints
                        : null
                  }
                  fitBoundsTrigger={
                    isPlaybackActive ? fitBoundsTrigger : currentRouteFitTrigger
                  }
                  fitBoundsPadding={
                    isPlaybackActive ? PLAYBACK_FIT_PADDING : CURRENT_ROUTE_FIT_PADDING
                  }
                  transitionKey={isPlaybackActive ? undefined : liveReturnTrigger}
                  gestureHandling="greedy"
                />

                {/* Top-Right Current Route Toggle Pill (hidden during saved trip playback) */}
                {!isPlaybackActive && (
                  <div className="pointer-events-none absolute top-3 right-3 z-20 flex items-center gap-1.5 max-w-[calc(100%-24px)]">
                    <button
                      type="button"
                      onClick={handleToggleCurrentRoute}
                      aria-pressed={showCurrentRoute}
                      title="Exibir ou ocultar o trajeto desde a última parada"
                      className={`pointer-events-auto inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-semibold shadow-lg backdrop-blur-md transition cursor-pointer ${
                        showCurrentRoute
                          ? "border-emerald-400/60 bg-zinc-950/90 text-emerald-100 ring-1 ring-emerald-400/30"
                          : "border-white/15 bg-zinc-950/80 text-zinc-200 hover:border-primary/60 hover:bg-zinc-900/90"
                      }`}
                    >
                      {currentRouteLoading ? (
                        <Loader2 className="size-3.5 animate-spin text-emerald-400" />
                      ) : (
                        <Route
                          className={`size-3.5 ${
                            showCurrentRoute ? "text-emerald-400" : "text-primary"
                          }`}
                        />
                      )}
                      <span>Trajeto atual</span>
                      {showCurrentRoute && (
                        <span className="rounded-full bg-emerald-400/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                          {currentRoutePoints.length > 0
                            ? currentRouteDistanceMeters >= 10
                              ? formatCompactDistance(currentRouteDistanceMeters)
                              : currentRouteStartedAt
                                ? `Desde ${formatTimeShort(currentRouteStartedAt)}`
                                : "Ativo"
                            : "Aguardando saída"}
                        </span>
                      )}
                    </button>

                    {showCurrentRoute && currentRoutePoints.length >= 2 && (
                      <button
                        type="button"
                        onClick={() => setCurrentRouteFitTrigger((n) => n + 1)}
                        title="Enquadrar percurso atual no mapa"
                        className="pointer-events-auto inline-flex items-center gap-1 rounded-full border border-white/15 bg-zinc-950/85 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-200 shadow-lg backdrop-blur-md transition hover:border-emerald-400/60 hover:text-white cursor-pointer"
                      >
                        <LocateFixed className="size-3.5 text-emerald-400" />
                        <span className="hidden sm:inline">Enquadrar</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Floating Lazy-Loaded Recent Trips Gadget */}
                <RecentTripsGadget
                  motorcycleId={motorcycleId}
                  activeTripId={activeTrip?.id ?? null}
                  isStreaming={playbackStatus === "streaming"}
                  onSelectTrip={handleSelectRecentTrip}
                />

                {/* Trip Playback Visual Indicator + Insights Popup */}
                {activeTrip && (
                  <TripPlaybackOverlay
                    trip={activeTrip}
                    points={playbackPoints}
                    status={playbackStatus}
                    progress={playbackProgress}
                    errorMessage={playbackError}
                    showInsights={showTripInsights}
                    onToggleInsights={setShowTripInsights}
                    onReplay={handleReplayActiveTrip}
                    onExit={stopTripPlayback}
                  />
                )}

                {/* Bottom Address Pill (hidden during trip playback to keep map uncluttered) */}
                {!isPlaybackActive && (
                  <div className="absolute bottom-3 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card/90 px-3 py-2 backdrop-blur-md text-xs">
                    <div className="flex min-w-0 items-center gap-2">
                      <MapPin className="size-3.5 shrink-0 text-primary" />
                      <ReverseAddress
                        latitude={telemetry.position.latitude}
                        longitude={telemetry.position.longitude}
                        className="truncate text-[11px] text-foreground/90"
                      />
                    </div>
                    {lastCommunication && (
                      <span className="text-[11px] text-muted-foreground">
                        Última comunicação:{" "}
                        <strong className="text-foreground">
                          {lastCommunication}
                        </strong>
                      </span>
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Tactical Side Panel */}
          {panelOpen && (
            <aside className="w-full lg:w-[390px] shrink-0 border-t lg:border-t-0 lg:border-l border-border bg-card flex flex-col max-h-[48vh] lg:max-h-none">
              {/* Tabs */}
              <div
                className={`grid ${
                  canSendCommands ? "grid-cols-4" : "grid-cols-3"
                } border-b border-border bg-background/40 p-1.5 gap-1`}
              >
                {[
                  { id: "telemetry" as const, label: "Ao Vivo", icon: Activity },
                  { id: "geofences" as const, label: "Cercas", icon: Radar },
                  ...(canSendCommands
                    ? [{ id: "commands" as const, label: "Comandos", icon: ShieldAlert }]
                    : []),
                  { id: "share" as const, label: "Enviar", icon: Share2 },
                ].map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-[11px] font-bold transition cursor-pointer ${
                      effectiveTab === id
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                    }`}
                  >
                    <Icon className="size-3.5" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto p-4">
                {effectiveTab === "telemetry" && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="rounded-xl border border-border bg-background/50 p-3">
                        <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-muted-foreground">
                          <Activity className="size-3.5 text-primary" /> Velocidade
                        </span>
                        <p className="mt-1 text-xl font-bold text-foreground">
                          {currentSpeed.toFixed(0)} <span className="text-xs font-normal text-muted-foreground">km/h</span>
                        </p>
                      </div>
                      <div className="rounded-xl border border-border bg-background/50 p-3">
                        <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-muted-foreground">
                          <BatteryCharging className="size-3.5 text-emerald-400" /> Bateria
                        </span>
                        <p className="mt-1 text-xl font-bold text-emerald-400">
                          {currentBattery}%
                        </p>
                      </div>
                      <div className="rounded-xl border border-border bg-background/50 p-3">
                        <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-muted-foreground">
                          <Radio className="size-3.5 text-sky-400" /> Sinal GPRS
                        </span>
                        <p className="mt-1 text-xl font-bold text-foreground">
                          {currentSignal} <span className="text-xs font-normal text-muted-foreground">/ 5</span>
                        </p>
                      </div>
                      <div className="rounded-xl border border-border bg-background/50 p-3">
                        <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-muted-foreground">
                          <Compass className="size-3.5 text-amber-400" /> Direção
                        </span>
                        <p className="mt-1 text-xl font-bold text-foreground">
                          {currentHeading.toFixed(0)}°
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl border border-border bg-background/50 p-3 text-xs space-y-1.5">
                      <div className="flex justify-between gap-2">
                        <span className="text-muted-foreground">Última comunicação</span>
                        <strong className="font-mono text-right text-foreground">
                          {lastCommunication ?? "--"}
                        </strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Ignição (ACC)</span>
                        <strong className={telemetry.device?.ignition ? "text-emerald-400" : "text-amber-400"}>
                          {telemetry.device?.ignition == null ? "--" : telemetry.device.ignition ? "Ligada" : "Desligada"}
                        </strong>
                      </div>
                      {telemetry.imei && (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">IMEI</span>
                          <span className="font-mono text-foreground">{telemetry.imei}</span>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Cercas ativas</span>
                        <strong className="text-foreground">
                          {geofences.filter((g) => g.active).length}
                        </strong>
                      </div>
                    </div>

                    {/* Synced toggle card for current trip route since last stop */}
                    <button
                      type="button"
                      onClick={handleToggleCurrentRoute}
                      aria-pressed={showCurrentRoute}
                      className={`w-full rounded-xl border p-3 text-left transition cursor-pointer ${
                        showCurrentRoute
                          ? "border-emerald-500/45 bg-emerald-500/10"
                          : "border-border bg-background/50 hover:border-primary/40"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {currentRouteLoading ? (
                            <Loader2 className="size-4 shrink-0 animate-spin text-emerald-400" />
                          ) : (
                            <Route
                              className={`size-4 shrink-0 ${
                                showCurrentRoute ? "text-emerald-400" : "text-muted-foreground"
                              }`}
                            />
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-foreground">
                              Trajeto do percurso atual
                            </p>
                            <p className="text-[11px] text-muted-foreground truncate">
                              {showCurrentRoute && currentRouteStartedAt
                                ? `Desde ${formatTimeShort(currentRouteStartedAt)} • ${formatCompactDistance(currentRouteDistanceMeters)}`
                                : currentRouteInMotion
                                  ? "Em movimento • desde a última parada"
                                  : "Exibir percurso desde a última parada"}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                            showCurrentRoute
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-secondary text-muted-foreground"
                          }`}
                        >
                          {showCurrentRoute ? "Ativo" : "Off"}
                        </span>
                      </div>
                    </button>
                  </div>
                )}

                {effectiveTab === "geofences" && (
                  <GeofenceQuickPanel
                    geofences={geofences}
                    events={events}
                    anchorBusy={anchorBusy}
                    onToggleAnchor={handleToggleAnchor}
                    onToggleFenceActive={handleToggleFenceActive}
                  />
                )}

                {canSendCommands && effectiveTab === "commands" && motorcycleId && (
                  <CommandControlPanel
                    motorcycleId={motorcycleId}
                    currentSpeedKmh={currentSpeed}
                    isAdmin={isAdmin}
                    compact
                  />
                )}

                {effectiveTab === "share" && motorcycleId && (
                  <ShareLinkPanel motorcycleId={motorcycleId} compact />
                )}
              </div>
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
