"use client";

import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  BatteryCharging,
  ChevronDown,
  ChevronUp,
  Clock,
  Cpu,
  Gauge,
  Loader2,
  Power,
  Radio,
  Sparkles,
  User,
  Zap,
} from "lucide-react";

import type { Motorcycle } from "@/hooks/use-motorcycle";
import type { FleetVehicleTelemetry } from "@/hooks/use-fleet-telemetry";
import type { TelemetryPoint } from "@/app/dashboard/components/live-telemetry-modal";
import {
  formatRelativeTimePt,
  rankFleetVehicles,
  type RankedFleetVehicle,
} from "@/app/dashboard/components/fleet-vehicle-scoring";
import { FleetVehicleCombobox } from "@/app/dashboard/components/fleet-vehicle-combobox";

const DEFAULT_VISIBLE_COUNT = 10;

interface TooltipState {
  item: RankedFleetVehicle;
  top: number;
  left: number;
  placement: "top" | "bottom";
}

export interface FleetVehicleSelectorProps {
  motorcycles: Motorcycle[];
  telemetryById: Record<string, FleetVehicleTelemetry>;
  selectedVehicleId: string | null;
  activeTelemetry?: TelemetryPoint | null;
  onSelectVehicle: (vehicleId: string) => void;
  isFleetUser?: boolean;
  isStreaming?: boolean;
  streamLoaded?: number;
  streamTotal?: number | null;
}

