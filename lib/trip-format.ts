import { calculateDistanceMeters, isValidCoordinate } from "@/lib/geo";

export interface TripPoint {
  latitude: number;
  longitude: number;
  speed: number;
  heading?: number;
  timestamp: string;
}

export interface TripItem {
  id: string;
  tenant_id?: string;
  motorcycle_id: string;
  rider_id?: string;
  device_id?: string;
  imei?: string;
  vehicle_model?: string;
  vehicle_plate?: string;
  status: string;
  started_at: string;
  ended_at: string;
  duration_seconds: number;
  distance_meters: number;
  max_speed: number;
  avg_speed: number;
  origin: TripPoint;
  destination: TripPoint;
  origin_address?: string;
  destination_address?: string;
  coordinates?: TripPoint[];
  point_count: number;
  created_at: string;
  updated_at: string;
}

/**
 * Formats a date concisely as "Hoje", "Ontem", or "d/M/yy" (e.g. "9/12/26").
 */
export function formatConciseDate(isoDate: string, now = new Date()): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "--";

  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const targetDay = startOfDay(date).getTime();
  const today = startOfDay(now).getTime();
  const yesterday = today - 24 * 60 * 60 * 1000;

  if (targetDay === today) return "Hoje";
  if (targetDay === yesterday) return "Ontem";

  const day = date.getDate();
  const month = date.getMonth() + 1;
  const yearShort = String(date.getFullYear()).slice(-2);
  return `${day}/${month}/${yearShort}`;
}

export function formatTimeShort(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "--:--";
  return date.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatTimeWithSeconds(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "--:--:--";
  return date.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function formatTripTimeRange(startedAt: string, endedAt: string): string {
  return `${formatTimeShort(startedAt)} - ${formatTimeShort(endedAt)}`;
}

export function formatPlaceLabel(
  address?: string,
  fallback = "Local não identificado",
): string {
  const trimmed = address?.trim();
  if (trimmed) return trimmed;
  return fallback;
}

export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return "0 m";
  if (meters < 1000) return `${Math.round(meters)} m`;
  const km = meters / 1000;
  return `${km.toLocaleString("pt-BR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} km`;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "< 1 min";
  const rounded = Math.round(seconds);
  if (rounded < 60) return `${rounded} s`;
  const mins = Math.floor(rounded / 60);
  if (mins < 60) return `${mins} min`;
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0 ? `${hours}h ${remMins}min` : `${hours}h`;
}

export function formatSpeedLabel(speed?: number | null): string {
  const rounded = Math.round(speed ?? 0);
  return rounded > 0 ? `${rounded} km/h` : "Parado";
}

export function computeCumulativeDistances(points: TripPoint[]): number[] {
  const distances: number[] = [];
  let total = 0;
  let prevValid: TripPoint | null = null;

  for (const pt of points) {
    const valid = isValidCoordinate(pt.latitude, pt.longitude);
    if (valid && prevValid) {
      total += calculateDistanceMeters(
        prevValid.latitude,
        prevValid.longitude,
        pt.latitude,
        pt.longitude,
      );
    }
    if (valid) {
      prevValid = pt;
    }
    distances.push(total);
  }

  return distances;
}

export function formatCoordinatePair(lat: number, lon: number, decimals = 6): string {
  return `${lat.toFixed(decimals)}, ${lon.toFixed(decimals)}`;
}

/**
 * Formats a trip timestamp as compact relative time for floating map pills:
 * - < 1 min: "Agora"
 * - < 60 min: "Há 23min"
 * - Same day (>= 60 min): "Há 3h"
 * - Yesterday: "Ontem, 17:59"
 * - 2+ days ago: "Há 13 dias"
 */
export function formatRelativeTripTime(isoDate: string, now = new Date()): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "--";

  const diffMs = Math.max(0, now.getTime() - date.getTime());
  const diffMins = Math.floor(diffMs / 60_000);

  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const targetDay = startOfDay(date).getTime();
  const today = startOfDay(now).getTime();
  const diffDays = Math.round((today - targetDay) / (24 * 60 * 60 * 1000));

  if (diffDays <= 0) {
    if (diffMins < 1) return "Agora";
    if (diffMins < 60) return `Há ${diffMins}min`;
    const diffHours = Math.floor(diffMins / 60);
    return `Há ${diffHours}h`;
  }

  if (diffDays === 1) {
    return `Ontem, ${formatTimeShort(isoDate)}`;
  }

  return `Há ${diffDays} dias`;
}

