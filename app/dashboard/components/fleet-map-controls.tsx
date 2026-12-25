"use client";

import { memo, useEffect, useRef, useState } from "react";
import {
  Crosshair,
  LocateFixed,
  Navigation,
  Radio,
  SlidersHorizontal,
  X,
} from "lucide-react";
import type { FleetWsStatus } from "@/hooks/use-fleet-telemetry";

export type FleetMapFilter = "all" | "ignition" | "moving";
export type FleetMapMaxVehicles = 25 | 50 | 100 | 0; // 0 = todos

export interface FleetMapConfig {
  multiVehicle: boolean;
  filter: FleetMapFilter;
  maxVehicles: FleetMapMaxVehicles;
  showLabels: boolean;
  followSelected: boolean;
}

export const DEFAULT_FLEET_MAP_CONFIG: FleetMapConfig = {
  multiVehicle: true,
  filter: "all",
  maxVehicles: 50,
  showLabels: true,
  followSelected: false,
};

const STORAGE_KEY = "rideon:dashboard:fleet_map_config_v1";

export function loadFleetMapConfig(): FleetMapConfig {
  if (typeof window === "undefined") return DEFAULT_FLEET_MAP_CONFIG;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_FLEET_MAP_CONFIG;
    const parsed = JSON.parse(raw) as Partial<FleetMapConfig>;
    const validFilter: FleetMapFilter =
      parsed.filter === "all" || parsed.filter === "ignition" || parsed.filter === "moving"
        ? parsed.filter
        : DEFAULT_FLEET_MAP_CONFIG.filter;
    const validMax: FleetMapMaxVehicles =
      parsed.maxVehicles === 25 ||
      parsed.maxVehicles === 50 ||
      parsed.maxVehicles === 100 ||
      parsed.maxVehicles === 0
        ? parsed.maxVehicles
        : DEFAULT_FLEET_MAP_CONFIG.maxVehicles;

    return {
      multiVehicle:
        typeof parsed.multiVehicle === "boolean"
          ? parsed.multiVehicle
          : DEFAULT_FLEET_MAP_CONFIG.multiVehicle,
      filter: validFilter,
      maxVehicles: validMax,
      showLabels:
        typeof parsed.showLabels === "boolean"
          ? parsed.showLabels
          : DEFAULT_FLEET_MAP_CONFIG.showLabels,
      followSelected:
        typeof parsed.followSelected === "boolean"
          ? parsed.followSelected
          : DEFAULT_FLEET_MAP_CONFIG.followSelected,
    };
  } catch {
    return DEFAULT_FLEET_MAP_CONFIG;
  }
}

