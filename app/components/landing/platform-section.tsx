'use client';

import Link from 'next/link';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Layers,
  Lock,
  Radar,
  Satellite,
  Smartphone,
} from 'lucide-react';

import { TelemetrySimulator } from '@/app/components/telemetry-simulator';

const PLATFORM_HIGHLIGHTS = [
  {
    icon: Satellite,
    title: 'Posicionamento Satelital em Tempo Real',
    desc: 'Acompanhe a movimentação contínua no mapa com precisão de metros.',
  },
  {
    icon: Lock,
    title: 'Bloqueio Remoto Antifurto',
    desc: 'Acione o corte de ignição de forma segura direto pelo aplicativo.',
  },
  {
    icon: Layers,
    title: 'Gestão Inteligente Multi-Veículos',
    desc: 'Monitore motos, carros e frotas completas em uma interface única.',
  },
  {
    icon: Radar,
    title: 'Cerca Virtual com Disparo Automático',
    desc: 'Alertas no celular caso o veículo se mova para fora da área segura.',
  },
] as const;

export function PlatformSection() {
  return (
    <section id="plataforma" className="relative overflow-hidden border-t border-border/80 py-24 lg:py-32">
      {/* Subtle background ambient gradients */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute right-0 top-1/4 h-[600px] w-[600px] rounded-full bg-primary/[0.05] blur-[140px]" />
        <div className="absolute bottom-10 left-10 h-[450px] w-[450px] rounded-full bg-primary/[0.03] blur-[120px]" />
        <div className="absolute inset-0 bg-[radial-gradient(#ffffff05_1px,transparent_1px)] [background-size:24px_24px] [mask-image:radial-gradient(ellipse_at_center,black_40%,transparent_80%)]" />
      </div>

      <div className="landing-shell">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-12 xl:gap-16">
          {/* Left Column: Information */}
          <motion.div
            initial={{ opacity: 0, x: -24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.6 }}
            className="lg:col-span-5"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/[0.08] px-3.5 py-1.5 text-[0.68rem] font-bold uppercase tracking-[0.18em] text-primary backdrop-blur-sm">
              <Smartphone className="size-3.5" />
              Plataforma RideOn
            </div>

            <h2 className="mt-5 text-3xl font-bold uppercase leading-[1.06] tracking-tight sm:text-4xl lg:text-5xl">
              Sua segurança <br />
              <span className="text-primary">na palma da mão</span>.
            </h2>

            <p className="mt-5 max-w-lg text-sm leading-relaxed text-muted-foreground/90 sm:text-base">
              Uma central clara, objetiva e ultrarrápida. Acompanhe a telemetria completa,
              status do motor, carga da bateria e histórico sem perder tempo com menus complicados.
            </p>

            {/* Platform Feature Highlights */}
            <ul className="mt-8 divide-y divide-white/[0.07] border-y border-white/[0.07]">
              {PLATFORM_HIGHLIGHTS.map((item, index) => {
                const Icon = item.icon;
                return (
                  <motion.li
                    key={item.title}
                    initial={{ opacity: 0, x: -16 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.4, delay: 0.08 * index }}
                    className="group flex items-start gap-4 py-3.5 transition-colors"
                  >
                    <span className="mt-0.5 flex size-9 flex-none items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-primary transition-all duration-200 group-hover:border-primary/35 group-hover:bg-primary/10">
                      <Icon className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <h4 className="text-sm font-semibold tracking-tight text-foreground transition-colors group-hover:text-white">
                        {item.title}
                      </h4>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground/85">
                        {item.desc}
                      </p>
                    </div>
                  </motion.li>
                );
              })}
            </ul>

            <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3.5">
              <Link
                href="/register"
                className="group inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary px-6 text-xs font-bold uppercase tracking-[0.1em] text-primary-foreground shadow-[0_10px_28px_-8px_rgba(239,37,27,0.45)] transition-all hover:bg-primary/90 hover:shadow-[0_14px_32px_-8px_rgba(239,37,27,0.6)] sm:w-auto"
              >
                <span>Proteger Meu Veículo</span>
                <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
              <Link
                href="/login"
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-white/[0.12] bg-white/[0.03] px-5 text-xs font-semibold uppercase tracking-[0.1em] text-foreground backdrop-blur-sm transition-all hover:border-white/[0.24] hover:bg-white/[0.06] sm:w-auto"
              >
                <span>Acessar Demonstração</span>
              </Link>
            </div>
          </motion.div>

          {/* Right Column: High-Tech Interactive Dashboard Simulator */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 24 }}
            whileInView={{ opacity: 1, scale: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.6 }}
            className="relative my-4 sm:my-6 lg:col-span-7 lg:my-0"
          >
            <TelemetrySimulator
              variant="floating"
              mapProps={{ className: 'h-60 sm:h-72 lg:h-[350px] xl:h-[390px]' }}
            />
          </motion.div>
        </div>
      </div>
    </section>
  );
}
