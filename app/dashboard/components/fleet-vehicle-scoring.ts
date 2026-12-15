import type { Motorcycle } from "@/hooks/use-motorcycle";
import type { FleetVehicleTelemetry } from "@/hooks/use-fleet-telemetry";
import type { TelemetryPoint } from "@/app/dashboard/components/live-telemetry-modal";
import type { CommunicationFailure } from "@/lib/types/communication";
import { formatVehicleDisplayName, formatVehicleModel } from "@/lib/vehicle-display";
import { isValidCoordinate } from "@/lib/geo";

export interface RankedFleetVehicle {
  vehicle: Motorcycle;
  id: string;
  displayName: string;
  modelLabel: string;
  plate: string;
  cleanPlate: string;
  clientName: string;
  imei: string;
  score: number;
  isIgnitionOn: boolean;
  reportedIgnitionOn: boolean;
  hasCommunicationFailure: boolean;
  communicationFailure: CommunicationFailure | null;
  isMoving: boolean;
  isOnline: boolean;
  speed: number;
  battery: number | null;
  lastSeenIso: string | null;
  lastSeenMs: number;
  hasValidGps: boolean;
}

const FIVE_MINUTES_MS = 5 * 60 * 1000;
const ONE_HOUR_MS = 60 * 60 * 1000;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

