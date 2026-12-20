"use client";

import {
  ArrowLeftRight,
  Bike,
  Calendar,
  CalendarRange,
  Route,
  SlidersHorizontal,
  X,
} from "lucide-react";

import { CalendarPicker } from "@/app/components/ui/calendar-picker";
import type { Motorcycle } from "@/hooks/use-motorcycle";
import {
  formatLocalIsoDate,
  type CustomDateRange,
  type DateFilterPreset,
  type ResolvedDateRange,
} from "@/lib/trip-grouping";

interface HistoryFiltersProps {
  datePreset: DateFilterPreset;
  onDatePresetChange: (preset: DateFilterPreset) => void;
  customDateRange: CustomDateRange;
  onCustomDateRangeChange: (next: CustomDateRange) => void;
  resolvedDateRange: ResolvedDateRange;
  motorcycles: Motorcycle[];
  loadingMotorcycles: boolean;
  effectiveMotoId: string;
  onSelectVehicle: (id: string) => void;
  showRoundTripToggle: boolean;
  groupRoundTripsEnabled: boolean;
  onToggleGroupRoundTrips: () => void;
}

const DATE_PRESETS: Array<{ id: DateFilterPreset; label: string }> = [
  { id: "all", label: "Todos" },
  { id: "today", label: "Hoje" },
  { id: "yesterday", label: "Ontem" },
  { id: "7d", label: "7 dias" },
  { id: "custom", label: "Definir" },
];

export function HistoryFilters({
  datePreset,
  onDatePresetChange,
  customDateRange,
  onCustomDateRangeChange,
  resolvedDateRange,
  motorcycles,
  loadingMotorcycles,
  effectiveMotoId,
  onSelectVehicle,
  showRoundTripToggle,
  groupRoundTripsEnabled,
  onToggleGroupRoundTrips,
}: HistoryFiltersProps) {
  const todayIso = formatLocalIsoDate(new Date());

  const handlePresetClick = (preset: DateFilterPreset) => {
    if (preset === "custom" && !customDateRange.from && !customDateRange.to) {
      onCustomDateRangeChange({ from: todayIso, to: todayIso });
    }
    onDatePresetChange(preset);
  };

  return (
    <div className="space-y-3 rounded-xl border border-border/60 bg-background/40 p-3.5 sm:p-4">
      {/* Row 1: Date Filter Presets + Round-Trip Grouping Toggle */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground mr-1">
            <Calendar className="size-3.5 text-primary" />
            Período
          </span>

          <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-border/60 bg-background/70 p-1">
            {DATE_PRESETS.map((preset) => {
              const active = datePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handlePresetClick(preset.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    active
                      ? "bg-primary text-primary-foreground shadow-sm shadow-primary/25"
                      : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                  }`}
                >
                  {preset.id === "custom" && <CalendarRange className="size-3.5" />}
                  <span>{preset.label}</span>
                </button>
              );
            })}
          </div>

          {datePreset !== "all" && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">
              <span>{resolvedDateRange.label}</span>
              <button
                type="button"
                onClick={() => onDatePresetChange("all")}
                aria-label="Limpar filtro de data"
                className="rounded p-0.5 hover:bg-primary/20 cursor-pointer"
              >
                <X className="size-3" />
              </button>
            </span>
          )}
        </div>

        {/* Round-trip Grouping Toggle */}
        {showRoundTripToggle && (
          <button
            type="button"
            onClick={onToggleGroupRoundTrips}
            aria-pressed={groupRoundTripsEnabled}
            className={`inline-flex items-center gap-2 self-start lg:self-auto rounded-xl border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              groupRoundTripsEnabled
                ? "border-primary/45 bg-primary/15 text-primary"
                : "border-border/70 bg-background/60 text-muted-foreground hover:bg-background hover:text-foreground"
            }`}
          >
            <ArrowLeftRight className="size-3.5" />
            <span>Agrupar ida e volta</span>
            <span
              className={`ml-0.5 inline-flex h-4 w-7 items-center rounded-full p-0.5 transition-colors ${
                groupRoundTripsEnabled ? "bg-primary" : "bg-secondary"
              }`}
            >
              <span
                className={`size-3 rounded-full bg-white transition-transform ${
                  groupRoundTripsEnabled ? "translate-x-3" : "translate-x-0"
                }`}
              />
            </span>
          </button>
        )}
      </div>

      {/* Custom Date Range Picker ("Definir") */}
      {datePreset === "custom" && (
        <div className="grid gap-3 rounded-xl border border-border/70 bg-card/80 p-3.5 sm:grid-cols-2 lg:max-w-xl">
          <CalendarPicker
            label="Data inicial"
            mode="standard"
            value={customDateRange.from}
            maxDate={todayIso}
            showPresets={true}
            placeholder="Selecione o início"
            onChange={(from) =>
              onCustomDateRangeChange({
                from,
                to: customDateRange.to || from,
              })
            }
          />
          <CalendarPicker
            label="Data final"
            mode="standard"
            value={customDateRange.to}
            minDate={customDateRange.from || "2020-01-01"}
            maxDate={todayIso}
            showPresets={true}
            placeholder="Selecione o fim"
            onChange={(to) =>
              onCustomDateRangeChange({
                from: customDateRange.from || to,
                to,
              })
            }
          />
        </div>
      )}

      {/* Row 2: Vehicle Filter Chips */}
      {!loadingMotorcycles && motorcycles.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 border-t border-border/50 pt-3">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground mr-1">
            <SlidersHorizontal className="size-3.5 text-primary" />
            Veículos
          </span>

          <button
            type="button"
            onClick={() => onSelectVehicle("all")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              effectiveMotoId === "all"
                ? "bg-primary text-primary-foreground shadow-sm shadow-primary/20"
                : "bg-background/70 text-muted-foreground hover:bg-background hover:text-foreground border border-border/50"
            }`}
          >
            <Route className="size-3.5" />
            <span>Todos ({motorcycles.length})</span>
          </button>

          {motorcycles.map((bike) => {
            if (!bike.id) return null;
            const active = effectiveMotoId === bike.id;
            const primaryName =
              bike.nickname?.trim() || bike.license_plate || bike.model || "Veículo";
            const showPlateBadge =
              Boolean(bike.nickname?.trim()) && Boolean(bike.license_plate?.trim());

            return (
              <button
                key={bike.id}
                type="button"
                onClick={() => onSelectVehicle(bike.id!)}
                className={`inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  active
                    ? "bg-primary text-primary-foreground shadow-sm shadow-primary/20"
                    : "bg-background/70 text-muted-foreground hover:bg-background hover:text-foreground border border-border/50"
                }`}
              >
                <Bike className="size-3.5" />
                <span>{primaryName}</span>
                {showPlateBadge && (
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                      active
                        ? "bg-black/20 text-primary-foreground"
                        : "bg-secondary text-muted-foreground"
                    }`}
                  >
                    {bike.license_plate}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
