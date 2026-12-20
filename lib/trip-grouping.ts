import { calculateDistanceMeters, isValidCoordinate } from "./geo";
import type { TripItem, TripPoint } from "./trip-format";

export type DateFilterPreset = "all" | "today" | "yesterday" | "7d" | "custom";

export interface CustomDateRange {
  from: string; // YYYY-MM-DD or ""
  to: string; // YYYY-MM-DD or ""
}

export interface ResolvedDateRange {
  from?: string; // RFC3339 ISO string
  to?: string; // RFC3339 ISO string
  fromMs?: number;
  toMs?: number;
  label: string;
}

export interface VehicleRef {
  id?: string;
  nickname?: string;
  license_plate?: string;
  brand?: string;
  model?: string;
  year?: number;
}

export type TripEntry =
  | {
      kind: "single";
      id: string;
      trip: TripItem;
      sortTimeMs: number;
      totalDistanceMeters: number;
      totalDurationSeconds: number;
    }
  | {
      kind: "round_trip";
      id: string;
      outbound: TripItem;
      returnTrip: TripItem;
      sortTimeMs: number;
      totalDistanceMeters: number;
      totalDurationSeconds: number;
      dwellSeconds: number;
    };

export interface VehicleTripGroup {
  vehicleId: string;
  vehicleLabel: string;
  vehiclePlate?: string;
  vehicleSublabel?: string;
  entries: TripEntry[];
  rawTripCount: number;
  roundTripCount: number;
  totalDistanceMeters: number;
  totalDurationSeconds: number;
  latestTripMs: number;
}

const ROUND_TRIP_PLACE_RADIUS_METERS = 450;
const ROUND_TRIP_MAX_GAP_MS = 24 * 60 * 60 * 1000;
const ROUND_TRIP_MIN_GAP_MS = -5 * 60 * 1000; // tolerate small GPS clock skew

function parseLocalDateInput(yyyyMmDd: string): Date | null {
  const trimmed = yyyyMmDd.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const d = new Date(year, month - 1, day);
  if (
    Number.isNaN(d.getTime()) ||
    d.getFullYear() !== year ||
    d.getMonth() !== month - 1 ||
    d.getDate() !== day
  ) {
    return null;
  }
  return d;
}

export function formatLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatPtBrShortDate(date: Date): string {
  const d = String(date.getDate()).padStart(2, "0");
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const y = date.getFullYear();
  return `${d}/${m}/${y}`;
}

/**
 * Resolves a date filter preset (Hoje, Ontem, 7 dias, Todos, Definir)
 * into RFC3339 boundaries in the user's local timezone.
 */
export function resolveDateFilterRange(
  preset: DateFilterPreset,
  customRange: CustomDateRange,
  now = new Date(),
): ResolvedDateRange {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  if (preset === "all") {
    return { label: "Todos os períodos" };
  }

  if (preset === "today") {
    return {
      from: startOfToday.toISOString(),
      to: endOfToday.toISOString(),
      fromMs: startOfToday.getTime(),
      toMs: endOfToday.getTime(),
      label: `Hoje (${formatPtBrShortDate(startOfToday)})`,
    };
  }

  if (preset === "yesterday") {
    const startOfYesterday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - 1,
      0,
      0,
      0,
      0,
    );
    const endOfYesterday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - 1,
      23,
      59,
      59,
      999,
    );
    return {
      from: startOfYesterday.toISOString(),
      to: endOfYesterday.toISOString(),
      fromMs: startOfYesterday.getTime(),
      toMs: endOfYesterday.getTime(),
      label: `Ontem (${formatPtBrShortDate(startOfYesterday)})`,
    };
  }

  if (preset === "7d") {
    const startOf7d = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - 6,
      0,
      0,
      0,
      0,
    );
    return {
      from: startOf7d.toISOString(),
      to: endOfToday.toISOString(),
      fromMs: startOf7d.getTime(),
      toMs: endOfToday.getTime(),
      label: `Últimos 7 dias`,
    };
  }

  // Custom date range ("Definir")
  const parsedFrom = parseLocalDateInput(customRange.from);
  const parsedTo = parseLocalDateInput(customRange.to);

  if (!parsedFrom && !parsedTo) {
    return { label: "Período personalizado" };
  }

  let startDate = parsedFrom ?? parsedTo!;
  let endDate = parsedTo ?? parsedFrom!;

  if (startDate.getTime() > endDate.getTime()) {
    const tmp = startDate;
    startDate = endDate;
    endDate = tmp;
  }

  const startBoundary = new Date(
    startDate.getFullYear(),
    startDate.getMonth(),
    startDate.getDate(),
    0,
    0,
    0,
    0,
  );
  const endBoundary = new Date(
    endDate.getFullYear(),
    endDate.getMonth(),
    endDate.getDate(),
    23,
    59,
    59,
    999,
  );

  const label =
    startDate.getTime() === endDate.getTime()
      ? formatPtBrShortDate(startDate)
      : `${formatPtBrShortDate(startDate)} — ${formatPtBrShortDate(endDate)}`;

  return {
    from: startBoundary.toISOString(),
    to: endBoundary.toISOString(),
    fromMs: startBoundary.getTime(),
    toMs: endBoundary.getTime(),
    label,
  };
}

