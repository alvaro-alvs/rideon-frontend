'use client';

import { motion, useReducedMotion } from 'motion/react';
import {
  Activity,
  Cpu,
  Globe,
  Layers,
  Network,
  Palette,
  Server,
  Sparkles,
} from 'lucide-react';

import {
  AvailabilityCard,
  InfrastructureScaleCard,
  TelemetryEngineCard,
  WhiteLabelPortalCard,
} from './white-label-visuals';

const capabilities = [
  { icon: Palette, label: 'Sua marca, cores e logo' },
  { icon: Globe, label: 'Domínio próprio' },
  { icon: Layers, label: 'Multi-tenant isolado' },
  { icon: Network, label: 'API & Webhooks abertos' },
];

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
              <WhiteLabelPortalCard />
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
                Telemetria em tempo real, motor inteligente de regras e comandos bidirecionais remotos para o hardware.
              </p>
              <div className="mt-8">
                <TelemetryEngineCard />
                <div className="mt-4 flex flex-wrap gap-2">
                  {['GT06 / 4G LTE', 'GNSS + Ignição ACC', 'Regras & Ocorrências'].map((t) => (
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
              <div className="mt-8">
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <span className="text-5xl font-black tracking-tighter text-foreground sm:text-6xl">
                    99,9%
                  </span>
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    SLA uptime
                  </span>
                </div>
                <div className="mt-5">
                  <AvailabilityCard />
                </div>
              </div>
            </motion.div>
          </div>

          {/* Band 3: Infraestrutura escalável */}
          <motion.div
            {...fadeUp}
            transition={{ duration: 0.6, delay: 0.18 }}
            className="grid items-center gap-10 border-t border-white/[0.07] pt-12 lg:grid-cols-12 lg:gap-14 lg:pt-16 xl:gap-20"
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
              <InfrastructureScaleCard />
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
