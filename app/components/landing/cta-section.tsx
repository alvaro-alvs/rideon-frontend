'use client';

import Link from 'next/link';
import { motion } from 'motion/react';
import { ArrowRight, Check, ShieldCheck, Sparkles } from 'lucide-react';

export function CTASection() {
  return (
    <section className="relative overflow-hidden border-t border-border/60 py-24 lg:py-32">
      {/* Subtle top red glow line across full section width */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-primary/80 to-transparent" />

      {/* Background radial ambient lights */}
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute left-1/2 top-1/2 h-[480px] w-[860px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/10 blur-[140px]" />
        <div className="absolute inset-0 bg-[radial-gradient(#ffffff05_1px,transparent_1px)] [background-size:24px_24px] [mask-image:radial-gradient(ellipse_at_center,black_40%,transparent_80%)]" />
      </div>

      <div className="landing-shell">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.6 }}
          className="relative mx-auto max-w-4xl text-center"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-1 text-[0.7rem] font-bold uppercase tracking-[0.16em] text-primary">
            <Sparkles className="size-3.5" />
            Comece Hoje Mesmo
          </div>

          <h2 className="mt-6 text-3xl font-black uppercase tracking-tight sm:text-4xl lg:text-6xl">
            Pronto para ter total controle <br className="hidden sm:inline" />
            <span className="text-primary">do seu veículo?</span>
          </h2>

          <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base lg:text-lg">
            Cadastre-se na plataforma RideOn e tenha a segurança que você merece. Instalação rápida, suporte especializado e a tecnologia mais avançada do mercado.
          </p>

          {/* Benefit badges */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-xs font-semibold text-muted-foreground sm:gap-x-8">
            <div className="flex items-center gap-2">
              <span className="flex size-4 items-center justify-center rounded-full bg-primary/20 text-primary">
                <Check className="size-3" />
              </span>
              <span>Sem Fidelidade Abusiva</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="flex size-4 items-center justify-center rounded-full bg-primary/20 text-primary">
                <Check className="size-3" />
              </span>
              <span>Cobertura em Todo o Brasil</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="flex size-4 items-center justify-center rounded-full bg-primary/20 text-primary">
                <Check className="size-3" />
              </span>
              <span>Suporte Técnico 24/7</span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
            <Link
              href="/register"
              className="group inline-flex min-h-12 w-full items-center justify-center gap-2 rounded bg-primary px-7 text-xs font-bold uppercase tracking-[0.1em] text-primary-foreground shadow-lg shadow-primary/30 transition-all hover:bg-primary/90 hover:shadow-primary/50 sm:w-auto"
            >
              <span>Criar Minha Conta Grátis</span>
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
            </Link>

            <Link
              href="/login"
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded border border-border bg-background/60 px-6 text-xs font-semibold uppercase tracking-[0.1em] text-foreground backdrop-blur-md transition-colors hover:border-primary/50 hover:bg-background/80 sm:w-auto"
            >
              <ShieldCheck className="size-4 text-primary" />
              <span>Já Sou Cliente</span>
            </Link>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

