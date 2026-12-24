'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import {
  AnimatePresence,
  motion,
  useInView,
  useReducedMotion,
} from 'motion/react';
import {
  Activity,
  Bell,
  CheckCircle2,
  Database,
  Layers,
  Lock,
  Radio,
  Server,
  ShieldCheck,
  Smartphone,
  Terminal,
  Zap,
} from 'lucide-react';

import { CityMapBackdrop } from './city-map-backdrop';
import {
  JARDINS_PATROL_ROUTE,
  MercosulPlateBadge,
  PAULISTA_LOOP_ROUTE,
  TacticalStatusDot,
} from './telemetry-primitives';

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

function useAutoCycle(length: number, intervalMs: number, enabled: boolean) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!enabled || length <= 1) return;
    const id = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % length);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [enabled, length, intervalMs, index]);

  return [index, setIndex] as const;
}

function SpecularTopLine() {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 z-20 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent"
    />
  );
}

/* ==================================================================
   1. WhiteLabelPortalCard — Multi-tenant Web Portal + Map + Push FCM
=================================================================== */

type BrandTheme = {
  slug: string;
  name: string;
  segment: string;
  domain: string;
  color: string;
  accent: string;
  kpis: { label: string; value: string }[];
  mapPlate: string;
  mapSpeed: string;
  vehicles: {
    plate: string;
    label: string;
    status: string;
    speed: string;
    accOn: boolean;
  }[];
  modules: string[];
  notification: { title: string; body: string };
  logo: ReactNode;
};

const BRAND_CYCLE_MS = 4400;

const BRAND_THEMES: BrandTheme[] = [
  {
    slug: 'fleetix',
    name: 'Fleetix',
    segment: 'Logística & Frotas',
    domain: 'rastreio.fleetix.com',
    color: '#3b82f6',
    accent: '#93c5fd',
    kpis: [
      { label: 'Online', value: '128' },
      { label: 'Em rota', value: '42' },
      { label: 'Alertas', value: '3' },
    ],
    mapPlate: 'FLT-4B18',
    mapSpeed: '64 km/h',
    vehicles: [
      {
        plate: 'FLT-4B18',
        label: 'Furgão #18',
        status: 'Av. Paulista • Em rota',
        speed: '64 km/h',
        accOn: true,
      },
      {
        plate: 'FLT-2A07',
        label: 'Truck #07',
        status: 'Doca 03 • Aguardando',
        speed: '0 km/h',
        accOn: false,
      },
    ],
    modules: ['Telemetria', 'Frotas', 'Webhooks'],
    notification: {
      title: 'Fleetix • Push FCM',
      body: 'Furgão #18 iniciou rota SP-04 com ignição ligada',
    },
    logo: (
      <svg viewBox="0 0 24 24" className="size-4" fill="none" aria-hidden="true">
        <path d="M5 6h14l-3 4H9v3h5l-2.5 3.5H9V19H5V6Z" fill="currentColor" />
      </svg>
    ),
  },
  {
    slug: 'motora',
    name: 'Motora',
    segment: 'Delivery Urbano',
    domain: 'painel.motora.app',
    color: '#10b981',
    accent: '#6ee7b7',
    kpis: [
      { label: 'Ativos', value: '314' },
      { label: 'Em rota', value: '89' },
      { label: 'Alertas', value: '1' },
    ],
    mapPlate: 'MOT-8E42',
    mapSpeed: '48 km/h',
    vehicles: [
      {
        plate: 'MOT-8E42',
        label: 'Moto #42',
        status: 'Consolação • Express',
        speed: '48 km/h',
        accOn: true,
      },
      {
        plate: 'MOT-3C11',
        label: 'Moto #11',
        status: 'Jardins • Coleta #892',
        speed: '32 km/h',
        accOn: true,
      },
    ],
    modules: ['Telemetria', 'Cercas', 'Relatórios'],
    notification: {
      title: 'Motora • Push FCM',
      body: 'Moto #42 saiu da cerca operacional Centro',
    },
    logo: (
      <svg viewBox="0 0 24 24" className="size-4" fill="none" aria-hidden="true">
        <path d="M4 18V7l8 5 8-5v11h-3.5v-5.5L12 15.5l-4.5-3V18H4Z" fill="currentColor" />
      </svg>
    ),
  },
  {
    slug: 'vortex',
    name: 'Vortex',
    segment: 'Locação & Ativos',
    domain: 'track.vortex.io',
    color: '#f59e0b',
    accent: '#fcd34d',
    kpis: [
      { label: 'Online', value: '640' },
      { label: 'Em rota', value: '195' },
      { label: 'Cercas', value: '18' },
    ],
    mapPlate: 'VTX-9A94',
    mapSpeed: '78 km/h',
    vehicles: [
      {
        plate: 'VTX-9A94',
        label: 'SUV #94',
        status: 'Al. Santos • Perímetro OK',
        speed: '78 km/h',
        accOn: true,
      },
      {
        plate: 'VTX-1D23',
        label: 'Sedan #23',
        status: 'Pátio Guarulhos',
        speed: '0 km/h',
        accOn: false,
      },
    ],
    modules: ['Telemetria', 'Cercas', 'Risco IA'],
    notification: {
      title: 'Vortex • Push FCM',
      body: 'SUV #94 entrou na cerca autorizada Zona Sul',
    },
    logo: (
      <svg viewBox="0 0 24 24" className="size-4" fill="none" aria-hidden="true">
        <path d="M4.5 6h4.2L12 14.5 15.3 6h4.2L13.8 19h-3.6L4.5 6Z" fill="currentColor" />
      </svg>
    ),
  },
  {
    slug: 'rideon',
    name: 'RideOn',
    segment: 'Mobilidade B2B',
    domain: 'app.rideon.com.br',
    color: '#ef251b',
    accent: '#fca5a5',
    kpis: [
      { label: 'Online', value: '210' },
      { label: 'Em rota', value: '54' },
      { label: 'Alertas', value: '2' },
    ],
    mapPlate: 'RID-9926',
    mapSpeed: '62 km/h',
    vehicles: [
      {
        plate: 'RID-9926',
        label: 'CB 650R Neo',
        status: 'Av. Paulista • Telemetria OK',
        speed: '62 km/h',
        accOn: true,
      },
      {
        plate: 'ONR-4812',
        label: 'Corolla Cross',
        status: 'Base Operacional',
        speed: '0 km/h',
        accOn: false,
      },
    ],
    modules: ['Telemetria', 'Cercas', 'Webhooks'],
    notification: {
      title: 'RideOn • Push FCM',
      body: 'Ignição acionada • CB 650R (RID-9926)',
    },
    logo: (
      <svg viewBox="0 0 24 24" className="size-4" fill="none" aria-hidden="true">
        <path
          d="M6 18V6h7a4.5 4.5 0 0 1 2.2 8.4L18.5 18h-4.2l-2.8-3.2H9.5V18H6Zm3.5-6h3a1.5 1.5 0 0 0 0-3h-3v3Z"
          fill="currentColor"
        />
      </svg>
    ),
  },
];