function parseTimestampMs(iso?: string | null): number {
  if (!iso) return 0;
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Calcula pontuação operacional (0 a 100) e ordena os veículos da frota
 * colocando no topo os veículos ligados, em movimento, online e com telemetria ativa.
 */
export function rankFleetVehicles(
  motorcycles: Motorcycle[],
  telemetryById: Record<string, FleetVehicleTelemetry>,
  activeVehicleId?: string | null,
  activeTelemetry?: TelemetryPoint | null,
  includeDiagnostics: boolean = false,
  nowMs: number = Date.now(),
): RankedFleetVehicle[] {
  const ranked = motorcycles.map((vehicle): RankedFleetVehicle => {
    const id = vehicle.id ?? vehicle.license_plate ?? "";
    const batch = vehicle.id ? telemetryById[vehicle.id] : undefined;
    const isActiveMatch = Boolean(activeVehicleId && vehicle.id === activeVehicleId && activeTelemetry);

    const liveSpeed = isActiveMatch
      ? activeTelemetry?.motion?.speed
      : batch?.motion?.speed;
    const speed =
      typeof liveSpeed === "number" && Number.isFinite(liveSpeed)
        ? Math.max(0, liveSpeed)
        : typeof vehicle.last_position?.speed === "number" &&
            Number.isFinite(vehicle.last_position.speed)
          ? Math.max(0, vehicle.last_position.speed)
          : 0;

    const liveIgnition = isActiveMatch
      ? activeTelemetry?.device?.ignition
      : batch?.device?.ignition;

    const isMoving = speed > 2;
    const reportedIgnitionOn =
      liveIgnition != null ? Boolean(liveIgnition) : isMoving;

    const rawFailure = includeDiagnostics
      ? (isActiveMatch
          ? activeTelemetry?.communication_failure
          : batch?.communication_failure) ??
        vehicle.communication_failure ??
        null
      : null;

    const communicationFailure =
      rawFailure && rawFailure.detected ? rawFailure : null;
    const hasCommunicationFailure = Boolean(communicationFailure);

    // Quando há falha de comunicação (ignição ligada mas sem comunicação recente),
    // não marcamos o veículo como "ligado saudável" em verde.
    const isIgnitionOn = reportedIgnitionOn && !hasCommunicationFailure;

    const liveBattery = isActiveMatch
      ? activeTelemetry?.device?.battery
      : batch?.device?.battery;
    const battery =
      typeof liveBattery === "number" && Number.isFinite(liveBattery)
        ? Math.round(liveBattery)
        : null;

    const lastSeenIso =
      (isActiveMatch ? activeTelemetry?.timestamp : undefined) ??
      batch?.last_seen_at ??
      batch?.timestamp ??
      vehicle.device?.last_seen_at ??
      vehicle.device?.last_communication ??
      vehicle.last_position?.timestamp ??
      null;

    const lastSeenMs = parseTimestampMs(lastSeenIso);
    const ageMs = lastSeenMs > 0 ? Math.max(0, nowMs - lastSeenMs) : Number.POSITIVE_INFINITY;

    const isOnline = Boolean(batch?.online) || ageMs <= FIVE_MINUTES_MS;

    const hasValidGps =
      (isActiveMatch &&
        isValidCoordinate(
          activeTelemetry?.position?.latitude,
          activeTelemetry?.position?.longitude,
        )) ||
      isValidCoordinate(batch?.position?.latitude, batch?.position?.longitude) ||
      isValidCoordinate(
        vehicle.last_position?.latitude,
        vehicle.last_position?.longitude,
      ) ||
      Boolean(vehicle.has_position);

    // Pontuação 0–100:
    // +40 Ignição ligada (saudável) | +28 se ignição reportada mas com falha de comunicação
    // +20 Em movimento (> 2 km/h, sem falha de comunicação)
    // +20 Online / sinal recente (≤5m: +20, ≤1h: +12, ≤24h: +5)
    // +10 Rastreador ativo (+5 se vinculado mas inativo)
    // +10 GPS válido (+5) e bateria saudável (+5)
    let score = 0;
    if (isIgnitionOn) {
      score += 40;
      if (isMoving) score += 20;
    } else if (hasCommunicationFailure) {
      score += 28;
    }

    if (isOnline) {
      score += 20;
    } else if (ageMs <= ONE_HOUR_MS) {
      score += 12;
    } else if (ageMs <= ONE_DAY_MS) {
      score += 5;
    }

    if (vehicle.device?.status === "active") {
      score += 10;
    } else if (vehicle.device?.serial_number) {
      score += 5;
    }

    if (hasValidGps) score += 5;
    if (battery !== null) {
      if (battery >= 25) score += 5;
      else if (battery >= 10) score += 2;
    } else if (vehicle.device?.status === "active") {
      score += 3;
    }

    const rawPlate = (vehicle.license_plate ?? "").trim().toUpperCase();
    const cleanPlate = rawPlate.replace(/[^A-Z0-9]/g, "");

    return {
      vehicle,
      id,
      displayName: formatVehicleDisplayName(vehicle),
      modelLabel: formatVehicleModel(vehicle),
      plate: rawPlate || "--",
      cleanPlate,
      clientName: (vehicle.rider_name ?? "").trim(),
      imei: (vehicle.device?.serial_number ?? "").trim(),
      score: Math.min(100, Math.max(0, score)),
      isIgnitionOn,
      reportedIgnitionOn,
      hasCommunicationFailure,
      communicationFailure,
      isMoving: isMoving && !hasCommunicationFailure,
      isOnline,
      speed,
      battery,
      lastSeenIso,
      lastSeenMs,
      hasValidGps,
    };
  });

  ranked.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.isIgnitionOn !== b.isIgnitionOn) return a.isIgnitionOn ? -1 : 1;
    if (b.speed !== a.speed) return b.speed - a.speed;
    if (b.lastSeenMs !== a.lastSeenMs) return b.lastSeenMs - a.lastSeenMs;
    return a.displayName.localeCompare(b.displayName, "pt-BR");
  });

  return ranked;
}

export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * Pesquisa por nome do cliente, placa (com ou sem hífen), IMEI do equipamento
 * e também apelido/marca/modelo do veículo.
 */
export function matchesVehicleQuery(
  item: RankedFleetVehicle,
  rawQuery: string,
): boolean {
  const q = normalizeSearchText(rawQuery);
  if (!q) return true;

  const qCompact = q.replace(/[^a-z0-9]/g, "");
  const fields = [
    item.clientName,
    item.plate,
    item.cleanPlate,
    item.imei,
    item.displayName,
    item.modelLabel,
  ];

  return fields.some((field) => {
    if (!field) return false;
    const norm = normalizeSearchText(field);
    if (norm.includes(q)) return true;
    if (qCompact.length >= 2) {
      const compactField = norm.replace(/[^a-z0-9]/g, "");
      if (compactField.includes(qCompact)) return true;
    }
    return false;
  });
}

export function formatRelativeTimePt(iso: string | null): string {
  if (!iso) return "Sem sinal recente";
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return "Sem sinal recente";

  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 15) return "agora mesmo";
  if (diffSec < 60) return `há ${diffSec}s`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `há ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `há ${diffHours}h`;
  const diffDays = Math.floor(diffHours / 24);
  return `há ${diffDays}d`;
}
