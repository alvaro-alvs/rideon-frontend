"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Check,
  Copy,
  Loader2,
  Lock,
  MapPin,
  Navigation,
  Route,
  X,
} from "lucide-react";

import { reverseGeocode } from "@/lib/reverse-geocode";
import {
  computeCumulativeDistances,
  formatConciseDate,
  formatDistance,
  formatDuration,
  formatPlaceLabel,
  formatSpeedLabel,
  formatTimeWithSeconds,
  formatTripTimeRange,
  type TripItem,
  type TripPoint,
} from "@/lib/trip-format";
import type { SelectedTripContext } from "./vehicle-trips-section";

const StreamRouteCanvas = dynamic(
  () =>
    import("@/app/dashboard/history/components/stream-route-canvas").then(
      (mod) => mod.StreamRouteCanvas,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="relative flex h-64 sm:h-80 items-center justify-center overflow-hidden rounded-xl border border-border/70 bg-[#0d0d10]">
        <div className="flex flex-col items-center gap-2 text-center">
          <Loader2 className="size-6 animate-spin text-primary" />
          <span className="text-xs font-medium text-muted-foreground">
            Inicializando mapa da rota...
          </span>
        </div>
      </div>
    ),
  },
);

const INITIAL_VISIBLE_ROWS = 40;
const LOAD_MORE_STEP = 60;

interface TripStreamModalProps {
  isOpen: boolean;
  selectedTrip: TripItem | null;
  roundTripPair: SelectedTripContext["roundTripPair"] | null;
  streamModeTitle: string | null;
  streamCoords: TripPoint[];
  streamStatus: "idle" | "streaming" | "done" | "error";
  streamProgress: { loaded: number; total: number };
  streamError: string;
  focusedPoint: TripPoint | null;
  onFocusPoint: (pt: TripPoint) => void;
  onSwitchRoundTripLeg?: (leg: "outbound" | "return") => void;
  onClose: () => void;
  onCancelAndReturn: () => void;
}