export function WhiteLabelPortalCard() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: '80px' });
  const reduce = useReducedMotion();
  const [paused, setPaused] = useState(false);

  const shouldAnimate = inView && !reduce;
  const [index, setIndex] = useAutoCycle(BRAND_THEMES.length, BRAND_CYCLE_MS, shouldAnimate && !paused);
  const brand = BRAND_THEMES[index];

  return (
    <div
      ref={ref}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      className="relative mx-auto w-full max-w-[480px] lg:ml-auto lg:mr-0 lg:max-w-[540px]"
    >
      {/* Subtle tenant-tinted ambient glow */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-8 rounded-full blur-3xl"
        animate={{ backgroundColor: brand.color, opacity: 0.14 }}
        transition={{ duration: 0.8, ease: EASE_OUT }}
      />

      {/* Interactive Tenant Switcher */}
      <div className="relative mb-3 grid grid-cols-2 gap-1 rounded-2xl border border-white/[0.08] bg-[#0b0e14]/90 p-1.5 backdrop-blur-md sm:flex sm:items-center">
        {BRAND_THEMES.map((item, i) => {
          const active = i === index;
          return (
            <button
              key={item.slug}
              type="button"
              onClick={() => setIndex(i)}
              className={`relative flex min-w-0 flex-1 items-center justify-center gap-1.5 overflow-hidden rounded-xl px-2.5 py-1.5 text-[0.68rem] font-semibold transition-colors ${
                active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground/85'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="wl-active-brand-pill"
                  className="absolute inset-0 rounded-xl border border-white/[0.08] bg-white/[0.07]"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                />
              )}
              <span
                className="relative size-2 shrink-0 rounded-full"
                style={{ backgroundColor: item.color }}
              />
              <span className="relative truncate">{item.name}</span>
              {active && shouldAnimate && !paused && (
                <motion.span
                  key={`brand-progress-${index}`}
                  aria-hidden="true"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: BRAND_CYCLE_MS / 1000, ease: 'linear' }}
                  className="absolute inset-x-2 bottom-0.5 h-[2px] origin-left rounded-full opacity-75"
                  style={{ backgroundColor: item.color }}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Grounded White-Label Web Portal */}
      <div className="relative overflow-hidden rounded-[1.5rem] border border-white/[0.08] bg-[#0b0e14]/95 p-3.5 shadow-[0_28px_70px_-28px_rgba(0,0,0,0.85)] backdrop-blur-xl sm:p-4">
        <SpecularTopLine />

        {/* Browser domain bar + hex color token */}
        <div className="flex items-center gap-2 rounded-xl border border-white/[0.05] bg-white/[0.025] px-2.5 py-2 sm:px-3">
          <div className="hidden items-center gap-1.5 sm:flex" aria-hidden="true">
            <span className="size-2 rounded-full bg-white/15" />
            <span className="size-2 rounded-full bg-white/15" />
            <span className="size-2 rounded-full bg-white/15" />
          </div>

          <div className="flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#080c14]/90 px-2.5 py-1 ring-1 ring-white/[0.05]">
            <Lock className="size-2.5 shrink-0 text-emerald-400" />
            <AnimatePresence mode="wait">
              <motion.span
                key={brand.domain}
                initial={reduce ? { opacity: 1 } : { opacity: 0, y: 3 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, y: -3 }}
                transition={{ duration: 0.22, ease: EASE_OUT }}
                className="truncate font-mono text-[0.62rem] text-muted-foreground"
              >
                https://{brand.domain}
              </motion.span>
            </AnimatePresence>
          </div>

          <span
            className="hidden shrink-0 items-center gap-1.5 rounded-lg border border-white/[0.06] bg-[#080c14]/80 px-2 py-1 font-mono text-[0.58rem] tabular-nums text-foreground/85 sm:inline-flex"
            title="Token de cor primária do tenant"
          >
            <motion.span
              className="size-2 rounded-full"
              animate={{ backgroundColor: brand.color }}
              transition={{ duration: 0.45 }}
            />
            {brand.color}
          </span>
        </div>

        {/* Brand header */}
        <div className="mt-3 flex items-center gap-3 rounded-xl border border-white/[0.05] bg-white/[0.025] px-3 py-2.5">
          <motion.span
            className="flex size-9 shrink-0 items-center justify-center rounded-xl text-white shadow-lg"
            animate={{
              backgroundColor: brand.color,
              boxShadow: `0 8px 24px -10px ${brand.color}`,
            }}
            transition={{ duration: 0.5, ease: EASE_OUT }}
          >
            <AnimatePresence mode="wait">
              <motion.span
                key={brand.slug}
                initial={reduce ? { opacity: 1 } : { opacity: 0, scale: 0.72 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.72 }}
                transition={{ duration: 0.22, ease: EASE_OUT }}
                className="flex items-center justify-center"
              >
                {brand.logo}
              </motion.span>
            </AnimatePresence>
          </motion.span>

          <div className="min-w-0 flex-1">
            <AnimatePresence mode="wait">
              <motion.div
                key={brand.slug}
                initial={reduce ? { opacity: 1 } : { opacity: 0, x: 5 }}
                animate={{ opacity: 1, x: 0 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, x: -5 }}
                transition={{ duration: 0.24, ease: EASE_OUT }}
              >
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-bold leading-tight text-foreground">
                    {brand.name}
                  </p>
                  <span className="hidden rounded border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[0.55rem] text-muted-foreground sm:inline-block">
                    tenant:{brand.slug}
                  </span>
                </div>
                <p className="truncate text-[0.66rem] text-muted-foreground">{brand.segment}</p>
              </motion.div>
            </AnimatePresence>
          </div>

          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[0.58rem] font-semibold uppercase tracking-wider text-emerald-400">
            <TacticalStatusDot tone="emerald" ping={shouldAnimate} className="scale-75" />
            Live
          </span>
        </div>

        {/* Embedded Live Tactical Map */}
        <div className="relative mt-3 h-32 w-full overflow-hidden rounded-xl border border-white/[0.08] bg-[#080c14] sm:h-36">
          <CityMapBackdrop
            showLabels={false}
            showLandmarks={false}
            accentColor={brand.color}
          >
            {/* Subtle tenant geofence ring */}
            <circle
              cx="320"
              cy="195"
              r="95"
              fill={brand.color}
              fillOpacity="0.06"
              stroke={brand.color}
              strokeOpacity="0.45"
              strokeWidth="1.5"
              strokeDasharray="6 5"
            />

            {/* Active routes */}
            <path
              d={PAULISTA_LOOP_ROUTE}
              fill="none"
              stroke={brand.color}
              strokeOpacity="0.4"
              strokeWidth="2.4"
              strokeDasharray="7 5"
            />
            <path
              d={JARDINS_PATROL_ROUTE}
              fill="none"
              stroke={brand.accent}
              strokeOpacity="0.28"
              strokeWidth="1.8"
              strokeDasharray="5 5"
            />

            {/* Primary vehicle beacon */}
            {shouldAnimate ? (
              <g>
                <animateMotion dur="12s" repeatCount="indefinite" path={PAULISTA_LOOP_ROUTE} />
                <circle r="13" fill={brand.color} opacity="0.26">
                  <animate attributeName="r" values="7;18" dur="1.8s" repeatCount="indefinite" />
                  <animate attributeName="opacity" values="0.6;0" dur="1.8s" repeatCount="indefinite" />
                </circle>
                <circle r="6" fill={brand.color} stroke="#ffffff" strokeWidth="1.6" />
              </g>
            ) : (
              <g transform="translate(260, 169)">
                <circle r="11" fill={brand.color} opacity="0.25" />
                <circle r="6" fill={brand.color} stroke="#ffffff" strokeWidth="1.6" />
              </g>
            )}

            {/* Secondary vehicle beacon */}
            {shouldAnimate ? (
              <g>
                <animateMotion
                  dur="16s"
                  begin="-5s"
                  repeatCount="indefinite"
                  path={JARDINS_PATROL_ROUTE}
                />
                <circle r="9" fill={brand.accent} opacity="0.22" />
                <circle r="4.5" fill={brand.accent} stroke="#080c14" strokeWidth="1.4" />
              </g>
            ) : (
              <g transform="translate(429, 130)">
                <circle r="4.5" fill={brand.accent} stroke="#080c14" strokeWidth="1.4" />
              </g>
            )}
          </CityMapBackdrop>

          {/* Map top HUD overlays */}
          <div className="pointer-events-none absolute inset-x-2.5 top-2.5 z-10 flex items-center justify-between gap-2">
            <AnimatePresence mode="wait">
              <motion.div
                key={brand.mapPlate}
                initial={reduce ? { opacity: 1 } : { opacity: 0, y: -3 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, y: 3 }}
                transition={{ duration: 0.22 }}
              >
                <MercosulPlateBadge plate={brand.mapPlate} />
              </motion.div>
            </AnimatePresence>

            <span className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-[#080c14]/85 px-2 py-0.5 font-mono text-[0.58rem] tabular-nums text-foreground backdrop-blur-md">
              <span className="size-1.5 rounded-full bg-emerald-400" />
              <span>ACC ON</span>
              <span className="text-white/25">|</span>
              <span className="font-semibold">{brand.mapSpeed}</span>
            </span>
          </div>

          {/* Subtle bottom gradient for depth */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#080c14]/75 to-transparent"
          />
        </div>

        {/* KPI Row */}
        <div className="mt-3 grid grid-cols-3 gap-2">
          {brand.kpis.map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-xl border border-white/[0.05] bg-white/[0.025] px-3 py-2"
            >
              <p className="text-[0.56rem] font-semibold uppercase tracking-wider text-muted-foreground">
                {kpi.label}
              </p>
              <AnimatePresence mode="wait">
                <motion.p
                  key={`${brand.slug}-${kpi.label}-${kpi.value}`}
                  initial={reduce ? { opacity: 1 } : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, y: -4 }}
                  transition={{ duration: 0.22, ease: EASE_OUT }}
                  className="mt-0.5 font-mono text-base font-bold tabular-nums text-foreground"
                >
                  {kpi.value}
                </motion.p>
              </AnimatePresence>
            </div>
          ))}
        </div>

        {/* Live Fleet Rows */}
        <div className="mt-2.5 space-y-1.5">
          {brand.vehicles.map((v, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.04] bg-[#080c14]/70 px-2.5 py-2 text-[0.68rem]"
            >
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className={`size-1.5 shrink-0 rounded-full ${
                    v.accOn ? 'bg-emerald-400' : 'bg-white/25'
                  }`}
                  title={v.accOn ? 'Ignição ligada' : 'Parado'}
                />
                <MercosulPlateBadge plate={v.plate} className="hidden sm:inline-flex" />
                <AnimatePresence mode="wait">
                  <motion.span
                    key={`${brand.slug}-${v.plate}`}
                    initial={reduce ? { opacity: 1 } : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={reduce ? { opacity: 0 } : { opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="truncate font-semibold text-foreground"
                  >
                    {v.label}
                  </motion.span>
                </AnimatePresence>
                <span className="hidden truncate text-[0.62rem] text-muted-foreground sm:inline">
                  {v.status}
                </span>
              </div>
              <span className="shrink-0 font-mono text-[0.64rem] tabular-nums text-muted-foreground">
                {v.speed}
              </span>
            </div>
          ))}
        </div>

        {/* Tenant Token & Modules Footer */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5">
          <div className="flex items-center gap-2.5 text-[0.58rem] font-medium text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Lock className="size-2.5 text-emerald-400" />
              Domínio SSL
            </span>
            <span className="inline-flex items-center gap-1">
              <Smartphone className="size-2.5 text-muted-foreground" />
              iOS &amp; Android
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {brand.modules.map((mod) => (
              <motion.span
                key={`${brand.slug}-${mod}`}
                animate={{
                  borderColor: `${brand.color}40`,
                  backgroundColor: `${brand.color}14`,
                  color: brand.accent,
                }}
                transition={{ duration: 0.45 }}
                className="rounded-md border px-1.5 py-0.5 text-[0.55rem] font-semibold"
              >
                {mod}
              </motion.span>
            ))}
          </div>
        </div>
      </div>

      {/* Synchronized Branded Mobile Push Notification (FCM) */}
      <AnimatePresence mode="wait">
        <motion.div
          key={brand.slug}
          initial={reduce ? { opacity: 1 } : { opacity: 0, y: 8, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -5, scale: 0.97 }}
          transition={{ duration: 0.3, ease: EASE_OUT }}
          className="relative z-10 -mt-3 ml-auto flex w-[92%] items-center gap-3 rounded-2xl border border-white/[0.1] bg-[#10141d]/95 px-3.5 py-2.5 shadow-[0_18px_40px_-14px_rgba(0,0,0,0.85)] backdrop-blur-xl sm:w-[86%]"
        >
          <motion.span
            className="flex size-8 shrink-0 items-center justify-center rounded-xl text-white"
            animate={{ backgroundColor: brand.color }}
            transition={{ duration: 0.45 }}
          >
            <Bell className="size-3.5" />
          </motion.span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-[0.68rem] font-bold text-foreground">
                {brand.notification.title}
              </p>
              <span className="shrink-0 font-mono text-[0.56rem] text-muted-foreground">agora</span>
            </div>
            <p className="truncate text-[0.64rem] text-muted-foreground">
              {brand.notification.body}
            </p>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/* ==================================================================
   2. TelemetryEngineCard — GT06/J16 TCP -> Rules Engine -> CMD ACK
=================================================================== */

type TelemetryStage = {
  id: string;
  hexBadge: string;
  stepLabel: string;
  title: string;
  speed: string;
  stateLabel: string;
  stateTone: 'emerald' | 'amber' | 'red';
  gnss: string;
  battery: string;
  rawFrame: string;
  statusPill: string;
  statusDetail: string;
  nodeX: number;
  nodeY: number;
  nodeColor: string;
  callout: string;
};

const TELEMETRY_CYCLE_MS = 4200;

const TELEMETRY_PATH =
  'M 0 36 C 28 36, 48 28, 76 31 C 94 33, 102 36, 110 36 C 138 36, 152 21, 178 22 C 190 22, 196 24, 202 24 C 220 24, 234 62, 258 66 C 266 67, 272 66, 276 66 C 296 66, 308 66, 320 66';

const TELEMETRY_AREA_PATH = `${TELEMETRY_PATH} L 320 88 L 0 88 Z`;

const TELEMETRY_STAGES: TelemetryStage[] = [
  {
    id: 'gps',
    hexBadge: '0x22 GPS',
    stepLabel: 'Ingestão TCP',
    title: 'Telemetria ao vivo',
    speed: '64 km/h',
    stateLabel: 'ACC Ligada',
    stateTone: 'emerald',
    gnss: '14 sats • ±1.1m',
    battery: '12.8V • -76 dBm',
    rawFrame: '78 78 1F 22 ... | IMEI •••8912 | 64 km/h | ACC=1',
    statusPill: 'Hot-State OK',
    statusDetail: 'Hot-State atualizado (84ms)',
    nodeX: 110,
    nodeY: 36,
    nodeColor: '#10b981',
    callout: 'Pacote 0x22 • 64 km/h',
  },
  {
    id: 'rule',
    hexBadge: '0x16 Regra',
    stepLabel: 'Motor de Regras',
    title: 'Motor de regras',
    speed: '48 km/h',
    stateLabel: 'Saída de Cerca',
    stateTone: 'amber',
    gnss: '15 sats • ±0.9m',
    battery: '12.6V • -79 dBm',
    rawFrame: 'RULE:geofence_exit | histerese OK | FCM + WS',
    statusPill: 'Push + Central',
    statusDetail: 'Ocorrência + Push FCM (160ms)',
    nodeX: 202,
    nodeY: 24,
    nodeColor: '#f59e0b',
    callout: 'Regra: Saída de cerca',
  },
  {
    id: 'cmd',
    hexBadge: '0x80 CMD',
    stepLabel: 'Comando ACK',
    title: 'Comando remoto',
    speed: '0 km/h',
    stateLabel: 'Corte Ativo',
    stateTone: 'red',
    gnss: '14 sats • ±1.0m',
    battery: '12.5V • -74 dBm',
    rawFrame: '78 78 ... 80 RELAY,1# | CRC-16 OK -> ACK',
    statusPill: 'ACK Confirmado',
    statusDetail: 'ACK confirmado pelo módulo (310ms)',
    nodeX: 276,
    nodeY: 66,
    nodeColor: '#ef251b',
    callout: 'RELAY,1# • ACK 310ms',
  },
];

const TONE_BADGE_CLASSES = {
  emerald: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400',
  amber: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  red: 'border-red-500/35 bg-red-500/12 text-red-400',
} as const;

export function TelemetryEngineCard() {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  const inView = useInView(ref, { margin: '80px' });
  const reduce = useReducedMotion();
  const [paused, setPaused] = useState(false);

  const shouldAnimate = inView && !reduce;
  const [stageIdx, setStageIdx] = useAutoCycle(
    TELEMETRY_STAGES.length,
    TELEMETRY_CYCLE_MS,
    shouldAnimate && !paused,
  );
  const stage = TELEMETRY_STAGES[stageIdx];

  return (
    <div
      ref={ref}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0b0e14]/95 p-4 shadow-[0_24px_60px_-28px_rgba(0,0,0,0.8)] backdrop-blur-xl sm:p-5"
    >
      <SpecularTopLine />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <TacticalStatusDot tone={stage.stateTone} ping={shouldAnimate} />
          <span className="truncate text-[0.68rem] font-bold uppercase tracking-wider text-foreground">
            Pipeline de Telemetria
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span className="hidden rounded-md border border-white/[0.07] bg-white/[0.03] px-2 py-0.5 font-mono text-[0.58rem] text-muted-foreground sm:inline-block">
            GT06 / J16 • 4G LTE
          </span>
          <AnimatePresence mode="wait">
            <motion.span
              key={stage.hexBadge}
              initial={reduce ? { opacity: 1 } : { opacity: 0, y: -3 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: 3 }}
              transition={{ duration: 0.2 }}
              className={`rounded-md border px-2 py-0.5 font-mono text-[0.6rem] font-bold ${TONE_BADGE_CLASSES[stage.stateTone]}`}
            >
              {stage.hexBadge}
            </motion.span>
          </AnimatePresence>
        </div>
      </div>

      {/* Precision SVG Telemetry Oscilloscope */}
      <div className="relative mt-3.5 overflow-hidden rounded-xl border border-white/[0.07] bg-[#080c14]">
        {/* Active event callout overlay */}
        <div className="pointer-events-none absolute left-3 top-2.5 z-10 flex items-center gap-2">
          <AnimatePresence mode="wait">
            <motion.span
              key={stage.id}
              initial={reduce ? { opacity: 1 } : { opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: 4 }}
              transition={{ duration: 0.22, ease: EASE_OUT }}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[0.58rem] font-semibold backdrop-blur-sm ${TONE_BADGE_CLASSES[stage.stateTone]}`}
            >
              <Radio className="size-2.5" />
              {stage.callout}
            </motion.span>
          </AnimatePresence>
        </div>

        <svg viewBox="0 0 320 88" className="block h-28 w-full" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id={`tel-stroke-${id}`} x1="0" y1="0" x2="320" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#10b981" stopOpacity="0.8" />
              <stop offset="52%" stopColor="#f59e0b" stopOpacity="0.95" />
              <stop offset="78%" stopColor="#ef251b" />
              <stop offset="100%" stopColor="#ef251b" stopOpacity="0.55" />
            </linearGradient>
            <linearGradient id={`tel-fill-${id}`} x1="0" y1="16" x2="0" y2="88" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ef251b" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#ef251b" stopOpacity="0" />
            </linearGradient>
            <linearGradient id={`tel-scan-${id}`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="rgba(255,255,255,0)" />
              <stop offset="85%" stopColor="rgba(255,255,255,0.08)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0.32)" />
            </linearGradient>
          </defs>

          {/* Horizontal reference grid lines */}
          <path
            d="M 0 22 H 320 M 0 46 H 320 M 0 68 H 320"
            stroke="rgba(255,255,255,0.05)"
            strokeDasharray="3 4"
            strokeWidth="1"
          />

          {/* Y-axis scale labels */}
          <text x="6" y="19" fill="rgba(168,168,179,0.42)" fontSize="6.5" fontFamily="monospace">
            80
          </text>
          <text x="6" y="43" fill="rgba(168,168,179,0.42)" fontSize="6.5" fontFamily="monospace">
            40
          </text>
          <text x="6" y="65" fill="rgba(168,168,179,0.42)" fontSize="6.5" fontFamily="monospace">
            0
          </text>

          {/* Continuous linear left-to-right scanning playhead */}
          {shouldAnimate && (
            <motion.rect
              x="-34"
              y="0"
              width="34"
              height="88"
              fill={`url(#tel-scan-${id})`}
              animate={{ x: [-34, 320] }}
              transition={{ duration: 4.8, repeat: Infinity, ease: 'linear' }}
            />
          )}

          {/* Area under trace */}
          <path d={TELEMETRY_AREA_PATH} fill={`url(#tel-fill-${id})`} />

          {/* Main telemetry curve */}
          <path
            d={TELEMETRY_PATH}
            stroke={`url(#tel-stroke-${id})`}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Vertical marker drop line for active stage */}
          <motion.line
            y1={stage.nodeY}
            y2="88"
            stroke={stage.nodeColor}
            strokeOpacity="0.35"
            strokeDasharray="2 3"
            strokeWidth="1"
            animate={{ x1: stage.nodeX, x2: stage.nodeX }}
            transition={{ duration: 0.45, ease: EASE_OUT }}
          />

          {/* All 3 static waypoint dots */}
          {TELEMETRY_STAGES.map((s) => (
            <circle
              key={s.id}
              cx={s.nodeX}
              cy={s.nodeY}
              r={s.id === stage.id ? 4 : 2.5}
              fill={s.nodeColor}
              fillOpacity={s.id === stage.id ? 1 : 0.45}
              stroke="#080c14"
              strokeWidth="1.2"
            />
          ))}

          {/* Active stage subtle expanding ring */}
          {shouldAnimate && (
            <motion.circle
              key={`pulse-${stage.id}`}
              cx={stage.nodeX}
              cy={stage.nodeY}
              r="4"
              stroke={stage.nodeColor}
              strokeWidth="1.2"
              initial={{ r: 4, opacity: 0.85 }}
              animate={{ r: 14, opacity: 0 }}
              transition={{ duration: 1.6, repeat: Infinity, ease: 'easeOut' }}
            />
          )}
        </svg>

        {/* Monospace raw frame / event ticker bar */}
        <div className="flex items-center gap-2 border-t border-white/[0.06] bg-black/35 px-3 py-1.5">
          <Terminal className="size-3 shrink-0 text-muted-foreground" />
          <AnimatePresence mode="wait">
            <motion.span
              key={stage.rawFrame}
              initial={reduce ? { opacity: 1 } : { opacity: 0, x: 4 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, x: -4 }}
              transition={{ duration: 0.2 }}
              className="min-w-0 flex-1 truncate font-mono text-[0.6rem] tabular-nums text-foreground/80"
            >
              {stage.rawFrame}
            </motion.span>
          </AnimatePresence>
        </div>
      </div>

      {/* 4-Cell Sensor Readout Grid */}
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          { label: 'Velocidade', value: stage.speed },
          { label: 'Ignição / Estado', value: stage.stateLabel },
          { label: 'GNSS', value: stage.gnss },
          { label: 'Bateria & 4G', value: stage.battery },
        ].map((cell) => (
          <div
            key={cell.label}
            className="min-w-0 rounded-xl border border-white/[0.05] bg-[#080c14]/70 px-2.5 py-2"
          >
            <p className="truncate text-[0.55rem] font-semibold uppercase tracking-wider text-muted-foreground">
              {cell.label}
            </p>
            <AnimatePresence mode="wait">
              <motion.p
                key={`${stage.id}-${cell.label}`}
                initial={reduce ? { opacity: 1 } : { opacity: 0, y: 3 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, y: -3 }}
                transition={{ duration: 0.2 }}
                className="mt-0.5 truncate font-mono text-[0.66rem] font-semibold tabular-nums text-foreground"
              >
                {cell.value}
              </motion.p>
            </AnimatePresence>
          </div>
        ))}
      </div>

      {/* Interactive 3-Step Pipeline Footer */}
      <div className="mt-3 flex flex-col gap-2.5 border-t border-white/[0.06] pt-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="grid grid-cols-3 gap-1.5 sm:flex sm:items-center">
          {TELEMETRY_STAGES.map((s, idx) => {
            const active = idx === stageIdx;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setStageIdx(idx)}
                className={`relative overflow-hidden rounded-lg border px-2 py-1.5 text-[0.6rem] font-semibold transition-colors sm:px-2.5 ${
                  active
                    ? 'border-white/[0.14] bg-white/[0.07] text-foreground'
                    : 'border-white/[0.05] bg-transparent text-muted-foreground hover:border-white/[0.1] hover:text-foreground/85'
                }`}
              >
                <span className="block truncate">{s.stepLabel}</span>
                {active && shouldAnimate && !paused && (
                  <motion.span
                    key={`tel-prog-${stageIdx}`}
                    aria-hidden="true"
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: TELEMETRY_CYCLE_MS / 1000, ease: 'linear' }}
                    className="absolute inset-x-0 bottom-0 h-[2px] origin-left"
                    style={{ backgroundColor: s.nodeColor }}
                  />
                )}
              </button>
            );
          })}
        </div>

        <span
          className="inline-flex shrink-0 items-center justify-center gap-1.5 self-start rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 font-mono text-[0.58rem] font-semibold tabular-nums text-foreground/85 sm:self-auto"
          title={stage.statusDetail}
        >
          <CheckCircle2 className="size-3 text-emerald-400" />
          {stage.statusPill}
        </span>
      </div>
    </div>
  );
}

