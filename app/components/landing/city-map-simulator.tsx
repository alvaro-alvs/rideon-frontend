'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ShieldCheck, ShieldAlert, Lock, Compass } from 'lucide-react';

import { CityMapBackdrop } from './city-map-backdrop';
import {
  DEFAULT_GEOFENCE,
  PAULISTA_LOOP_ROUTE,
  TacticalCornerBrackets,
  resolvePaulistaStreetName,
} from './telemetry-primitives';

export interface CityMapHudConfig {
  geofencePill?: boolean;
  speedBeacon?: boolean;
  bottomBar?: boolean;
}

export interface CityMapSimulatorProps {
  vehicleType?: 'moto' | 'carro';
  vehiclePlate?: string;
  isLocked?: boolean;
  isGeofenceActive?: boolean;
  routePath?: string;
  geofence?: { x: number; y: number; radius: number };
  viewBox?: string;
  accentColor?: string;
  showLabels?: boolean;
  showHud?: boolean | CityMapHudConfig;
  trailHistoryMode?: boolean;
  subtleAlert?: boolean;
  extraSvgOverlay?: ReactNode;
  extraHudOverlay?: ReactNode;
  className?: string;
  onLocationChange?: (location: string) => void;
  onSpeedChange?: (speed: string) => void;
  onGeofenceBreachChange?: (isBreached: boolean, street: string) => void;
}

const HISTORY_WAYPOINTS = [
  { x: 130, y: 169, label: '08:15', color: '#10b981' },
  { x: 336, y: 232, label: '08:42', color: '#f59e0b' },
  { x: 513, y: 212, label: '09:10', color: '#ef251b' },
] as const;