const MercosulPlatePill = memo(function MercosulPlatePill({
  item,
  rank,
  isSelected,
  onSelect,
  onHoverStart,
  onHoverEnd,
}: {
  item: RankedFleetVehicle;
  rank: number;
  isSelected: boolean;
  onSelect: (vehicleId: string) => void;
  onHoverStart: (item: RankedFleetVehicle, el: HTMLButtonElement) => void;
  onHoverEnd: () => void;
}) {
  const btnRef = useRef<HTMLButtonElement>(null);

  const handleEnter = useCallback(() => {
    if (btnRef.current) {
      onHoverStart(item, btnRef.current);
    }
  }, [item, onHoverStart]);

  const handleClick = useCallback(() => {
    if (item.vehicle.id) {
      onSelect(item.vehicle.id);
    }
  }, [item.vehicle.id, onSelect]);

  return (
    <button
      ref={btnRef}
      type="button"
      onClick={handleClick}
      onMouseEnter={handleEnter}
      onMouseLeave={onHoverEnd}
      onFocus={handleEnter}
      onBlur={onHoverEnd}
      aria-pressed={isSelected}
      aria-label={`${item.displayName}, placa ${item.plate}, ${
        item.hasCommunicationFailure
          ? "falha de comunicação"
          : item.isIgnitionOn
            ? "ligado"
            : "desligado"
      }, pontuação ${item.score}`}
      className={`animate-vehicle-pill-in group relative flex w-[134px] sm:w-[144px] shrink-0 flex-col overflow-hidden rounded-xl border text-left transition-[transform,border-color,background-color] duration-150 cursor-pointer focus:outline-none ${
        item.hasCommunicationFailure
          ? "border-amber-400/65 bg-gradient-to-b from-amber-500/[0.20] via-amber-950/75 to-amber-950/95 hover:border-amber-300"
          : item.isIgnitionOn
            ? "border-emerald-400/65 bg-gradient-to-b from-emerald-500/[0.20] via-emerald-950/75 to-emerald-950/95 hover:border-emerald-300"
            : "border-border/85 bg-gradient-to-b from-neutral-900/95 to-neutral-950 hover:border-neutral-600 hover:bg-neutral-900"
      } ${
        isSelected
          ? "ring-2 ring-primary ring-offset-2 ring-offset-card scale-[1.02] z-10"
          : "hover:-translate-y-0.5"
      }`}
    >
      {/* Mercosul Top Blue Strip */}
      <div
        className={`flex w-full items-center justify-between px-2 py-[3px] text-white ${
          item.hasCommunicationFailure
            ? "bg-gradient-to-r from-[#003399] via-[#0044bb] to-[#b45309]"
            : item.isIgnitionOn
              ? "bg-gradient-to-r from-[#003399] via-[#0044bb] to-[#047857]"
              : "bg-[#003399]"
        }`}
      >
        <span className="text-[7px] font-black tracking-[0.14em] uppercase opacity-90">
          BRASIL
        </span>

        <span className="flex items-center gap-1">
          {item.hasCommunicationFailure ? (
            <>
              <AlertTriangle className="size-2.5 text-amber-300" />
              <span className="size-1.5 rounded-full bg-amber-300" />
            </>
          ) : item.isIgnitionOn ? (
            <>
              <Zap className="size-2.5 text-emerald-300 fill-emerald-300" />
              <span className="size-1.5 rounded-full bg-emerald-300" />
            </>
          ) : (
            <span className="font-mono text-[8px] font-bold text-white/70">
              #{rank}
            </span>
          )}
        </span>
      </div>

      {/* Mercosul Plate Body */}
      <div className="flex flex-col px-2.5 py-2">
        <div className="flex items-center justify-between gap-1">
          <span
            className={`font-mono text-[13px] font-black tracking-[0.12em] leading-none ${
              item.hasCommunicationFailure
                ? "text-amber-100"
                : item.isIgnitionOn
                  ? "text-emerald-100"
                  : "text-foreground"
            }`}
          >
            {item.plate}
          </span>
          <span
            className={`rounded px-1 py-[1px] font-mono text-[9px] font-bold leading-tight ${
              item.hasCommunicationFailure
                ? "bg-amber-400/20 text-amber-200"
                : item.isIgnitionOn
                  ? "bg-emerald-400/20 text-emerald-200"
                  : "bg-white/5 text-muted-foreground"
            }`}
          >
            {item.score}
          </span>
        </div>

        <div className="mt-1 flex items-center justify-between gap-1">
          <span
            className={`truncate text-[10px] font-semibold leading-tight ${
              item.hasCommunicationFailure
                ? "text-amber-200/90"
                : item.isIgnitionOn
                  ? "text-emerald-200/90"
                  : "text-muted-foreground"
            }`}
          >
            {item.displayName}
          </span>
          {item.hasCommunicationFailure ? (
            <span className="shrink-0 text-[9px] font-bold text-amber-300">
              Sem sinal
            </span>
          ) : item.isIgnitionOn && item.isMoving ? (
            <span className="shrink-0 font-mono text-[9px] font-bold text-emerald-300">
              {Math.round(item.speed)}km/h
            </span>
          ) : null}
        </div>
      </div>
    </button>
  );
});

