'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Activity,
  Bell,
  CheckCircle2,
  Cpu,
  Globe,
  Layers,
  Lock,
  Network,
  Palette,
  RefreshCw,
  Server,
  Sparkles,
  Zap,
} from 'lucide-react';

type BrandTheme = {
  name: string;
  segment: string;
  domain: string;
  color: string;
  accent: string;
  kpis: { label: string; value: string }[];
  vehicles: { id: string; status: string; speed: string }[];
  notification: { title: string; body: string };
  bars: number[];
  logo: ReactNode;
};

const brands: BrandTheme[] = [
  {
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
    vehicles: [
      { id: 'Furgão #18', status: 'Em rota SP-04', speed: '64 km/h' },
      { id: 'Truck #07', status: 'Doca 03 • Carga', speed: '0 km/h' },
    ],
    notification: {
      title: 'Fleetix App',
      body: 'Furgão #18 iniciou rota SP-04',
    },
    bars: [38, 62, 48, 84, 56, 92, 68, 76, 52, 88, 64, 72],
    logo: (
      <svg viewBox="0 0 24 24" className="size-4.5" fill="none" aria-hidden>
        <path d="M5 6h14l-3 4H9v3h5l-2.5 3.5H9V19H5V6Z" fill="currentColor" />
      </svg>
    ),
  },
  {
    name: 'Motora',
    segment: 'Delivery Urbano',
    domain: 'painel.motora.app',
    color: '#10b981',
    accent: '#6ee7b7',
    kpis: [
      { label: 'Ativos', value: '314' },
      { label: 'Entregas', value: '89' },
      { label: 'Alertas', value: '1' },
    ],
    vehicles: [
      { id: 'Moto #42', status: 'Express • Centro', speed: '48 km/h' },
      { id: 'Moto #11', status: 'Coleta #892', speed: '32 km/h' },
    ],
    notification: {
      title: 'Motora App',
      body: 'Entrega #892 concluída no prazo',
    },
    bars: [54, 78, 90, 62, 85, 70, 96, 64, 80, 72, 88, 58],
    logo: (
      <svg viewBox="0 0 24 24" className="size-4.5" fill="none" aria-hidden>
        <path d="M4 18V7l8 5 8-5v11h-3.5v-5.5L12 15.5l-4.5-3V18H4Z" fill="currentColor" />
      </svg>
    ),
  },
  {
    name: 'Vortex',
    segment: 'Locação & Ativos',
    domain: 'track.vortex.io',
    color: '#f59e0b',
    accent: '#fcd34d',
    kpis: [
      { label: 'Frota', value: '640' },
      { label: 'Locados', value: '195' },
      { label: 'Cerca', value: '0' },
    ],
    vehicles: [
      { id: 'SUV #94', status: 'Zona Sul • Ativo', speed: '82 km/h' },
      { id: 'Sedan #23', status: 'Pátio Guarulhos', speed: '0 km/h' },
    ],
    notification: {
      title: 'Vortex App',
      body: 'SUV #94 entrou na área autorizada',
    },
    bars: [44, 52, 68, 74, 88, 60, 78, 94, 70, 82, 90, 66],
    logo: (
      <svg viewBox="0 0 24 24" className="size-4.5" fill="none" aria-hidden>
        <path d="M4.5 6h4.2L12 14.5 15.3 6h4.2L13.8 19h-3.6L4.5 6Z" fill="currentColor" />
      </svg>
    ),
  },
  {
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
    vehicles: [
      { id: 'Van #05', status: 'Traslado Corp.', speed: '71 km/h' },
      { id: 'Util. #19', status: 'Base Operacional', speed: '0 km/h' },
    ],
    notification: {
      title: 'RideOn App',
      body: 'Telemetria 100% sincronizada',
    },
    bars: [60, 48, 76, 88, 66, 94, 74, 62, 84, 78, 68, 90],
    logo: (
      <svg viewBox="0 0 24 24" className="size-4.5" fill="none" aria-hidden>
        <path
          d="M6 18V6h7a4.5 4.5 0 0 1 2.2 8.4L18.5 18h-4.2l-2.8-3.2H9.5V18H6Zm3.5-6h3a1.5 1.5 0 0 0 0-3h-3v3Z"
          fill="currentColor"
        />
      </svg>
    ),
  },
];

