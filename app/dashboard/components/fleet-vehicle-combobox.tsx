"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Cpu,
  Gauge,
  Power,
  Search,
  Sparkles,
  User,
  X,
} from "lucide-react";

import { useTenant } from "@/app/components/tenant-provider";
import {
  matchesVehicleQuery,
  type RankedFleetVehicle,
} from "@/app/dashboard/components/fleet-vehicle-scoring";

interface MenuPosition {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  openUpward: boolean;
}

type IgnitionFilter = "all" | "on" | "off" | "comm_failure";

export interface FleetVehicleComboboxProps {
  vehicles: RankedFleetVehicle[];
  selectedVehicleId: string | null;
  onSelect: (vehicleId: string) => void;
  showDiagnostics?: boolean;
  className?: string;
}

function TenantBadgeLogo({ size = "md" }: { size?: "sm" | "md" }) {
  const { branding } = useTenant();
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  const brandName = branding.brand_name || "RideOn";
  const initial = brandName.charAt(0).toUpperCase();
  const isRideOn = brandName.toLowerCase() === "rideon";
  const imgError = Boolean(branding.logo_url && failedUrl === branding.logo_url);

  const hasCustomImage = Boolean(
    branding.logo_url &&
      branding.logo_url.trim() !== "" &&
      branding.logo_url !== "/logo.svg" &&
      branding.logo_url !== "/logomark.svg" &&
      !imgError &&
      !isRideOn,
  );

  const boxSize = size === "sm" ? "size-6 rounded-md" : "size-8 rounded-lg";
  const imgSize = size === "sm" ? "h-4 max-w-5" : "h-5 max-w-7";

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden border border-border/80 bg-secondary/90 shadow-inner ${boxSize}`}
      title={brandName}
    >
      {hasCustomImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={branding.logo_url}
          alt={brandName}
          className={`${imgSize} w-auto object-contain`}
          onError={() => setFailedUrl(branding.logo_url || null)}
        />
      ) : isRideOn ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src="/logomark-icon.svg"
          alt="RideOn"
          className={`${imgSize} w-auto object-contain`}
        />
      ) : (
        <span className="font-display text-xs font-black text-primary">
          {initial}
        </span>
      )}
    </span>
  );
}

export function FleetVehicleCombobox({
  vehicles,
  selectedVehicleId,
  onSelect,
  showDiagnostics = false,
  className = "",
}: FleetVehicleComboboxProps) {
  const { branding } = useTenant();
  const brandName = branding.brand_name || "RideOn";
  const listboxId = useId();

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [ignitionFilter, setIgnitionFilter] = useState<IgnitionFilter>("all");
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [menuPos, setMenuPos] = useState<MenuPosition | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const selected = useMemo(
    () => vehicles.find((v) => v.id === selectedVehicleId) ?? vehicles[0] ?? null,
    [vehicles, selectedVehicleId],
  );

  const runningCount = useMemo(
    () => vehicles.filter((v) => v.isIgnitionOn).length,
    [vehicles],
  );

  const failureCount = useMemo(
    () =>
      showDiagnostics
        ? vehicles.filter((v) => v.hasCommunicationFailure).length
        : 0,
    [vehicles, showDiagnostics],
  );

  const filtered = useMemo(() => {
    return vehicles.filter((item) => {
      if (ignitionFilter === "on" && !item.isIgnitionOn) return false;
      if (ignitionFilter === "off" && (item.isIgnitionOn || item.hasCommunicationFailure))
        return false;
      if (ignitionFilter === "comm_failure" && !item.hasCommunicationFailure)
        return false;
      return matchesVehicleQuery(item, query);
    });
  }, [vehicles, query, ignitionFilter]);

  const activeIndex =
    filtered.length === 0 ? -1 : Math.min(highlightedIndex, filtered.length - 1);

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;
    const gap = 8;
    const spaceBelow = viewportHeight - rect.bottom - gap - 16;
    const spaceAbove = rect.top - gap - 16;
    const openUpward = spaceBelow < 260 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(
      180,
      Math.min(340, (openUpward ? spaceAbove : spaceBelow) - 120),
    );

    const targetWidth = Math.min(
      Math.max(rect.width, 400),
      viewportWidth - 16,
    );
    let left = rect.right - targetWidth;
    if (left < 8) left = rect.left;
    if (left + targetWidth > viewportWidth - 8) {
      left = Math.max(8, viewportWidth - targetWidth - 8);
    }

    setMenuPos({
      top: openUpward ? rect.top - gap : rect.bottom + gap,
      left,
      width: targetWidth,
      maxHeight,
      openUpward,
    });
  }, []);

  const closeDropdown = useCallback(() => {
    setOpen(false);
    setQuery("");
    setIgnitionFilter("all");
  }, []);

  const openDropdown = useCallback(() => {
    updatePosition();
    const idx = vehicles.findIndex((v) => v.id === selectedVehicleId);
    setHighlightedIndex(idx >= 0 ? idx : 0);
    setOpen(true);
  }, [selectedVehicleId, updatePosition, vehicles]);

  const selectItem = useCallback(
    (item: RankedFleetVehicle) => {
      if (item.vehicle.id) {
        onSelect(item.vehicle.id);
      }
      closeDropdown();
      triggerRef.current?.focus();
    },
    [closeDropdown, onSelect],
  );

  useEffect(() => {
    if (!open) return;

    updatePosition();
    const focusTimer = setTimeout(() => searchInputRef.current?.focus(), 15);

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      closeDropdown();
    };

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        closeDropdown();
        triggerRef.current?.focus();
      }
    };

    const handleReposition = () => updatePosition();

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape, true);
    window.addEventListener("resize", handleReposition);
    window.addEventListener("scroll", handleReposition, true);

    return () => {
      clearTimeout(focusTimer);
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape, true);
      window.removeEventListener("resize", handleReposition);
      window.removeEventListener("scroll", handleReposition, true);
    };
  }, [open, updatePosition, closeDropdown]);

  useEffect(() => {
    if (!open || activeIndex < 0 || !listRef.current) return;
    const row = listRef.current.children[activeIndex] as HTMLElement | undefined;
    row?.scrollIntoView({ block: "nearest" });
  }, [open, activeIndex]);

  const handleNavigationKey = (e: ReactKeyboardEvent) => {
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openDropdown();
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (filtered.length === 0) return;
      setHighlightedIndex((prev) => (prev + 1) % filtered.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (filtered.length === 0) return;
      setHighlightedIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
    } else if (e.key === "Home") {
      e.preventDefault();
      if (filtered.length > 0) setHighlightedIndex(0);
    } else if (e.key === "End") {
      e.preventDefault();
      if (filtered.length > 0) setHighlightedIndex(filtered.length - 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (activeIndex >= 0 && filtered[activeIndex]) {
        selectItem(filtered[activeIndex]);
      }
    } else if (e.key === "Tab") {
      closeDropdown();
    }
  };

  const menuContent =
    open && menuPos ? (
      <div
        ref={menuRef}
        id={listboxId}
        role="listbox"
        aria-label="Pesquisar veículo por cliente, placa ou IMEI"
        style={{
          position: "fixed",
          top: menuPos.openUpward ? undefined : menuPos.top,
          bottom: menuPos.openUpward ? window.innerHeight - menuPos.top : undefined,
          left: menuPos.left,
          width: menuPos.width,
          zIndex: 9999,
        }}
        className="overflow-hidden rounded-2xl border border-border/90 bg-card/98 text-foreground shadow-[0_24px_60px_-12px_rgba(0,0,0,0.85)] ring-1 ring-white/5 backdrop-blur-xl"
      >
        {/* Branded Tenant Header */}
        <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-gradient-to-r from-secondary/90 via-background/70 to-secondary/50 px-3 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <TenantBadgeLogo size="sm" />
            <div className="min-w-0">
              <p className="truncate text-[11px] font-bold tracking-wide text-foreground">
                {brandName}
              </p>
              <p className="text-[10px] text-muted-foreground">
                Busca por cliente, placa ou IMEI
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
              <span className="size-1.5 rounded-full bg-emerald-400 animate-pulse" />
              {runningCount} ligado{runningCount === 1 ? "" : "s"}
            </span>
            {showDiagnostics && failureCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                <AlertTriangle className="size-2.5" />
                {failureCount}
              </span>
            )}
          </div>
        </div>

        {/* Search & Quick Filter Bar */}
        <div className="space-y-2 border-b border-border/70 bg-background/60 p-2.5">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3 size-3.5 text-muted-foreground" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setHighlightedIndex(0);
              }}
              onKeyDown={handleNavigationKey}
              placeholder="Buscar cliente, placa (ex: RDC2B25) ou IMEI..."
              className="w-full rounded-xl border border-border/80 bg-card py-2 pl-9 pr-8 text-xs text-foreground placeholder:text-muted-foreground/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setHighlightedIndex(0);
                  searchInputRef.current?.focus();
                }}
                aria-label="Limpar busca"
                className="absolute right-2 rounded-md p-1 text-muted-foreground transition hover:bg-secondary hover:text-foreground cursor-pointer"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  { id: "all" as const, label: `Todos (${vehicles.length})` },
                  { id: "on" as const, label: `Ligados (${runningCount})` },
                  ...(showDiagnostics && failureCount > 0
                    ? [
                        {
                          id: "comm_failure" as const,
                          label: `Falha com. (${failureCount})`,
                        },
                      ]
                    : []),
                  {
                    id: "off" as const,
                    label: `Desligados (${Math.max(0, vehicles.length - runningCount - failureCount)})`,
                  },
                ]
              ).map((tab) => {
                const active = ignitionFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setIgnitionFilter(tab.id);
                      setHighlightedIndex(0);
                    }}
                    className={`rounded-lg px-2 py-1 text-[10px] font-semibold transition cursor-pointer ${
                      active
                        ? tab.id === "on"
                          ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40"
                          : tab.id === "comm_failure"
                            ? "bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40"
                            : "bg-primary/20 text-foreground ring-1 ring-primary/40"
                        : "bg-secondary/60 text-muted-foreground hover:bg-secondary hover:text-foreground"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
            <span className="shrink-0 text-[10px] font-medium text-muted-foreground">
              {filtered.length} resultado{filtered.length === 1 ? "" : "s"}
            </span>
          </div>
        </div>

        {/* Options List */}
        <div
          ref={listRef}
          style={{ maxHeight: menuPos.maxHeight }}
          className="overflow-y-auto p-1.5 space-y-1"
        >
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <Search className="mx-auto size-5 text-muted-foreground/60" />
              <p className="mt-2 text-xs font-semibold text-foreground">
                Nenhum veículo encontrado
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Tente buscar pelo nome do cliente, placa ou IMEI do rastreador.
              </p>
            </div>
          ) : (
            filtered.map((item, idx) => {
              const isSelected = item.id === selectedVehicleId;
              const isHighlighted = idx === activeIndex;
              return (
                <button
                  key={`${item.id}-${idx}`}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  onClick={() => selectItem(item)}
                  className={`group flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left transition-all cursor-pointer ${
                    isSelected
                      ? "bg-primary/15 ring-1 ring-primary/40"
                      : isHighlighted
                        ? "bg-secondary/90"
                        : "hover:bg-secondary/60"
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    {/* Mini Mercosul Plate */}
                    <div
                      className={`inline-flex w-[82px] shrink-0 flex-col overflow-hidden rounded-md border text-center transition-colors ${
                        item.hasCommunicationFailure
                          ? "border-amber-400/75 bg-gradient-to-b from-amber-950/90 to-amber-900/60 shadow-[0_0_10px_-2px_rgba(245,158,11,0.5)]"
                          : item.isIgnitionOn
                            ? "border-emerald-400/70 bg-gradient-to-b from-emerald-950/90 to-emerald-900/60 shadow-[0_0_10px_-2px_rgba(16,185,129,0.5)]"
                            : "border-border/80 bg-neutral-950"
                      }`}
                    >
                      <div className="flex items-center justify-between bg-[#003399] px-1.5 py-[1px] text-[6px] font-black tracking-wider text-white">
                        <span>BR</span>
                        <span
                          className={`size-1.5 rounded-full ${
                            item.hasCommunicationFailure
                              ? "bg-amber-400 animate-pulse"
                              : item.isIgnitionOn
                                ? "bg-emerald-400 animate-pulse"
                                : "bg-white/30"
                          }`}
                        />
                      </div>
                      <span
                        className={`px-1 py-0.5 font-mono text-[10px] font-black tracking-wider ${
                          item.hasCommunicationFailure
                            ? "text-amber-200"
                            : item.isIgnitionOn
                              ? "text-emerald-200"
                              : "text-foreground"
                        }`}
                      >
                        {item.plate}
                      </span>
                    </div>

                    {/* Vehicle, Client & IMEI metadata */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-bold text-foreground">
                          {item.displayName}
                        </span>
                        {item.hasCommunicationFailure ? (
                          <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold text-amber-300">
                            <AlertTriangle className="size-2.5" />
                            Falha com.
                          </span>
                        ) : item.isIgnitionOn ? (
                          <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold text-emerald-300">
                            <Power className="size-2.5" />
                            {item.isMoving ? `${Math.round(item.speed)} km/h` : "Ligado"}
                          </span>
                        ) : null}
                      </div>

                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] text-muted-foreground">
                        {item.clientName && (
                          <span className="inline-flex items-center gap-1 truncate max-w-[160px]">
                            <User className="size-2.5 shrink-0 text-primary/80" />
                            <span className="truncate">{item.clientName}</span>
                          </span>
                        )}
                        {item.imei && (
                          <span className="inline-flex items-center gap-1 font-mono truncate">
                            <Cpu className="size-2.5 shrink-0 text-sky-400/80" />
                            <span>{item.imei}</span>
                          </span>
                        )}
                        {!item.clientName && !item.imei && (
                          <span className="truncate">{item.modelLabel}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Score + Selected indicator */}
                  <div className="flex shrink-0 items-center gap-2">
                    <div className="text-right">
                      <span
                        className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                          item.score >= 70
                            ? "bg-emerald-500/15 text-emerald-400"
                            : item.score >= 35
                              ? "bg-amber-500/15 text-amber-300"
                              : "bg-secondary text-muted-foreground"
                        }`}
                      >
                        <Sparkles className="size-2.5" />
                        {item.score}
                      </span>
                    </div>
                    {isSelected ? (
                      <Check className="size-4 shrink-0 text-primary" />
                    ) : (
                      <Gauge className="size-3.5 shrink-0 text-muted-foreground/40 group-hover:text-muted-foreground" />
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    ) : null;

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => (open ? closeDropdown() : openDropdown())}
        onKeyDown={handleNavigationKey}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-label="Pesquisar e selecionar veículo da frota"
        className={`group flex w-full items-center justify-between gap-3 rounded-xl border px-2.5 py-2 text-left transition-all cursor-pointer ${
          open
            ? "border-primary bg-background ring-2 ring-primary/20 shadow-lg shadow-primary/10"
            : "border-border/80 bg-background/70 hover:border-primary/50 hover:bg-background"
        }`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <TenantBadgeLogo size="md" />

          <div className="min-w-0 flex-1">
            {selected ? (
              <>
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-xs font-bold text-foreground">
                    {selected.displayName}
                  </span>
                  <span
                    className={`shrink-0 rounded px-1.5 py-[1px] font-mono text-[10px] font-bold ${
                      selected.hasCommunicationFailure
                        ? "bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40"
                        : selected.isIgnitionOn
                          ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40"
                          : "bg-secondary text-muted-foreground"
                    }`}
                  >
                    {selected.plate}
                  </span>
                </div>
                <p className="truncate text-[10px] text-muted-foreground">
                  {selected.clientName
                    ? `${selected.clientName}${selected.imei ? ` • IMEI ${selected.imei}` : ""}`
                    : selected.imei
                      ? `IMEI ${selected.imei}`
                      : "Pesquisar cliente, placa ou IMEI..."}
                </p>
              </>
            ) : (
              <span className="text-xs text-muted-foreground">
                Pesquisar cliente, placa ou IMEI...
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 pl-1">
          <span className="hidden sm:inline-flex items-center gap-1 rounded-md border border-border/70 bg-secondary/70 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground group-hover:text-foreground">
            <Search className="size-2.5" />
            Buscar
          </span>
          <ChevronDown
            className={`size-4 text-muted-foreground transition-transform duration-150 ${
              open ? "rotate-180 text-primary" : "group-hover:text-foreground"
            }`}
          />
        </div>
      </button>

      {typeof document !== "undefined" && menuContent
        ? createPortal(menuContent, document.body)
        : null}
    </div>
  );
}
