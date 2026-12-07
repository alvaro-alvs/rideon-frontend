'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Activity, Cpu, Globe, Layers, Network, Palette, Server, Sparkles, Zap } from 'lucide-react';

const brands = [
  { name: 'RideOn', domain: 'app.rideon.com.br', color: '#ef251b' },
  { name: 'Fleetix', domain: 'rastreio.fleetix.com', color: '#3b82f6' },
  { name: 'Motora', domain: 'painel.motora.app', color: '#10b981' },
  { name: 'Vortex', domain: 'track.vortex.io', color: '#f59e0b' },
];

const capabilities = [
  { icon: Palette, label: 'Sua marca, cores e logo' },
  { icon: Globe, label: 'Domínio próprio' },
  { icon: Layers, label: 'Multi-tenant isolado' },
  { icon: Network, label: 'API & Webhooks abertos' },
];

const cardBase =
  'relative overflow-hidden rounded-[2rem] bg-gradient-to-b from-white/[0.045] to-white/[0.012] p-8 sm:p-10 transition-colors duration-500 hover:from-white/[0.06]';

function useBrandCycle(interval = 3200) {
  const [index, setIndex] = useState(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % brands.length), interval);
    return () => clearInterval(id);
  }, [interval, reduce]);
  return brands[index];
}

function BrandPreview() {
  const brand = useBrandCycle();
  const reduce = useReducedMotion();

  return (
    <motion.div
      animate={reduce ? undefined : { y: [0, -6, 0] }}
      transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
      className="relative mx-auto w-full max-w-sm"
    >
      <motion.div
        aria-hidden
        className="absolute -inset-10 rounded-full blur-3xl"
        animate={{ backgroundColor: brand.color, opacity: 0.18 }}
        transition={{ duration: 1.2 }}
      />
      <div className="relative rounded-[1.75rem] bg-[#141416]/90 p-5 shadow-2xl shadow-black/40 backdrop-blur-xl">
        <div className="flex items-center gap-3 rounded-2xl bg-white/[0.04] px-4 py-3">
          <motion.span
            className="flex size-9 items-center justify-center rounded-xl text-sm font-black text-white"
            animate={{ backgroundColor: brand.color }}
            transition={{ duration: 0.8 }}
          >
            <AnimatePresence mode="wait">
              <motion.span
                key={brand.name}
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.6 }}
                transition={{ duration: 0.35 }}
              >
                {brand.name[0]}
              </motion.span>
            </AnimatePresence>
          </motion.span>
          <div className="min-w-0 flex-1">
            <AnimatePresence mode="wait">
              <motion.div
                key={brand.name}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.35 }}
              >
                <p className="text-sm font-bold text-foreground">{brand.name}</p>
                <p className="truncate text-[0.7rem] text-muted-foreground">{brand.domain}</p>
              </motion.div>
            </AnimatePresence>
          </div>
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400/60" />
            <span className="relative inline-flex size-2 rounded-full bg-emerald-400" />
          </span>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-3">
          {['Online', 'Em rota', 'Alertas'].map((label, i) => (
            <div key={label} className="rounded-2xl bg-white/[0.03] px-3 py-3">
              <p className="text-[0.62rem] uppercase tracking-wider text-muted-foreground">{label}</p>
              <p className="mt-1 text-lg font-bold text-foreground">{[128, 42, 3][i]}</p>
            </div>
          ))}
        </div>

        <div className="mt-4 flex h-20 items-end gap-1.5 rounded-2xl bg-white/[0.03] p-3">
          {Array.from({ length: 14 }).map((_, i) => (
            <motion.span
              key={i}
              className="flex-1 rounded-full"
              style={{ height: `${30 + ((i * 37) % 60)}%` }}
              animate={{
                backgroundColor: brand.color,
                opacity: reduce ? 0.7 : [0.35, 0.85, 0.35],
              }}
              transition={{
                backgroundColor: { duration: 0.8 },
                opacity: { duration: 2.8, repeat: Infinity, delay: i * 0.12, ease: 'easeInOut' },
              }}
            />
          ))}
        </div>

        <motion.button
          type="button"
          tabIndex={-1}
          className="mt-4 w-full rounded-2xl py-3 text-xs font-bold uppercase tracking-wider text-white"
          animate={{ backgroundColor: brand.color }}
          transition={{ duration: 0.8 }}
        >
          Ver frota
        </motion.button>
      </div>
    </motion.div>
  );
}