export function CityMapSimulator({
  vehicleType = 'moto',
  vehiclePlate = 'RID-9926',
  isLocked = false,
  isGeofenceActive = true,
  routePath = PAULISTA_LOOP_ROUTE,
  geofence = DEFAULT_GEOFENCE,
  viewBox = '0 0 640 360',
  accentColor = '#ef251b',
  showLabels = true,
  showHud = true,
  trailHistoryMode = false,
  subtleAlert = false,
  extraSvgOverlay,
  extraHudOverlay,
  className = 'h-64 sm:h-72 lg:h-80',
  onLocationChange,
  onSpeedChange,
  onGeofenceBreachChange,
}: CityMapSimulatorProps) {
  const filterId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const hiddenPathRef = useRef<SVGPathElement>(null);
  const activeTrailRef = useRef<SVGPathElement>(null);
  const glowTrailRef = useRef<SVGPathElement>(null);
  const vehicleGroupRef = useRef<SVGGElement>(null);
  const breachLineRef = useRef<SVGLineElement>(null);
  const breachDotRef = useRef<SVGCircleElement>(null);
  const speedHudTextRef = useRef<HTMLSpanElement>(null);

  const [isInView, setIsInView] = useState(true);
  const [locationLabel, setLocationLabel] = useState('Av. Paulista (sentido Paraíso)');
  const [isOutsideGeofence, setIsOutsideGeofence] = useState(false);
  const [isFullyStopped, setIsFullyStopped] = useState(false);

  const showGeofencePill = typeof showHud === 'boolean' ? showHud : (showHud.geofencePill ?? true);
  const showSpeedBeacon = typeof showHud === 'boolean' ? showHud : (showHud.speedBeacon ?? true);
  const showBottomBar = typeof showHud === 'boolean' ? showHud : (showHud.bottomBar ?? true);

  // Mutable animation state kept in ref so 60fps loop runs with zero React re-renders
  const animStateRef = useRef({
    distance: 135,
    totalLength: 1000,
    lastTime: 0,
    currentSpeed: 62,
    trailScale: 1,
    lastReportedSpeed: '62 km/h',
    lastSpeedReportTime: 0,
    lastLocation: 'Av. Paulista (sentido Paraíso)',
    lastOutside: false,
    lastStopped: false,
  });

  // Latest callbacks & props in refs to avoid restarting rAF loop on parent renders
  const callbacksRef = useRef({
    onLocationChange,
    onSpeedChange,
    onGeofenceBreachChange,
    isLocked,
    vehicleType,
    geofence,
  });

  useEffect(() => {
    callbacksRef.current = {
      onLocationChange,
      onSpeedChange,
      onGeofenceBreachChange,
      isLocked,
      vehicleType,
      geofence,
    };
  }, [onLocationChange, onSpeedChange, onGeofenceBreachChange, isLocked, vehicleType, geofence]);

  // Notify parent when geofence active toggle or outside state changes
  const isGeofenceBreached = isGeofenceActive && isOutsideGeofence;

  useEffect(() => {
    callbacksRef.current.onGeofenceBreachChange?.(isGeofenceBreached, locationLabel);
  }, [isGeofenceBreached, locationLabel]);

  // Pause animation loop when map is scrolled offscreen
  useEffect(() => {
    const el = containerRef.current;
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

  // Initialize total length whenever routePath changes
  useEffect(() => {
    if (hiddenPathRef.current) {
      const len = hiddenPathRef.current.getTotalLength();
      animStateRef.current.totalLength = len;
      if (len > 0) {
        animStateRef.current.distance = animStateRef.current.distance % len;
      }
    }
  }, [routePath]);

  // High-performance 60fps animation loop using direct SVG DOM manipulation
  useEffect(() => {
    if (!isInView) {
      animStateRef.current.lastTime = 0;
      return;
    }

    let animId: number;
    const maxTrailLength = 155;

    const animate = (time: number) => {
      const state = animStateRef.current;
      if (!state.lastTime) {
        state.lastTime = time;
      }
      const dt = Math.min((time - state.lastTime) / 1000, 0.08);
      state.lastTime = time;

      const path = hiddenPathRef.current;
      const totalLen = state.totalLength;

      if (!path || totalLen === 0) {
        animId = requestAnimationFrame(animate);
        return;
      }

      const { isLocked: locked, vehicleType: vType, geofence: fence } = callbacksRef.current;
      const cruiseSpeed = vType === 'moto' ? 64 : 54;
      const cornerSpeed = vType === 'moto' ? 38 : 32;

      const currentDist = state.distance;
      const p1 = path.getPointAtLength(currentDist % totalLen);
      const pAhead = path.getPointAtLength((currentDist + 14) % totalLen);
      const pNext = path.getPointAtLength((currentDist + 2) % totalLen);

      const tangentCurrent = Math.atan2(pNext.y - p1.y, pNext.x - p1.x);
      const tangentAhead = Math.atan2(pAhead.y - p1.y, pAhead.x - p1.x);
      let angleDiff = Math.abs(tangentAhead - tangentCurrent);
      if (angleDiff > Math.PI) angleDiff = 2 * Math.PI - angleDiff;

      const isCornering = angleDiff > 0.08;
      const targetSpeed = locked ? 0 : isCornering ? cornerSpeed : cruiseSpeed;
      const accelRate = locked ? 4.2 : isCornering ? 4.5 : 3.0;

      state.currentSpeed += (targetSpeed - state.currentSpeed) * Math.min(dt * accelRate, 1);
      if (locked && state.currentSpeed < 0.6) {
        state.currentSpeed = 0;
      }

      // Smoothly advance position along closed-loop path
      const pxPerSec = (state.currentSpeed / 64) * 66;
      state.distance = (currentDist + pxPerSec * dt) % totalLen;

      const dist = state.distance;
      const pt = path.getPointAtLength(dist % totalLen);
      const ptNext = path.getPointAtLength((dist + 1.5) % totalLen);
      const angleDeg = Math.atan2(ptNext.y - pt.y, ptNext.x - pt.x) * (180 / Math.PI);

      // 1. Direct DOM transform update for vehicle indicator (0 React re-renders)
      if (vehicleGroupRef.current) {
        vehicleGroupRef.current.setAttribute(
          'transform',
          `translate(${pt.x.toFixed(2)}, ${pt.y.toFixed(2)}) rotate(${angleDeg.toFixed(2)})`
        );
      }

      // 2. Direct DOM update for neon trail
      const targetTrailScale = locked ? 0 : 1;
      state.trailScale += (targetTrailScale - state.trailScale) * Math.min(dt * 4, 1);
      const currentTrailLen = Math.max(maxTrailLength * state.trailScale, 0.5);
      const gapLength = Math.max(totalLen - currentTrailLen, 1);
      const dashOffset = currentTrailLen - (dist % totalLen);

      if (activeTrailRef.current && glowTrailRef.current) {
        const trailOpacity = state.trailScale > 0.03 ? state.trailScale.toFixed(2) : '0';
        activeTrailRef.current.style.opacity = trailOpacity;
        glowTrailRef.current.style.opacity = trailOpacity;

        const dashArrayStr = `${currentTrailLen.toFixed(1)} ${gapLength.toFixed(1)}`;
        const dashOffsetStr = dashOffset.toFixed(1);

        activeTrailRef.current.setAttribute('stroke-dasharray', dashArrayStr);
        activeTrailRef.current.setAttribute('stroke-dashoffset', dashOffsetStr);

        glowTrailRef.current.setAttribute('stroke-dasharray', dashArrayStr);
        glowTrailRef.current.setAttribute('stroke-dashoffset', dashOffsetStr);
      }

      // 3. Geofence distance & breach vector line calculation
      const dx = pt.x - fence.x;
      const dy = pt.y - fence.y;
      const distFromGeofenceCenter = Math.hypot(dx, dy);
      const outsideNow = distFromGeofenceCenter > fence.radius;

      if (breachLineRef.current && breachDotRef.current) {
        if (outsideNow && distFromGeofenceCenter > 0) {
          const ux = dx / distFromGeofenceCenter;
          const uy = dy / distFromGeofenceCenter;
          const edgeX = fence.x + ux * fence.radius;
          const edgeY = fence.y + uy * fence.radius;

          breachLineRef.current.setAttribute('x1', edgeX.toFixed(1));
          breachLineRef.current.setAttribute('y1', edgeY.toFixed(1));
          breachLineRef.current.setAttribute('x2', pt.x.toFixed(1));
          breachLineRef.current.setAttribute('y2', pt.y.toFixed(1));

          breachDotRef.current.setAttribute('cx', edgeX.toFixed(1));
          breachDotRef.current.setAttribute('cy', edgeY.toFixed(1));
        }
      }

      if (outsideNow !== state.lastOutside) {
        state.lastOutside = outsideNow;
        setIsOutsideGeofence(outsideNow);
      }

      const stoppedNow = state.currentSpeed === 0;
      if (stoppedNow !== state.lastStopped) {
        state.lastStopped = stoppedNow;
        setIsFullyStopped(stoppedNow);
      }

      // 4. Update HUD speed text directly and throttle parent React callback
      const displaySpeed = Math.round(state.currentSpeed);
      if (speedHudTextRef.current) {
        speedHudTextRef.current.textContent =
          displaySpeed > 0 ? `${displaySpeed} km/h` : 'Bloqueado (0 km/h)';
      }

      const formattedSpeed = `${displaySpeed} km/h`;
      if (
        formattedSpeed !== state.lastReportedSpeed &&
        (displaySpeed === 0 || time - state.lastSpeedReportTime > 180)
      ) {
        state.lastReportedSpeed = formattedSpeed;
        state.lastSpeedReportTime = time;
        callbacksRef.current.onSpeedChange?.(formattedSpeed);
      }

      // 5. Update street name only when crossing into a new street segment
      const street = resolvePaulistaStreetName(pt.x, pt.y);
      if (street !== state.lastLocation) {
        state.lastLocation = street;
        setLocationLabel(street);
        callbacksRef.current.onLocationChange?.(street);
      }

      animId = requestAnimationFrame(animate);
    };

    animId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animId);
  }, [isInView]);

  const activeColor = isGeofenceBreached ? '#ff3b30' : accentColor;

  return (
    <div
      ref={containerRef}
      className={`relative w-full overflow-hidden select-none bg-[#080c14] transition-colors duration-300 ${className} ${
        isGeofenceBreached
          ? subtleAlert
            ? 'ring-1 ring-inset ring-red-500/40'
            : 'ring-2 ring-inset ring-red-500/90'
          : ''
      }`}
    >
      <CityMapBackdrop
        viewBox={viewBox}
        accentColor={activeColor}
        showLabels={showLabels}
        filterId={filterId}
        extraDefs={
          <radialGradient id={`geofence-glow-${filterId}`} cx="50%" cy="50%" r="50%">
            <stop
              offset="0%"
              stopColor={activeColor}
              stopOpacity={isGeofenceBreached ? '0.26' : '0.15'}
            />
            <stop
              offset="70%"
              stopColor={activeColor}
              stopOpacity={isGeofenceBreached ? '0.12' : '0.06'}
            />
            <stop offset="100%" stopColor={activeColor} stopOpacity="0" />
          </radialGradient>
        }
      >
        {/* ========================================================
            GEOFENCE (CERCA SEGURA VIRTUAL)
        ======================================================== */}
        <AnimatePresence>
          {isGeofenceActive && (
            <motion.g
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.35 }}
            >
              <circle
                cx={geofence.x}
                cy={geofence.y}
                r={geofence.radius}
                fill={`url(#geofence-glow-${filterId})`}
                stroke={activeColor}
                strokeWidth={isGeofenceBreached ? '2.2' : '1.5'}
                strokeDasharray="6 4"
                opacity={isGeofenceBreached ? '0.95' : '0.75'}
              />
              <circle
                cx={geofence.x}
                cy={geofence.y}
                r={geofence.radius}
                fill="none"
                stroke={activeColor}
                strokeWidth={isGeofenceBreached ? '1.4' : '0.8'}
                opacity={isGeofenceBreached ? '0.6' : '0.3'}
              />

              {isGeofenceBreached && (
                <circle
                  cx={geofence.x}
                  cy={geofence.y}
                  r={geofence.radius}
                  fill="none"
                  stroke="#ff3b30"
                  strokeWidth="2"
                >
                  <animate
                    attributeName="r"
                    values={`${geofence.radius};${geofence.radius + 18}`}
                    dur="1.1s"
                    repeatCount="indefinite"
                  />
                  <animate
                    attributeName="opacity"
                    values="0.7;0"
                    dur="1.1s"
                    repeatCount="indefinite"
                  />
                </circle>
              )}
            </motion.g>
          )}
        </AnimatePresence>

        {/* Tactical Breach Vector Line */}
        <g
          style={{
            opacity: isGeofenceBreached ? 1 : 0,
            transition: 'opacity 180ms ease',
          }}
          pointerEvents="none"
        >
          <line
            ref={breachLineRef}
            x1={geofence.x}
            y1={geofence.y}
            x2={geofence.x}
            y2={geofence.y}
            stroke="#ff3b30"
            strokeWidth="1.5"
            strokeDasharray="3 3"
            opacity="0.85"
          />
          <circle
            ref={breachDotRef}
            cx={geofence.x}
            cy={geofence.y}
            r="3.5"
            fill="#ff3b30"
            stroke="#ffffff"
            strokeWidth="1"
          />
        </g>

        {/* ========================================================
            VEHICLE ROUTE NAVIGATION & ANIMATED TRAIL
        ======================================================== */}
        <path
          ref={hiddenPathRef}
          d={routePath}
          fill="none"
          stroke="transparent"
          strokeWidth="1"
        />

        {/* Planned GPS Route / History Full Route */}
        <path
          d={routePath}
          fill="none"
          stroke={trailHistoryMode ? activeColor : isGeofenceBreached ? 'rgba(255, 59, 48, 0.28)' : 'rgba(239, 37, 27, 0.2)'}
          strokeOpacity={trailHistoryMode ? 0.45 : 1}
          strokeWidth="2.5"
          strokeDasharray={trailHistoryMode ? undefined : '5 5'}
        />

        {/* Route History Timed Waypoints */}
        {trailHistoryMode && (
          <g pointerEvents="none">
            {HISTORY_WAYPOINTS.map((wp) => (
              <g key={wp.label} transform={`translate(${wp.x}, ${wp.y})`}>
                <circle r="11" fill={wp.color} opacity="0.2">
                  <animate
                    attributeName="r"
                    values="7;13;7"
                    dur="2.4s"
                    repeatCount="indefinite"
                  />
                </circle>
                <circle r="5" fill={wp.color} stroke="#ffffff" strokeWidth="1.4" />
                <g transform="translate(0, -18)">
                  <rect
                    x="-17"
                    y="-7"
                    width="34"
                    height="12"
                    rx="3"
                    fill="#080c14"
                    fillOpacity="0.92"
                    stroke={wp.color}
                    strokeWidth="0.9"
                  />
                  <text
                    x="0"
                    y="1.2"
                    fill="#f8fafc"
                    fontSize="6.5"
                    fontWeight="700"
                    fontFamily="ui-monospace, monospace"
                    textAnchor="middle"
                  >
                    {wp.label}
                  </text>
                </g>
              </g>
            ))}
          </g>
        )}

        {/* Traveled Route Glow Layer */}
        <path
          ref={glowTrailRef}
          d={routePath}
          fill="none"
          stroke={activeColor}
          strokeWidth="6"
          strokeLinecap="round"
          filter={`url(#neon-glow-${filterId})`}
          opacity="0"
        />

        {/* Traveled Route Sharp Core Layer */}
        <path
          ref={activeTrailRef}
          d={routePath}
          fill="none"
          stroke={isGeofenceBreached ? '#ff4d40' : activeColor}
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0"
        />

        {extraSvgOverlay}

        {/* ========================================================
            ANIMATED VEHICLE INDICATOR (UPDATED AT 60FPS VIA DOM REF)
        ======================================================== */}
        <g
          ref={vehicleGroupRef}
          transform="translate(240, 169) rotate(0)"
          style={{ willChange: 'transform' }}
        >
          {!isFullyStopped && (
            <polygon
              points="0,-3 36,-14 36,14 0,3"
              fill={`url(#headlight-${filterId})`}
            />
          )}

          {/* Pulsing Radar Ring around Vehicle */}
          <circle cx="0" cy="0" r="14" fill={activeColor} opacity="0.25">
            <animate
              attributeName="r"
              values={isGeofenceBreached ? '8;26' : '8;22'}
              dur={isGeofenceBreached ? '0.85s' : '1.4s'}
              repeatCount="indefinite"
            />
            <animate
              attributeName="opacity"
              values={isGeofenceBreached ? '0.65;0' : '0.5;0'}
              dur={isGeofenceBreached ? '0.85s' : '1.4s'}
              repeatCount="indefinite"
            />
          </circle>

          {/* Vehicle Outer Halo */}
          <circle
            cx="0"
            cy="0"
            r="8.5"
            fill={isLocked ? '#1e293b' : activeColor}
            stroke={isLocked ? activeColor : '#ffffff'}
            strokeWidth="1.6"
            filter={`url(#neon-glow-${filterId})`}
          />

          {/* Directional Navigation Arrow Tip or Lock Center Dot */}
          {isFullyStopped ? (
            <circle cx="0" cy="0" r="3" fill={activeColor} />
          ) : (
            <path d="M 5,0 L -4,-4 L -2,0 L -4,4 Z" fill="#ffffff" />
          )}
        </g>
      </CityMapBackdrop>

      {/* ========================================================
          RED FLASHING MAP BORDER OVERLAY (WHEN GEOFENCE BREACHED)
      ======================================================== */}
      <div
        className={`pointer-events-none absolute inset-0 z-10 transition-opacity duration-200 ${
          isGeofenceBreached ? 'opacity-100' : 'opacity-0'
        }`}
        aria-hidden="true"
      >
        <div
          className={`animate-map-alert-pulse absolute inset-0 ${
            subtleAlert
              ? 'border border-red-500/45 shadow-[inset_0_0_24px_rgba(239,37,27,0.2)]'
              : 'border-[2.5px] border-red-500 shadow-[inset_0_0_34px_rgba(239,37,27,0.58)]'
          }`}
        />
        <TacticalCornerBrackets
          colorClass={subtleAlert ? 'border-red-500/50' : 'border-red-500'}
          sizeClass="size-3.5"
        />
      </div>

      {/* Geofence Active / Breached Indicator Pill */}
      {showGeofencePill && isGeofenceActive && (
        <div
          className={`pointer-events-none absolute left-3 top-3 z-20 flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.62rem] font-bold uppercase tracking-wider backdrop-blur-md transition-all duration-200 ${
            isGeofenceBreached
              ? subtleAlert
                ? 'border-red-500/50 bg-red-950/80 text-red-200 shadow-[0_0_12px_rgba(239,37,27,0.2)]'
                : 'border-red-500 bg-red-950/90 text-red-200 shadow-[0_0_20px_rgba(239,37,27,0.5)]'
              : 'border-primary/40 bg-background/80 text-primary shadow-lg shadow-primary/10'
          }`}
        >
          {isGeofenceBreached ? (
            <>
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-red-400 opacity-90" />
                <span className="relative inline-flex size-2 rounded-full bg-red-500" />
              </span>
              <ShieldAlert className="size-3 text-red-400" />
              <span>Cerca Violada • Alerta</span>
            </>
          ) : (
            <>
              <ShieldCheck className="size-3" />
              <span>Cerca Segura Ativa</span>
            </>
          )}
        </div>
      )}

      {/* Vehicle Status Beacon (Top Right) */}
      {showSpeedBeacon && (
        <div className="pointer-events-none absolute right-3 top-3 z-20 flex items-center gap-1.5 rounded border border-border/60 bg-background/80 px-2.5 py-1 text-[0.62rem] font-medium text-muted-foreground backdrop-blur-md">
          <Compass className="size-3 text-primary animate-spin [animation-duration:12s]" />
          <span ref={speedHudTextRef} className="font-mono text-[0.6rem] text-foreground">
            62 km/h
          </span>
        </div>
      )}

      {extraHudOverlay}

      {/* Floating Info Pill at the Bottom of the Map */}
      {showBottomBar && (
        <div
          className={`absolute bottom-3 left-3 right-3 z-20 flex items-center justify-between rounded-lg border px-3 py-2 backdrop-blur-md shadow-xl transition-colors duration-200 ${
            isGeofenceBreached
              ? 'border-red-500/60 bg-[#14080a]/90'
              : 'border-border/80 bg-background/85'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="relative flex size-2 flex-none">
              {!isLocked ? (
                <>
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-75" />
                  <span className="relative inline-flex size-2 rounded-full bg-primary" />
                </>
              ) : (
                <span className="relative inline-flex size-2 rounded-full bg-amber-500" />
              )}
            </span>
            <span className="truncate text-xs font-semibold text-foreground">
              {locationLabel}
            </span>
          </div>

          <div className="flex items-center gap-2 flex-none">
            {isGeofenceBreached && (
              <span className="hidden sm:flex items-center gap-1 rounded bg-red-500/20 px-1.5 py-0.5 text-[0.58rem] font-bold uppercase tracking-wider text-red-300 border border-red-500/40">
                Fora da Zona
              </span>
            )}
            {isLocked && (
              <span className="flex items-center gap-1 rounded bg-red-500/10 px-1.5 py-0.5 text-[0.58rem] font-bold uppercase tracking-wider text-red-400 border border-red-500/20">
                <Lock className="size-2.5" />
                Bloqueado
              </span>
            )}
            <span className="rounded bg-secondary px-2 py-0.5 text-[0.62rem] font-bold uppercase tracking-wider text-muted-foreground font-mono">
              {vehiclePlate}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