const capabilities = [
  { icon: Palette, label: 'Sua marca, cores e logo' },
  { icon: Globe, label: 'Domínio próprio' },
  { icon: Layers, label: 'Multi-tenant isolado' },
  { icon: Network, label: 'API & Webhooks abertos' },
];

function useBrandCycle(interval = 3800) {
  const [index, setIndex] = useState(0);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (reduce) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % brands.length), interval);
    return () => clearInterval(id);
  }, [interval, reduce, index]);

  return { brand: brands[index], index, setIndex };
}

function BrandPreview() {
  const { brand, index, setIndex } = useBrandCycle();
  const reduce = useReducedMotion();

  return (
    <div className="relative mx-auto w-full max-w-[460px] lg:ml-auto lg:mr-0 lg:max-w-[520px]">
      <motion.div
        aria-hidden
        className="pointer-events-none absolute -inset-10 rounded-full blur-3xl"
        animate={{ backgroundColor: brand.color, opacity: 0.16 }}
        transition={{ duration: 0.9 }}
      />

      {/* Interactive tenant / palette switcher */}
      <div className="relative mb-3 grid grid-cols-2 gap-1 rounded-2xl border border-white/[0.06] bg-[#141416]/85 p-1.5 backdrop-blur-md sm:flex sm:items-center sm:justify-between">
        {brands.map((b, i) => {
          const active = i === index;
          return (
            <button
              key={b.name}
              type="button"
              onClick={() => setIndex(i)}
              className={`relative flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-[0.68rem] font-semibold transition-colors ${
                active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground/80'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="active-brand-pill"
                  className="absolute inset-0 rounded-xl bg-white/[0.08]"
                  transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                />
              )}
              <span
                className="relative size-2 shrink-0 rounded-full"
                style={{ backgroundColor: b.color }}
              />
              <span className="relative truncate">{b.name}</span>
            </button>
          );
        })}
      </div>

      {/* White-label Web Portal */}
      <motion.div
        animate={reduce ? undefined : { y: [0, -4, 0] }}
        transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
        className="relative rounded-[1.75rem] border border-white/[0.08] bg-[#141416]/95 p-4 shadow-2xl shadow-black/50 backdrop-blur-xl"
      >
        {/* Browser domain bar + live color tokens */}
        <div className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.035] px-3 py-2">
          <div className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-white/15" />
            <span className="size-2 rounded-full bg-white/15" />
            <span className="size-2 rounded-full bg-white/15" />
          </div>
          <div className="flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg bg-black/30 px-2.5 py-1">
            <Lock className="size-2.5 shrink-0 text-emerald-400" />
            <AnimatePresence mode="wait">
              <motion.span
                key={brand.domain}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.25 }}
                className="truncate font-mono text-[0.62rem] text-muted-foreground"
              >
                https://{brand.domain}
              </motion.span>
            </AnimatePresence>
          </div>
          <div className="flex items-center gap-1" title="Paleta personalizada">
            <motion.span
              className="size-2.5 rounded-full ring-1 ring-white/20"
              animate={{ backgroundColor: brand.color }}
              transition={{ duration: 0.5 }}
            />
            <motion.span
              className="size-2.5 rounded-full ring-1 ring-white/20"
              animate={{ backgroundColor: brand.accent }}
              transition={{ duration: 0.5 }}
            />
          </div>
        </div>

        {/* Brand header */}
        <div className="mt-3 flex items-center gap-3 rounded-2xl bg-white/[0.04] px-3.5 py-2.5">
          <motion.span
            className="flex size-9 shrink-0 items-center justify-center rounded-xl text-white shadow-lg"
            animate={{ backgroundColor: brand.color }}
            transition={{ duration: 0.6 }}
          >
            <AnimatePresence mode="wait">
              <motion.span
                key={brand.name}
                initial={{ opacity: 0, scale: 0.6, rotate: -12 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                exit={{ opacity: 0, scale: 0.6, rotate: 12 }}
                transition={{ duration: 0.28 }}
                className="flex items-center justify-center"
              >
                {brand.logo}
              </motion.span>
            </AnimatePresence>
          </motion.span>
          <div className="min-w-0 flex-1">
            <AnimatePresence mode="wait">
              <motion.div
                key={brand.name}
                initial={{ opacity: 0, x: 6 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -6 }}
                transition={{ duration: 0.28 }}
              >
                <p className="text-sm font-bold leading-tight text-foreground">{brand.name}</p>
                <p className="truncate text-[0.65rem] text-muted-foreground">{brand.segment}</p>
              </motion.div>
            </AnimatePresence>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/10 px-2 py-0.5 text-[0.58rem] font-semibold uppercase tracking-wider text-emerald-400">
            <span className="relative flex size-1.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400/60" />
              <span className="relative inline-flex size-1.5 rounded-full bg-emerald-400" />
            </span>
            Live
          </span>
        </div>

        {/* KPI Grid */}
        <div className="mt-3 grid grid-cols-3 gap-2.5">
          {brand.kpis.map((kpi) => (
            <div key={kpi.label} className="rounded-xl bg-white/[0.03] px-3 py-2.5">
              <p className="text-[0.58rem] uppercase tracking-wider text-muted-foreground">{kpi.label}</p>
              <AnimatePresence mode="wait">
                <motion.p
                  key={`${brand.name}-${kpi.value}`}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.25 }}
                  className="mt-0.5 text-base font-bold text-foreground"
                >
                  {kpi.value}
                </motion.p>
              </AnimatePresence>
            </div>
          ))}
        </div>

        {/* Dynamic telemetry bars */}
        <div className="mt-3 flex h-14 items-end gap-1.5 rounded-xl bg-white/[0.03] px-3 py-2.5">
          {brand.bars.map((height, i) => (
            <motion.span
              key={i}
              className="flex-1 rounded-full"
              animate={{
                height: `${height}%`,
                backgroundColor: brand.color,
                opacity: reduce ? 0.75 : [0.45, 0.9, 0.45],
              }}
              transition={{
                height: { duration: 0.55, ease: 'easeOut' },
                backgroundColor: { duration: 0.6 },
                opacity: { duration: 2.6, repeat: Infinity, delay: i * 0.1, ease: 'easeInOut' },
              }}
            />
          ))}
        </div>

        {/* Live fleet rows */}
        <div className="mt-3 space-y-1.5">
          {brand.vehicles.map((v, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between rounded-xl bg-white/[0.025] px-3 py-2 text-[0.68rem]"
            >
              <div className="flex min-w-0 items-center gap-2">
                <motion.span
                  className="size-1.5 shrink-0 rounded-full"
                  animate={{ backgroundColor: brand.color }}
                  transition={{ duration: 0.5 }}
                />
                <AnimatePresence mode="wait">
                  <motion.span
                    key={`${brand.name}-${v.id}`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="truncate font-semibold text-foreground"
                  >
                    {v.id}
                  </motion.span>
                </AnimatePresence>
                <span className="hidden truncate text-muted-foreground sm:inline">• {v.status}</span>
              </div>
              <span className="shrink-0 font-mono text-[0.64rem] text-muted-foreground">{v.speed}</span>
            </div>
          ))}
        </div>

        {/* Branded CTA */}
        <motion.button
          type="button"
          tabIndex={-1}
          className="mt-3 w-full rounded-xl py-2.5 text-[0.7rem] font-bold uppercase tracking-wider text-white"
          animate={{ backgroundColor: brand.color }}
          transition={{ duration: 0.6 }}
        >
          Acessar painel {brand.name}
        </motion.button>
      </motion.div>

      {/* Synchronized Mobile Push Notification */}
      <AnimatePresence mode="wait">
        <motion.div
          key={brand.name}
          initial={reduce ? { opacity: 1 } : { opacity: 0, y: 10, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.96 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="relative z-10 -mt-3 ml-auto flex w-[90%] items-center gap-3 rounded-2xl border border-white/[0.1] bg-[#1a1a1e]/95 px-3.5 py-2.5 shadow-xl shadow-black/50 backdrop-blur-xl"
        >
          <motion.span
            className="flex size-8 shrink-0 items-center justify-center rounded-xl text-white"
            animate={{ backgroundColor: brand.color }}
            transition={{ duration: 0.5 }}
          >
            <Bell className="size-3.5" />
          </motion.span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-[0.68rem] font-bold text-foreground">{brand.notification.title}</p>
              <span className="shrink-0 text-[0.58rem] text-muted-foreground">agora</span>
            </div>
            <p className="truncate text-[0.66rem] text-muted-foreground">{brand.notification.body}</p>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

const telemetryStages = [
  {
    eventLabel: 'IA • Frenagem brusca (0.42g)',
    gnss: '14 sats • ±1.2m',
    otaLabel: 'OTA v4.2.1 • Baixando pacote',
    otaProgress: 68,
    otaDone: false,
  },
  {
    eventLabel: 'IA • Curva acentuada detectada',
    gnss: '16 sats • ±0.9m',
    otaLabel: 'OTA v4.2.1 • Verificando hash',
    otaProgress: 92,
    otaDone: false,
  },
  {
    eventLabel: 'IA • Condução estável',
    gnss: '15 sats • ±1.0m',
    otaLabel: 'OTA v4.2.1 • Firmware ativo',
    otaProgress: 100,
    otaDone: true,
  },
];

function TelemetryVisual() {
  const reduce = useReducedMotion();
  const [stageIdx, setStageIdx] = useState(0);

  useEffect(() => {
    if (reduce) return;
    const id = setInterval(() => setStageIdx((i) => (i + 1) % telemetryStages.length), 3000);
    return () => clearInterval(id);
  }, [reduce]);

  const stage = telemetryStages[stageIdx];

  return (
    <div className="space-y-3 rounded-2xl border border-white/[0.06] bg-white/[0.025] p-4 backdrop-blur-md sm:p-5">
      {/* Live telemetry stream header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary/70" />
            <span className="relative inline-flex size-2 rounded-full bg-primary" />
          </span>
          <span className="text-[0.62rem] font-bold uppercase tracking-wider text-foreground/90">
            Telemetria ao vivo
          </span>
        </div>
        <span className="rounded-md bg-white/[0.05] px-2 py-0.5 font-mono text-[0.6rem] text-muted-foreground">
          10 Hz • LTE-M
        </span>
      </div>

      {/* Oscilloscope / Event Detection SVG */}
      <div className="relative overflow-hidden rounded-xl bg-black/30 px-2 pt-2">
        {/* AI Event callout */}
        <AnimatePresence mode="wait">
          <motion.div
            key={stage.eventLabel}
            initial={reduce ? { opacity: 1 } : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 4 }}
            transition={{ duration: 0.25 }}
            className="mb-1 inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-2.5 py-0.5 text-[0.6rem] font-semibold text-primary"
          >
            <Zap className="size-2.5" />
            {stage.eventLabel}
          </motion.div>
        </AnimatePresence>

        <svg viewBox="0 0 280 76" className="h-20 w-full" fill="none" aria-hidden>
          <defs>
            <linearGradient id="telemetry-stroke" x1="0" x2="280" y1="0" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="var(--primary)" stopOpacity="0.25" />
              <stop offset="0.55" stopColor="var(--primary)" />
              <stop offset="1" stopColor="var(--primary)" stopOpacity="0.45" />
            </linearGradient>
            <linearGradient id="telemetry-fill" x1="0" x2="0" y1="10" y2="76" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="var(--primary)" stopOpacity="0.22" />
              <stop offset="1" stopColor="var(--primary)" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Technical grid */}
          <path
            d="M0 22 H280 M0 44 H280 M0 64 H280 M70 0 V76 M140 0 V76 M210 0 V76"
            stroke="rgba(255,255,255,0.05)"
            strokeDasharray="3 3"
            strokeWidth="1"
          />

          {/* Area under curve */}
          <path
            d="M0 54 C 24 54, 34 46, 56 46 S 86 58, 108 50 S 134 38, 152 38 C 162 38, 166 14, 174 14 C 182 14, 188 52, 206 50 S 246 42, 280 44 L 280 76 L 0 76 Z"
            fill="url(#telemetry-fill)"
          />

          {/* Base telemetry trace */}
          <path
            d="M0 54 C 24 54, 34 46, 56 46 S 86 58, 108 50 S 134 38, 152 38 C 162 38, 166 14, 174 14 C 182 14, 188 52, 206 50 S 246 42, 280 44"
            stroke="rgba(255,255,255,0.12)"
            strokeWidth="1.5"
          />

          {/* Active animated pulse trace */}
          <motion.path
            d="M0 54 C 24 54, 34 46, 56 46 S 86 58, 108 50 S 134 38, 152 38 C 162 38, 166 14, 174 14 C 182 14, 188 52, 206 50 S 246 42, 280 44"
            stroke="url(#telemetry-stroke)"
            strokeWidth="2.25"
            strokeLinecap="round"
            initial={{ pathLength: 0.25, pathOffset: 0 }}
            animate={reduce ? { pathLength: 1, pathOffset: 0 } : { pathLength: [0.22, 0.45, 0.22], pathOffset: [0, 0.78, 0] }}
            transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
          />

          {/* AI Event detection spike node */}
          {!reduce && (
            <motion.circle
              cx="174"
              cy="14"
              r="4"
              stroke="var(--primary)"
              strokeWidth="1.5"
              initial={{ r: 3, opacity: 0.9 }}
              animate={{ r: [3, 13], opacity: [0.85, 0] }}
              transition={{ duration: 2, repeat: Infinity, ease: 'easeOut' }}
            />
          )}
          <circle cx="174" cy="14" r="3.5" fill="var(--primary)" />
          <circle cx="56" cy="46" r="2.5" fill="#10b981" />
        </svg>
      </div>

      {/* GNSS + OTA Remote Update live readouts */}
      <div className="space-y-2">
        <div className="flex items-center justify-between rounded-xl bg-white/[0.03] px-3 py-2 text-[0.68rem]">
          <span className="font-medium text-muted-foreground">GNSS Multi-constelação</span>
          <AnimatePresence mode="wait">
            <motion.span
              key={stage.gnss}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="font-mono font-semibold text-emerald-400"
            >
              {stage.gnss}
            </motion.span>
          </AnimatePresence>
        </div>

        <div className="rounded-xl bg-white/[0.03] px-3 py-2">
          <div className="flex items-center justify-between text-[0.68rem]">
            <span className="flex items-center gap-1.5 font-medium text-foreground/90">
              {stage.otaDone ? (
                <CheckCircle2 className="size-3.5 text-emerald-400" />
              ) : (
                <RefreshCw className={`size-3 text-primary ${reduce ? '' : 'animate-spin'}`} />
              )}
              {stage.otaLabel}
            </span>
            <span className="font-mono text-[0.64rem] text-muted-foreground">{stage.otaProgress}%</span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
            <motion.div
              className={`h-full rounded-full ${stage.otaDone ? 'bg-emerald-400' : 'bg-primary'}`}
              animate={{ width: `${stage.otaProgress}%` }}
              transition={{ duration: 0.6, ease: 'easeOut' }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function UptimeBars() {
  const reduce = useReducedMotion();
  return (
    <div className="flex items-end gap-1">
      {Array.from({ length: 30 }).map((_, i) => (
        <motion.span
          key={i}
          className="h-8 flex-1 rounded-full bg-emerald-400"
          animate={reduce ? { opacity: 0.7 } : { opacity: [0.35, 0.9, 0.35] }}
          transition={{ duration: 3, repeat: Infinity, delay: i * 0.08, ease: 'easeInOut' }}
        />
      ))}
    </div>
  );
}

function ScaleBars() {
  const reduce = useReducedMotion();
  const base = [28, 36, 44, 40, 52, 60, 58, 70, 78, 74, 86, 94];
  return (
    <div className="flex h-36 items-end gap-2 sm:gap-3">
      {base.map((h, i) => (
        <motion.span
          key={i}
          className="flex-1 rounded-t-xl rounded-b-md bg-gradient-to-t from-primary/10 to-primary/70"
          style={{ height: `${h}%` }}
          animate={reduce ? undefined : { height: [`${h}%`, `${Math.min(h + 8, 100)}%`, `${h}%`] }}
          transition={{ duration: 4, repeat: Infinity, delay: i * 0.18, ease: 'easeInOut' }}
        />
      ))}
    </div>
  );
}

const fadeUp = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-60px' },
};

export function WhiteLabelSection() {
  const reduce = useReducedMotion();

  return (
    <section id="white-label" className="relative overflow-hidden py-24 lg:py-36">
      {/* Ambient background */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <motion.div
          className="absolute left-1/2 top-1/3 h-[560px] w-[900px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/[0.06] blur-[140px]"
          animate={reduce ? undefined : { scale: [1, 1.08, 1], opacity: [0.7, 1, 0.7] }}
          transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
        />
        <div className="absolute inset-0 bg-[radial-gradient(#ffffff05_1px,transparent_1px)] [background-size:28px_28px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
      </div>

      <div className="landing-shell">
        {/* Heading */}
        <motion.div {...fadeUp} transition={{ duration: 0.7 }} className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-1.5 text-[0.7rem] font-bold uppercase tracking-[0.18em] text-primary">
            <Sparkles className="size-3.5" />
            Plataforma White-Label
          </div>
          <h2 className="mt-6 text-3xl font-bold uppercase tracking-tight sm:text-4xl lg:text-6xl">
            Sua marca. <br />
            <span className="text-primary">Nossa tecnologia</span>.
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-base font-medium tracking-tight text-foreground/90 sm:text-lg lg:text-xl">
            Lance sua própria plataforma de rastreamento e telemetria em dias
          </p>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            Toda a infraestrutura RideOn — hardware, nuvem e aplicativos —
          </p>
          <motion.div
            initial={reduce ? { opacity: 1 } : { opacity: 0, y: 12, scale: 0.98 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ duration: 0.65, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="relative mx-auto mt-3 inline-flex flex-col items-center"
          >
            <motion.span
              aria-hidden
              className="pointer-events-none absolute -inset-x-6 -inset-y-2 -z-10 rounded-full bg-primary/15 blur-2xl"
              animate={reduce ? undefined : { opacity: [0.35, 0.75, 0.35], scale: [0.96, 1.04, 0.96] }}
              transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
            />
            <motion.p
              className="bg-clip-text text-base font-semibold tracking-tight text-transparent sm:text-lg lg:text-xl"
              style={{
                backgroundImage:
                  'linear-gradient(110deg, #f4f4f6 0%, #f4f4f6 36%, #ef251b 50%, #f4f4f6 64%, #f4f4f6 100%)',
                backgroundSize: '220% 100%',
              }}
              animate={reduce ? undefined : { backgroundPosition: ['120% 0%', '-120% 0%'] }}
              transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut', repeatDelay: 0.8 }}
            >
              entregue com a identidade da sua empresa.
            </motion.p>
            <div className="relative mt-2 h-[2px] w-44 max-w-[85%] overflow-hidden rounded-full bg-gradient-to-r from-transparent via-primary/50 to-transparent">
              {!reduce && (
                <motion.span
                  aria-hidden
                  className="absolute inset-y-0 w-16 bg-gradient-to-r from-transparent via-white to-transparent"
                  animate={{ x: ['-100%', '350%'] }}
                  transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut', repeatDelay: 1 }}
                />
              )}
            </div>
          </motion.div>
        </motion.div>

        {/* Floating Full-Width Bands */}
        <div className="mt-16 lg:mt-20">
          {/* Band 1: White-label preview */}
          <motion.div
            {...fadeUp}
            transition={{ duration: 0.6 }}
            className="grid items-center gap-10 border-t border-white/[0.07] py-12 lg:grid-cols-12 lg:gap-14 lg:py-16 xl:gap-20"
          >
            <div className="lg:col-span-6">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Palette className="size-5" />
              </span>
              <h3 className="mt-6 text-2xl font-bold tracking-tight text-foreground sm:text-3xl lg:text-4xl">
                Uma plataforma, infinitas marcas
              </h3>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                Painel web, app mobile e notificações personalizados com seu logo, paleta e domínio. Seus clientes
                enxergam apenas a sua marca.
              </p>
              <ul className="mt-8 grid max-w-xl gap-x-8 gap-y-2 sm:grid-cols-2">
                {capabilities.map(({ icon: Icon, label }) => (
                  <li
                    key={label}
                    className="flex items-center gap-3 border-b border-white/[0.06] py-2.5 text-xs font-medium text-foreground/90 sm:text-sm"
                  >
                    <Icon className="size-4 shrink-0 text-primary" />
                    {label}
                  </li>
                ))}
              </ul>
            </div>
            <div className="lg:col-span-6">
              <BrandPreview />
            </div>
          </motion.div>

          {/* Band 2: Tecnologia de ponta + Disponibilidade 24/7 */}
          <div className="grid gap-12 border-t border-white/[0.07] py-12 lg:grid-cols-12 lg:gap-14 lg:py-16 xl:gap-20">
            <motion.div
              {...fadeUp}
              transition={{ duration: 0.6, delay: 0.08 }}
              className="flex flex-col lg:col-span-7"
            >
              <span className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Cpu className="size-5" />
              </span>
              <h3 className="mt-6 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Tecnologia de ponta
              </h3>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                Telemetria em tempo real, detecção inteligente de eventos e atualizações remotas (OTA) do hardware.
              </p>
              <div className="mt-8">
                <TelemetryVisual />
                <div className="mt-4 flex flex-wrap gap-2">
                  {['4G / LTE-M', 'GNSS multi-constelação', 'IA embarcada'].map((t) => (
                    <span
                      key={t}
                      className="rounded-full bg-white/[0.04] px-3 py-1.5 text-[0.68rem] font-semibold text-muted-foreground"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            </motion.div>

            <motion.div
              {...fadeUp}
              transition={{ duration: 0.6, delay: 0.14 }}
              className="flex flex-col justify-between border-t border-white/[0.07] pt-10 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-12 lg:pt-0 xl:pl-16"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="flex size-12 items-center justify-center rounded-2xl bg-emerald-400/10 text-emerald-400">
                    <Activity className="size-5" />
                  </span>
                  <span className="inline-flex items-center gap-2 rounded-full bg-emerald-400/10 px-3 py-1 text-[0.68rem] font-bold uppercase tracking-wider text-emerald-400">
                    <span className="relative flex size-1.5">
                      <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400/70" />
                      <span className="relative inline-flex size-1.5 rounded-full bg-emerald-400" />
                    </span>
                    Operacional
                  </span>
                </div>
                <h3 className="mt-6 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                  Disponibilidade 24/7
                </h3>
                <p className="mt-4 text-sm leading-relaxed text-muted-foreground sm:text-base">
                  Arquitetura redundante com failover automático e monitoramento contínuo para sua operação nunca parar.
                </p>
              </div>
              <div className="mt-10">
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <span className="text-5xl font-black tracking-tighter text-foreground sm:text-6xl">
                    99,9%
                  </span>
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    SLA uptime
                  </span>
                </div>
                <div className="mt-5">
                  <UptimeBars />
                </div>
              </div>
            </motion.div>
          </div>

          {/* Band 3: Infraestrutura escalável */}
          <motion.div
            {...fadeUp}
            transition={{ duration: 0.6, delay: 0.18 }}
            className="grid items-end gap-10 border-t border-white/[0.07] pt-12 lg:grid-cols-12 lg:gap-14 lg:pt-16 xl:gap-20"
          >
            <div className="lg:col-span-6">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Server className="size-5" />
              </span>
              <h3 className="mt-6 text-2xl font-bold tracking-tight text-foreground sm:text-3xl lg:text-4xl">
                Infraestrutura que escala com você
              </h3>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                Do primeiro veículo a milhares de dispositivos simultâneos. Processamento distribuído em nuvem,
                autoescalonamento e dados isolados por tenant.
              </p>
              <div className="mt-8 grid max-w-lg grid-cols-3 gap-5 sm:gap-8">
                {[
                  { value: '<1s', label: 'Latência' },
                  { value: '∞', label: 'Dispositivos' },
                  { value: 'Auto', label: 'Scaling' },
                ].map((s) => (
                  <div key={s.label} className="border-t border-white/[0.1] pt-3">
                    <p className="text-xl font-black tracking-tight text-foreground sm:text-2xl">{s.value}</p>
                    <p className="mt-1 text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground">
                      {s.label}
                    </p>
                  </div>
                ))}
              </div>
            </div>
            <div className="relative lg:col-span-6">
              <div className="mb-4 flex items-center gap-2 text-[0.7rem] font-semibold uppercase tracking-wider text-muted-foreground">
                <Zap className="size-3.5 text-primary" />
                Carga processada em tempo real
              </div>
              <ScaleBars />
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