/* ==================================================================
   3. AvailabilityCard — Redundant Nodes + 30-Day Interactive SLA
=================================================================== */

type SlaDay = {
  day: number;
  value: number;
  heightPct: number;
  note: string;
};

const SLA_DAYS: SlaDay[] = [
  { day: 1, value: 100.0, heightPct: 98, note: 'operacional' },
  { day: 2, value: 100.0, heightPct: 100, note: 'operacional' },
  { day: 3, value: 99.98, heightPct: 95, note: 'operacional' },
  { day: 4, value: 100.0, heightPct: 99, note: 'operacional' },
  { day: 5, value: 100.0, heightPct: 100, note: 'operacional' },
  { day: 6, value: 100.0, heightPct: 97, note: 'operacional' },
  { day: 7, value: 99.95, heightPct: 92, note: 'failover OK' },
  { day: 8, value: 100.0, heightPct: 99, note: 'operacional' },
  { day: 9, value: 100.0, heightPct: 100, note: 'operacional' },
  { day: 10, value: 100.0, heightPct: 98, note: 'operacional' },
  { day: 11, value: 100.0, heightPct: 100, note: 'operacional' },
  { day: 12, value: 99.92, heightPct: 88, note: 'manutenção sem perda' },
  { day: 13, value: 100.0, heightPct: 97, note: 'operacional' },
  { day: 14, value: 100.0, heightPct: 100, note: 'operacional' },
  { day: 15, value: 100.0, heightPct: 99, note: 'operacional' },
  { day: 16, value: 100.0, heightPct: 98, note: 'operacional' },
  { day: 17, value: 99.99, heightPct: 96, note: 'operacional' },
  { day: 18, value: 100.0, heightPct: 100, note: 'operacional' },
  { day: 19, value: 100.0, heightPct: 99, note: 'operacional' },
  { day: 20, value: 100.0, heightPct: 97, note: 'operacional' },
  { day: 21, value: 100.0, heightPct: 100, note: 'operacional' },
  { day: 22, value: 100.0, heightPct: 99, note: 'operacional' },
  { day: 23, value: 99.94, heightPct: 90, note: 'rotação de nós OK' },
  { day: 24, value: 100.0, heightPct: 98, note: 'operacional' },
  { day: 25, value: 100.0, heightPct: 100, note: 'operacional' },
  { day: 26, value: 100.0, heightPct: 99, note: 'operacional' },
  { day: 27, value: 100.0, heightPct: 98, note: 'operacional' },
  { day: 28, value: 100.0, heightPct: 100, note: 'operacional' },
  { day: 29, value: 99.99, heightPct: 97, note: 'operacional' },
  { day: 30, value: 100.0, heightPct: 100, note: 'operacional' },
];

