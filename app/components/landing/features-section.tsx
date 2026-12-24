'use client';

import { useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useInView,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import {
  Activity,
  BellRing,
  Building2,
  Car,
  CheckCircle2,
  Compass,
  Headset,
  Lock,
  Palette,
  Radio,
  Router,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
  Wallet,
  Zap,
  type LucideIcon,
} from 'lucide-react';

import {
  FeatureCardVisual,
  FeatureSpotlightStage,
  type FeatureVisualId,
} from './feature-card-visuals';

type ContextId = 'b2c' | 'b2b';

interface FeatureItem {
  id: FeatureVisualId;
  icon: LucideIcon;
  title: string;
  description: string;
  highlight?: string;
}

interface ContextConfig {
  id: ContextId;
  tabLabel: string;
  shortLabel: string;
  icon: LucideIcon;
  eyebrow: string;
  summary: string;
  features: FeatureItem[];
}

const contexts: Record<ContextId, ContextConfig> = {
  b2c: {
    id: 'b2c',
    tabLabel: 'Para Você',
    shortLabel: 'B2C',
    icon: Car,
    eyebrow: 'Proteção Pessoal',
    summary: 'Segurança simples e direta para cuidar do seu carro ou moto todos os dias.',
    features: [
      {
        id: 'b2c-rastreamento',
        icon: Radio,
        title: 'Rastreamento ao vivo',
        description: 'Veja exatamente onde seu veículo está no mapa, atualizado a todo momento.',
      },
      {
        id: 'b2c-cerca',
        icon: ShieldAlert,
        title: 'Cerca virtual',
        description: 'Receba um aviso imediato se o veículo sair da região que você definiu.',
      },
      {
        id: 'b2c-bloqueio',
        icon: Lock,
        title: 'Bloqueio remoto',
        description: 'Desligue o motor pelo celular em situações de furto ou emergência.',
      },
      {
        id: 'b2c-alertas',
        icon: BellRing,
        title: 'Alertas de movimento',
        description: 'Saiba na hora quando ligarem a ignição ou tentarem mexer no veículo.',
      },
      {
        id: 'b2c-historico',
        icon: Compass,
        title: 'Histórico de rotas',
        description: 'Consulte por onde o veículo passou, paradas feitas e velocidades atingidas.',
      },
    ],
  },
  b2b: {
    id: 'b2b',
    tabLabel: 'Para Empresas',
    shortLabel: 'B2B',
    icon: Building2,
    eyebrow: 'Gestão de Frotas e Centrais',
    summary: 'Operação organizada para empresas de rastreamento e gestores de frota escalarem.',
    features: [
      {
        id: 'b2b-financeiro',
        icon: Wallet,
        title: 'Financeiro integrado',
        description: 'Emita cobranças, acompanhe mensalidades e reduza a inadimplência em um só painel.',
        highlight: 'Destaque B2B',
      },
      {
        id: 'b2b-clientes',
        icon: Users,
        title: 'Gestão de clientes',
        description: 'Organize cadastros, contratos e veículos de toda a carteira sem planilhas.',
      },
      {
        id: 'b2b-ocorrencias',
        icon: Headset,
        title: 'Central de ocorrências',
        description: 'Registre e acompanhe alertas e atendimentos críticos em tempo real.',
      },
      {
        id: 'b2b-whitelabel',
        icon: Palette,
        title: 'Plataforma white-label',
        description: 'Entregue o sistema e o aplicativo com a marca e as cores da sua empresa.',
      },
      {
        id: 'b2b-dispositivos',
        icon: Router,
        title: 'Controle de equipamentos',
        description: 'Monitore rastreadores, chips e o status de conexão de toda a operação.',
      },
      {
        id: 'b2b-permissoes',
        icon: UserCheck,
        title: 'Acessos da equipe',
        description: 'Defina exatamente o que cada gestor, operador ou técnico pode visualizar.',
      },
    ],
  },
};

function ScrollFeatureRow({
  feature,
  index,
  isActive,
  onActivate,
  onSelect,
}: {
  feature: FeatureItem;
  index: number;
  isActive: boolean;
  onActivate: (index: number) => void;
  onSelect: (index: number) => void;
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  const isInCenter = useInView(rowRef, {
    margin: '-25% 0px -45% 0px',
  });

  useEffect(() => {
    if (isInCenter) {
      onActivate(index);
    }
  }, [isInCenter, index, onActivate]);

  const Icon = feature.icon;
  const stepNumber = String(index + 1).padStart(2, '0');

  return (
    <motion.div
      ref={rowRef}
      initial={{ opacity: 0, y: 32 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="relative"
    >
      <button
        type="button"
        onClick={() => onSelect(index)}
        className={`group relative w-full overflow-hidden rounded-xl border-b border-white/[0.07] px-3 py-6 text-left transition-all duration-300 sm:px-5 sm:py-7 ${
          isActive
            ? 'bg-white/[0.03] shadow-[0_18px_45px_-28px_rgba(239,37,27,0.45)]'
            : 'bg-transparent hover:bg-white/[0.018]'
        }`}
      >
        {/* Active Left Indicator Bar */}
        <motion.span
          aria-hidden="true"
          animate={{ scaleY: isActive ? 1 : 0, opacity: isActive ? 1 : 0 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
          className="absolute inset-y-4 left-0 w-[3px] origin-center rounded-r-full bg-primary"
        />

        {/* Subtle ambient corner glow when active */}
        <div
          className={`pointer-events-none absolute -right-12 -top-12 size-40 rounded-full bg-primary/15 blur-3xl transition-opacity duration-500 ${
            isActive ? 'opacity-100' : 'opacity-0'
          }`}
        />

        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-1 items-start gap-4">
            <div className="flex flex-col items-center gap-2">
              <span
                className={`flex size-11 flex-none items-center justify-center rounded-xl border transition-all duration-300 ${
                  isActive
                    ? 'border-primary/50 bg-primary/15 text-primary shadow-[0_0_24px_rgba(239,37,27,0.28)]'
                    : 'border-white/[0.08] bg-white/[0.03] text-muted-foreground group-hover:border-white/20 group-hover:text-foreground'
                }`}
              >
                <Icon className="size-5" />
              </span>
              <span
                className={`font-mono text-[0.65rem] font-bold tracking-widest transition-colors duration-300 ${
                  isActive ? 'text-primary' : 'text-muted-foreground/50'
                }`}
              >
                {stepNumber}
              </span>
            </div>

            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <h3
                  className={`text-lg font-bold tracking-tight transition-colors duration-300 sm:text-xl ${
                    isActive ? 'text-white' : 'text-foreground/85 group-hover:text-foreground'
                  }`}
                >
                  {feature.title}
                </h3>

                {feature.highlight && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-[0.62rem] font-bold uppercase tracking-wider text-primary">
                    <span className="size-1.5 rounded-full bg-primary" />
                    {feature.highlight}
                  </span>
                )}
              </div>

              <p
                className={`mt-2 text-sm leading-relaxed transition-colors duration-300 ${
                  isActive ? 'text-muted-foreground' : 'text-muted-foreground/75'
                }`}
              >
                {feature.description}
              </p>
            </div>
          </div>

          <FeatureCardVisual featureId={feature.id} isActive={isActive} />
        </div>
      </button>
    </motion.div>
  );
}

export function FeaturesSection() {
  const [activeContext, setActiveContext] = useState<ContextId>('b2c');
  const [activeIndex, setActiveIndex] = useState(0);

  const listRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: listRef,
    offset: ['start 55%', 'end 55%'],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 28,
    mass: 0.4,
  });

  const glowY = useTransform(scrollYProgress, [0, 1], ['-10%', '35%']);

  const currentContext = contexts[activeContext];
  const activeFeature = currentContext.features[activeIndex] ?? currentContext.features[0];
  const ActiveIcon = activeFeature.icon;
  const ContextIcon = currentContext.icon;

  function handleContextChange(next: ContextId) {
    if (next === activeContext) return;
    setActiveContext(next);
    setActiveIndex(0);
  }

  function handleJumpToFeature(index: number) {
    setActiveIndex(index);
    const listEl = listRef.current;
    if (!listEl) return;
    const item = listEl.querySelector<HTMLElement>(`[data-feature-index="${index}"]`);
    item?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  return (
    <section
      id="recursos"
      className="relative overflow-x-clip border-t border-border/80 bg-surface/80 py-24 lg:py-32"
    >
      {/* Background decorations isolated in overflow-hidden layer so sticky works */}
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <motion.div
          style={{ y: glowY }}
          className="absolute -top-32 left-1/2 h-[540px] w-[820px] -translate-x-1/2 rounded-full bg-primary/8 blur-[130px]"
        />
        <div className="absolute -bottom-40 left-1/3 h-[420px] w-[620px] rounded-full bg-primary/5 blur-[140px]" />
        <div className="absolute inset-0 bg-[radial-gradient(#ffffff0a_1px,transparent_1px)] [background-size:24px_24px] [mask-image:radial-gradient(ellipse_at_center,black_55%,transparent_90%)]" />
        <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-background via-transparent to-transparent" />
      </div>

      <div className="landing-shell">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.6, ease: [0.21, 0.47, 0.32, 0.98] }}
          className="mx-auto max-w-3xl text-center"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3.5 py-1 text-[0.7rem] font-bold uppercase tracking-[0.16em] text-primary shadow-[0_0_20px_rgba(239,37,27,0.15)]">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-75" />
              <span className="relative inline-flex size-2 rounded-full bg-primary" />
            </span>
            <Zap className="size-3.5" />
            Recursos da Plataforma
          </div>

          <h2 className="mt-5 text-3xl font-bold uppercase tracking-tight sm:text-4xl lg:text-5xl">
            Tecnologia que protege <br className="hidden sm:inline" />
            <span className="bg-gradient-to-r from-primary via-red-500 to-rose-400 bg-clip-text text-transparent">
              a cada quilômetro
            </span>
            .
          </h2>

          <p className="mt-4 text-sm leading-relaxed text-muted-foreground sm:text-base">
            Escolha seu perfil e role a página para conhecer as funcionalidades em destaque.
          </p>

          {/* B2C / B2B Context Switcher */}
          <div
            role="tablist"
            aria-label="Contexto dos recursos"
            className="mt-8 inline-flex max-w-full flex-wrap justify-center rounded-full border border-white/[0.1] bg-card/70 p-1.5 backdrop-blur-xl"
          >
            {(['b2c', 'b2b'] as const).map((contextId) => {
              const item = contexts[contextId];
              const TabIcon = item.icon;
              const isSelected = activeContext === contextId;

              return (
                <button
                  key={contextId}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleContextChange(contextId)}
                  className={`relative flex items-center gap-1.5 rounded-full px-3.5 py-2.5 text-xs font-bold uppercase tracking-[0.1em] transition-colors sm:gap-2 sm:px-6 ${
                    isSelected
                      ? 'text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="recursos-context-pill"
                      transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                      className="absolute inset-0 rounded-full bg-primary shadow-[0_0_24px_rgba(239,37,27,0.4)]"
                    />
                  )}
                  <TabIcon className="relative z-10 size-3.5" />
                  <span className="relative z-10">{item.tabLabel}</span>
                  <span
                    className={`relative z-10 rounded px-1.5 py-0.5 font-mono text-[0.6rem] ${
                      isSelected
                        ? 'bg-white/20 text-white'
                        : 'bg-white/[0.06] text-muted-foreground'
                    }`}
                  >
                    {item.shortLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </motion.div>

        {/* Scroll-Interactive Showcase */}
        <div className="mt-12 grid items-start gap-10 lg:mt-16 lg:grid-cols-12 lg:gap-12 xl:gap-16">
          {/* Sticky Left Column: Active Preview + Progress Indicator */}
          <div className="lg:sticky lg:top-28 lg:col-span-5">
            <div className="relative">
              {/* Context eyebrow & counter */}
              <div className="flex items-center justify-between gap-4">
                <div className="inline-flex items-center gap-2 text-[0.7rem] font-bold uppercase tracking-[0.14em] text-primary">
                  <ContextIcon className="size-3.5" />
                  <span>{currentContext.eyebrow}</span>
                </div>
                <span className="font-mono text-xs font-semibold text-muted-foreground">
                  {String(activeIndex + 1).padStart(2, '0')} /{' '}
                  {String(currentContext.features.length).padStart(2, '0')}
                </span>
              </div>

              <p className="mt-2.5 max-w-md text-sm leading-relaxed text-muted-foreground">
                {currentContext.summary}
              </p>

              {/* Live Reusable Map Spotlight Stage */}
              <div className="mt-6">
                <FeatureSpotlightStage
                  contextId={activeContext}
                  activeFeatureId={activeFeature.id}
                />

                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeFeature.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] as const }}
                    className="mt-4 flex items-center gap-3 border-t border-white/[0.08] pt-3.5"
                  >
                    <span className="flex size-8 flex-none items-center justify-center rounded-lg border border-primary/35 bg-primary/15 text-primary">
                      <ActiveIcon className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-white">
                        {activeFeature.title}
                      </p>
                      <p className="truncate text-[0.72rem] text-muted-foreground">
                        {activeFeature.description}
                      </p>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Scroll-driven Vertical Progress Bar & Quick Jump List (desktop sticky only) */}
              <div className="mt-7 hidden items-stretch gap-4 lg:flex">
                <div
                  aria-hidden="true"
                  className="relative w-1 flex-none overflow-hidden rounded-full bg-white/[0.08]"
                >
                  <motion.div
                    style={{ scaleY: smoothProgress }}
                    className="h-full w-full origin-top rounded-full bg-gradient-to-b from-primary via-red-500 to-rose-400"
                  />
                </div>

                <ul className="flex-1 space-y-1.5">
                  {currentContext.features.map((feature, index) => {
                    const isCurrent = index === activeIndex;
                    return (
                      <li key={feature.id}>
                        <button
                          type="button"
                          onClick={() => handleJumpToFeature(index)}
                          className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                            isCurrent
                              ? 'bg-primary/10 font-bold text-white'
                              : 'font-medium text-muted-foreground/70 hover:bg-white/[0.04] hover:text-foreground'
                          }`}
                        >
                          <span className="truncate">{feature.title}</span>
                          <span
                            className={`font-mono text-[0.65rem] ${
                              isCurrent ? 'text-primary' : 'text-muted-foreground/40'
                            }`}
                          >
                            {String(index + 1).padStart(2, '0')}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          </div>

          {/* Right Column: Progressive Scroll List (extra lg bottom runway keeps sticky pinned for the last item) */}
          <div className="lg:col-span-7 lg:pb-56">
            <div ref={listRef}>
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeContext}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.3, ease: 'easeOut' }}
                  className="space-y-1 sm:space-y-2"
                >
                  {currentContext.features.map((feature, index) => (
                    <div key={feature.id} data-feature-index={index}>
                      <ScrollFeatureRow
                        feature={feature}
                        index={index}
                        isActive={index === activeIndex}
                        onActivate={setActiveIndex}
                        onSelect={handleJumpToFeature}
                      />
                    </div>
                  ))}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Minimalist Trust & Certification Badges Strip */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="mt-16 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 border-t border-white/[0.06] pt-10 text-xs text-muted-foreground"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="size-4 text-primary" />
            <span>Hardware Homologado Anatel</span>
          </div>
          <span className="hidden size-1 rounded-full bg-white/20 sm:inline" />
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-primary" />
            <span>Criptografia de Ponta a Ponta AES-256</span>
          </div>
          <span className="hidden size-1 rounded-full bg-white/20 sm:inline" />
          <div className="flex items-center gap-2">
            <Activity className="size-4 text-primary" />
            <span>99.98% de Uptime e Conexão 4G Multi-Operadora</span>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
