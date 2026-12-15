"use client";

import { memo, useMemo } from "react";
import {
  Clock,
  Gauge,
  MapPin,
  Radio,
  RotateCcw,
  Route,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";

import { ReverseAddress } from "@/app/components/reverse-address";
import { isValidCoordinate } from "@/lib/geo";
import {
  computeTripInsights,
  formatDistance,
  formatDuration,
  formatRelativeTripTime,
  formatSpeedLabel,
  formatTripTimeRange,
  type TripItem,
  type TripPoint,
} from "@/lib/trip-format";

export type TripPlaybackStatus = "idle" | "streaming" | "done" | "error";

export interface TripPlaybackOverlayProps {
  trip: TripItem;
  points: ReadonlyArray<TripPoint>;
  status: TripPlaybackStatus;
  progress: { loaded: number; total: number };
  errorMessage?: string;
  showInsights: boolean;
  onToggleInsights: (open: boolean) => void;
  onReplay: () => void;
  onExit: () => void;
}

function TripPlaybackOverlayInner({
  trip,
  points,
  status,
  progress,
  errorMessage,
  showInsights,
  onToggleInsights,
  onReplay,
  onExit,
}: TripPlaybackOverlayProps) {
  const insights = useMemo(() => computeTripInsights(trip, points), [trip, points]);

  const whenLabel = formatRelativeTripTime(trip.ended_at || trip.started_at);
  const timeRange =
    insights.startedAt && insights.endedAt
      ? formatTripTimeRange(insights.startedAt, insights.endedAt)
      : null;

  const pct =
    progress.total > 0
      ? Math.min(100, Math.round((progress.loaded / progress.total) * 100))
      : status === "done"
        ? 100
        : 0;

  const activePoint = points.length > 0 ? points[points.length - 1] : null;
  const originPoint =
    points[0] ?? (trip.origin && isValidCoordinate(trip.origin.latitude, trip.origin.longitude) ? trip.origin : null);
  const destPoint =
    points[points.length - 1] ??
    (trip.destination && isValidCoordinate(trip.destination.latitude, trip.destination.longitude)
      ? trip.destination
      : null);

  return (
    <>
      {/* Subtle frame accent on map to indicate Replay Mode */}
      <div className="pointer-events-none absolute inset-0 z-10 ring-2 ring-inset ring-sky-400/45" />

      {/* Top-Right Floating Status Indicator */}
      <div className="pointer-events-none absolute top-3 right-3 z-20 flex flex-col items-end gap-1.5 max-w-[calc(100%-24px)]">
        <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-sky-400/45 bg-zinc-950/90 px-3 py-1.5 text-[11px] text-zinc-100 shadow-xl backdrop-blur-md">
          {status === "streaming" ? (
            <>
              <span className="relative flex size-2 shrink-0">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-400 opacity-85" />
                <span className="relative inline-flex size-2 rounded-full bg-sky-400" />
              </span>
              <div className="flex flex-col leading-tight">
                <span className="font-semibold text-sky-200">
                  Reproduzindo trajeto{pct > 0 ? ` • ${pct}%` : "..."}
                </span>
                {activePoint && (
                  <span className="font-mono text-[10px] text-zinc-400">
                    {formatSpeedLabel(activePoint.speed)} • {progress.loaded} pts
                  </span>
                )}
              </div>
            </>
          ) : status === "error" ? (
            <>
              <Route className="size-3.5 shrink-0 text-red-400" />
              <span className="max-w-[190px] truncate font-semibold text-red-300">
                {errorMessage || "Falha ao reproduzir trajeto"}
              </span>
            </>
          ) : (
            <>
              <Route className="size-3.5 shrink-0 text-sky-400" />
              <span className="font-semibold text-sky-100">
                Exibindo trajeto • <span className="text-zinc-300 font-normal">{whenLabel}</span>
              </span>
            </>
          )}

          <div className="ml-1 flex items-center gap-1 border-l border-white/10 pl-2">
            {status === "done" && !showInsights && (
              <button
                type="button"
                onClick={() => onToggleInsights(true)}
                title="Abrir insights do trajeto"
                className="inline-flex items-center gap-1 rounded-full bg-sky-500/20 px-2 py-0.5 text-[10px] font-semibold text-sky-200 transition hover:bg-sky-500/30 cursor-pointer"
              >
                <Sparkles className="size-2.5" />
                <span>Insights</span>
              </button>
            )}
            {(status === "done" || status === "error") && (
              <button
                type="button"
                onClick={onReplay}
                title="Reproduzir novamente"
                className="flex size-6 items-center justify-center rounded-full bg-white/5 text-zinc-300 transition hover:bg-white/15 hover:text-white cursor-pointer"
              >
                <RotateCcw className="size-3" />
              </button>
            )}
            <button
              type="button"
              onClick={onExit}
              title="Voltar ao rastreamento ao vivo"
              className="inline-flex items-center gap-1 rounded-full bg-primary/90 px-2 py-0.5 text-[10px] font-bold text-primary-foreground transition hover:bg-primary cursor-pointer"
            >
              <Radio className="size-2.5" />
              <span>Ao Vivo</span>
            </button>
          </div>
        </div>

        {/* Slim streaming progress bar */}
        {status === "streaming" && (
          <div className="h-1 w-44 overflow-hidden rounded-full bg-zinc-900/90 border border-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 to-primary transition-all duration-150"
              style={{ width: `${Math.max(8, pct)}%` }}
            />
          </div>
        )}
      </div>

      {/* Bottom Insights Popup (shown when streaming finishes) */}
      {status === "done" && showInsights && (
        <div className="pointer-events-auto absolute bottom-3 left-3 right-14 z-20 max-w-md rounded-2xl border border-sky-400/35 bg-zinc-950/92 p-3.5 text-xs text-zinc-100 shadow-2xl backdrop-blur-md animate-in fade-in slide-in-from-bottom-2 duration-200">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sky-300">
                  <Sparkles className="size-2.5" /> Insights do Trajeto
                </span>
                <span className="truncate text-[11px] text-zinc-400">
                  {whenLabel}
                  {timeRange ? ` • ${timeRange}` : ""}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onToggleInsights(false)}
              aria-label="Minimizar insights"
              className="flex size-6 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="size-3.5" />
            </button>
          </div>

          {/* 4 Key Metrics */}
          <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-2">
              <span className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
                <Route className="size-2.5 text-sky-400" /> Distância
              </span>
              <p className="mt-0.5 font-mono text-sm font-bold text-white">
                {formatDistance(insights.distanceMeters)}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-2">
              <span className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
                <Clock className="size-2.5 text-emerald-400" /> Duração
              </span>
              <p className="mt-0.5 font-mono text-sm font-bold text-white">
                {formatDuration(insights.durationSeconds)}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-2">
              <span className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
                <Gauge className="size-2.5 text-amber-400" /> Vel. Média
              </span>
              <p className="mt-0.5 font-mono text-sm font-bold text-white">
                {Math.round(insights.avgSpeedKmh)}{" "}
                <span className="text-[10px] font-normal text-zinc-400">km/h</span>
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-2">
              <span className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-zinc-400">
                <TrendingUp className="size-2.5 text-primary" /> Vel. Máx
              </span>
              <p className="mt-0.5 font-mono text-sm font-bold text-white">
                {Math.round(insights.maxSpeedKmh)}{" "}
                <span className="text-[10px] font-normal text-zinc-400">km/h</span>
              </p>
            </div>
          </div>

          {/* Origin & Destination */}
          {(originPoint || destPoint) && (
            <div className="mt-2.5 space-y-1 rounded-xl border border-white/5 bg-white/[0.02] px-2.5 py-2 text-[11px]">
              {originPoint && (
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="size-2 shrink-0 rounded-full bg-emerald-400" />
                  <span className="shrink-0 text-[10px] font-semibold uppercase text-zinc-500">
                    Origem
                  </span>
                  {trip.origin_address?.trim() ? (
                    <span className="truncate text-zinc-200">{trip.origin_address}</span>
                  ) : (
                    <ReverseAddress
                      latitude={originPoint.latitude}
                      longitude={originPoint.longitude}
                      className="truncate text-zinc-200"
                    />
                  )}
                </div>
              )}
              {destPoint && (
                <div className="flex items-center gap-1.5 min-w-0">
                  <MapPin className="size-2.5 shrink-0 text-primary" />
                  <span className="shrink-0 text-[10px] font-semibold uppercase text-zinc-500">
                    Destino
                  </span>
                  {trip.destination_address?.trim() ? (
                    <span className="truncate text-zinc-200">{trip.destination_address}</span>
                  ) : (
                    <ReverseAddress
                      latitude={destPoint.latitude}
                      longitude={destPoint.longitude}
                      className="truncate text-zinc-200"
                    />
                  )}
                </div>
              )}
            </div>
          )}

          {/* Actions */}
          <div className="mt-2.5 flex items-center justify-between gap-2">
            <span className="text-[10px] text-zinc-500">
              {insights.pointCount} pontos registrados
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onReplay}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 transition hover:bg-white/10 cursor-pointer"
              >
                <RotateCcw className="size-3" />
                <span>Rever</span>
              </button>
              <button
                type="button"
                onClick={onExit}
                className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1 text-[11px] font-semibold text-primary-foreground transition hover:bg-primary/90 cursor-pointer"
              >
                <Radio className="size-3" />
                <span>Voltar ao Vivo</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export const TripPlaybackOverlay = memo(TripPlaybackOverlayInner);
