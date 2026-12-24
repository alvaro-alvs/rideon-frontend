'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Battery,
  BellRing,
  Bike,
  Car,
  KeyRound,
  Lock,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Unlock,
} from 'lucide-react';

import { RideOnLogo } from '@/app/components/rideon-logo';
import {
  CityMapSimulator,
  type CityMapSimulatorProps,
} from '@/app/components/landing/city-map-simulator';
import { MercosulPlateBadge } from '@/app/components/landing/telemetry-primitives';

export interface DemoVehicle {
  id: string;
  name: string;
  type: 'moto' | 'carro';
  plate: string;
  speed: string;
  battery: string;
  ignition: boolean;
  locked: boolean;
  location: string;
}

export interface TelemetrySimulatorProps {
  vehicles?: DemoVehicle[];
  initialVehicleId?: string;
  initialLocked?: boolean;
  initialGeofenceActive?: boolean;
  variant?: 'card' | 'floating';
  showHeader?: boolean;
  showMetrics?: boolean;
  showQuickActions?: boolean;
  enableBreachToasts?: boolean;
  accentColor?: string;
  mapProps?: Partial<CityMapSimulatorProps>;
  className?: string;
}

const DEMO_VEHICLES: DemoVehicle[] = [
  {
    id: 'moto',
    name: 'Honda CB 650R Neo',
    type: 'moto',
    plate: 'RID-9926',
    speed: '64 km/h',
    battery: '12.8 V',
    ignition: true,
    locked: false,
    location: 'Av. Paulista, São Paulo - SP',
  },
  {
    id: 'carro',
    name: 'Toyota Corolla Cross',
    type: 'carro',
    plate: 'ONR-4812',
    speed: '54 km/h',
    battery: '12.6 V',
    ignition: true,
    locked: false,
    location: 'Av. Paulista, São Paulo - SP',
  },
];

interface PopSpotConfig {
  id: string;
  anchorClass: string;
  fromX: number;
  fromY: number;
  peakX: number;
  peakY: number;
  toX: number;
  toY: number;
  fromRotate: number;
  peakRotate: number;
}

/**
 * 8 distinct perimeter positions around the simulator component.
 * Each spot starts tucked behind the z-10 card (at zIndex 5), shoots outward
 * past the component border, and settles on the rim (at zIndex 30).
 */
const POP_SPOTS: PopSpotConfig[] = [
  {
    id: 'top-right',
    anchorClass: 'top-0 right-2 sm:right-6',
    fromX: -12,
    fromY: 42,
    peakX: 0,
    peakY: -46,
    toX: 0,
    toY: -34,
    fromRotate: -4,
    peakRotate: 2,
  },
  {
    id: 'left-upper',
    anchorClass: 'top-20 left-2 sm:left-3',
    fromX: 48,
    fromY: 12,
    peakX: -6,
    peakY: -4,
    toX: 0,
    toY: 0,
    fromRotate: 5,
    peakRotate: -2,
  },
  {
    id: 'bottom-right',
    anchorClass: 'bottom-0 right-2 sm:right-7',
    fromX: -12,
    fromY: -42,
    peakX: 0,
    peakY: 46,
    toX: 0,
    toY: 34,
    fromRotate: 4,
    peakRotate: -2,
  },
  {
    id: 'top-left',
    anchorClass: 'top-0 left-2 sm:left-6',
    fromX: 12,
    fromY: 42,
    peakX: 0,
    peakY: -46,
    toX: 0,
    toY: -34,
    fromRotate: 4,
    peakRotate: -2,
  },
  {
    id: 'right-upper',
    anchorClass: 'top-28 right-2 sm:right-3',
    fromX: -48,
    fromY: 12,
    peakX: 6,
    peakY: -4,
    toX: 0,
    toY: 0,
    fromRotate: -5,
    peakRotate: 2,
  },
  {
    id: 'bottom-left',
    anchorClass: 'bottom-0 left-2 sm:left-7',
    fromX: 12,
    fromY: -42,
    peakX: 0,
    peakY: 46,
    toX: 0,
    toY: 34,
    fromRotate: -4,
    peakRotate: 2,
  },
  {
    id: 'top-center',
    anchorClass: 'top-0 left-1/2 -translate-x-1/2',
    fromX: 0,
    fromY: 44,
    peakX: 0,
    peakY: -48,
    toX: 0,
    toY: -34,
    fromRotate: -3,
    peakRotate: 1,
  },
  {
    id: 'left-lower',
    anchorClass: 'bottom-20 left-2 sm:left-3',
    fromX: 48,
    fromY: -10,
    peakX: -6,
    peakY: 4,
    toX: 0,
    toY: 0,
    fromRotate: -4,
    peakRotate: 2,
  },
];