function SignalWave() {
  const reduce = useReducedMotion();
  return (
    <svg viewBox="0 0 300 80" className="h-20 w-full" fill="none" aria-hidden>
      <motion.path
        d="M0 40 C 30 40, 40 12, 70 12 S 110 68, 140 68 S 180 20, 210 20 S 260 52, 300 40"
        stroke="url(#wave)"
        strokeWidth="2.5"
        strokeLinecap="round"
        initial={{ pathLength: 0, opacity: 0.4 }}
        animate={reduce ? { pathLength: 1, opacity: 1 } : { pathLength: [0, 1, 1], opacity: [0.4, 1, 0] }}
        transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
      />
      <defs>
        <linearGradient id="wave" x1="0" x2="300" y1="0" y2="0" gradientUnits="userSpaceOnUse">
          <stop stopColor="var(--primary)" stopOpacity="0" />
          <stop offset="0.5" stopColor="var(--primary)" />
          <stop offset="1" stopColor="var(--primary)" stopOpacity="0.2" />
        </linearGradient>
      </defs>
    </svg>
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

      <div className="mx-auto max-w-7xl px-5 lg:px-8">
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
          <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            Lance sua própria plataforma de rastreamento e telemetria em dias, não em meses. Toda a infraestrutura
            RideOn — hardware, nuvem e aplicativos — entregue com a identidade da sua empresa.
          </p>
        </motion.div>

        {/* Bento */}
        <div className="mt-16 grid gap-5 lg:mt-20 lg:grid-cols-3">
          {/* White-label preview */}
          <motion.div
            {...fadeUp}
            transition={{ duration: 0.6 }}
            className={`${cardBase} grid items-center gap-10 lg:col-span-2 lg:grid-cols-2`}
          >
            <div>
              <span className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Palette className="size-5" />
              </span>
              <h3 className="mt-6 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Uma plataforma, infinitas marcas
              </h3>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground sm:text-base">
                Painel web, app mobile e notificações personalizados com seu logo, paleta e domínio. Seus clientes
                enxergam apenas a sua marca.
              </p>
              <ul className="mt-8 grid gap-3 sm:grid-cols-2">
                {capabilities.map(({ icon: Icon, label }) => (
                  <li
                    key={label}
                    className="flex items-center gap-3 rounded-2xl bg-white/[0.03] px-4 py-3 text-xs font-medium text-foreground/90 sm:text-sm"
                  >
                    <Icon className="size-4 shrink-0 text-primary" />
                    {label}
                  </li>
                ))}
              </ul>
            </div>
            <BrandPreview />
          </motion.div>

          {/* Tecnologia de ponta */}
          <motion.div {...fadeUp} transition={{ duration: 0.6, delay: 0.1 }} className={`${cardBase} flex flex-col`}>
            <span className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Cpu className="size-5" />
            </span>
            <h3 className="mt-6 text-2xl font-bold tracking-tight text-foreground">Tecnologia de ponta</h3>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              Telemetria em tempo real, detecção inteligente de eventos e atualizações remotas (OTA) do hardware.
            </p>
            <div className="mt-auto pt-8">
              <SignalWave />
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

          {/* Disponibilidade */}
          <motion.div {...fadeUp} transition={{ duration: 0.6, delay: 0.15 }} className={`${cardBase} flex flex-col`}>
            <div className="flex items-center justify-between">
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
            <h3 className="mt-6 text-2xl font-bold tracking-tight text-foreground">Disponibilidade 24/7</h3>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              Arquitetura redundante com failover automático e monitoramento contínuo para sua operação nunca parar.
            </p>
            <div className="mt-auto pt-8">
              <div className="flex items-baseline gap-2">
                <span className="text-5xl font-black tracking-tighter text-foreground">99,9%</span>
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">SLA uptime</span>
              </div>
              <div className="mt-5">
                <UptimeBars />
              </div>
            </div>
          </motion.div>

          {/* Infraestrutura escalável */}
          <motion.div
            {...fadeUp}
            transition={{ duration: 0.6, delay: 0.2 }}
            className={`${cardBase} grid items-end gap-10 lg:col-span-2 lg:grid-cols-2`}
          >
            <div>
              <span className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Server className="size-5" />
              </span>
              <h3 className="mt-6 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Infraestrutura que escala com você
              </h3>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground sm:text-base">
                Do primeiro veículo a milhares de dispositivos simultâneos. Processamento distribuído em nuvem,
                autoescalonamento e dados isolados por tenant.
              </p>
              <div className="mt-8 grid grid-cols-3 gap-3">
                {[
                  { value: '<1s', label: 'Latência' },
                  { value: '∞', label: 'Dispositivos' },
                  { value: 'Auto', label: 'Scaling' },
                ].map((s) => (
                  <div key={s.label} className="rounded-2xl bg-white/[0.03] px-4 py-4">
                    <p className="text-xl font-black tracking-tight text-foreground">{s.value}</p>
                    <p className="mt-1 text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground">
                      {s.label}
                    </p>
                  </div>
                ))}
              </div>
            </div>
            <div className="relative">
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