export function isTimestampInRange(isoDate: string, range: ResolvedDateRange): boolean {
  if (range.fromMs === undefined && range.toMs === undefined) return true;
  const ts = new Date(isoDate).getTime();
  if (Number.isNaN(ts)) return false;
  if (range.fromMs !== undefined && ts < range.fromMs) return false;
  if (range.toMs !== undefined && ts > range.toMs) return false;
  return true;
}

function normalizeAddress(addr?: string): string {
  if (!addr) return "";
  return addr
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isSamePlace(
  pointA: TripPoint | undefined,
  addrA: string | undefined,
  pointB: TripPoint | undefined,
  addrB: string | undefined,
  radiusMeters = ROUND_TRIP_PLACE_RADIUS_METERS,
): boolean {
  const validA = pointA && isValidCoordinate(pointA.latitude, pointA.longitude);
  const validB = pointB && isValidCoordinate(pointB.latitude, pointB.longitude);

  if (validA && validB) {
    const dist = calculateDistanceMeters(
      pointA.latitude,
      pointA.longitude,
      pointB.latitude,
      pointB.longitude,
    );
    if (dist <= radiusMeters) return true;
  }

  const normA = normalizeAddress(addrA);
  const normB = normalizeAddress(addrB);
  if (normA.length >= 4 && normB.length >= 4 && normA === normB) {
    return true;
  }

  return false;
}

function getTripTimestampMs(iso: string | undefined): number {
  if (!iso) return 0;
  const ms = new Date(iso).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

function canFormRoundTrip(outbound: TripItem, returnTrip: TripItem): boolean {
  if (outbound.motorcycle_id !== returnTrip.motorcycle_id) return false;

  const outboundEndMs = getTripTimestampMs(outbound.ended_at || outbound.started_at);
  const returnStartMs = getTripTimestampMs(returnTrip.started_at || returnTrip.ended_at);
  if (outboundEndMs <= 0 || returnStartMs <= 0) return false;

  const gapMs = returnStartMs - outboundEndMs;
  if (gapMs < ROUND_TRIP_MIN_GAP_MS || gapMs > ROUND_TRIP_MAX_GAP_MS) {
    return false;
  }

  // Avoid pairing two closed-loop trips that started and ended at the exact same spot
  const outboundIsLoop = isSamePlace(
    outbound.origin,
    outbound.origin_address,
    outbound.destination,
    outbound.destination_address,
  );
  if (outboundIsLoop) return false;

  // Outbound destination ≈ Return origin (departed from where it arrived)
  const departedFromDestination = isSamePlace(
    outbound.destination,
    outbound.destination_address,
    returnTrip.origin,
    returnTrip.origin_address,
  );
  if (!departedFromDestination) return false;

  // Return destination ≈ Outbound origin (returned to original starting point)
  const returnedToOrigin = isSamePlace(
    outbound.origin,
    outbound.origin_address,
    returnTrip.destination,
    returnTrip.destination_address,
  );

  return returnedToOrigin;
}

/**
 * Groups consecutive outbound + return trips (Ida e Volta) for a single vehicle's trips.
 * Returns entries sorted newest-first.
 */
export function groupRoundTrips(trips: TripItem[], enabled = true): TripEntry[] {
  if (trips.length === 0) return [];

  if (!enabled) {
    return [...trips]
      .map<TripEntry>((trip) => ({
        kind: "single",
        id: trip.id,
        trip,
        sortTimeMs: getTripTimestampMs(trip.ended_at || trip.started_at),
        totalDistanceMeters: Math.max(0, trip.distance_meters || 0),
        totalDurationSeconds: Math.max(0, trip.duration_seconds || 0),
      }))
      .sort((a, b) => b.sortTimeMs - a.sortTimeMs);
  }

  // Sort chronologically ascending to pair outbound (earlier) with return (later)
  const chronological = [...trips].sort((a, b) => {
    const startDiff = getTripTimestampMs(a.started_at) - getTripTimestampMs(b.started_at);
    if (startDiff !== 0) return startDiff;
    return getTripTimestampMs(a.ended_at) - getTripTimestampMs(b.ended_at);
  });

  const entries: TripEntry[] = [];
  let i = 0;

  while (i < chronological.length) {
    const current = chronological[i];
    const next = chronological[i + 1];

    if (next && canFormRoundTrip(current, next)) {
      const outboundEndMs = getTripTimestampMs(current.ended_at || current.started_at);
      const returnStartMs = getTripTimestampMs(next.started_at || next.ended_at);
      const dwellSeconds = Math.max(0, Math.round((returnStartMs - outboundEndMs) / 1000));

      entries.push({
        kind: "round_trip",
        id: `${current.id}__${next.id}`,
        outbound: current,
        returnTrip: next,
        sortTimeMs: getTripTimestampMs(next.ended_at || next.started_at),
        totalDistanceMeters:
          Math.max(0, current.distance_meters || 0) + Math.max(0, next.distance_meters || 0),
        totalDurationSeconds:
          Math.max(0, current.duration_seconds || 0) + Math.max(0, next.duration_seconds || 0),
        dwellSeconds,
      });
      i += 2;
    } else {
      entries.push({
        kind: "single",
        id: current.id,
        trip: current,
        sortTimeMs: getTripTimestampMs(current.ended_at || current.started_at),
        totalDistanceMeters: Math.max(0, current.distance_meters || 0),
        totalDurationSeconds: Math.max(0, current.duration_seconds || 0),
      });
      i += 1;
    }
  }

  return entries.sort((a, b) => b.sortTimeMs - a.sortTimeMs);
}

function buildVehicleHeader(
  vehicleId: string,
  vehicle: VehicleRef | undefined,
  sampleTrip: TripItem,
): { label: string; plate?: string; sublabel?: string } {
  const plate = vehicle?.license_plate?.trim() || sampleTrip.vehicle_plate?.trim() || undefined;
  const nickname = vehicle?.nickname?.trim();
  const brandModel = [vehicle?.brand?.trim(), vehicle?.model?.trim()].filter(Boolean).join(" ");
  const tripModel = sampleTrip.vehicle_model?.trim();

  if (nickname) {
    return {
      label: nickname,
      plate,
      sublabel: brandModel || tripModel || undefined,
    };
  }

  if (brandModel) {
    return {
      label: brandModel,
      plate,
      sublabel: vehicle?.year ? String(vehicle.year) : undefined,
    };
  }

  if (tripModel) {
    return {
      label: tripModel,
      plate,
    };
  }

  if (plate) {
    return {
      label: plate,
      plate,
    };
  }

  return {
    label: `Veículo ${vehicleId.slice(0, 6)}`,
  };
}

/**
 * Separates trips by vehicle, optionally grouping round trips within each vehicle,
 * and computes per-vehicle summary metrics. Sorted by most recent trip descending.
 */
export function groupTripsByVehicle(
  trips: TripItem[],
  vehicles: VehicleRef[],
  roundTripGroupingEnabled = true,
): VehicleTripGroup[] {
  if (trips.length === 0) return [];

  const vehicleMap = new Map<string, VehicleRef>();
  for (const v of vehicles) {
    if (v.id) vehicleMap.set(v.id, v);
  }

  const buckets = new Map<string, TripItem[]>();
  for (const trip of trips) {
    const key = trip.motorcycle_id || "unknown";
    const list = buckets.get(key);
    if (list) {
      list.push(trip);
    } else {
      buckets.set(key, [trip]);
    }
  }

  const groups: VehicleTripGroup[] = [];

  for (const [vehicleId, vehicleTrips] of buckets.entries()) {
    const entries = groupRoundTrips(vehicleTrips, roundTripGroupingEnabled);
    const roundTripCount = entries.filter((e) => e.kind === "round_trip").length;
    const totalDistanceMeters = vehicleTrips.reduce(
      (sum, t) => sum + Math.max(0, t.distance_meters || 0),
      0,
    );
    const totalDurationSeconds = vehicleTrips.reduce(
      (sum, t) => sum + Math.max(0, t.duration_seconds || 0),
      0,
    );
    const latestTripMs = entries.length > 0 ? entries[0].sortTimeMs : 0;
    const header = buildVehicleHeader(vehicleId, vehicleMap.get(vehicleId), vehicleTrips[0]);

    groups.push({
      vehicleId,
      vehicleLabel: header.label,
      vehiclePlate: header.plate,
      vehicleSublabel: header.sublabel,
      entries,
      rawTripCount: vehicleTrips.length,
      roundTripCount,
      totalDistanceMeters,
      totalDurationSeconds,
      latestTripMs,
    });
  }

  return groups.sort((a, b) => b.latestTripMs - a.latestTripMs);
}