function VehicleHoverTooltip({ tooltip }: { tooltip: TooltipState }) {
  const { item, top, left, placement } = tooltip;

  const scoreColor =
    item.score >= 70
      ? "bg-emerald-400"
      : item.score >= 35
        ? "bg-amber-400"
        : "bg-neutral-500";

  return (
    <div
      role="tooltip"
      style={{
        position: "fixed",
        top: placement === "top" ? top : top,
        left,
        transform:
          placement === "top" ? "translate(-50%, -100%)" : "translate(-50%, 0)",
        zIndex: 9998,
      }}
      className="pointer-events-none w-[280px] rounded-2xl border border-border/90 bg-card/98 p-3.5 text-foreground shadow-[0_20px_50px_-10px_rgba(0,0,0,0.9)] ring-1 ring-white/10 backdrop-blur-xl animate-in fade-in duration-150"
    >
      {/* Header: Name + Live Status */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-xs font-bold text-foreground">
            {item.displayName}
          </p>
          <p className="truncate text-[10px] text-muted-foreground">
            {item.modelLabel}
            {item.vehicle.year ? ` • ${item.vehicle.year}` : ""}
            {item.vehicle.color ? ` • ${item.vehicle.color}` : ""}
          </p>
        </div>

        <span
          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
            item.hasCommunicationFailure
              ? "border border-amber-500/45 bg-amber-500/15 text-amber-300"
              : item.isIgnitionOn
                ? "border border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                : "border border-border bg-secondary/80 text-muted-foreground"
          }`}
        >
          {item.hasCommunicationFailure ? (
            <>
              <AlertTriangle className="size-2.5" />
              Falha de comunicação
            </>
          ) : (
            <>
              <Power className="size-2.5" />
              {item.isIgnitionOn
                ? item.isMoving
                  ? "Em movimento"
                  : "Ligado"
                : "Desligado"}
            </>
          )}
        </span>
      </div>

      {/* Subtle communication notice (no technical details exposed) */}
      {item.hasCommunicationFailure && item.communicationFailure && (
        <div className="mt-2 flex items-center gap-1.5 px-1 text-[10px] text-amber-300/80">
          <AlertTriangle className="size-3 shrink-0 text-amber-400/80" />
          <span className="truncate">Sem atualização recente do veículo</span>
        </div>
      )}

      {/* Score Progress Bar */}
      <div className="mt-2.5 rounded-xl border border-border/60 bg-background/60 px-2.5 py-2">
        <div className="flex items-center justify-between text-[10px]">
          <span className="inline-flex items-center gap-1 font-semibold text-muted-foreground">
            <Sparkles className="size-3 text-primary" />
            Pontuação Operacional
          </span>
          <span className="font-mono font-bold text-foreground">
            {item.score}
            <span className="text-muted-foreground">/100</span>
          </span>
        </div>
        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
          <div
            className={`h-full rounded-full transition-all ${scoreColor}`}
            style={{ width: `${item.score}%` }}
          />
        </div>
      </div>

      {/* Telemetry Quick Grid */}
      <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center">
        <div className="rounded-lg bg-secondary/50 px-1.5 py-1.5">
          <Gauge className="mx-auto size-3 text-primary" />
          <p className="mt-0.5 font-mono text-[11px] font-bold text-foreground">
            {Math.round(item.speed)} km/h
          </p>
          <p className="text-[9px] text-muted-foreground">Velocidade</p>
        </div>

        <div className="rounded-lg bg-secondary/50 px-1.5 py-1.5">
          <BatteryCharging className="mx-auto size-3 text-emerald-400" />
          <p className="mt-0.5 font-mono text-[11px] font-bold text-foreground">
            {item.battery !== null ? `${item.battery}%` : "--"}
          </p>
          <p className="text-[9px] text-muted-foreground">Bateria</p>
        </div>

        <div className="rounded-lg bg-secondary/50 px-1.5 py-1.5">
          <Radio
            className={`mx-auto size-3 ${
              item.isOnline ? "text-emerald-400" : "text-sky-400"
            }`}
          />
          <p className="mt-0.5 text-[11px] font-bold text-foreground">
            {item.isOnline
              ? "Online"
              : item.vehicle.device?.status === "active"
                ? "Ativo"
                : "Offline"}
          </p>
          <p className="text-[9px] text-muted-foreground">Sinal</p>
        </div>
      </div>

      {/* Client, IMEI & Last Communication */}
      <div className="mt-2.5 space-y-1 border-t border-border/60 pt-2 text-[10px]">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 text-muted-foreground">
            <User className="size-3 shrink-0 text-primary/80" />
            Cliente
          </span>
          <span className="truncate font-semibold text-foreground">
            {item.clientName || "Não atribuído"}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 text-muted-foreground">
            <Cpu className="size-3 shrink-0 text-sky-400/80" />
            IMEI
          </span>
          <span className="truncate font-mono text-foreground">
            {item.imei || "Sem rastreador"}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 text-muted-foreground">
            <Clock className="size-3 shrink-0 text-muted-foreground" />
            Último sinal
          </span>
          <span className="truncate text-muted-foreground">
            {formatRelativeTimePt(item.lastSeenIso)}
          </span>
        </div>
      </div>
    </div>
  );
}

export function FleetVehicleSelector({
  motorcycles,
  telemetryById,
  selectedVehicleId,
  activeTelemetry,
  onSelectVehicle,
  isFleetUser = false,
  isStreaming = false,
  streamLoaded = 0,
  streamTotal = null,
}: FleetVehicleSelectorProps) {
  const [showAll, setShowAll] = useState(false);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  const rankedVehicles = useMemo(
    () =>
      rankFleetVehicles(
        motorcycles,
        telemetryById,
        selectedVehicleId,
        activeTelemetry,
        isFleetUser,
      ),
    [motorcycles, telemetryById, selectedVehicleId, activeTelemetry, isFleetUser],
  );

  const rankById = useMemo(() => {
    const map = new Map<string, number>();
    for (let i = 0; i < rankedVehicles.length; i += 1) {
      map.set(rankedVehicles[i].id, i + 1);
    }
    return map;
  }, [rankedVehicles]);

  const handleSelectPlate = useCallback(
    (vehicleId: string) => {
      setTooltip(null);
      onSelectVehicle(vehicleId);
    },
    [onSelectVehicle],
  );

  const runningCount = useMemo(
    () => rankedVehicles.filter((v) => v.isIgnitionOn).length,
    [rankedVehicles],
  );

  const failureCount = useMemo(
    () =>
      isFleetUser
        ? rankedVehicles.filter((v) => v.hasCommunicationFailure).length
        : 0,
    [rankedVehicles, isFleetUser],
  );

  // Mantém a seção organizada: exibe os top N por pontuação (e garante o selecionado visível)
  const visibleVehicles = useMemo(() => {
    if (showAll || rankedVehicles.length <= DEFAULT_VISIBLE_COUNT) {
      return rankedVehicles;
    }
    const topSlice = rankedVehicles.slice(0, DEFAULT_VISIBLE_COUNT);
    if (
      selectedVehicleId &&
      !topSlice.some((v) => v.id === selectedVehicleId)
    ) {
      const selectedItem = rankedVehicles.find(
        (v) => v.id === selectedVehicleId,
      );
      if (selectedItem) {
        return [...topSlice.slice(0, DEFAULT_VISIBLE_COUNT - 1), selectedItem];
      }
    }
    return topSlice;
  }, [rankedVehicles, selectedVehicleId, showAll]);

  const hiddenCount = Math.max(0, rankedVehicles.length - visibleVehicles.length);

  const handleHoverStart = useCallback(
    (item: RankedFleetVehicle, el: HTMLButtonElement) => {
      const rect = el.getBoundingClientRect();
      const tooltipWidth = 280;
      const estimatedHeight = 250;
      const viewportWidth = window.innerWidth;

      let left = rect.left + rect.width / 2;
      const minLeft = tooltipWidth / 2 + 12;
      const maxLeft = viewportWidth - tooltipWidth / 2 - 12;
      if (left < minLeft) left = minLeft;
      if (left > maxLeft) left = maxLeft;

      const openBelow = rect.top < estimatedHeight + 16;
      const top = openBelow ? rect.bottom + 10 : rect.top - 10;

      setTooltip({
        item,
        top,
        left,
        placement: openBelow ? "bottom" : "top",
      });
    },
    [],
  );

  const handleHoverEnd = useCallback(() => {
    setTooltip(null);
  }, []);

  useEffect(() => {
    if (!tooltip) return;
    const clear = () => setTooltip(null);
    window.addEventListener("scroll", clear, true);
    window.addEventListener("resize", clear);
    return () => {
      window.removeEventListener("scroll", clear, true);
      window.removeEventListener("resize", clear);
    };
  }, [tooltip]);

  if (rankedVehicles.length === 0 && !isStreaming) {
    return null;
  }

  const pendingSkeletonCount = isStreaming
    ? Math.max(
        1,
        Math.min(
          4,
          streamTotal !== null
            ? Math.max(0, Math.min(streamTotal, DEFAULT_VISIBLE_COUNT) - visibleVehicles.length)
            : 3,
        ),
      )
    : 0;

  return (
    <div className="rounded-2xl border border-border/70 bg-background/40 p-3.5 sm:p-4 space-y-3.5">
      {/* Top Bar: Title + Live Status Summary + Branded Search Combobox */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-foreground">
              {isFleetUser
                ? "Painel Rápido da Frota"
                : "Selecione o veículo para monitorar"}
            </span>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
              <span className="size-1.5 rounded-full bg-emerald-400 animate-pulse" />
              {runningCount} ligado{runningCount === 1 ? "" : "s"} agora
            </span>

            {isFleetUser && failureCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                <AlertTriangle className="size-2.5" />
                {failureCount} falha{failureCount === 1 ? "" : "s"} de comunicação
              </span>
            )}

            <span className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-secondary/70 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
              <Sparkles className="size-2.5 text-primary" />
              Ordem por pontuação
            </span>

            {isStreaming && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/35 bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                <Loader2 className="size-2.5 animate-spin" />
                {streamTotal !== null
                  ? `Carregando ${streamLoaded}/${streamTotal}`
                  : "Carregando veículos..."}
              </span>
            )}
          </div>

          <p className="text-[11px] text-muted-foreground">
            {isFleetUser
              ? "Placas verdes indicam ignição ligada; âmbar sinaliza falha de comunicação. Passe o mouse para detalhes."
              : "Placas com fundo verde estão com ignição ligada. Passe o mouse para detalhes."}
          </p>
        </div>

        {/* Modern Tenant-Branded Search Combobox */}
        <FleetVehicleCombobox
          vehicles={rankedVehicles}
          selectedVehicleId={selectedVehicleId}
          onSelect={onSelectVehicle}
          showDiagnostics={isFleetUser}
          className="w-full lg:w-[370px] xl:w-[410px] shrink-0"
        />
      </div>

      {/* Mercosul Plate Pills ordered by score */}
      <div className="flex flex-wrap items-stretch gap-2.5">
        {visibleVehicles.map((item) => {
          const rankIndex = rankById.get(item.id) ?? 1;
          const isSelected = item.id === (selectedVehicleId ?? "");
          return (
            <MercosulPlatePill
              key={item.id}
              item={item}
              rank={rankIndex}
              isSelected={isSelected}
              onSelect={handleSelectPlate}
              onHoverStart={handleHoverStart}
              onHoverEnd={handleHoverEnd}
            />
          );
        })}

        {Array.from({ length: pendingSkeletonCount }).map((_, idx) => (
          <div
            key={`pill-skeleton-${idx}`}
            aria-hidden="true"
            className="flex h-[60px] w-[134px] sm:w-[144px] shrink-0 flex-col overflow-hidden rounded-xl border border-border/50 bg-secondary/30"
          >
            <div className="h-[15px] w-full bg-[#003399]/35 rideon-shimmer" />
            <div className="flex flex-col gap-1.5 px-2.5 py-2">
              <div className="h-3 w-16 rounded bg-white/10 rideon-shimmer" />
              <div className="h-2.5 w-24 rounded bg-white/5 rideon-shimmer" />
            </div>
          </div>
        ))}

        {rankedVehicles.length > DEFAULT_VISIBLE_COUNT && (
          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            className="inline-flex min-h-[58px] items-center justify-center gap-1.5 rounded-xl border border-dashed border-border/80 bg-secondary/40 px-3.5 py-2 text-xs font-semibold text-muted-foreground transition hover:border-primary/50 hover:bg-secondary/80 hover:text-foreground cursor-pointer"
          >
            {showAll ? (
              <>
                <ChevronUp className="size-3.5 text-primary" />
                <span>Recolher</span>
              </>
            ) : (
              <>
                <ChevronDown className="size-3.5 text-primary" />
                <span>Ver todos (+{hiddenCount})</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Portal Hover Tooltip */}
      {typeof document !== "undefined" && tooltip
        ? createPortal(<VehicleHoverTooltip tooltip={tooltip} />, document.body)
        : null}
    </div>
  );
}
