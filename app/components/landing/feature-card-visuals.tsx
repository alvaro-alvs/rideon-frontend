'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import {
  AnimatePresence,
  motion,
  useInView,
  useReducedMotion,
} from 'motion/react';
import {
  BellRing,
  CheckCircle2,
  Compass,
  Headset,
  KeyRound,
  Lock,
  Palette,
  Radio,
  Router,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';

import { CityMapBackdrop } from './city-map-backdrop';
import { CityMapSimulator } from './city-map-simulator';
import {
  CONSOLACAO_EXPRESS_ROUTE,
  JARDINS_PATROL_ROUTE,
  MercosulPlateBadge,
  PAULISTA_LOOP_ROUTE,
  TacticalCornerBrackets,
  TacticalStatusDot,
} from './telemetry-primitives';

export type FeatureVisualId =
  | 'b2c-rastreamento'
  | 'b2c-cerca'
  | 'b2c-bloqueio'
  | 'b2c-alertas'
  | 'b2c-historico'
  | 'b2b-financeiro'
  | 'b2b-clientes'
  | 'b2b-ocorrencias'
  | 'b2b-whitelabel'
  | 'b2b-dispositivos'
  | 'b2b-permissoes';

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

const WHITELABEL_THEMES = [
  { name: 'RideOn', domain: 'app.rideon.io', color: '#ef251b', badge: 'Red' },
  { name: 'Fleetix', domain: 'rastreio.fleetix.com', color: '#3b82f6', badge: 'Blue' },
  { name: 'Motora', domain: 'painel.motora.app', color: '#10b981', badge: 'Green' },
] as const;

interface VisualProps {
  active: boolean;
  shouldAnimate: boolean;
}

function MiniGridDefs({ id }: { id: string }) {
  return (
    <pattern id={`mini-grid-${id}`} width="18" height="18" patternUnits="userSpaceOnUse">
      <path d="M 18 0 L 0 0 0 18" fill="none" stroke="#121824" strokeWidth="0.6" />
    </pattern>
  );
}

/* ------------------------------------------------------------------
   1. B2C — Rastreamento ao Vivo
------------------------------------------------------------------- */
function RastreamentoVisual({ shouldAnimate }: VisualProps) {
  const id = useId();
  const routeD = 'M -8,72 L 74,72 Q 86,72 86,60 L 86,44 Q 86,32 98,32 L 170,32 Q 182,32 182,44 L 182,78 Q 182,90 194,90 L 254,90';

  return (
    <div className="relative size-full">
      <svg viewBox="0 0 244 132" className="absolute inset-0 size-full" aria-hidden="true">
        <defs>
          <MiniGridDefs id={id} />
          <filter id={`glow-${id}`} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <rect width="244" height="132" fill="#080c14" />
        <rect width="244" height="132" fill={`url(#mini-grid-${id})`} />

        {/* Urban blocks */}
        <rect x="10" y="10" width="60" height="48" rx="3" fill="#0d131d" stroke="#182335" strokeWidth="0.8" />
        <rect x="102" y="48" width="64" height="60" rx="3" fill="#0d131d" stroke="#182335" strokeWidth="0.8" />
        <rect x="198" y="12" width="38" height="60" rx="3" fill="#0d131d" stroke="#182335" strokeWidth="0.8" />
        <rect x="10" y="88" width="60" height="36" rx="3" fill="#0d131d" stroke="#182335" strokeWidth="0.8" />

        {/* Roads */}
        <path d="M 0,72 L 244,72 M 86,0 L 86,132 M 182,0 L 182,132 M 0,32 L 244,32 M 0,90 L 244,90" stroke="#151c29" strokeWidth="14" />
        <path d="M 0,72 L 244,72 M 86,0 L 86,132 M 182,0 L 182,132 M 0,32 L 244,32 M 0,90 L 244,90" stroke="#25334c" strokeWidth="0.7" strokeDasharray="4 5" />

        {/* Planned dashed route */}
        <path d={routeD} fill="none" stroke="rgba(239,37,27,0.28)" strokeWidth="2" strokeDasharray="4 4" />

        {/* Animated neon trail */}
        <motion.path
          d={routeD}
          fill="none"
          stroke="#ef251b"
          strokeWidth="4.5"
          strokeLinecap="round"
          filter={`url(#glow-${id})`}
          initial={{ pathLength: 0.25, pathOffset: 0 }}
          animate={
            shouldAnimate
              ? { pathLength: [0.18, 0.3, 0.18], pathOffset: [0, 0.72, 1] }
              : { pathLength: 0.45, pathOffset: 0.1 }
          }
          transition={{ duration: 4.8, repeat: Infinity, ease: 'linear' }}
        />

        {/* Moving beacon */}
        <g>
          {shouldAnimate && (
            <animateMotion dur="4.8s" repeatCount="indefinite" path={routeD} />
          )}
          <circle r="11" fill="#ef251b" opacity="0.28">
            {shouldAnimate && (
              <>
                <animate attributeName="r" values="6;16" dur="1.2s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.65;0" dur="1.2s" repeatCount="indefinite" />
              </>
            )}
          </circle>
          <circle r="5" fill="#ef251b" stroke="#ffffff" strokeWidth="1.4" filter={`url(#glow-${id})`} />
        </g>
      </svg>

      {/* Top HUD */}
      <div className="pointer-events-none absolute left-2 top-2 flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-[#080c14]/85 px-2 py-0.5 text-[0.58rem] font-bold uppercase tracking-wider text-emerald-400 backdrop-blur-sm">
        <TacticalStatusDot tone="emerald" ping={shouldAnimate} className="scale-75" />
        <span>4G LTE</span>
      </div>

      {/* Bottom HUD */}
      <div className="pointer-events-none absolute bottom-2 left-2 right-2 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 rounded border border-white/10 bg-[#080c14]/90 px-1.5 py-0.5 font-mono text-[0.6rem] font-bold text-foreground backdrop-blur-sm">
          <Radio className="size-2.5 text-primary" />
          64 km/h
        </span>
        <MercosulPlateBadge plate="RID-9926" />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------
   2. B2C — Cerca Virtual
------------------------------------------------------------------- */
function CercaVisual({ shouldAnimate }: VisualProps) {
  const id = useId();
  const [breached, setBreached] = useState(false);

  useEffect(() => {
    if (!shouldAnimate) return;
    const timer = setInterval(() => {
      setBreached((prev) => !prev);
    }, 2400);
    return () => clearInterval(timer);
  }, [shouldAnimate]);

  return (
    <div
      className={`relative size-full transition-colors duration-300 ${
        breached ? 'ring-1 ring-inset ring-red-500/80' : ''
      }`}
    >
      <svg viewBox="0 0 244 132" className="absolute inset-0 size-full" aria-hidden="true">
        <defs>
          <MiniGridDefs id={id} />
          <radialGradient id={`fence-${id}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ef251b" stopOpacity={breached ? '0.28' : '0.16'} />
            <stop offset="100%" stopColor="#ef251b" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="244" height="132" fill="#080c14" />
        <rect width="244" height="132" fill={`url(#mini-grid-${id})`} />

        {/* Subtle road cross */}
        <path d="M 0,68 L 244,68 M 114,0 L 114,132" stroke="#151c29" strokeWidth="14" />
        <path d="M 0,68 L 244,68 M 114,0 L 114,132" stroke="#25334c" strokeWidth="0.7" strokeDasharray="4 4" />

        {/* Safe perimeter circle */}
        <circle
          cx="114"
          cy="68"
          r="46"
          fill={`url(#fence-${id})`}
          stroke={breached ? '#ff3b30' : '#ef251b'}
          strokeWidth={breached ? '2' : '1.4'}
          strokeDasharray="5 3"
        />

        {/* Expanding breach shockwave */}
        {breached && shouldAnimate && (
          <circle cx="114" cy="68" r="46" fill="none" stroke="#ff3b30" strokeWidth="1.6">
            <animate attributeName="r" values="46;64" dur="1s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.8;0" dur="1s" repeatCount="indefinite" />
          </circle>
        )}

        {/* Breach vector line */}
        <motion.line
          x1="160"
          y1="68"
          x2="196"
          y2="68"
          stroke="#ff3b30"
          strokeWidth="1.4"
          strokeDasharray="3 2"
          animate={{ opacity: breached ? 1 : 0 }}
          transition={{ duration: 0.25 }}
        />

        {/* Vehicle moving across boundary */}
        <motion.g
          animate={{ x: breached ? 196 : 128, y: 68 }}
          transition={{ duration: 0.9, ease: EASE_OUT }}
        >
          <circle r="10" fill={breached ? '#ff3b30' : '#ef251b'} opacity="0.28">
            {shouldAnimate && (
              <>
                <animate attributeName="r" values="6;15" dur="1s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.7;0" dur="1s" repeatCount="indefinite" />
              </>
            )}
          </circle>
          <circle r="5" fill={breached ? '#ff3b30' : '#ef251b'} stroke="#ffffff" strokeWidth="1.4" />
        </motion.g>
      </svg>

      {breached && <TacticalCornerBrackets colorClass="border-red-500" sizeClass="size-2.5" />}

      <div
        className={`pointer-events-none absolute left-2 top-2 flex items-center gap-1 rounded-full border px-2 py-0.5 text-[0.56rem] font-bold uppercase tracking-wider backdrop-blur-sm transition-colors duration-300 ${
          breached
            ? 'border-red-500/80 bg-red-950/90 text-red-300'
            : 'border-primary/40 bg-[#080c14]/85 text-primary'
        }`}
      >
        {breached ? (
          <ShieldAlert className="size-2.5 text-red-400" />
        ) : (
          <ShieldCheck className="size-2.5 text-primary" />
        )}
        <span>{breached ? 'Alerta de Saída' : 'Perímetro Ativo'}</span>
      </div>

      <div className="pointer-events-none absolute bottom-2 right-2">
        <span className="rounded border border-white/10 bg-[#080c14]/90 px-1.5 py-0.5 font-mono text-[0.56rem] font-semibold text-muted-foreground">
          Raio 500m
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------
   3. B2C — Bloqueio Remoto
------------------------------------------------------------------- */
function BloqueioVisual({ shouldAnimate }: VisualProps) {
  const id = useId();
  const [locked, setLocked] = useState(true);

  useEffect(() => {
    if (!shouldAnimate) return;
    const timer = setInterval(() => {
      setLocked((prev) => !prev);
    }, 2600);
    return () => clearInterval(timer);
  }, [shouldAnimate]);

  return (
    <div className="relative flex size-full flex-col justify-between overflow-hidden bg-[#080c14] p-2.5">
      <svg viewBox="0 0 244 132" className="pointer-events-none absolute inset-0 size-full" aria-hidden="true">
        <defs>
          <MiniGridDefs id={id} />
        </defs>
        <rect width="244" height="132" fill={`url(#mini-grid-${id})`} />
      </svg>

      {/* Top laser accent */}
      <motion.div
        animate={{ opacity: locked ? 1 : 0.25 }}
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-red-500 to-transparent"
      />

      {/* Header strip */}
      <div className="relative z-10 flex items-center justify-between">
        <span className="inline-flex items-center gap-1 rounded border border-white/10 bg-black/50 px-1.5 py-0.5 font-mono text-[0.56rem] font-bold text-muted-foreground">
          {locked ? '0 km/h' : '58 km/h'}
        </span>
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[0.55rem] font-bold uppercase tracking-wider transition-colors ${
            locked
              ? 'border-red-500/60 bg-red-500/15 text-red-300'
              : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
          }`}
        >
          <TacticalStatusDot tone={locked ? 'red' : 'emerald'} ping={shouldAnimate} className="scale-75" />
          <span>{locked ? 'Bloqueado' : 'Liberado'}</span>
        </span>
      </div>

      {/* Central Lock Shield */}
      <div className="relative z-10 flex flex-1 items-center justify-center">
        <motion.span
          animate={
            shouldAnimate
              ? { scale: locked ? [1, 1.45, 1.65] : [1, 1.25], opacity: locked ? [0.5, 0.18, 0] : [0.3, 0] }
              : { scale: 1.2, opacity: 0.2 }
          }
          transition={{ duration: 1.4, repeat: Infinity, ease: 'easeOut' }}
          className={`absolute size-11 rounded-full border ${
            locked ? 'border-red-500/70' : 'border-emerald-500/50'
          }`}
        />
        <motion.div
          animate={{
            scale: locked ? 1.04 : 0.96,
            borderColor: locked ? 'rgba(239,37,27,0.75)' : 'rgba(16,185,129,0.45)',
            backgroundColor: locked ? 'rgba(239,37,27,0.16)' : 'rgba(16,185,129,0.1)',
          }}
          transition={{ duration: 0.35 }}
          className="relative flex size-12 items-center justify-center rounded-2xl border shadow-[0_0_24px_rgba(239,37,27,0.3)]"
        >
          <Lock
            className={`size-5 transition-colors duration-300 ${
              locked ? 'text-red-400' : 'text-emerald-400'
            }`}
          />
        </motion.div>
      </div>

      {/* Bottom speed cut bar */}
      <div className="relative z-10 space-y-1">
        <div className="flex items-center justify-between text-[0.54rem] font-bold uppercase tracking-wider">
          <span className={locked ? 'text-red-400' : 'text-emerald-400'}>
            {locked ? 'Corte Confirmado' : 'Motor Operando'}
          </span>
          <span className="font-mono text-muted-foreground">2FA AES</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
          <motion.div
            animate={{ width: locked ? '0%' : '82%' }}
            transition={{ duration: 0.75, ease: EASE_OUT }}
            className="h-full rounded-full bg-gradient-to-r from-primary to-emerald-400"
          />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------
   4. B2C — Alertas de Movimento
------------------------------------------------------------------- */
function AlertasVisual({ shouldAnimate }: VisualProps) {
  const id = useId();
  return (
    <div className="relative flex size-full flex-col justify-between overflow-hidden bg-[#080c14] p-2.5">
      <svg viewBox="0 0 244 132" className="pointer-events-none absolute inset-0 size-full" aria-hidden="true">
        <defs>
          <MiniGridDefs id={id} />
        </defs>
        <rect width="244" height="132" fill={`url(#mini-grid-${id})`} />
        <g transform="translate(48, 86)">
          <circle r="12" fill="none" stroke="#ef251b" strokeWidth="1" opacity="0.5">
            {shouldAnimate && (
              <>
                <animate attributeName="r" values="8;30" dur="1.6s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.7;0" dur="1.6s" repeatCount="indefinite" />
              </>
            )}
          </circle>
          <circle r="12" fill="none" stroke="#f59e0b" strokeWidth="1" opacity="0.4">
            {shouldAnimate && (
              <>
                <animate attributeName="r" values="8;24" dur="1.6s" begin="0.5s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.65;0" dur="1.6s" begin="0.5s" repeatCount="indefinite" />
              </>
            )}
          </circle>
          <circle r="5.5" fill="#ef251b" stroke="#ffffff" strokeWidth="1.4" />
        </g>
      </svg>

      {/* Toast card styled after TelemetrySimulator breach notification */}
      <motion.div
        animate={shouldAnimate ? { y: [0, -2, 0] } : undefined}
        transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
        className="relative z-10 overflow-hidden rounded-lg border border-red-500/70 bg-[#140709]/95 p-2 shadow-[0_10px_24px_-6px_rgba(239,37,27,0.45)]"
      >
        <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-red-500 to-transparent" />
        <div className="flex items-start gap-2">
          <span className="flex size-6 flex-none items-center justify-center rounded-md border border-red-500/40 bg-red-500/20 text-red-400">
            <BellRing className={`size-3 ${shouldAnimate ? 'animate-bounce' : ''}`} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <span className="truncate text-[0.55rem] font-extrabold uppercase tracking-wider text-red-400">
                Alerta Instantâneo
              </span>
              <KeyRound className="size-2.5 text-amber-400" />
            </div>
            <p className="mt-0.5 truncate text-[0.62rem] font-semibold text-foreground">
              Ignição / Movimento
            </p>
          </div>
        </div>
      </motion.div>

      <div className="relative z-10 flex items-center justify-end gap-2">
        <span className="rounded border border-amber-500/35 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[0.54rem] font-bold uppercase text-amber-300">
          Sensor G
        </span>
        <MercosulPlateBadge plate="RID-9926" />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------
   5. B2C — Histórico de Rotas
------------------------------------------------------------------- */
function HistoricoVisual({ shouldAnimate }: VisualProps) {
  const id = useId();
  const routeD = 'M 26,86 C 64,86 72,36 118,36 C 162,36 170,74 218,52';

  return (
    <div className="relative flex size-full flex-col justify-between overflow-hidden bg-[#080c14]">
      <svg viewBox="0 0 244 132" className="absolute inset-0 size-full" aria-hidden="true">
        <defs>
          <MiniGridDefs id={id} />
        </defs>
        <rect width="244" height="132" fill="#080c14" />
        <rect width="244" height="132" fill={`url(#mini-grid-${id})`} />

        {/* Subtle road guides */}
        <path d="M 0,86 L 244,86 M 0,36 L 244,36 M 118,0 L 118,132" stroke="#151c29" strokeWidth="10" />

        {/* Full traveled route */}
        <path d={routeD} fill="none" stroke="rgba(239,37,27,0.35)" strokeWidth="3" strokeLinecap="round" />

        {/* Active replay trail */}
        <motion.path
          d={routeD}
          fill="none"
          stroke="#ef251b"
          strokeWidth="3"
          strokeLinecap="round"
          initial={{ pathLength: 0.15 }}
          animate={shouldAnimate ? { pathLength: [0.05, 1] } : { pathLength: 0.75 }}
          transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
        />

        {/* 3 timed waypoints */}
        <g transform="translate(26, 86)">
          <circle r="4.5" fill="#10b981" stroke="#fff" strokeWidth="1.2" />
          <text x="0" y="-9" fill="#a7f3d0" fontSize="6" fontWeight="700" fontFamily="ui-monospace, monospace" textAnchor="middle">
            08:15
          </text>
        </g>
        <g transform="translate(118, 36)">
          <circle r="4.5" fill="#f59e0b" stroke="#fff" strokeWidth="1.2" />
          <text x="0" y="-9" fill="#fde68a" fontSize="6" fontWeight="700" fontFamily="ui-monospace, monospace" textAnchor="middle">
            08:42
          </text>
        </g>
        <g transform="translate(218, 52)">
          <circle r="4.5" fill="#ef251b" stroke="#fff" strokeWidth="1.2" />
          <text x="0" y="-9" fill="#fecaca" fontSize="6" fontWeight="700" fontFamily="ui-monospace, monospace" textAnchor="middle">
            09:10
          </text>
        </g>

        {/* Replay dot */}
        <g>
          {shouldAnimate && (
            <animateMotion dur="4.2s" repeatCount="indefinite" path={routeD} />
          )}
          <circle r="5.5" fill="#ff4d40" stroke="#fff" strokeWidth="1.5" />
        </g>
      </svg>

      {/* Bottom timeline scrubber */}
      <div className="pointer-events-none relative z-10 mt-auto border-t border-white/[0.08] bg-[#080c14]/90 px-2.5 py-1.5 backdrop-blur-sm">
        <div className="flex items-center justify-between text-[0.54rem] font-bold uppercase tracking-wider text-muted-foreground">
          <span className="inline-flex items-center gap-1 text-foreground">
            <Compass className="size-2.5 text-primary" />
            Replay da Rota
          </span>
          <span className="font-mono text-primary">38,4 km</span>
        </div>
        <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/10">
          <motion.div
            initial={{ width: '10%' }}
            animate={shouldAnimate ? { width: ['8%', '100%'] } : { width: '75%' }}
            transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
            className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-amber-400 to-primary"
          />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------
   6. B2B — Financeiro Integrado
------------------------------------------------------------------- */
function FinanceiroVisual({ shouldAnimate }: VisualProps) {
  const id = useId();
  const bars = [34, 52, 46, 68, 62, 86];

  return (
    <div className="relative flex size-full flex-col justify-between overflow-hidden bg-[#080c14] p-2.5">
      <svg viewBox="0 0 244 132" className="pointer-events-none absolute inset-0 size-full" aria-hidden="true">
        <defs>
          <MiniGridDefs id={id} />
        </defs>
        <rect width="244" height="132" fill={`url(#mini-grid-${id})`} />
      </svg>

      {/* Top HUD */}
      <div className="relative z-10 flex items-center justify-between">
        <span className="inline-flex items-center gap-1 text-[0.55rem] font-bold uppercase tracking-wider text-muted-foreground">
          <Wallet className="size-2.5 text-primary" />
          Fluxo Mensal
        </span>
        <span className="rounded-full border border-emerald-500/35 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[0.54rem] font-bold text-emerald-300">
          98.4% Pago
        </span>
      </div>

      {/* Animated Bars + Trend Line */}
      <div className="relative z-10 flex h-12 items-end gap-1.5 px-1 pt-2">
        {bars.map((height, idx) => (
          <motion.div
            key={height}
            initial={{ height: `${Math.round(height * 0.45)}%` }}
            animate={
              shouldAnimate
                ? { height: [`${Math.round(height * 0.65)}%`, `${height}%`, `${Math.round(height * 0.78)}%`] }
                : { height: `${height}%` }
            }
            transition={{
              duration: 2.8,
              delay: idx * 0.14,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
            className={`flex-1 rounded-t-sm ${
              idx === bars.length - 1
                ? 'bg-gradient-to-t from-primary/60 to-primary shadow-[0_0_12px_rgba(239,37,27,0.45)]'
                : 'bg-gradient-to-t from-white/10 to-white/30'
            }`}
          />
        ))}
      </div>

      {/* Floating invoice confirmation */}
      <motion.div
        animate={shouldAnimate ? { y: [0, -1.5, 0] } : undefined}
        transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
        className="relative z-10 flex items-center justify-between rounded-lg border border-emerald-500/35 bg-[#091612]/95 px-2 py-1.5"
      >
        <div className="min-w-0">
          <p className="truncate text-[0.56rem] font-bold text-foreground">Mensalidade • R$ 89,90</p>
          <p className="text-[0.5rem] text-muted-foreground">Cobrança recorrente</p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[0.52rem] font-bold uppercase text-emerald-300">
          <CheckCircle2 className="size-2.5" />
          PIX
        </span>
      </motion.div>
    </div>
  );
}

/* ------------------------------------------------------------------
   7. B2B — Gestão de Clientes
------------------------------------------------------------------- */
function ClientesVisual({ shouldAnimate }: VisualProps) {
  const id = useId();
  const rows = [
    { plate: 'RID-9926', delay: 0 },
    { plate: 'ONR-4812', delay: 0.45 },
    { plate: 'FLT-3041', delay: 0.9 },
  ];

  return (
    <div className="relative flex size-full items-center gap-2 overflow-hidden bg-[#080c14] p-2.5">
      <svg viewBox="0 0 244 132" className="pointer-events-none absolute inset-0 size-full" aria-hidden="true">
        <defs>
          <MiniGridDefs id={id} />
        </defs>
        <rect width="244" height="132" fill={`url(#mini-grid-${id})`} />
        <path
          d="M 52,66 L 86,28 M 52,66 L 86,66 M 52,66 L 86,104"
          stroke="rgba(239,37,27,0.45)"
          strokeWidth="1.2"
          strokeDasharray="3 3"
        />
      </svg>

      {/* Central Users Hub */}
      <div className="relative z-10 flex size-11 flex-none items-center justify-center rounded-xl border border-primary/45 bg-primary/15 text-primary shadow-[0_0_20px_rgba(239,37,27,0.28)]">
        <Users className="size-5" />
      </div>

      {/* Stacked Contracts */}
      <div className="relative z-10 flex flex-1 flex-col gap-1.5">
        {rows.map((row) => (
          <motion.div
            key={row.plate}
            animate={
              shouldAnimate
                ? { borderColor: ['rgba(255,255,255,0.08)', 'rgba(16,185,129,0.55)', 'rgba(255,255,255,0.08)'] }
                : undefined
            }
            transition={{ duration: 2.6, delay: row.delay, repeat: Infinity, ease: 'easeInOut' }}
            className="flex items-center justify-between rounded-lg border border-white/[0.08] bg-card/80 px-2 py-1"
          >
            <MercosulPlateBadge plate={row.plate} />
            <span className="inline-flex items-center gap-1 text-[0.52rem] font-bold uppercase text-emerald-400">
              <span className="size-1.5 rounded-full bg-emerald-400" />
              Ativo
            </span>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------
   8. B2B — Central de Ocorrências
------------------------------------------------------------------- */
function OcorrenciasVisual({ shouldAnimate }: VisualProps) {
  const id = useId();
  const [resolved, setResolved] = useState(false);

  useEffect(() => {
    if (!shouldAnimate) return;
    const timer = setInterval(() => {
      setResolved((prev) => !prev);
    }, 2400);
    return () => clearInterval(timer);
  }, [shouldAnimate]);

  return (
    <div className="relative size-full overflow-hidden bg-[#080c14]">
      <svg viewBox="0 0 244 132" className="absolute inset-0 size-full" aria-hidden="true">
        <defs>
          <MiniGridDefs id={id} />
        </defs>
        <rect width="244" height="132" fill="#080c14" />
        <rect width="244" height="132" fill={`url(#mini-grid-${id})`} />
        <circle cx="122" cy="66" r="46" fill="none" stroke="#1d273a" strokeWidth="0.9" />
        <circle cx="122" cy="66" r="28" fill="none" stroke="#1d273a" strokeWidth="0.9" strokeDasharray="3 3" />

        {/* Rotating radar sweep */}
        <motion.g
          style={{ transformOrigin: '122px 66px' }}
          animate={shouldAnimate ? { rotate: 360 } : undefined}
          transition={{ duration: 4.5, repeat: Infinity, ease: 'linear' }}
        >
          <path d="M 122,66 L 122,20 A 46,46 0 0 1 162,43 Z" fill="rgba(239,37,27,0.16)" />
          <line x1="122" y1="66" x2="122" y2="20" stroke="#ef251b" strokeWidth="1.2" opacity="0.7" />
        </motion.g>

        {/* Dispatch vector */}
        <motion.line
          x1="46"
          y1="66"
          x2="180"
          y2="48"
          stroke={resolved ? '#10b981' : '#ef251b'}
          strokeWidth="1.5"
          strokeDasharray="4 3"
          animate={{ opacity: 0.9 }}
        />
      </svg>

      {/* Headset Central Node */}
      <div className="pointer-events-none absolute left-4 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-xl border border-primary/45 bg-[#080c14]/90 text-primary shadow-[0_0_18px_rgba(239,37,27,0.3)]">
        <Headset className="size-4" />
      </div>

      {/* Occurrence Pin */}
      <motion.div
        animate={{
          borderColor: resolved ? 'rgba(16,185,129,0.75)' : 'rgba(239,37,27,0.8)',
          backgroundColor: resolved ? 'rgba(6,40,30,0.9)' : 'rgba(40,10,12,0.9)',
        }}
        className="pointer-events-none absolute right-5 top-6 flex size-9 items-center justify-center rounded-full border shadow-lg"
      >
        {resolved ? (
          <ShieldCheck className="size-4 text-emerald-400" />
        ) : (
          <ShieldAlert className="size-4 text-red-400" />
        )}
      </motion.div>

      <div className="pointer-events-none absolute bottom-2 left-2 right-2 flex items-center justify-between">
        <span
          className={`rounded-full border px-2 py-0.5 text-[0.54rem] font-bold uppercase tracking-wider ${
            resolved
              ? 'border-emerald-500/40 bg-emerald-950/90 text-emerald-300'
              : 'border-red-500/50 bg-red-950/90 text-red-300'
          }`}
        >
          {resolved ? 'Atendido' : 'Em Aberto'}
        </span>
        <span className="rounded border border-white/10 bg-[#080c14]/90 px-1.5 py-0.5 font-mono text-[0.54rem] font-bold text-foreground">
          SLA • 18s
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------
   9. B2B — Plataforma White-Label
------------------------------------------------------------------- */
function WhiteLabelVisual({ shouldAnimate }: VisualProps) {
  const [themeIdx, setThemeIdx] = useState(0);

  useEffect(() => {
    if (!shouldAnimate) return;
    const timer = setInterval(() => {
      setThemeIdx((prev) => (prev + 1) % WHITELABEL_THEMES.length);
    }, 2200);
    return () => clearInterval(timer);
  }, [shouldAnimate]);

  const theme = WHITELABEL_THEMES[themeIdx];

  return (
    <div className="relative flex size-full flex-col justify-between overflow-hidden bg-[#080c14] p-2.5">
      {/* Mini branded app header */}
      <div className="flex items-center justify-between rounded-lg border border-white/[0.08] bg-card/85 px-2 py-1.5">
        <div className="flex items-center gap-1.5">
          <span
            className="size-3 rounded-sm transition-colors duration-500"
            style={{ backgroundColor: theme.color, boxShadow: `0 0 10px ${theme.color}90` }}
          />
          <span className="text-[0.6rem] font-bold text-foreground">{theme.name}</span>
        </div>
        <span className="font-mono text-[0.5rem] text-muted-foreground">{theme.domain}</span>
      </div>

      {/* Center branded map pin preview */}
      <div className="relative flex flex-1 items-center justify-center">
        <span
          className="absolute size-12 rounded-full blur-xl transition-colors duration-500"
          style={{ backgroundColor: `${theme.color}40` }}
        />
        <div
          className="relative flex items-center gap-2 rounded-xl border bg-[#0b101a]/90 px-3 py-1.5 transition-colors duration-500"
          style={{ borderColor: `${theme.color}80` }}
        >
          <span
            className="size-2.5 rounded-full transition-colors duration-500"
            style={{ backgroundColor: theme.color }}
          />
          <span className="text-[0.6rem] font-bold uppercase tracking-wider text-foreground">
            Sua Marca
          </span>
        </div>
      </div>

      {/* Color swatch dots */}
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1 text-[0.54rem] font-bold uppercase tracking-wider text-muted-foreground">
          <Palette className="size-2.5 text-primary" />
          Tema Ativo
        </span>
        <div className="flex items-center gap-1.5">
          {WHITELABEL_THEMES.map((item, idx) => (
            <span
              key={item.name}
              className={`size-2.5 rounded-full transition-transform duration-300 ${
                idx === themeIdx ? 'scale-125 ring-1 ring-white' : 'opacity-45'
              }`}
              style={{ backgroundColor: item.color }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------
   10. B2B — Controle de Equipamentos
------------------------------------------------------------------- */
function DispositivosVisual({ shouldAnimate }: VisualProps) {
  const slots = [
    { label: 'GT06-01', bars: 4, delay: 0 },
    { label: 'GT06-02', bars: 3, delay: 0.35 },
    { label: 'GT06-03', bars: 4, delay: 0.7 },
  ];

  return (
    <div className="relative flex size-full flex-col justify-between overflow-hidden bg-[#080c14] p-2.5">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1 text-[0.55rem] font-bold uppercase tracking-wider text-muted-foreground">
          <Router className="size-2.5 text-primary" />
          Gateway M2M
        </span>
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[0.52rem] font-bold text-emerald-300">
          <TacticalStatusDot tone="emerald" ping={shouldAnimate} className="scale-75" />
          99.98%
        </span>
      </div>

      {/* Tracker hardware slots */}
      <div className="space-y-1.5">
        {slots.map((slot) => (
          <div
            key={slot.label}
            className="flex items-center justify-between rounded-md border border-white/[0.08] bg-card/80 px-2 py-1"
          >
            <div className="flex items-center gap-1.5">
              <motion.span
                animate={shouldAnimate ? { opacity: [0.4, 1, 0.4] } : undefined}
                transition={{ duration: 1.6, delay: slot.delay, repeat: Infinity }}
                className="size-1.5 rounded-full bg-emerald-400"
              />
              <span className="font-mono text-[0.56rem] font-bold text-foreground">
                {slot.label}
              </span>
            </div>

            {/* 4-bar signal meter */}
            <div className="flex items-end gap-0.5">
              {[1, 2, 3, 4].map((bar) => (
                <motion.span
                  key={bar}
                  animate={
                    shouldAnimate && bar <= slot.bars
                      ? { opacity: [0.45, 1, 0.45] }
                      : undefined
                  }
                  transition={{ duration: 1.4, delay: slot.delay + bar * 0.12, repeat: Infinity }}
                  style={{ height: `${bar * 2.5 + 3}px` }}
                  className={`w-1 rounded-[1px] ${
                    bar <= slot.bars ? 'bg-emerald-400' : 'bg-white/15'
                  }`}
                />
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="relative h-1 overflow-hidden rounded-full bg-white/[0.08]">
        <motion.div
          animate={shouldAnimate ? { x: ['-100%', '220%'] } : undefined}
          transition={{ duration: 1.8, repeat: Infinity, ease: 'linear' }}
          className="h-full w-1/3 rounded-full bg-gradient-to-r from-transparent via-primary to-transparent"
        />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------
   11. B2B — Acessos da Equipe
------------------------------------------------------------------- */
function PermissoesVisual({ shouldAnimate }: VisualProps) {
  const roles = [
    { role: 'Gestor', allowed: true },
    { role: 'Operador', allowed: true },
    { role: 'Técnico', allowed: false },
  ];

  return (
    <div className="relative flex size-full flex-col justify-between overflow-hidden bg-[#080c14] p-2.5">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1 text-[0.55rem] font-bold uppercase tracking-wider text-muted-foreground">
          <UserCheck className="size-2.5 text-primary" />
          Perfis RBAC
        </span>
        <span className="font-mono text-[0.52rem] text-muted-foreground">3 níveis</span>
      </div>

      <div className="relative space-y-1.5">
        {/* Scanning highlight bar */}
        {shouldAnimate && (
          <motion.div
            animate={{ y: [0, 56, 0] }}
            transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none absolute inset-x-0 top-0 z-0 h-6 rounded-md bg-primary/15 blur-[1px]"
          />
        )}

        {roles.map((item) => (
          <div
            key={item.role}
            className="relative z-10 flex items-center justify-between rounded-md border border-white/[0.08] bg-card/75 px-2 py-1"
          >
            <span className="text-[0.6rem] font-bold text-foreground">{item.role}</span>
            {item.allowed ? (
              <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[0.5rem] font-bold uppercase text-emerald-300">
                <CheckCircle2 className="size-2.5" />
                Total
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded bg-red-500/15 px-1.5 py-0.5 text-[0.5rem] font-bold uppercase text-red-300">
                <Lock className="size-2.5" />
                Restrito
              </span>
            )}
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between text-[0.5rem] font-mono text-muted-foreground/80">
        <span>Auditoria ativa</span>
        <span className="text-primary">AES-256</span>
      </div>
    </div>
  );
}

const VISUAL_MAP: Record<FeatureVisualId, (props: VisualProps) => ReactNode> = {
  'b2c-rastreamento': RastreamentoVisual,
  'b2c-cerca': CercaVisual,
  'b2c-bloqueio': BloqueioVisual,
  'b2c-alertas': AlertasVisual,
  'b2c-historico': HistoricoVisual,
  'b2b-financeiro': FinanceiroVisual,
  'b2b-clientes': ClientesVisual,
  'b2b-ocorrencias': OcorrenciasVisual,
  'b2b-whitelabel': WhiteLabelVisual,
  'b2b-dispositivos': DispositivosVisual,
  'b2b-permissoes': PermissoesVisual,
};

export interface FeatureCardVisualProps {
  featureId: FeatureVisualId;
  isActive: boolean;
}

export function FeatureCardVisual({ featureId, isActive }: FeatureCardVisualProps) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: '80px' });
  const prefersReduced = useReducedMotion();
  const shouldAnimate = inView && !prefersReduced;
  const Visual = VISUAL_MAP[featureId];

  return (
    <div
      ref={ref}
      className={`relative h-[140px] w-full flex-none overflow-hidden rounded-xl border bg-[#080c14] select-none transition-all duration-300 sm:h-[132px] sm:w-[228px] md:w-[252px] xl:w-[272px] ${
        isActive
          ? 'border-primary/45 shadow-[0_0_25px_-8px_rgba(239,37,27,0.35)]'
          : 'border-white/[0.08] group-hover:border-white/20'
      }`}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />
      <Visual active={isActive} shouldAnimate={shouldAnimate} />
    </div>
  );
}

/* ------------------------------------------------------------------
   Sticky Spotlight Map Stage (B2C live CityMapSimulator / B2B Fleet Stage)
------------------------------------------------------------------- */
const B2B_STAGE_META: Record<
  Extract<FeatureVisualId, `b2b-${string}`>,
  { topLabel: string; topBadge: string; bottomLeft: string; bottomRight: string; tone: 'red' | 'emerald' | 'amber' | 'blue' }
> = {
  'b2b-financeiro': {
    topLabel: 'Faturamento Recorrente',
    topBadge: '98.4% Pago',
    bottomLeft: 'Cobrança automática PIX / Boleto',
    bottomRight: 'Financeiro',
    tone: 'emerald',
  },
  'b2b-clientes': {
    topLabel: 'Carteira Ativa',
    topBadge: '342 Clientes',
    bottomLeft: '1.180 veículos vinculados',
    bottomRight: 'CRM',
    tone: 'emerald',
  },
  'b2b-ocorrencias': {
    topLabel: 'Central 24h',
    topBadge: 'SLA 18s',
    bottomLeft: 'Despacho tático em tempo real',
    bottomRight: 'Alertas',
    tone: 'red',
  },
  'b2b-whitelabel': {
    topLabel: 'Sua Marca Própria',
    topBadge: 'White-Label',
    bottomLeft: 'Domínio, logo e cores exclusivas',
    bottomRight: 'Custom',
    tone: 'blue',
  },
  'b2b-dispositivos': {
    topLabel: 'M2M Multi-Operadora',
    topBadge: '99.98% Online',
    bottomLeft: 'Telemetria contínua GT06 / 4G',
    bottomRight: 'Hardware',
    tone: 'emerald',
  },
  'b2b-permissoes': {
    topLabel: 'Controle RBAC',
    topBadge: '3 Perfis',
    bottomLeft: 'Gestor • Operador • Técnico',
    bottomRight: 'Acesso',
    tone: 'amber',
  },
};

function B2BCommandStage({ activeFeatureId }: { activeFeatureId: FeatureVisualId }) {
  const prefersReduced = useReducedMotion();
  const [wlIdx, setWlIdx] = useState(0);

  const isWhiteLabel = activeFeatureId === 'b2b-whitelabel';

  useEffect(() => {
    if (!isWhiteLabel || prefersReduced) return;
    const timer = setInterval(() => {
      setWlIdx((prev) => (prev + 1) % WHITELABEL_THEMES.length);
    }, 2200);
    return () => clearInterval(timer);
  }, [isWhiteLabel, prefersReduced]);

  const accentColor = isWhiteLabel ? WHITELABEL_THEMES[wlIdx].color : '#ef251b';
  const meta =
    B2B_STAGE_META[activeFeatureId as Extract<FeatureVisualId, `b2b-${string}`>] ??
    B2B_STAGE_META['b2b-financeiro'];

  const routes = [
    { d: PAULISTA_LOOP_ROUTE, dur: '11s', color: accentColor },
    { d: JARDINS_PATROL_ROUTE, dur: '13s', color: '#10b981' },
    { d: CONSOLACAO_EXPRESS_ROUTE, dur: '15s', color: '#f59e0b' },
  ];

  return (
    <div className="relative h-52 w-full overflow-hidden rounded-2xl border border-white/[0.08] bg-[#080c14] shadow-[0_24px_60px_-24px_rgba(0,0,0,0.85)] sm:h-60 xl:h-64">
      <CityMapBackdrop showLabels={false} accentColor={accentColor}>
        {routes.map((route, idx) => (
          <g key={route.dur}>
            <path
              d={route.d}
              fill="none"
              stroke={route.color}
              strokeOpacity="0.35"
              strokeWidth="2.2"
              strokeDasharray="6 4"
            />
            <g>
              {!prefersReduced && (
                <animateMotion dur={route.dur} repeatCount="indefinite" path={route.d} />
              )}
              <circle r="11" fill={route.color} opacity="0.22">
                {!prefersReduced && (
                  <>
                    <animate attributeName="r" values="7;18" dur={`${1.2 + idx * 0.2}s`} repeatCount="indefinite" />
                    <animate attributeName="opacity" values="0.6;0" dur={`${1.2 + idx * 0.2}s`} repeatCount="indefinite" />
                  </>
                )}
              </circle>
              <circle r="6" fill={route.color} stroke="#ffffff" strokeWidth="1.5" />
            </g>
          </g>
        ))}
      </CityMapBackdrop>

      {/* Top HUD Bar */}
      <div className="pointer-events-none absolute left-3 right-3 top-3 z-20 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 rounded-full border border-white/15 bg-[#080c14]/85 px-2.5 py-1 text-[0.6rem] font-bold uppercase tracking-wider text-foreground backdrop-blur-md">
          <TacticalStatusDot tone={meta.tone} ping={!prefersReduced} className="scale-90" />
          <span>{meta.topLabel}</span>
        </div>

        <AnimatePresence mode="wait">
          <motion.span
            key={meta.topBadge}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.2 }}
            className="rounded border border-primary/40 bg-[#080c14]/85 px-2 py-0.5 font-mono text-[0.6rem] font-bold text-primary backdrop-blur-md"
            style={isWhiteLabel ? { borderColor: `${accentColor}80`, color: accentColor } : undefined}
          >
            {meta.topBadge}
          </motion.span>
        </AnimatePresence>
      </div>

      {/* Bottom HUD Bar */}
      <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-20 flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#080c14]/90 px-3 py-2 backdrop-blur-md">
        <span className="truncate text-xs font-semibold text-foreground">{meta.bottomLeft}</span>
        <span className="shrink-0 rounded bg-secondary px-2 py-0.5 font-mono text-[0.58rem] font-bold uppercase tracking-wider text-muted-foreground">
          {meta.bottomRight}
        </span>
      </div>
    </div>
  );
}

export interface FeatureSpotlightStageProps {
  contextId: 'b2c' | 'b2b';
  activeFeatureId: FeatureVisualId;
}

export function FeatureSpotlightStage({
  contextId,
  activeFeatureId,
}: FeatureSpotlightStageProps) {
  if (contextId === 'b2b') {
    return <B2BCommandStage activeFeatureId={activeFeatureId} />;
  }

  const isLocked = activeFeatureId === 'b2c-bloqueio';
  const isGeofenceActive =
    activeFeatureId === 'b2c-cerca' || activeFeatureId === 'b2c-alertas';
  const trailHistoryMode = activeFeatureId === 'b2c-historico';

  return (
    <CityMapSimulator
      className="h-52 w-full rounded-2xl border border-white/[0.08] shadow-[0_24px_60px_-24px_rgba(0,0,0,0.85)] sm:h-60 xl:h-64"
      vehicleType="moto"
      vehiclePlate="RID-9926"
      isLocked={isLocked}
      isGeofenceActive={isGeofenceActive}
      trailHistoryMode={trailHistoryMode}
      showLabels={false}
      showHud={{
        geofencePill: activeFeatureId !== 'b2c-alertas',
        speedBeacon: true,
        bottomBar: false,
      }}
      extraHudOverlay={
        activeFeatureId === 'b2c-alertas' ? (
          <div className="pointer-events-none absolute left-3 top-3 z-20 flex items-center gap-1.5 rounded-full border border-amber-500/60 bg-[#181006]/90 px-2.5 py-1 text-[0.6rem] font-bold uppercase tracking-wider text-amber-300 shadow-[0_0_16px_rgba(245,158,11,0.3)] backdrop-blur-md">
            <BellRing className="size-3 animate-bounce text-amber-400" />
            <span>Sensor G &amp; Ignição Ativos</span>
          </div>
        ) : undefined
      }
    />
  );
}