/**
 * Compact distance label for floating badges (e.g. "3.4km" or "650m").
 */
export function formatCompactDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return "0m";
  if (meters < 1000) return `${Math.round(meters)}m`;
  const km = meters / 1000;
  return `${km.toFixed(1)}km`;
}

export interface TripInsightsSummary {
  distanceMeters: number;
  durationSeconds: number;
  avgSpeedKmh: number;
  maxSpeedKmh: number;
  pointCount: number;
  startedAt: string;
  endedAt: string;
}

/**
 * Computes reliable trip insights from trip metadata with fallback to streamed points.
 */
export function computeTripInsights(
  trip: TripItem | null,
  points: ReadonlyArray<TripPoint>,
): TripInsightsSummary {
  const validPoints = points.filter((p) => isValidCoordinate(p.latitude, p.longitude));

  let computedDistance = 0;
  for (let i = 1; i < validPoints.length; i++) {
    computedDistance += calculateDistanceMeters(
      validPoints[i - 1].latitude,
      validPoints[i - 1].longitude,
      validPoints[i].latitude,
      validPoints[i].longitude,
    );
  }

  const startedAt = trip?.started_at || validPoints[0]?.timestamp || "";
  const endedAt =
    trip?.ended_at || validPoints[validPoints.length - 1]?.timestamp || startedAt;

  let computedDuration = 0;
  if (startedAt && endedAt) {
    const startMs = new Date(startedAt).getTime();
    const endMs = new Date(endedAt).getTime();
    if (!Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs > startMs) {
      computedDuration = Math.round((endMs - startMs) / 1000);
    }
  }

  const speeds = validPoints
    .map((p) => p.speed)
    .filter((s): s is number => Number.isFinite(s) && s >= 0);
  const movingSpeeds = speeds.filter((s) => s > 0);

  const computedMaxSpeed = speeds.length > 0 ? Math.max(...speeds) : 0;
  const computedAvgFromPoints =
    movingSpeeds.length > 0
      ? movingSpeeds.reduce((sum, s) => sum + s, 0) / movingSpeeds.length
      : 0;

  const distanceMeters =
    trip && Number.isFinite(trip.distance_meters) && trip.distance_meters > 0
      ? trip.distance_meters
      : computedDistance;

  const durationSeconds =
    trip && Number.isFinite(trip.duration_seconds) && trip.duration_seconds > 0
      ? trip.duration_seconds
      : computedDuration;

  const computedAvgFromDist =
    distanceMeters > 0 && durationSeconds > 0
      ? (distanceMeters / 1000) / (durationSeconds / 3600)
      : 0;

  const avgSpeedKmh =
    trip && Number.isFinite(trip.avg_speed) && trip.avg_speed > 0
      ? trip.avg_speed
      : computedAvgFromPoints > 0
        ? computedAvgFromPoints
        : computedAvgFromDist;

  const maxSpeedKmh =
    trip && Number.isFinite(trip.max_speed) && trip.max_speed > 0
      ? trip.max_speed
      : computedMaxSpeed;

  return {
    distanceMeters,
    durationSeconds,
    avgSpeedKmh,
    maxSpeedKmh,
    pointCount: validPoints.length || trip?.point_count || 0,
    startedAt,
    endedAt,
  };
}