export function TripStreamModal({
  isOpen,
  selectedTrip,
  roundTripPair,
  streamModeTitle,
  streamCoords,
  streamStatus,
  streamProgress,
  streamError,
  focusedPoint,
  onFocusPoint,
  onSwitchRoundTripLeg,
  onClose,
  onCancelAndReturn,
}: TripStreamModalProps) {
  const sessionKey = `${selectedTrip?.id ?? ""}|${streamModeTitle ?? ""}|${isOpen ? "1" : "0"}`;
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [visibleRowsState, setVisibleRowsState] = useState<{ key: string; count: number }>({
    key: sessionKey,
    count: INITIAL_VISIBLE_ROWS,
  });
  const [resolvedAddrState, setResolvedAddrState] = useState<{
    key: string;
    origin?: string;
    dest?: string;
  }>({ key: sessionKey });
  const pointsSentinelRef = useRef<HTMLDivElement | null>(null);

  const visibleRows =
    visibleRowsState.key === sessionKey ? visibleRowsState.count : INITIAL_VISIBLE_ROWS;
  const resolvedAddresses: { origin?: string; dest?: string } =
    resolvedAddrState.key === sessionKey ? resolvedAddrState : {};

  const isStreamingLocked = streamStatus === "streaming";
  const progressPct =
    streamProgress.total > 0
      ? Math.min(100, Math.round((streamProgress.loaded / streamProgress.total) * 100))
      : streamStatus === "done"
        ? 100
        : 0;

  const displayOrigin =
    selectedTrip?.origin ?? (streamCoords.length > 0 ? streamCoords[0] : null);
  const displayDest =
    selectedTrip?.destination ??
    (streamCoords.length > 0 ? streamCoords[streamCoords.length - 1] : null);

  const cumulativeDistances = useMemo(
    () => computeCumulativeDistances(streamCoords),
    [streamCoords],
  );

  const totalDistanceMeters = useMemo(() => {
    if (selectedTrip && selectedTrip.distance_meters > 0) {
      return selectedTrip.distance_meters;
    }
    return cumulativeDistances.length > 0
      ? cumulativeDistances[cumulativeDistances.length - 1]
      : 0;
  }, [selectedTrip, cumulativeDistances]);

  const focusedPointNumber = useMemo(() => {
    if (!focusedPoint || streamCoords.length === 0) return null;
    const idx = streamCoords.findIndex(
      (pt) =>
        pt.timestamp === focusedPoint.timestamp &&
        pt.latitude === focusedPoint.latitude &&
        pt.longitude === focusedPoint.longitude,
    );
    return idx >= 0 ? idx + 1 : null;
  }, [focusedPoint, streamCoords]);

  useEffect(() => {
    if (!isOpen || streamStatus !== "done") return;

    const controller = new AbortController();

    const lookupAddress = async (pt: TripPoint): Promise<string | undefined> => {
      const label = await reverseGeocode(pt.latitude, pt.longitude, controller.signal);
      return label ?? undefined;
    };

    const run = async () => {
      const originNeeded = Boolean(displayOrigin && !selectedTrip?.origin_address?.trim());
      const destNeeded = Boolean(
        displayDest &&
          !selectedTrip?.destination_address?.trim() &&
          (!displayOrigin ||
            displayDest.latitude !== displayOrigin.latitude ||
            displayDest.longitude !== displayOrigin.longitude),
      );

      if (originNeeded && displayOrigin) {
        const addr = await lookupAddress(displayOrigin);
        if (addr && !controller.signal.aborted) {
          setResolvedAddrState((prev) => ({
            ...(prev.key === sessionKey ? prev : {}),
            key: sessionKey,
            origin: addr,
          }));
        }
      }
      if (destNeeded && displayDest && !controller.signal.aborted) {
        const addr = await lookupAddress(displayDest);
        if (addr && !controller.signal.aborted) {
          setResolvedAddrState((prev) => ({
            ...(prev.key === sessionKey ? prev : {}),
            key: sessionKey,
            dest: addr,
          }));
        }
      }
    };

    void run();

    return () => {
      controller.abort();
    };
  }, [isOpen, streamStatus, displayOrigin, displayDest, selectedTrip, sessionKey]);

  // Lazy-load more point rows automatically when scrolling inside the modal points list
  useEffect(() => {
    const sentinel = pointsSentinelRef.current;
    if (!sentinel || !isOpen || streamCoords.length <= visibleRows) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleRowsState((prev) => ({
            key: sessionKey,
            count: (prev.key === sessionKey ? prev.count : INITIAL_VISIBLE_ROWS) + LOAD_MORE_STEP,
          }));
        }
      },
      { rootMargin: "120px" },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [isOpen, streamCoords.length, visibleRows, sessionKey]);

  const handleCopy = (key: string, text: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    }
  };

  const originAddressText =
    selectedTrip?.origin_address?.trim() || resolvedAddresses.origin || "";
  const destAddressText =
    selectedTrip?.destination_address?.trim() ||
    resolvedAddresses.dest ||
    (displayOrigin &&
    displayDest &&
    displayOrigin.latitude === displayDest.latitude &&
    displayOrigin.longitude === displayDest.longitude
      ? originAddressText
      : "");

  const isSingleEventView = !selectedTrip && streamCoords.length === 1;
  const renderedCoords = streamCoords.slice(0, visibleRows);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6 backdrop-blur-sm"
          onClick={() => {
            if (!isStreamingLocked) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 12 }}
            transition={{ duration: 0.2 }}
            className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
              <div className="min-w-0 flex-1">
                {selectedTrip ? (
                  <>
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-muted-foreground">
                      {roundTripPair && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-bold uppercase text-primary">
                          <ArrowLeftRight className="size-3" />
                          {roundTripPair.activeLeg === "outbound" ? "Ida" : "Volta"}
                        </span>
                      )}
                      <span>
                        {formatConciseDate(selectedTrip.ended_at || selectedTrip.started_at)}
                      </span>
                      <span>•</span>
                      <span className="font-mono">
                        {formatTripTimeRange(selectedTrip.started_at, selectedTrip.ended_at)}
                      </span>
                      {selectedTrip.vehicle_plate && (
                        <>
                          <span>•</span>
                          <span className="font-mono text-foreground">
                            {selectedTrip.vehicle_plate}
                          </span>
                        </>
                      )}
                    </div>

                    <h2 className="mt-1 flex items-center gap-2 truncate font-display text-base sm:text-lg font-bold text-foreground">
                      <span className="truncate">
                        {formatPlaceLabel(selectedTrip.origin_address, "Ponto de partida")}
                      </span>
                      <ArrowRight className="size-4 shrink-0 text-primary" />
                      <span className="truncate">
                        {formatPlaceLabel(selectedTrip.destination_address, "Ponto de chegada")}
                      </span>
                    </h2>

                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] font-medium text-muted-foreground">
                      {totalDistanceMeters > 0 && (
                        <span className="rounded-md bg-secondary/70 px-2 py-0.5 text-foreground/90">
                          {formatDistance(totalDistanceMeters)}
                        </span>
                      )}
                      {selectedTrip.duration_seconds > 0 && (
                        <span className="rounded-md bg-secondary/70 px-2 py-0.5 text-foreground/90">
                          {formatDuration(selectedTrip.duration_seconds)}
                        </span>
                      )}
                      {selectedTrip.max_speed > 0 && (
                        <span className="rounded-md bg-secondary/70 px-2 py-0.5 text-foreground/90">
                          Máx. {Math.round(selectedTrip.max_speed)} km/h
                        </span>
                      )}

                      {roundTripPair && onSwitchRoundTripLeg && (
                        <div className="inline-flex items-center gap-1 rounded-lg border border-border/70 bg-background/70 p-0.5 ml-1">
                          <button
                            type="button"
                            disabled={isStreamingLocked}
                            onClick={() => onSwitchRoundTripLeg("outbound")}
                            className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition cursor-pointer disabled:opacity-50 ${
                              roundTripPair.activeLeg === "outbound"
                                ? "bg-emerald-500/20 text-emerald-400"
                                : "text-muted-foreground hover:text-foreground"
                            }`}
                          >
                            Ida
                          </button>
                          <button
                            type="button"
                            disabled={isStreamingLocked}
                            onClick={() => onSwitchRoundTripLeg("return")}
                            className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition cursor-pointer disabled:opacity-50 ${
                              roundTripPair.activeLeg === "return"
                                ? "bg-primary/20 text-primary"
                                : "text-muted-foreground hover:text-foreground"
                            }`}
                          >
                            Volta
                          </button>
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
                      POSIÇÕES & TELEMETRIA
                    </p>
                    <h2 className="mt-0.5 truncate font-display text-base sm:text-lg font-bold text-foreground">
                      {streamModeTitle}
                    </h2>
                  </>
                )}
              </div>

              {isStreamingLocked ? (
                <button
                  type="button"
                  onClick={onCancelAndReturn}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-red-500/40 bg-red-500/15 px-3 py-2 text-xs font-bold text-red-300 transition hover:bg-red-500/25 cursor-pointer"
                >
                  <ArrowLeft className="size-3.5" />
                  <span>Cancelar e voltar</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Fechar detalhes do trajeto"
                  className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-border bg-secondary/60 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>

            {/* Progressive Streaming Status & Animated Progress Bar */}
            <div className="border-b border-border/60 bg-background/40 px-5 py-2.5 space-y-1.5">
              <div className="flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2">
                  {isStreamingLocked ? (
                    <>
                      <span className="relative flex size-2">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
                        <span className="relative inline-flex size-2 rounded-full bg-primary" />
                      </span>
                      <span className="font-medium text-foreground">
                        Carregando via streaming — tela bloqueada enquanto a rota se forma
                      </span>
                    </>
                  ) : streamStatus === "error" ? (
                    <span className="font-medium text-red-400">
                      {streamError || "Erro ao carregar pontos do trajeto"}
                    </span>
                  ) : (
                    <span className="font-medium text-emerald-400">
                      {streamCoords.length.toLocaleString("pt-BR")}{" "}
                      {streamCoords.length === 1
                        ? "ponto do trajeto carregado"
                        : "pontos do trajeto carregados"}
                    </span>
                  )}
                </div>

                <span className="font-mono text-[11px] font-semibold tabular-nums text-muted-foreground">
                  {streamProgress.total > 0
                    ? `${streamCoords.length.toLocaleString("pt-BR")} / ${streamProgress.total.toLocaleString("pt-BR")} (${progressPct}%)`
                    : `${streamCoords.length.toLocaleString("pt-BR")} pontos`}
                </span>
              </div>

              <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary/70">
                <motion.div
                  className={`h-full rounded-full ${
                    streamStatus === "error"
                      ? "bg-red-500"
                      : streamStatus === "done"
                        ? "bg-emerald-500"
                        : "bg-primary"
                  }`}
                  initial={{ width: "0%" }}
                  animate={{ width: `${progressPct}%` }}
                  transition={{ ease: "easeOut", duration: 0.2 }}
                />
              </div>
            </div>

            {/* Modal Body */}
            <div
              className={`relative grid flex-1 gap-4 p-5 lg:grid-cols-12 ${
                isStreamingLocked ? "overflow-hidden" : "overflow-y-auto"
              }`}
            >
              {/* Animated Map / Route Trace + Origin/Destination Place Cards */}
              <div className="space-y-3 lg:col-span-7">
                <div className="relative">
                  <StreamRouteCanvas
                    points={streamCoords}
                    focusedPoint={focusedPoint}
                    focusedPointNumber={focusedPointNumber}
                    isStreaming={isStreamingLocked}
                  />

                  {/* Animated Screen-Lock Fallback Overlay during Streaming */}
                  {isStreamingLocked && (
                    <div
                      aria-live="polite"
                      className={`absolute inset-0 z-30 flex flex-col justify-between rounded-xl border border-primary/35 p-3.5 transition-colors ${
                        streamCoords.length === 0
                          ? "bg-background/85 backdrop-blur-md"
                          : "bg-black/25 backdrop-blur-[1px]"
                      }`}
                    >
                      {streamCoords.length === 0 ? (
                        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
                          <div className="relative flex size-16 items-center justify-center">
                            <span className="absolute inset-0 animate-ping rounded-full bg-primary/20" />
                            <span className="absolute inset-1 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
                            <Route className="relative size-6 text-primary" />
                          </div>
                          <div className="space-y-1">
                            <p className="font-display text-sm font-bold text-foreground">
                              Iniciando streaming da rota...
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              Recebendo coordenadas progressivamente ponto a ponto
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <div className="inline-flex items-center gap-2 rounded-xl border border-primary/40 bg-background/90 px-3 py-1.5 text-[11px] font-semibold text-foreground shadow-lg backdrop-blur-md">
                            <Loader2 className="size-3.5 animate-spin text-primary" />
                            <span>Formando rota • {progressPct}%</span>
                          </div>

                          <div className="inline-flex items-center gap-1.5 rounded-xl border border-border/80 bg-background/90 px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground backdrop-blur-md">
                            <Lock className="size-3 text-amber-400" />
                            <span>Carregando</span>
                          </div>
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-background/92 px-3.5 py-2.5 shadow-xl backdrop-blur-md">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-foreground">
                            {streamCoords.length.toLocaleString("pt-BR")}
                            {streamProgress.total > 0
                              ? ` de ${streamProgress.total.toLocaleString("pt-BR")} pontos`
                              : " pontos recebidos"}
                          </p>
                          <p className="truncate text-[11px] text-muted-foreground">
                            Aguarde a conclusão ou cancele para voltar
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={onCancelAndReturn}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground shadow-sm transition hover:opacity-90 cursor-pointer"
                        >
                          <ArrowLeft className="size-3.5" />
                          <span>Menu de trajetos</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Origin & Destination Summary */}
                {(displayOrigin || displayDest) && (
                  <div
                    className={`grid gap-2.5 transition-opacity ${
                      isSingleEventView ? "grid-cols-1" : "sm:grid-cols-2"
                    } ${isStreamingLocked ? "pointer-events-none select-none opacity-65" : ""}`}
                  >
                    {displayOrigin && (
                      <div className="rounded-xl border border-border/70 bg-background/50 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                            <Navigation className="size-3.5" />
                            {isSingleEventView
                              ? "Local do Evento"
                              : selectedTrip
                                ? "Origem (De)"
                                : "Posição Inicial"}
                          </span>
                          {originAddressText && (
                            <button
                              type="button"
                              disabled={isStreamingLocked}
                              onClick={() => handleCopy("origin", originAddressText)}
                              title="Copiar endereço"
                              className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer disabled:cursor-not-allowed"
                            >
                              {copiedKey === "origin" ? (
                                <Check className="size-3 text-emerald-400" />
                              ) : (
                                <Copy className="size-3" />
                              )}
                            </button>
                          )}
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs font-semibold text-foreground">
                          {formatPlaceLabel(
                            originAddressText,
                            isSingleEventView ? "Localização no mapa" : "Ponto de partida",
                          )}
                        </p>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          Ponto #1 • {formatTimeWithSeconds(displayOrigin.timestamp)} •{" "}
                          {formatSpeedLabel(displayOrigin.speed)}
                        </p>
                      </div>
                    )}

                    {displayDest && !isSingleEventView && (
                      <div className="rounded-xl border border-border/70 bg-background/50 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-primary">
                            <MapPin className="size-3.5" />
                            {selectedTrip ? "Destino (Para)" : "Posição Final"}
                          </span>
                          {destAddressText && (
                            <button
                              type="button"
                              disabled={isStreamingLocked}
                              onClick={() => handleCopy("dest", destAddressText)}
                              title="Copiar endereço"
                              className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer disabled:cursor-not-allowed"
                            >
                              {copiedKey === "dest" ? (
                                <Check className="size-3 text-emerald-400" />
                              ) : (
                                <Copy className="size-3" />
                              )}
                            </button>
                          )}
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs font-semibold text-foreground">
                          {formatPlaceLabel(destAddressText, "Ponto de chegada")}
                        </p>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          Ponto #{Math.max(1, streamCoords.length)} •{" "}
                          {formatTimeWithSeconds(displayDest.timestamp)} •{" "}
                          {formatSpeedLabel(displayDest.speed)}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Numbered Route Points List */}
              <div
                className={`flex flex-col rounded-xl border border-border/70 bg-background/50 lg:col-span-5 transition-opacity ${
                  isStreamingLocked ? "pointer-events-none select-none opacity-65" : ""
                }`}
              >
                <div className="flex items-center justify-between border-b border-border/70 px-3.5 py-2.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                    Pontos do Trajeto ({streamCoords.length.toLocaleString("pt-BR")})
                  </span>
                  {isStreamingLocked && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-primary animate-pulse">
                      <Lock className="size-3" />
                      Streaming...
                    </span>
                  )}
                </div>

                <div className="max-h-80 lg:max-h-[410px] divide-y divide-border/50 overflow-y-auto">
                  {renderedCoords.length === 0 && isStreamingLocked ? (
                    <div className="p-4 space-y-2.5">
                      {[1, 2, 3, 4].map((s) => (
                        <div
                          key={s}
                          className="h-10 animate-pulse rounded-lg bg-secondary/40"
                        />
                      ))}
                    </div>
                  ) : renderedCoords.length === 0 ? (
                    <div className="p-6 text-center text-xs text-muted-foreground">
                      Nenhum ponto registrado neste intervalo.
                    </div>
                  ) : (
                    renderedCoords.map((pt, idx) => {
                      const isFocused =
                        focusedPoint &&
                        focusedPoint.latitude === pt.latitude &&
                        focusedPoint.longitude === pt.longitude &&
                        focusedPoint.timestamp === pt.timestamp;
                      const isStart = idx === 0 && streamCoords.length > 1;
                      const isEnd =
                        streamStatus === "done" &&
                        streamCoords.length > 1 &&
                        idx === streamCoords.length - 1;
                      const distMeters = cumulativeDistances[idx] ?? 0;
                      const speedRounded = Math.round(pt.speed ?? 0);

                      return (
                        <motion.button
                          key={`${pt.timestamp}-${idx}`}
                          type="button"
                          disabled={isStreamingLocked}
                          initial={{ opacity: 0, x: -6 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ duration: 0.16 }}
                          onClick={() => onFocusPoint(pt)}
                          className={`flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition cursor-pointer ${
                            isFocused
                              ? "bg-primary/15 text-foreground"
                              : "hover:bg-secondary/40 text-muted-foreground"
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span
                              className={`flex size-7 shrink-0 items-center justify-center rounded-lg font-mono text-[11px] font-bold ${
                                isFocused
                                  ? "bg-primary text-primary-foreground"
                                  : isStart
                                    ? "bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30"
                                    : isEnd
                                      ? "bg-primary/15 text-primary ring-1 ring-primary/30"
                                      : "bg-secondary/80 text-foreground/80"
                              }`}
                            >
                              {idx + 1}
                            </span>

                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className="text-xs font-semibold text-foreground">
                                  Ponto #{idx + 1}
                                </p>
                                {isStart && (
                                  <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-400">
                                    Partida
                                  </span>
                                )}
                                {isEnd && (
                                  <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                                    Chegada
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-muted-foreground">
                                {formatTimeWithSeconds(pt.timestamp)}
                                {idx === 0
                                  ? " • Início"
                                  : distMeters > 0
                                    ? ` • ${formatDistance(distMeters)}`
                                    : ""}
                              </p>
                            </div>
                          </div>

                          <span
                            className={`shrink-0 rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold ${
                              speedRounded > 0
                                ? "bg-secondary/70 text-foreground"
                                : "bg-secondary/40 text-muted-foreground"
                            }`}
                          >
                            {formatSpeedLabel(pt.speed)}
                          </span>
                        </motion.button>
                      );
                    })
                  )}

                  {streamCoords.length > visibleRows && (
                    <div ref={pointsSentinelRef} className="p-3 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          setVisibleRowsState((prev) => ({
                            key: sessionKey,
                            count:
                              (prev.key === sessionKey ? prev.count : INITIAL_VISIBLE_ROWS) +
                              LOAD_MORE_STEP,
                          }))
                        }
                        className="rounded-lg bg-secondary/70 px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-secondary cursor-pointer"
                      >
                        Mostrar mais ({(streamCoords.length - visibleRows).toLocaleString("pt-BR")} restantes)
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