export function saveFleetMapConfig(config: FleetMapConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export interface FleetMapControlsProps {
  config: FleetMapConfig;
  onChange: (next: FleetMapConfig) => void;
  wsStatus: FleetWsStatus;
  visibleCount: number;
  movingCount: number;
  totalWithGpsCount: number;
  onFitFleet: () => void;
}

const FILTER_OPTIONS: Array<{ id: FleetMapFilter; label: string }> = [
  { id: "all", label: "Todos com GPS" },
  { id: "ignition", label: "Ignição ligada" },
  { id: "moving", label: "Em movimento" },
];

const LIMIT_OPTIONS: Array<{ value: FleetMapMaxVehicles; label: string }> = [
  { value: 25, label: "25" },
  { value: 50, label: "50" },
  { value: 100, label: "100" },
  { value: 0, label: "Todos" },
];

function FleetMapControlsInner({
  config,
  onChange,
  wsStatus,
  visibleCount,
  movingCount,
  totalWithGpsCount,
  onFitFleet,
}: FleetMapControlsProps) {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!popoverOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setPopoverOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPopoverOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [popoverOpen]);

  const stop = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  return (
    <div
      ref={rootRef}
      onClick={stop}
      onDoubleClick={stop}
      className="pointer-events-auto absolute top-2.5 left-2.5 sm:top-4 sm:left-4 z-20 flex flex-col items-start gap-1.5 sm:gap-2 max-w-[calc(100%-108px)] sm:max-w-[calc(100%-280px)]"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        {/* Segmented mode switch: Frota Ao Vivo vs Foco */}
        <div className="inline-flex shrink-0 items-center rounded-xl border border-border/80 bg-background/90 p-0.5 shadow-lg backdrop-blur-md">
          <button
            type="button"
            onClick={(e) => {
              stop(e);
              onChange({ ...config, multiVehicle: true });
            }}
            className={`inline-flex shrink-0 items-center gap-1 sm:gap-1.5 whitespace-nowrap rounded-[10px] px-2 py-1.5 sm:px-2.5 text-[11px] font-bold transition cursor-pointer ${
              config.multiVehicle
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Radio className={`size-3 shrink-0 ${config.multiVehicle && wsStatus === "connected" ? "animate-pulse" : ""}`} />
            <span>Frota Ao Vivo</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              stop(e);
              setPopoverOpen(false);
              onChange({ ...config, multiVehicle: false });
            }}
            className={`inline-flex shrink-0 items-center gap-1 sm:gap-1.5 whitespace-nowrap rounded-[10px] px-2 py-1.5 sm:px-2.5 text-[11px] font-bold transition cursor-pointer ${
              !config.multiVehicle
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Crosshair className="size-3 shrink-0" />
            <span>Foco</span>
          </button>
        </div>

        {/* Live Fleet Stats Pill */}
        {config.multiVehicle && (
          <div className="hidden md:inline-flex items-center gap-2 rounded-xl border border-border/80 bg-background/90 px-2.5 py-1.5 text-[11px] font-semibold text-foreground shadow-lg backdrop-blur-md">
            <span className="inline-flex items-center gap-1.5">
              <span
                className={`size-2 rounded-full ${
                  wsStatus === "connected"
                    ? "bg-emerald-400 animate-pulse"
                    : wsStatus === "connecting"
                      ? "bg-amber-400 animate-pulse"
                      : "bg-sky-400"
                }`}
              />
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                {wsStatus === "connected" ? "Ao Vivo" : "Sync"}
              </span>
            </span>
            <span className="h-3 w-px bg-border" />
            <span className="tabular-nums">
              {visibleCount}
              {totalWithGpsCount > visibleCount ? `/${totalWithGpsCount}` : ""} no mapa
            </span>
            {movingCount > 0 && (
              <>
                <span className="h-3 w-px bg-border" />
                <span className="inline-flex items-center gap-1 text-emerald-400 tabular-nums">
                  <Navigation className="size-3 fill-emerald-400/20" />
                  {movingCount} movendo
                </span>
              </>
            )}
          </div>
        )}

        {/* Fit Fleet Button */}
        {config.multiVehicle && visibleCount > 0 && (
          <button
            type="button"
            onClick={(e) => {
              stop(e);
              onFitFleet();
            }}
            title="Enquadrar todos os veículos exibidos no mapa"
            aria-label="Enquadrar todos os veículos exibidos no mapa"
            className="inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-border/80 bg-background/90 p-1.5 sm:px-2.5 sm:py-1.5 text-[11px] font-semibold text-muted-foreground shadow-lg backdrop-blur-md transition hover:border-primary/60 hover:text-foreground cursor-pointer"
          >
            <LocateFixed className="size-3.5 shrink-0 text-primary" />
            <span className="hidden sm:inline">Enquadrar frota</span>
          </button>
        )}

        {/* Settings Popover Trigger */}
        {config.multiVehicle && (
          <button
            type="button"
            onClick={(e) => {
              stop(e);
              setPopoverOpen((prev) => !prev);
            }}
            aria-expanded={popoverOpen}
            aria-label="Configurar exibição da frota"
            className={`inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border p-1.5 sm:px-2.5 sm:py-1.5 text-[11px] font-semibold shadow-lg backdrop-blur-md transition cursor-pointer ${
              popoverOpen
                ? "border-primary/70 bg-primary/15 text-foreground"
                : "border-border/80 bg-background/90 text-muted-foreground hover:border-primary/60 hover:text-foreground"
            }`}
          >
            <SlidersHorizontal className="size-3.5 shrink-0" />
            <span className="hidden sm:inline">Configurar</span>
          </button>
        )}
      </div>

      {/* Configuration Popover */}
      {config.multiVehicle && popoverOpen && (
        <div
          onClick={stop}
          className="w-[min(272px,calc(100vw-3rem))] sm:w-[272px] rounded-2xl border border-border/90 bg-card/95 p-3.5 text-foreground shadow-2xl backdrop-blur-xl space-y-3.5 animate-in fade-in zoom-in-95 duration-150"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Exibição da Frota
            </span>
            <button
              type="button"
              onClick={() => setPopoverOpen(false)}
              className="rounded-lg p-1 text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
              aria-label="Fechar configurações do mapa"
            >
              <X className="size-3.5" />
            </button>
          </div>

          {/* Filter */}
          <div className="space-y-1.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Filtro de veículos
            </p>
            <div className="grid grid-cols-1 gap-1">
              {FILTER_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChange({ ...config, filter: opt.id })}
                  className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                    config.filter === opt.id
                      ? "bg-primary/15 text-primary ring-1 ring-primary/40"
                      : "bg-background/60 text-muted-foreground hover:bg-secondary hover:text-foreground"
                  }`}
                >
                  <span>{opt.label}</span>
                  {config.filter === opt.id && (
                    <span className="size-1.5 rounded-full bg-primary" />
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Max simultaneous vehicles */}
          <div className="space-y-1.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Limite simultâneo
            </p>
            <div className="grid grid-cols-4 gap-1">
              {LIMIT_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChange({ ...config, maxVehicles: opt.value })}
                  className={`rounded-lg py-1.5 text-[11px] font-bold transition cursor-pointer ${
                    config.maxVehicles === opt.value
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "bg-background/60 text-muted-foreground hover:bg-secondary hover:text-foreground"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Toggles */}
          <div className="space-y-2 border-t border-border/70 pt-2.5">
            <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
              <span className="text-foreground/90">Exibir placas no mapa</span>
              <input
                type="checkbox"
                checked={config.showLabels}
                onChange={(e) => onChange({ ...config, showLabels: e.target.checked })}
                className="size-4 accent-primary cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
              <span className="text-foreground/90">Seguir veículo selecionado</span>
              <input
                type="checkbox"
                checked={config.followSelected}
                onChange={(e) => onChange({ ...config, followSelected: e.target.checked })}
                className="size-4 accent-primary cursor-pointer"
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
}

export const FleetMapControls = memo(FleetMapControlsInner);