interface BreachNotificationToast {
  id: number;
  spotIndex: number;
  street: string;
}

export function TelemetrySimulator({
  vehicles = DEMO_VEHICLES,
  initialVehicleId,
  initialLocked = false,
  initialGeofenceActive = true,
  variant = 'card',
  showHeader = true,
  showMetrics = true,
  showQuickActions = true,
  enableBreachToasts = true,
  accentColor = '#ef251b',
  mapProps,
  className = '',
}: TelemetrySimulatorProps) {
  const isFloating = variant === 'floating';
  const safeVehicles = vehicles.length > 0 ? vehicles : DEMO_VEHICLES;
  const defaultVehicleId =
    initialVehicleId && safeVehicles.some((v) => v.id === initialVehicleId)
      ? initialVehicleId
      : safeVehicles[0].id;

  const [selectedVehicleId, setSelectedVehicleId] = useState<string>(defaultVehicleId);
  const [isLocked, setIsLocked] = useState(initialLocked);
  const [isGeofenceActive, setIsGeofenceActive] = useState(initialGeofenceActive);
  const [liveLocation, setLiveLocation] = useState('Av. Paulista (sentido Paraíso)');
  const [liveSpeed, setLiveSpeed] = useState('62 km/h');
  const [isGeofenceBreached, setIsGeofenceBreached] = useState(false);
  const [activeToast, setActiveToast] = useState<BreachNotificationToast | null>(null);

  const lastSpotIndexRef = useRef<number>(-1);
  const toastCounterRef = useRef<number>(0);
  const liveLocationRef = useRef<string>(liveLocation);

  useEffect(() => {
    liveLocationRef.current = liveLocation;
  }, [liveLocation]);

  const currentVehicle =
    safeVehicles.find((v) => v.id === selectedVehicleId) || safeVehicles[0];

  const isVehicleMoving = !isLocked && liveSpeed !== '0 km/h';

  const handleGeofenceBreachChange = useCallback(
    (breached: boolean, street: string) => {
      setIsGeofenceBreached(breached);
      if (street) {
        liveLocationRef.current = street;
      }
      if (!breached) {
        setActiveToast(null);
      }
      mapProps?.onGeofenceBreachChange?.(breached, street);
    },
    [mapProps]
  );

  const handleLocationChange = useCallback(
    (location: string) => {
      setLiveLocation(location);
      mapProps?.onLocationChange?.(location);
    },
    [mapProps]
  );

  const handleSpeedChange = useCallback(
    (speed: string) => {
      setLiveSpeed(speed);
      mapProps?.onSpeedChange?.(speed);
    },
    [mapProps]
  );

  // Cycle pop-out notifications from behind different parts of the component while geofence is breached
  useEffect(() => {
    if (!enableBreachToasts || !isGeofenceBreached) {
      return;
    }

    let isCancelled = false;
    let hideTimeout: ReturnType<typeof setTimeout>;
    let nextTimeout: ReturnType<typeof setTimeout>;

    const pickNextSpotIndex = () => {
      const prev = lastSpotIndexRef.current;
      const step = toastCounterRef.current % 2 === 0 ? 1 : 3;
      const next = (prev + step) % POP_SPOTS.length;
      lastSpotIndexRef.current = next;
      return next;
    };

    const spawnToast = () => {
      if (isCancelled) return;
      toastCounterRef.current += 1;
      const spotIndex = pickNextSpotIndex();

      setActiveToast({
        id: toastCounterRef.current,
        spotIndex,
        street: liveLocationRef.current.split(',')[0] || 'Perímetro Externo',
      });

      hideTimeout = setTimeout(() => {
        if (isCancelled) return;
        setActiveToast(null);

        nextTimeout = setTimeout(() => {
          if (!isCancelled) {
            spawnToast();
          }
        }, 280);
      }, 1350);
    };

    const initialTimeout = setTimeout(spawnToast, 20);

    return () => {
      isCancelled = true;
      clearTimeout(initialTimeout);
      clearTimeout(hideTimeout);
      clearTimeout(nextTimeout);
    };
  }, [enableBreachToasts, isGeofenceBreached]);

  const toggleLock = () => {
    setIsLocked((prev) => !prev);
  };

  const toggleGeofence = () => {
    setIsGeofenceActive((prev) => {
      const next = !prev;
      if (!next) {
        setActiveToast(null);
      }
      return next;
    });
  };

  const visibleToast = enableBreachToasts && isGeofenceBreached ? activeToast : null;
  const currentSpot = visibleToast ? POP_SPOTS[visibleToast.spotIndex] : null;

  return (
    <div className={`relative ${className}`}>
      {/* Ambient Glow behind the mockup (pulses stronger when geofence is breached) */}
      <div
        className={`pointer-events-none absolute -inset-2 z-0 rounded-2xl transition-all duration-500 ${
          isFloating
            ? isGeofenceBreached
              ? 'bg-gradient-to-r from-red-600/12 via-primary/6 to-red-600/12 opacity-60 blur-2xl'
              : 'bg-gradient-to-r from-primary/10 via-transparent to-primary/5 opacity-45 blur-2xl'
            : isGeofenceBreached
              ? 'bg-gradient-to-r from-red-600/35 via-primary/20 to-red-600/35 opacity-95 blur-xl'
              : 'bg-gradient-to-r from-primary/20 via-transparent to-primary/10 opacity-70 blur-xl'
        }`}
      />

      {/* Pop-out Geofence Breach Notification */}
      <AnimatePresence mode="wait">
        {visibleToast && currentSpot && (
          <motion.div
            key={visibleToast.id}
            className={`pointer-events-none absolute ${currentSpot.anchorClass} w-[min(240px,calc(100%-1.5rem))] sm:w-[264px]`}
            initial={{
              opacity: 0,
              scale: 0.72,
              x: currentSpot.fromX,
              y: currentSpot.fromY,
              rotate: currentSpot.fromRotate,
              zIndex: 5,
            }}
            animate={{
              opacity: [0, 1, 1],
              scale: [0.72, 1.04, 1],
              x: [currentSpot.fromX, currentSpot.peakX, currentSpot.toX],
              y: [currentSpot.fromY, currentSpot.peakY, currentSpot.toY],
              rotate: [currentSpot.fromRotate, currentSpot.peakRotate, 0],
              zIndex: [5, 5, 30],
            }}
            exit={{
              opacity: 0,
              scale: 0.93,
              transition: { duration: 0.16, ease: 'easeIn' },
            }}
            transition={{
              duration: 0.42,
              times: [0, 0.44, 1],
              ease: [0.22, 1, 0.36, 1] as const,
            }}
            style={{ willChange: 'transform, opacity' }}
            role="status"
            aria-live="polite"
          >
            <div
              className={`relative overflow-hidden rounded-xl border px-3 py-2.5 backdrop-blur-md ${
                isFloating
                  ? 'border-red-500/45 bg-[#140709]/92 shadow-[0_12px_28px_-10px_rgba(0,0,0,0.7),0_0_18px_-4px_rgba(239,37,27,0.2)]'
                  : 'border-red-500/80 bg-[#140709]/95 shadow-[0_14px_34px_-6px_rgba(239,37,27,0.55)]'
              }`}
            >
              <div
                className={`absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent to-transparent ${
                  isFloating ? 'via-red-500/55' : 'via-red-500'
                }`}
              />

              <div className="flex items-start gap-2.5">
                <span
                  className={`mt-0.5 flex size-7 flex-none items-center justify-center rounded-lg border text-red-400 ${
                    isFloating
                      ? 'border-red-500/30 bg-red-500/15 shadow-[0_0_8px_rgba(239,37,27,0.16)]'
                      : 'border-red-500/40 bg-red-500/20 shadow-[0_0_12px_rgba(239,37,27,0.4)]'
                  }`}
                >
                  <BellRing className="size-3.5 animate-bounce" />
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="flex min-w-0 items-center gap-1.5 text-[0.62rem] font-extrabold uppercase leading-tight tracking-[0.12em] text-red-400">
                      <span className="size-1.5 shrink-0 rounded-full bg-red-500 animate-ping" />
                      <span>Alerta • Cerca Violada</span>
                    </span>
                    <MercosulPlateBadge plate={currentVehicle.plate} />
                  </div>

                  <p className="mt-0.5 truncate text-[0.68rem] font-semibold text-foreground">
                    Fora da zona segura • {visibleToast.street}
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Simulator Container */}
      <div
        className={
          isFloating
            ? 'relative z-10 flex flex-col'
            : `relative z-10 overflow-hidden rounded-2xl border bg-card/95 shadow-2xl backdrop-blur-xl transition-colors duration-300 ${
                isGeofenceBreached ? 'border-red-500/70' : 'border-border/80'
              }`
        }
      >
        {showHeader && (
          <div
            className={
              isFloating
                ? 'flex flex-wrap items-center justify-between gap-2.5 pb-3.5'
                : 'flex flex-wrap items-center justify-between gap-3 border-b border-border/80 bg-surface/90 px-4 py-3.5 sm:px-5'
            }
          >
            <div className="flex min-w-0 flex-wrap items-center gap-2.5 sm:gap-3">
              <RideOnLogo compact />
              <div className="hidden h-4 w-px bg-border sm:block" />
              <div
                className={
                  isFloating
                    ? 'flex items-center gap-1 rounded-full border border-white/[0.1] bg-white/[0.04] p-0.5 backdrop-blur-md'
                    : 'flex items-center gap-1 rounded border border-border/60 bg-secondary/80 p-0.5'
                }
              >
                {safeVehicles.map((vehicle) => {
                  const Icon = vehicle.type === 'moto' ? Bike : Car;
                  const active = selectedVehicleId === vehicle.id;
                  return (
                    <button
                      key={vehicle.id}
                      type="button"
                      onClick={() => setSelectedVehicleId(vehicle.id)}
                      className={`flex items-center gap-1.5 px-2.5 py-1 text-[0.65rem] font-bold uppercase tracking-wider transition-all ${
                        isFloating ? 'rounded-full' : 'rounded'
                      } ${
                        active
                          ? 'bg-primary text-primary-foreground shadow-sm'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <Icon className="size-3" />
                      <span>{vehicle.type === 'moto' ? 'Moto' : 'Carro'}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {isGeofenceBreached ? (
                <>
                  <span className="relative flex size-2">
                    <span className="absolute inline-flex size-full animate-ping rounded-full bg-red-400 opacity-85" />
                    <span className="relative inline-flex size-2 rounded-full bg-red-500" />
                  </span>
                  <span className="text-[0.62rem] font-bold uppercase tracking-[0.14em] text-red-400">
                    Perímetro Violado
                  </span>
                </>
              ) : (
                <>
                  <span className="relative flex size-2">
                    <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
                  </span>
                  <span className="text-[0.62rem] font-bold uppercase tracking-[0.14em] text-emerald-400">
                    4G LTE • Online
                  </span>
                </>
              )}
            </div>
          </div>
        )}

        {/* High-Tech Dynamic City Map Simulation Viewport */}
        <div
          className={
            isFloating
              ? `overflow-hidden rounded-2xl border shadow-[0_24px_60px_-20px_rgba(0,0,0,0.75)] transition-colors duration-300 ${
                  isGeofenceBreached ? 'border-red-500/40' : 'border-white/[0.1]'
                }`
              : ''
          }
        >
          <CityMapSimulator
            subtleAlert={isFloating}
            {...mapProps}
            vehicleType={currentVehicle.type}
            vehiclePlate={currentVehicle.plate}
            isLocked={isLocked}
            isGeofenceActive={isGeofenceActive}
            accentColor={mapProps?.accentColor ?? accentColor}
            className={
              mapProps?.className ??
              (isFloating
                ? 'h-60 sm:h-72 lg:h-[360px] xl:h-[400px]'
                : 'h-64 sm:h-72 lg:h-80')
            }
            onLocationChange={handleLocationChange}
            onSpeedChange={handleSpeedChange}
            onGeofenceBreachChange={handleGeofenceBreachChange}
          />
        </div>

        {showMetrics && (
          <div
            className={
              isFloating
                ? 'grid grid-cols-2 gap-3 pt-4 sm:grid-cols-4 sm:gap-4'
                : 'grid grid-cols-2 gap-px border-y border-border/80 bg-border/60 sm:grid-cols-4'
            }
          >
            <div className={isFloating ? 'min-w-0 border-t border-white/[0.08] pt-3' : 'min-w-0 bg-card p-3.5 sm:p-4'}>
              <div className="flex items-center justify-between gap-2 text-muted-foreground">
                <span className="truncate text-[0.65rem] font-semibold uppercase tracking-[0.1em]">
                  Velocidade
                </span>
                <Radio className="size-3 shrink-0 text-primary" />
              </div>
              <p className="mt-1 font-mono text-base font-bold text-foreground sm:text-lg">
                {liveSpeed}
              </p>
              <p className="text-[0.6rem] font-medium text-emerald-400">
                {isVehicleMoving ? 'Em deslocamento' : 'Estacionado'}
              </p>
            </div>

            <div className={isFloating ? 'min-w-0 border-t border-white/[0.08] pt-3' : 'min-w-0 bg-card p-3.5 sm:p-4'}>
              <div className="flex items-center justify-between gap-2 text-muted-foreground">
                <span className="truncate text-[0.65rem] font-semibold uppercase tracking-[0.1em]">
                  Bateria
                </span>
                <Battery className="size-3 shrink-0 text-emerald-400" />
              </div>
              <p className="mt-1 font-mono text-base font-bold text-foreground sm:text-lg">
                {currentVehicle.battery}
              </p>
              <p className="text-[0.6rem] text-muted-foreground">100% Carga Ideal</p>
            </div>

            <div className={isFloating ? 'min-w-0 border-t border-white/[0.08] pt-3' : 'min-w-0 bg-card p-3.5 sm:p-4'}>
              <div className="flex items-center justify-between gap-2 text-muted-foreground">
                <span className="truncate text-[0.65rem] font-semibold uppercase tracking-[0.1em]">
                  Ignição
                </span>
                <KeyRound className="size-3 shrink-0 text-primary" />
              </div>
              <div className="mt-1 flex items-center gap-1.5">
                <span
                  className={`size-2 shrink-0 rounded-full ${
                    isVehicleMoving ? 'bg-emerald-400 animate-pulse' : 'bg-muted'
                  }`}
                />
                <p className="text-base font-bold text-foreground sm:text-lg">
                  {isVehicleMoving ? 'Ligada' : 'Desligada'}
                </p>
              </div>
              <p className="text-[0.6rem] text-muted-foreground">
                {isVehicleMoving ? 'Chave detectada' : 'Sem ignição'}
              </p>
            </div>

            <div className={isFloating ? 'min-w-0 border-t border-white/[0.08] pt-3' : 'min-w-0 bg-card p-3.5 sm:p-4'}>
              <div className="flex items-center justify-between gap-2 text-muted-foreground">
                <span className="truncate text-[0.65rem] font-semibold uppercase tracking-[0.1em]">
                  Bloqueio
                </span>
                {isGeofenceBreached ? (
                  <ShieldAlert className="size-3 shrink-0 text-red-400" />
                ) : (
                  <ShieldCheck className="size-3 shrink-0 text-primary" />
                )}
              </div>
              <p className="mt-1 text-base font-bold text-foreground sm:text-lg">
                {isLocked ? 'Bloqueado' : 'Liberado'}
              </p>
              <p
                className={`text-[0.6rem] font-medium ${
                  isLocked
                    ? 'text-red-400'
                    : isGeofenceBreached
                      ? 'text-red-400'
                      : 'text-emerald-400'
                }`}
              >
                {isLocked
                  ? 'Motor cortado'
                  : isGeofenceBreached
                    ? 'Alerta de Cerca'
                    : 'Proteção Ativa'}
              </p>
            </div>
          </div>
        )}

        {showQuickActions && (
          <div
            className={
              isFloating
                ? 'mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-4'
                : 'flex flex-wrap items-center justify-between gap-3 bg-surface/90 px-4 py-3'
            }
          >
            <span className="text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Comandos Rápidos:
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={toggleGeofence}
                className={`flex min-h-9 items-center gap-1.5 border px-3 py-1.5 text-[0.68rem] font-bold uppercase tracking-wider transition-all ${
                  isFloating ? 'rounded-lg backdrop-blur-md' : 'rounded'
                } ${
                  isGeofenceActive
                    ? isGeofenceBreached
                      ? isFloating
                        ? 'border-red-500/45 bg-red-500/12 text-red-300/90 shadow-[0_0_10px_rgba(239,37,27,0.12)]'
                        : 'border-red-500/70 bg-red-500/20 text-red-300 shadow-[0_0_15px_rgba(239,37,27,0.3)]'
                      : 'border-primary/40 bg-primary/10 text-primary'
                    : 'border-border bg-secondary text-muted-foreground hover:text-foreground'
                }`}
              >
                {isGeofenceBreached ? (
                  <ShieldAlert className="size-3.5 text-red-400" />
                ) : (
                  <ShieldCheck className="size-3.5" />
                )}
                <span>Cerca {isGeofenceActive ? 'Ativada' : 'Desativada'}</span>
              </button>

              <button
                type="button"
                onClick={toggleLock}
                className={`flex min-h-9 items-center gap-1.5 border px-3 py-1.5 text-[0.68rem] font-bold uppercase tracking-wider transition-all ${
                  isFloating ? 'rounded-lg backdrop-blur-md' : 'rounded'
                } ${
                  isLocked
                    ? 'border-red-500 bg-red-500/20 text-red-400 shadow-sm'
                    : 'border-border bg-secondary text-foreground hover:border-primary/40'
                }`}
              >
                {isLocked ? <Lock className="size-3.5" /> : <Unlock className="size-3.5" />}
                <span>{isLocked ? 'Desbloquear Motor' : 'Bloqueio Remoto'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
