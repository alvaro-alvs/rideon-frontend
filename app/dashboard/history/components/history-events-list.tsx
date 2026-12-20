"use client";

import { motion } from "motion/react";
import { Bell, MapPin, Power, Radio, ShieldAlert, Zap } from "lucide-react";

import { getHistoryAlertMeta, type HistoryAlertItem } from "@/lib/alert-meta";
import { isValidCoordinate } from "@/lib/geo";
import { formatConciseDate, formatTimeShort } from "@/lib/trip-format";

interface HistoryEventsListProps {
  events: HistoryAlertItem[];
  loading: boolean;
  error: string;
  onEventClick: (ev: HistoryAlertItem) => void;
}

export function HistoryEventsList({
  events,
  loading,
  error,
  onEventClick,
}: HistoryEventsListProps) {
  return (
    <>
      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs font-medium text-red-400">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-2.5">
          {[1, 2, 3, 4, 5].map((n) => (
            <div
              key={n}
              className="h-20 animate-pulse rounded-xl border border-border/50 bg-background/40"
            />
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border/70 bg-background/30 py-14 px-6 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-secondary text-muted-foreground">
            <Bell className="size-6" />
          </div>
          <h2 className="mt-4 font-display text-base font-bold text-foreground">
            Nenhum evento registrado
          </h2>
          <p className="mt-1 max-w-md text-xs text-muted-foreground">
            Eventos de ignição ligada/desligada, paradas completas e alertas de segurança no período selecionado aparecerão nesta linha do tempo.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {events.map((ev, index) => {
            const meta = getHistoryAlertMeta(ev);
            const hasLoc =
              ev.location &&
              isValidCoordinate(ev.location.latitude, ev.location.longitude);
            const isIgnitionOn = ev.type === "ignition_on";
            const isIgnitionOff = ev.type === "ignition_off";

            return (
              <motion.div
                key={ev.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: Math.min(index * 0.02, 0.25) }}
                onClick={() => hasLoc && onEventClick(ev)}
                className={`flex items-start gap-3.5 rounded-xl border border-border/70 bg-background/50 p-4 transition-all ${
                  hasLoc
                    ? "cursor-pointer hover:border-primary/50 hover:bg-background/80"
                    : ""
                }`}
              >
                <div
                  className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl border ${
                    isIgnitionOn
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                      : isIgnitionOff
                        ? "border-amber-500/30 bg-amber-500/10 text-amber-400"
                        : meta.category === "alert"
                          ? "border-red-500/30 bg-red-500/10 text-red-400"
                          : "border-sky-500/30 bg-sky-500/10 text-sky-400"
                  }`}
                >
                  {meta.category === "ignition" ? (
                    isIgnitionOff ? (
                      <Power className="size-4" />
                    ) : (
                      <Zap className="size-4" />
                    )
                  ) : meta.category === "alert" ? (
                    <ShieldAlert className="size-4" />
                  ) : (
                    <Radio className="size-4" />
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="font-display text-sm font-bold text-foreground">
                        {meta.title}
                      </span>
                      {ev.vehicle_plate && (
                        <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-bold text-muted-foreground">
                          {ev.vehicle_plate}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 font-mono text-xs text-muted-foreground shrink-0">
                      <span>{formatTimeShort(ev.created_at)}</span>
                      <span className="font-semibold text-foreground/90">
                        {formatConciseDate(ev.created_at)}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {ev.message}
                  </p>

                  {hasLoc && ev.location && (
                    <div className="inline-flex items-center gap-1.5 pt-0.5 text-[11px] font-medium text-emerald-400">
                      <MapPin className="size-3" />
                      <span>
                        Ver localização no mapa
                        {ev.location.speed && Math.round(ev.location.speed) > 0
                          ? ` • ${Math.round(ev.location.speed)} km/h`
                          : ""}
                      </span>
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </>
  );
}
