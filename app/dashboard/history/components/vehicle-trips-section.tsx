"use client";

import { useState } from "react";
import { motion } from "motion/react";
import {
  Activity,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Bike,
  ChevronDown,
  ChevronUp,
  Clock,
  Gauge,
  Route,
} from "lucide-react";

import {
  formatConciseDate,
  formatDistance,
  formatDuration,
  formatPlaceLabel,
  formatTripTimeRange,
  type TripItem,
} from "@/lib/trip-format";
import type { TripEntry, VehicleTripGroup } from "@/lib/trip-grouping";

export interface SelectedTripContext {
  trip: TripItem;
  roundTripPair?: {
    outbound: TripItem;
    returnTrip: TripItem;
    activeLeg: "outbound" | "return";
  };
}

interface VehicleTripsSectionProps {
  group: VehicleTripGroup;
  defaultExpanded?: boolean;
  onSelectTrip: (ctx: SelectedTripContext) => void;
  onOpenVehicleStream: (vehicleId: string, vehicleLabel: string) => void;
}

export function VehicleTripsSection({
  group,
  defaultExpanded = true,
  onSelectTrip,
  onOpenVehicleStream,
}: VehicleTripsSectionProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  return (
    <section className="overflow-hidden rounded-2xl border border-border/70 bg-background/35">
      {/* Vehicle Header Bar */}
      <div className="flex flex-col gap-3 border-b border-border/60 bg-card/60 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
        >
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary">
            <Bike className="size-5" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate font-display text-base font-bold text-foreground">
                {group.vehicleLabel}
              </h2>
              {group.vehiclePlate && group.vehiclePlate !== group.vehicleLabel && (
                <span className="rounded-md border border-border/70 bg-secondary px-2 py-0.5 font-mono text-[11px] font-bold text-foreground/90">
                  {group.vehiclePlate}
                </span>
              )}
              {group.vehicleSublabel && (
                <span className="hidden sm:inline text-xs text-muted-foreground">
                  • {group.vehicleSublabel}
                </span>
              )}
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Route className="size-3 text-primary" />
                {group.rawTripCount}{" "}
                {group.rawTripCount === 1 ? "trajeto" : "trajetos"}
                {group.roundTripCount > 0 && (
                  <span className="text-primary font-semibold">
                    ({group.roundTripCount} ida e volta)
                  </span>
                )}
              </span>

              {group.totalDistanceMeters > 0 && (
                <span className="font-mono text-foreground/85">
                  {formatDistance(group.totalDistanceMeters)}
                </span>
              )}

              {group.totalDurationSeconds > 0 && (
                <span className="inline-flex items-center gap-1 font-mono">
                  <Clock className="size-3" />
                  {formatDuration(group.totalDurationSeconds)}
                </span>
              )}
            </div>
          </div>

          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-secondary/60 text-muted-foreground">
            {expanded ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
          </span>
        </button>

        {group.vehicleId !== "unknown" && (
          <button
            type="button"
            onClick={() => onOpenVehicleStream(group.vehicleId, group.vehicleLabel)}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-primary/35 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary transition hover:bg-primary/20 cursor-pointer"
          >
            <Activity className="size-3.5" />
            <span>Stream do Veículo</span>
          </button>
        )}
      </div>

      {/* Routes Grid for this Vehicle */}
      {expanded && (
        <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
          {group.entries.map((entry, index) => (
            <TripEntryCard
              key={entry.id}
              entry={entry}
              index={index}
              onSelectTrip={onSelectTrip}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function TripEntryCard({
  entry,
  index,
  onSelectTrip,
}: {
  entry: TripEntry;
  index: number;
  onSelectTrip: (ctx: SelectedTripContext) => void;
}) {
  if (entry.kind === "round_trip") {
    const { outbound, returnTrip } = entry;
    const originLabel = formatPlaceLabel(outbound.origin_address, "Ponto de partida");
    const destLabel = formatPlaceLabel(outbound.destination_address, "Ponto de destino");
    const conciseDate = formatConciseDate(returnTrip.ended_at || returnTrip.started_at);

    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, delay: Math.min(index * 0.03, 0.25) }}
        className="flex flex-col justify-between gap-3 rounded-xl border border-primary/35 bg-card/85 p-4 shadow-sm"
      >
        {/* Top Row: Round-Trip Badge + Date */}
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary">
            <ArrowLeftRight className="size-3" />
            Ida e Volta
          </span>
          <span className="text-xs font-semibold text-foreground/90">{conciseDate}</span>
        </div>

        {/* Main Route Title: A ⇄ B */}
        <div className="flex items-center gap-1.5 min-w-0 text-sm font-semibold text-foreground">
          <span className="truncate" title={originLabel}>
            {originLabel}
          </span>
          <ArrowLeftRight className="size-3.5 shrink-0 text-primary" />
          <span className="truncate" title={destLabel}>
            {destLabel}
          </span>
        </div>

        {/* Combined Metrics */}
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
          {entry.totalDistanceMeters > 0 && (
            <span className="rounded-md bg-secondary/70 px-2 py-0.5 font-mono font-semibold text-foreground/90">
              {formatDistance(entry.totalDistanceMeters)} total
            </span>
          )}
          {entry.totalDurationSeconds > 0 && (
            <span className="rounded-md bg-secondary/70 px-2 py-0.5 font-mono">
              {formatDuration(entry.totalDurationSeconds)} rodando
            </span>
          )}
          {entry.dwellSeconds >= 60 && (
            <span className="text-[10px] text-muted-foreground/85">
              • Parada {formatDuration(entry.dwellSeconds)}
            </span>
          )}
        </div>

        {/* Clickable Outbound (Ida) & Return (Volta) Legs */}
        <div className="space-y-1.5 border-t border-border/60 pt-2.5">
          <button
            type="button"
            onClick={() =>
              onSelectTrip({
                trip: outbound,
                roundTripPair: { outbound, returnTrip, activeLeg: "outbound" },
              })
            }
            className="group flex w-full items-center justify-between gap-2 rounded-lg border border-border/60 bg-background/60 px-2.5 py-2 text-left transition hover:border-emerald-500/50 hover:bg-background cursor-pointer"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-400">
                <ArrowRight className="size-2.5" />
                Ida
              </span>
              <span className="font-mono text-xs tabular-nums text-foreground/90">
                {formatTripTimeRange(outbound.started_at, outbound.ended_at)}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0 text-[11px] font-mono text-muted-foreground">
              {outbound.distance_meters > 0 && (
                <span>{formatDistance(outbound.distance_meters)}</span>
              )}
              <ArrowRight className="size-3 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-emerald-400" />
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              onSelectTrip({
                trip: returnTrip,
                roundTripPair: { outbound, returnTrip, activeLeg: "return" },
              })
            }
            className="group flex w-full items-center justify-between gap-2 rounded-lg border border-border/60 bg-background/60 px-2.5 py-2 text-left transition hover:border-primary/50 hover:bg-background cursor-pointer"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex items-center gap-1 rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-primary">
                <ArrowLeft className="size-2.5" />
                Volta
              </span>
              <span className="font-mono text-xs tabular-nums text-foreground/90">
                {formatTripTimeRange(returnTrip.started_at, returnTrip.ended_at)}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0 text-[11px] font-mono text-muted-foreground">
              {returnTrip.distance_meters > 0 && (
                <span>{formatDistance(returnTrip.distance_meters)}</span>
              )}
              <ArrowRight className="size-3 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
            </div>
          </button>
        </div>
      </motion.div>
    );
  }

  // Single trip card
  const { trip } = entry;
  const originLabel = formatPlaceLabel(trip.origin_address, "Ponto de partida");
  const destLabel = formatPlaceLabel(trip.destination_address, "Ponto de chegada");
  const timeRange = formatTripTimeRange(trip.started_at, trip.ended_at);
  const conciseDate = formatConciseDate(trip.ended_at || trip.started_at);

  return (
    <motion.button
      type="button"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, delay: Math.min(index * 0.03, 0.25) }}
      onClick={() => onSelectTrip({ trip })}
      className="group flex flex-col justify-between gap-3 rounded-xl border border-border/70 bg-card/70 p-4 text-left transition-all hover:border-primary/60 hover:bg-card focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer"
    >
      <div className="flex items-center gap-1.5 min-w-0 w-full text-sm font-semibold text-foreground">
        <span className="truncate" title={originLabel}>
          {originLabel}
        </span>
        <ArrowRight className="size-3.5 shrink-0 text-primary transition-transform group-hover:translate-x-0.5" />
        <span className="truncate" title={destLabel}>
          {destLabel}
        </span>
      </div>

      {(trip.distance_meters > 0 || trip.duration_seconds > 0 || trip.max_speed > 0) && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
          {trip.distance_meters > 0 && (
            <span className="rounded-md bg-secondary/70 px-2 py-0.5 font-mono text-foreground/90">
              {formatDistance(trip.distance_meters)}
            </span>
          )}
          {trip.duration_seconds > 0 && (
            <span className="rounded-md bg-secondary/70 px-2 py-0.5 font-mono">
              {formatDuration(trip.duration_seconds)}
            </span>
          )}
          {trip.max_speed > 0 && (
            <span className="inline-flex items-center gap-1 rounded-md bg-secondary/50 px-2 py-0.5 font-mono">
              <Gauge className="size-3" />
              {Math.round(trip.max_speed)} km/h
            </span>
          )}
        </div>
      )}

      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground w-full border-t border-border/40 pt-2">
        <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
          <Clock className="size-3.5 text-muted-foreground/80" />
          {timeRange}
        </span>
        <span className="font-semibold text-foreground/90">{conciseDate}</span>
      </div>
    </motion.button>
  );
}