const SERVICE_NODES = [
  {
    name: 'Gateway TCP GT06/J16',
    role: 'Multi-socket',
    latencies: ['14 ms', '13 ms', '15 ms'],
    icon: Radio,
  },
  {
    name: 'Fila Durável JetStream',
    role: 'Buffer zero perda',
    latencies: ['4 ms', '5 ms', '4 ms'],
    icon: Layers,
  },
  {
    name: 'Hot-State & Push DLQ',
    role: 'Retry + DLQ',
    latencies: ['22 ms', '20 ms', '23 ms'],
    icon: Database,
  },
] as const;

const HEALTH_TICKS = [
  'Healthcheck OK • 0 perdas',
  'Réplicas sincronizadas • NATS JS',
  'DLQ vazia • Push FCM pronto',
] as const;

export function AvailabilityCard() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: '80px' });
  const reduce = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);

  const shouldAnimate = inView && !reduce;
  const [tickIdx] = useAutoCycle(HEALTH_TICKS.length, 4600, shouldAnimate && !paused);

  const activeDay = hoveredDay !== null ? SLA_DAYS[hoveredDay] : null;

  return (
    <div
      ref={ref}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => {
        setPaused(false);
        setHoveredDay(null);
      }}
      className="space-y-4"
    >
      {/* Redundant Services Panel */}
      <div className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0b0e14]/90 p-3.5 backdrop-blur-xl sm:p-4">
        <SpecularTopLine />

        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/[0.06]">
          <div className="min-w-0">
            <p className="text-[0.62rem] font-bold uppercase tracking-wider text-foreground">
              Monitoramento de Nós
            </p>
            <AnimatePresence mode="wait">
              <motion.p
                key={tickIdx}
                initial={reduce ? { opacity: 1 } : { opacity: 0, y: 2 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, y: -2 }}
                transition={{ duration: 0.22 }}
                className="truncate font-mono text-[0.58rem] text-muted-foreground"
              >
                {HEALTH_TICKS[tickIdx]}
              </motion.p>
            </AnimatePresence>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[0.56rem] font-semibold uppercase tracking-wider text-emerald-400">
            <ShieldCheck className="size-2.5" />
            Failover ativo
          </span>
        </div>

        {/* 3 Redundant Service Rows with vertical verification rail */}
        <div className="relative mt-2.5 pl-4">
          {/* Connector hairline rail */}
          <span
            aria-hidden="true"
            className="absolute bottom-3 left-[5px] top-3 w-px bg-white/[0.1]"
          />
          {shouldAnimate && (
            <motion.span
              aria-hidden="true"
              className="absolute left-[4px] top-3 h-5 w-[3px] rounded-full bg-gradient-to-b from-transparent via-emerald-400 to-transparent"
              animate={{ y: [0, 74], opacity: [0, 1, 0] }}
              transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
            />
          )}

          <div className="space-y-1.5">
            {SERVICE_NODES.map((node) => {
              const Icon = node.icon;
              return (
                <div
                  key={node.name}
                  className="relative flex items-center justify-between gap-2 rounded-xl border border-white/[0.05] bg-[#080c14]/75 px-2.5 py-2"
                >
                  {/* Node rail dot */}
                  <span
                    aria-hidden="true"
                    className="absolute -left-[13px] top-1/2 size-1.5 -translate-y-1/2 rounded-full bg-emerald-400 ring-2 ring-[#0b0e14]"
                  />

                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400">
                      <Icon className="size-3" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[0.66rem] font-semibold text-foreground">
                        {node.name}
                      </p>
                      <p className="truncate text-[0.56rem] text-muted-foreground">{node.role}</p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span className="font-mono text-[0.6rem] tabular-nums text-muted-foreground">
                      {node.latencies[tickIdx]}
                    </span>
                    <span className="rounded bg-emerald-500/12 px-1.5 py-0.5 font-mono text-[0.54rem] font-bold text-emerald-400">
                      OK
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Precision 30-Day Interactive SLA Strip */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[0.6rem]">
          <span className="font-mono tabular-nums text-foreground/90">
            {activeDay ? (
              <>
                Dia {activeDay.day} •{' '}
                <span className="font-semibold text-emerald-400">
                  {activeDay.value.toFixed(2).replace('.', ',')}%
                </span>{' '}
                <span className="text-muted-foreground">{activeDay.note}</span>
              </>
            ) : (
              <>
                Últimos 30 dias •{' '}
                <span className="font-semibold text-emerald-400">99,98%</span> real
              </>
            )}
          </span>
          <span className="text-muted-foreground">0 incidentes críticos</span>
        </div>

        <div className="relative mt-2 flex h-8 items-end gap-[3px] overflow-hidden rounded-lg">
          {SLA_DAYS.map((d, i) => {
            const isHovered = hoveredDay === i;
            const isNominal = d.value < 100;
            return (
              <button
                key={d.day}
                type="button"
                aria-label={`Dia ${d.day}: ${d.value.toFixed(2)}% ${d.note}`}
                onMouseEnter={() => setHoveredDay(i)}
                onFocus={() => setHoveredDay(i)}
                onBlur={() => setHoveredDay(null)}
                className="group relative flex h-full flex-1 items-end rounded-[2px] focus:outline-none"
              >
                <span
                  style={{ height: `${d.heightPct}%` }}
                  className={`block w-full rounded-full transition-all duration-200 ${
                    isHovered
                      ? 'bg-emerald-300 shadow-[0_0_10px_rgba(52,211,153,0.75)]'
                      : isNominal
                        ? 'bg-emerald-400/55 group-hover:bg-emerald-300'
                        : 'bg-emerald-400/80 group-hover:bg-emerald-300'
                  }`}
                />
              </button>
            );
          })}

          {/* Single restrained glass shimmer sweep */}
          {shouldAnimate && hoveredDay === null && (
            <motion.span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 w-16 bg-gradient-to-r from-transparent via-white/25 to-transparent"
              animate={{ x: ['-120%', '720%'] }}
              transition={{
                duration: 2.2,
                repeat: Infinity,
                repeatDelay: 3.4,
                ease: 'easeInOut',
              }}
            />
          )}
        </div>

        <div className="mt-1.5 flex items-center justify-between font-mono text-[0.56rem] text-muted-foreground">
          <span>30 dias atrás</span>
          <span>Hoje</span>
        </div>
      </div>
    </div>
  );
}

/* ==================================================================
   4. InfrastructureScaleCard — Tenant Isolation + IMEI Shards P0–P7
=================================================================== */

type LoadRegime = {
  id: 'base' | 'peak' | 'scale';
  label: string;
  vehicles: string;
  pps: string;
  workers: string;
  activeShards: number;
  latency: string;
  packetDur: number;
  shardLoads: number[];
  throughput: number[];
};

const SCALE_CYCLE_MS = 4500;

const LOAD_REGIMES: LoadRegime[] = [
  {
    id: 'base',
    label: 'Base',
    vehicles: '240 veíc.',
    pps: '48 pkt/s',
    workers: '2/8 workers',
    activeShards: 2,
    latency: '95 ms',
    packetDur: 2.8,
    shardLoads: [0.46, 0.38, 0.08, 0.08, 0.08, 0.08, 0.08, 0.08],
    throughput: [
      0.24, 0.28, 0.22, 0.3, 0.26, 0.32, 0.25, 0.29,
      0.27, 0.34, 0.28, 0.31, 0.26, 0.3, 0.33, 0.29,
    ],
  },
  {
    id: 'peak',
    label: 'Pico Urbano',
    vehicles: '1.850 veíc.',
    pps: '370 pkt/s',
    workers: '5/8 workers',
    activeShards: 5,
    latency: '140 ms',
    packetDur: 1.9,
    shardLoads: [0.76, 0.68, 0.72, 0.64, 0.58, 0.1, 0.1, 0.1],
    throughput: [
      0.42, 0.5, 0.48, 0.58, 0.54, 0.62, 0.56, 0.66,
      0.6, 0.68, 0.58, 0.64, 0.62, 0.7, 0.66, 0.72,
    ],
  },
  {
    id: 'scale',
    label: 'Alta Escala',
    vehicles: '6.400 veíc.',
    pps: '1.280 pkt/s',
    workers: '8/8 workers',
    activeShards: 8,
    latency: '185 ms',
    packetDur: 1.25,
    shardLoads: [0.92, 0.88, 0.95, 0.84, 0.9, 0.86, 0.82, 0.91],
    throughput: [
      0.68, 0.76, 0.74, 0.84, 0.8, 0.9, 0.82, 0.94,
      0.86, 0.92, 0.84, 0.96, 0.88, 0.94, 0.9, 0.98,
    ],
  },
];

const TENANT_INGRESS_NODES = [
  { name: 'Fleetix', color: '#3b82f6', y: 34 },
  { name: 'Motora', color: '#10b981', y: 78 },
  { name: 'RideOn', color: '#ef251b', y: 122 },
] as const;

export function InfrastructureScaleCard() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: '80px' });
  const reduce = useReducedMotion();
  const [paused, setPaused] = useState(false);

  const shouldAnimate = inView && !reduce;
  const [regimeIdx, setRegimeIdx] = useAutoCycle(
    LOAD_REGIMES.length,
    SCALE_CYCLE_MS,
    shouldAnimate && !paused,
  );
  const regime = LOAD_REGIMES[regimeIdx];

  return (
    <div
      ref={ref}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0b0e14]/95 p-4 shadow-[0_24px_60px_-28px_rgba(0,0,0,0.8)] backdrop-blur-xl sm:p-5"
    >
      <SpecularTopLine />

      {/* Header: Regime Switcher + Live Metrics */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1 rounded-xl border border-white/[0.07] bg-[#080c14]/90 p-1">
          {LOAD_REGIMES.map((r, i) => {
            const active = i === regimeIdx;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => setRegimeIdx(i)}
                className={`relative overflow-hidden rounded-lg px-2.5 py-1 text-[0.62rem] font-semibold transition-colors ${
                  active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground/85'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="wl-scale-regime-pill"
                    className="absolute inset-0 rounded-lg border border-white/[0.08] bg-white/[0.08]"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  />
                )}
                <span className="relative whitespace-nowrap">{r.label}</span>
                {active && shouldAnimate && !paused && (
                  <motion.span
                    key={`scale-prog-${regimeIdx}`}
                    aria-hidden="true"
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: SCALE_CYCLE_MS / 1000, ease: 'linear' }}
                    className="absolute inset-x-1.5 bottom-0 h-[2px] origin-left rounded-full bg-primary"
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 font-mono text-[0.62rem] tabular-nums">
          <span className="inline-flex items-center gap-1 text-foreground">
            <Zap className="size-3 text-primary" />
            <AnimatePresence mode="wait">
              <motion.span
                key={regime.pps}
                initial={reduce ? { opacity: 1 } : { opacity: 0, y: 2 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, y: -2 }}
                transition={{ duration: 0.18 }}
                className="font-bold"
              >
                {regime.pps}
              </motion.span>
            </AnimatePresence>
          </span>
          <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 font-semibold text-emerald-400">
            &lt;1s • {regime.latency}
          </span>
        </div>
      </div>

      {/* Animated SVG Partitioned Architecture Canvas */}
      <div className="mt-3.5 overflow-hidden rounded-xl border border-white/[0.07] bg-[#080c14] p-2 sm:p-2.5">
        <div className="mb-1.5 flex items-center justify-between px-1 text-[0.54rem] font-semibold uppercase tracking-wider text-muted-foreground">
          <span>Tenants isolados</span>
          <span className="font-mono text-foreground/80">
            IMEI Shards • {regime.workers}
          </span>
          <span>Armazenamento</span>
        </div>

        <svg viewBox="0 0 460 156" className="block h-auto w-full" fill="none" aria-hidden="true">
          {/* Ingress curves: Tenants -> Partition Bus */}
          {TENANT_INGRESS_NODES.map((tenant, idx) => {
            const pathD = `M 86 ${tenant.y} C 122 ${tenant.y}, 122 78, 152 78`;
            return (
              <g key={`in-${tenant.name}`}>
                <path
                  d={pathD}
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth="1.2"
                />
                {shouldAnimate && (
                  <>
                    <circle r="2.6" fill={tenant.color}>
                      <animateMotion
                        dur={`${regime.packetDur}s`}
                        begin={`${idx * 0.35}s`}
                        repeatCount="indefinite"
                        path={pathD}
                      />
                    </circle>
                    {regime.id !== 'base' && (
                      <circle r="2.1" fill={tenant.color} opacity="0.75">
                        <animateMotion
                          dur={`${regime.packetDur}s`}
                          begin={`${idx * 0.35 + regime.packetDur / 2}s`}
                          repeatCount="indefinite"
                          path={pathD}
                        />
                      </circle>
                    )}
                  </>
                )}
              </g>
            );
          })}

          {/* Egress curves: Partition Bus -> Valkey GEO & Batch DB */}
          {[
            { d: 'M 308 60 C 334 60, 338 50, 360 50', color: '#10b981', delay: 0 },
            { d: 'M 308 96 C 334 96, 338 106, 360 106', color: '#ef251b', delay: 0.45 },
          ].map((edge, idx) => (
            <g key={`out-${idx}`}>
              <path d={edge.d} stroke="rgba(255,255,255,0.12)" strokeWidth="1.2" />
              {shouldAnimate && (
                <circle r="2.5" fill={edge.color}>
                  <animateMotion
                    dur={`${regime.packetDur * 0.9}s`}
                    begin={`${edge.delay}s`}
                    repeatCount="indefinite"
                    path={edge.d}
                  />
                </circle>
              )}
            </g>
          ))}

          {/* Left: Multi-Tenant Nodes */}
          {TENANT_INGRESS_NODES.map((tenant) => (
            <g key={tenant.name} transform={`translate(6, ${tenant.y - 14})`}>
              <rect
                width="80"
                height="28"
                rx="7"
                fill="#0e131d"
                stroke="rgba(255,255,255,0.1)"
                strokeWidth="1"
              />
              <circle cx="13" cy="14" r="3.5" fill={tenant.color} />
              <text
                x="23"
                y="17.5"
                fill="#f4f4f6"
                fontSize="10"
                fontWeight="600"
                fontFamily="sans-serif"
              >
                {tenant.name}
              </text>
            </g>
          ))}

          {/* Center: IMEI Partitioned Shards P0-P7 */}
          <g transform="translate(152, 8)">
            <rect
              width="156"
              height="140"
              rx="10"
              fill="#0c111a"
              stroke="rgba(255,255,255,0.09)"
              strokeWidth="1"
            />
            {Array.from({ length: 8 }).map((_, i) => {
              const y = 10 + i * 15.5;
              const isActive = i < regime.activeShards;
              const load = regime.shardLoads[i];
              return (
                <g key={i} transform={`translate(10, ${y})`}>
                  <text
                    x="0"
                    y="8.5"
                    fill={isActive ? '#f4f4f6' : 'rgba(168,168,179,0.4)'}
                    fontSize="7.5"
                    fontWeight="700"
                    fontFamily="monospace"
                  >
                    P{i}
                  </text>
                  <rect
                    x="20"
                    y="2.5"
                    width="116"
                    height="6.5"
                    rx="3.25"
                    fill="rgba(255,255,255,0.06)"
                  />
                  <motion.rect
                    x="20"
                    y="2.5"
                    width="116"
                    height="6.5"
                    rx="3.25"
                    fill={isActive ? (i === 7 ? '#ef251b' : '#e53935') : 'rgba(255,255,255,0.16)'}
                    initial={false}
                    animate={{
                      scaleX: load,
                      opacity: isActive ? 0.9 : 0.35,
                    }}
                    style={{ transformOrigin: '20px 5.75px' }}
                    transition={{ duration: 0.55, delay: i * 0.03, ease: EASE_OUT }}
                  />
                </g>
              );
            })}
          </g>

          {/* Right: Valkey GEO & Batch DB */}
          <g transform="translate(360, 26)">
            <rect
              width="94"
              height="48"
              rx="8"
              fill="#0e131d"
              stroke="rgba(16,185,129,0.35)"
              strokeWidth="1"
            />
            <circle cx="13" cy="17" r="3" fill="#10b981" />
            <text
              x="22"
              y="20.5"
              fill="#f4f4f6"
              fontSize="9.5"
              fontWeight="700"
              fontFamily="sans-serif"
            >
              Valkey GEO
            </text>
            <text
              x="11"
              y="36"
              fill="#6ee7b7"
              fontSize="8"
              fontFamily="monospace"
            >
              &lt;1s live state
            </text>
          </g>

          <g transform="translate(360, 82)">
            <rect
              width="94"
              height="48"
              rx="8"
              fill="#0e131d"
              stroke="rgba(239,37,27,0.35)"
              strokeWidth="1"
            />
            <circle cx="13" cy="17" r="3" fill="#ef251b" />
            <text
              x="22"
              y="20.5"
              fill="#f4f4f6"
              fontSize="9.5"
              fontWeight="700"
              fontFamily="sans-serif"
            >
              Batch DB
            </text>
            <text
              x="11"
              y="36"
              fill="#a8a8b3"
              fontSize="8"
              fontFamily="monospace"
            >
              200 / 250ms
            </text>
          </g>
        </svg>
      </div>

      {/* Bottom Throughput vs. Flat Latency Strip */}
      <div className="mt-3">
        <div className="mb-1.5 flex items-center justify-between text-[0.58rem]">
          <span className="inline-flex items-center gap-1.5 font-semibold text-muted-foreground">
            <Activity className="size-3 text-primary" />
            Throughput ({regime.vehicles})
          </span>
          <span className="inline-flex items-center gap-1 font-mono text-emerald-400">
            <Server className="size-2.5" />
            Teto SLA &lt;1s estável
          </span>
        </div>

        <div className="relative flex h-14 items-end gap-1 rounded-xl border border-white/[0.05] bg-[#080c14]/80 px-2.5 pb-2 pt-3">
          {/* Calm emerald dashed <1s SLA ceiling hairline */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-2.5 top-2.5 border-t border-dashed border-emerald-400/50"
          />

          {regime.throughput.map((v, i) => (
            <motion.span
              key={i}
              initial={false}
              animate={{ scaleY: v }}
              transition={{ duration: 0.55, delay: i * 0.018, ease: EASE_OUT }}
              className="h-full flex-1 origin-bottom rounded-t-sm bg-gradient-to-t from-primary/20 via-primary/65 to-primary"
            />
          ))}
        </div>

        {/* Footer metadata chips */}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {[
            'Isolamento por tenant_id',
            'Ordem estrita por IMEI',
            'Batch 200 pkt / 250ms',
          ].map((meta) => (
            <span
              key={meta}
              className="rounded-md border border-white/[0.06] bg-white/[0.025] px-2 py-1 font-mono text-[0.55rem] text-muted-foreground"
            >
              {meta}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
