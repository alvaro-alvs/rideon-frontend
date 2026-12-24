'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Bike, Car } from 'lucide-react';

import RotatingText, { type RotatingTextRef } from '@/app/components/ui/rotating-text';
import { useCurrentUser } from '@/hooks/use-current-user';

interface VehicleSlide {
  id: string;
  type: 'moto' | 'carro';
  tabLabel: string;
  tagline: string;
  title: string;
  ctaText: string;
  image: string;
  alt: string;
}

const VEHICLES: VehicleSlide[] = [
  {
    id: 'moto',
    type: 'moto',
    tabLabel: 'Moto',
    tagline: 'Rastreamento & Proteção Antifurto',
    title: 'Sua moto.',
    ctaText: 'Proteger minha moto',
    image: '/rideon-hero.jpg',
    alt: 'Painel RideOn com motocicleta e aplicação de rastreamento em tempo real',
  },
  {
    id: 'carro',
    type: 'carro',
    tabLabel: 'Carro',
    tagline: 'Gestão Inteligente & Segurança 24h',
    title: 'Seu carro.',
    ctaText: 'Proteger meu carro',
    image: '/rideon-hero-car.jpeg',
    alt: 'Painel RideOn com automóvel e aplicação de rastreamento em tempo real',
  },
];

export function HeroSection() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [isInView, setIsInView] = useState(true);
  const sectionRef = useRef<HTMLElement>(null);
  const rotatingTextRef = useRef<RotatingTextRef>(null);
  const currentUser = useCurrentUser();
  const isAuthenticated = currentUser.status === 'authenticated';

  const currentVehicle = VEHICLES[currentIndex];

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsInView(entry.isIntersecting);
      },
      { threshold: 0.05 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handleNextFromRotation = useCallback((newIndex: number) => {
    setDirection(1);
    setCurrentIndex(newIndex);
  }, []);

  const handleManualSelect = (index: number) => {
    if (index === currentIndex) return;
    setDirection(index > currentIndex ? 1 : -1);
    setCurrentIndex(index);
    rotatingTextRef.current?.jumpTo(index);
  };

  return (
    <section
      ref={sectionRef}
      className="relative flex min-h-[100svh] items-center overflow-hidden pt-24 pb-14 sm:min-h-[720px] sm:pt-28 sm:pb-16 lg:min-h-[820px] lg:pb-20"
    >
      {/* Background Slides with Horizontal Sliding Animation */}
      <div className="absolute inset-0 overflow-hidden bg-background">
        <AnimatePresence initial={false} custom={direction} mode="popLayout">
          <motion.div
            key={currentVehicle.id}
            custom={direction}
            variants={{
              enter: (dir: number) => ({
                x: dir >= 0 ? '100%' : '-100%',
                opacity: 0.4,
                scale: 1.05,
              }),
              center: {
                x: '0%',
                opacity: 1,
                scale: 1,
                transition: {
                  x: { type: 'spring', stiffness: 220, damping: 28 },
                  opacity: { duration: 0.5, ease: 'easeOut' },
                  scale: { duration: 1.2, ease: [0.16, 1, 0.3, 1] },
                },
              },
              exit: (dir: number) => ({
                x: dir >= 0 ? '-100%' : '100%',
                opacity: 0.3,
                scale: 0.96,
                transition: {
                  x: { type: 'spring', stiffness: 220, damping: 28 },
                  opacity: { duration: 0.4, ease: 'easeIn' },
                  scale: { duration: 0.7, ease: 'easeInOut' },
                },
              }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            className="absolute inset-0 size-full"
          >
            <Image
              src={currentVehicle.image}
              alt={currentVehicle.alt}
              fill
              priority={currentIndex === 0}
              className="object-cover object-center"
              sizes="100vw"
            />
          </motion.div>
        </AnimatePresence>

        {/* Enhanced High-Contrast Overlays */}
        <div className="hero-overlay absolute inset-0 z-[2]" />
        <div className="absolute inset-0 z-[2] bg-gradient-to-t from-background via-transparent to-background/60" />
        <div className="absolute inset-0 z-[2] bg-radial-[circle_at_20%_40%] from-transparent via-background/40 to-background/90" />
        <div className="pointer-events-none absolute inset-0 z-[2] opacity-10 [background-image:radial-gradient(#ffffff_1px,transparent_1px)] [background-size:28px_28px]" />
      </div>

      {/* Hero Content */}
      <div className="landing-shell relative z-10 flex flex-col justify-between gap-12 lg:gap-16">
        <div className="max-w-3xl">
          {/* Mode Switcher Tabs */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            {VEHICLES.map((vehicle, index) => {
              const isActive = index === currentIndex;
              const Icon = vehicle.type === 'moto' ? Bike : Car;
              return (
                <button
                  key={vehicle.id}
                  type="button"
                  onClick={() => handleManualSelect(index)}
                  className={`group relative flex items-center gap-2 border px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.12em] transition-all ${isActive
                      ? 'border-primary bg-primary/15 text-primary shadow-[0_0_15px_rgba(239,37,27,0.25)]'
                      : 'border-border/80 bg-background/50 text-muted hover:border-border hover:text-foreground'
                    }`}
                >
                  <Icon className="size-3.5" />
                  <span>{vehicle.tabLabel}</span>
                  {isActive && (
                    <span className="absolute -bottom-[1px] left-0 right-0 h-[2px] bg-primary" />
                  )}
                </button>
              );
            })}
            <div className="flex basis-full items-center gap-2 pt-1 text-xs text-muted-foreground sm:basis-auto sm:pl-2 sm:pt-0">
              <span className="size-1.5 shrink-0 rounded-full bg-primary animate-pulse" />
              <AnimatePresence mode="wait">
                <motion.span
                  key={currentVehicle.id}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.2 }}
                  className="font-mono text-[0.68rem] uppercase tracking-wider sm:text-[0.7rem]"
                >
                  {currentVehicle.tagline}
                </motion.span>
              </AnimatePresence>
            </div>
          </div>

          {/* Rotating Hero Title */}
          <h1 className="mt-6 text-[2.5rem] font-extrabold uppercase leading-[0.94] tracking-tight sm:mt-7 sm:text-6xl md:text-7xl xl:text-8xl">
            <div className="flex items-center">
              <RotatingText
                ref={rotatingTextRef}
                texts={['Sua moto.', 'Seu carro.']}
                mainClassName="text-foreground inline-flex overflow-hidden"
                staggerFrom="last"
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '-120%' }}
                staggerDuration={0.025}
                splitLevelClassName="overflow-hidden pb-1 sm:pb-2"
                transition={{ type: 'spring', damping: 30, stiffness: 400 }}
                rotationInterval={4200}
                splitBy="characters"
                onNext={handleNextFromRotation}
                auto={isInView}
                loop
              />
            </div>
            <span className="mt-1 block text-primary">Sempre no radar.</span>
          </h1>

          {/* Hero Copy */}
          <p className="mt-6 max-w-xl text-base leading-7 text-muted-foreground sm:mt-7 sm:text-lg">
            Tecnologia de rastreamento em tempo real para você pilotar ou
            dirigir com total liberdade. Localize, proteja e monitore tudo
            em um só lugar.
          </p>

          {/* Action Buttons */}
          <div className="mt-8 flex flex-col gap-3 sm:mt-9 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3.5">
            <Link
              href="/register"
              className="group relative inline-flex min-h-12 w-full items-center justify-center gap-2 overflow-hidden bg-primary px-6 text-sm font-semibold uppercase tracking-[.08em] text-primary-foreground shadow-[0_0_20px_rgba(239,37,27,0.35)] transition-all hover:bg-primary/90 hover:shadow-[0_0_28px_rgba(239,37,27,0.5)] sm:w-auto"
            >
              <AnimatePresence mode="wait">
                <motion.span
                  key={currentVehicle.ctaText}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 10 }}
                  transition={{ duration: 0.25 }}
                  className="flex items-center gap-2"
                >
                  {currentVehicle.ctaText}
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                </motion.span>
              </AnimatePresence>
            </Link>
            <Link
              href={isAuthenticated ? '/dashboard' : '/login'}
              className="inline-flex min-h-12 w-full items-center justify-center border border-border bg-background/60 px-6 text-sm font-semibold uppercase tracking-[.08em] text-foreground backdrop-blur-md transition-all hover:border-primary hover:bg-background/80 sm:w-auto"
            >
              {isAuthenticated ? 'Abrir monitoramento' : 'Acessar plataforma'}
            </Link>
          </div>
        </div>

        {/* Metric Counters */}
        <div className="grid max-w-2xl grid-cols-3 gap-4 border-t border-white/10 pt-6 sm:gap-8">
          <div>
            <strong className="metric">24h</strong>
            <span className="metric-label">Monitoramento</span>
          </div>
          <div>
            <strong className="metric">2.4s</strong>
            <span className="metric-label">Atualização</span>
          </div>
          <div>
            <strong className="metric">100%</strong>
            <span className="metric-label">Controle</span>
          </div>
        </div>
      </div>
    </section>
  );
}
