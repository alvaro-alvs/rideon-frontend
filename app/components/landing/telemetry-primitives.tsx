import type { HTMLAttributes } from 'react';

/**
 * Closed-loop SVG routes in the 640 × 360 CityMapBackdrop coordinate space.
 */
export const PAULISTA_LOOP_ROUTE =
  'M 105,169 L 320,169 Q 336,169 336,185 L 336,263 Q 336,279 352,279 L 497,279 Q 513,279 513,263 L 513,167 Q 513,151 497,151 L 105,151 Q 89,151 89,160 Q 89,169 105,169 Z';

export const JARDINS_PATROL_ROUTE =
  'M 209,54 L 209,263 Q 209,273 219,273 L 419,273 Q 429,273 429,263 L 429,54 Q 429,46 419,46 L 219,46 Q 209,46 209,54 Z';

export const CONSOLACAO_EXPRESS_ROUTE =
  'M 89,46 L 509,46 Q 519,46 519,56 L 519,141 Q 519,151 509,151 L 99,151 Q 89,151 89,141 L 89,46 Z';

export const DEFAULT_GEOFENCE = { x: 320, y: 215, radius: 115 } as const;

export function resolvePaulistaStreetName(x: number, y: number): string {
  if (y < 162 && x > 115) {
    return 'Av. Paulista (sentido Consolação)';
  }
  if (y >= 162 && y <= 175 && x <= 325) {
    return 'Av. Paulista (sentido Paraíso)';
  }
  if (x >= 325 && x <= 345 && y > 175 && y < 265) {
    return 'Rua Haddock Lobo, Cerqueira César';
  }
  if (y >= 268 && y <= 285) {
    return 'Alameda Santos, Jardins';
  }
  if (x >= 500 && x <= 525 && y < 265) {
    return 'Al. Min. Rocha Azevedo, Jardins';
  }
  if (x <= 110) {
    return 'Rua da Consolação, São Paulo - SP';
  }
  return 'Av. Paulista, São Paulo - SP';
}

export interface MercosulPlateBadgeProps {
  plate: string;
  className?: string;
}

export function MercosulPlateBadge({ plate, className = '' }: MercosulPlateBadgeProps) {
  return (
    <span
      className={`inline-flex shrink-0 items-stretch overflow-hidden rounded-[3px] border border-neutral-400/70 bg-white shadow-sm whitespace-nowrap ${className}`}
      title={`Placa: ${plate}`}
    >
      <span className="flex items-center bg-blue-700 px-1 py-0.5 text-[0.45rem] font-black leading-none tracking-wider text-white">
        BR
      </span>
      <span className="flex items-center bg-white px-1.5 py-0.5 font-mono text-[0.55rem] font-black leading-none tracking-tight text-neutral-950">
        {plate}
      </span>
    </span>
  );
}

export interface TacticalCornerBracketsProps {
  colorClass?: string;
  sizeClass?: string;
}

export function TacticalCornerBrackets({
  colorClass = 'border-red-500',
  sizeClass = 'size-3',
}: TacticalCornerBracketsProps) {
  return (
    <span className="pointer-events-none absolute inset-0" aria-hidden="true">
      <span className={`absolute left-1.5 top-1.5 border-l-2 border-t-2 ${sizeClass} ${colorClass}`} />
      <span className={`absolute right-1.5 top-1.5 border-r-2 border-t-2 ${sizeClass} ${colorClass}`} />
      <span className={`absolute bottom-1.5 left-1.5 border-b-2 border-l-2 ${sizeClass} ${colorClass}`} />
      <span className={`absolute bottom-1.5 right-1.5 border-b-2 border-r-2 ${sizeClass} ${colorClass}`} />
    </span>
  );
}

const DOT_TONES = {
  red: { ping: 'bg-red-400', core: 'bg-red-500' },
  emerald: { ping: 'bg-emerald-400', core: 'bg-emerald-500' },
  amber: { ping: 'bg-amber-400', core: 'bg-amber-500' },
  blue: { ping: 'bg-blue-400', core: 'bg-blue-500' },
} as const;

export interface TacticalStatusDotProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: keyof typeof DOT_TONES;
  ping?: boolean;
}

export function TacticalStatusDot({
  tone = 'emerald',
  ping = true,
  className = '',
  ...rest
}: TacticalStatusDotProps) {
  const palette = DOT_TONES[tone];
  return (
    <span className={`relative flex size-2 flex-none ${className}`} {...rest}>
      {ping && (
        <span
          className={`absolute inline-flex size-full animate-ping rounded-full opacity-75 ${palette.ping}`}
        />
      )}
      <span className={`relative inline-flex size-2 rounded-full ${palette.core}`} />
    </span>
  );
}
