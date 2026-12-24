'use client';

import { useId, type ReactNode } from 'react';

export interface CityMapBackdropProps {
  viewBox?: string;
  accentColor?: string;
  showLabels?: boolean;
  showLandmarks?: boolean;
  filterId?: string;
  extraDefs?: ReactNode;
  className?: string;
  children?: ReactNode;
}

export function CityMapBackdrop({
  viewBox = '0 0 640 360',
  accentColor = '#ef251b',
  showLabels = true,
  showLandmarks = true,
  filterId,
  extraDefs,
  className = 'absolute inset-0 size-full',
  children,
}: CityMapBackdropProps) {
  const internalId = useId();
  const id = filterId ?? internalId;

  return (
    <svg
      className={className}
      viewBox={viewBox}
      preserveAspectRatio="xMidYMid slice"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        {/* Subtle grid pattern for ground texture */}
        <pattern id={`map-grid-${id}`} width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#121824" strokeWidth="0.5" />
        </pattern>

        {/* Neon Trail Glow Filter */}
        <filter id={`neon-glow-${id}`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="3.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>

        {/* Headlight Beam Cone Gradient */}
        <linearGradient id={`headlight-${id}`} x1="0%" y1="50%" x2="100%" y2="50%">
          <stop offset="0%" stopColor={accentColor} stopOpacity="0.55" />
          <stop offset="50%" stopColor={accentColor} stopOpacity="0.22" />
          <stop offset="100%" stopColor={accentColor} stopOpacity="0" />
        </linearGradient>

        {extraDefs}
      </defs>

      {/* Map Background Base */}
      <rect width="640" height="360" fill="#080c14" />
      <rect width="640" height="360" fill={`url(#map-grid-${id})`} />

      {/* ========================================================
          CITY BLOCKS (QUADRAS & URBAN BUILDINGS)
      ======================================================== */}
      <g id={`city-blocks-${id}`}>
        {/* Row 0: Top Edge Blocks */}
        <rect x="14" y="-10" width="60" height="46" rx="3" fill="#0d131d" stroke="#161f2e" strokeWidth="1" />
        <rect x="104" y="-10" width="90" height="46" rx="3" fill="#0d131d" stroke="#161f2e" strokeWidth="1" />
        <rect x="224" y="-10" width="90" height="46" rx="3" fill="#0d131d" stroke="#161f2e" strokeWidth="1" />
        <rect x="346" y="-10" width="68" height="46" rx="3" fill="#0d131d" stroke="#161f2e" strokeWidth="1" />
        <rect x="444" y="-10" width="60" height="46" rx="3" fill="#0d131d" stroke="#161f2e" strokeWidth="1" />
        <rect x="534" y="-10" width="92" height="46" rx="3" fill="#0d131d" stroke="#161f2e" strokeWidth="1" />

        {/* Row 1: Between Al. Rio Claro & Av. Paulista (y: 54 to 138) */}
        <rect x="14" y="56" width="60" height="80" rx="4" fill="#0e1522" stroke="#182335" strokeWidth="1" />
        <rect x="24" y="66" width="40" height="30" rx="2" fill="#131c2c" />
        <rect x="24" y="104" width="40" height="22" rx="2" fill="#131c2c" />

        <rect x="104" y="56" width="90" height="80" rx="4" fill="#0e1522" stroke="#182335" strokeWidth="1" />
        <rect x="114" y="66" width="70" height="36" rx="2" fill="#131c2c" />
        <rect x="114" y="108" width="30" height="20" rx="2" fill="#152033" />
        <rect x="150" y="108" width="34" height="20" rx="2" fill="#131c2c" />

        {/* Shopping & Commercial Towers Block */}
        <rect x="224" y="56" width="90" height="80" rx="4" fill="#0e1522" stroke="#182335" strokeWidth="1" />
        <rect x="234" y="66" width="70" height="42" rx="2" fill="#141f30" stroke="#223048" strokeWidth="0.8" />
        <rect x="234" y="114" width="70" height="14" rx="1.5" fill="#131c2c" />

        <rect x="346" y="56" width="68" height="80" rx="4" fill="#0e1522" stroke="#182335" strokeWidth="1" />
        <rect x="356" y="66" width="48" height="60" rx="2" fill="#131c2c" />

        <rect x="444" y="56" width="60" height="80" rx="4" fill="#0e1522" stroke="#182335" strokeWidth="1" />
        <rect x="454" y="66" width="40" height="60" rx="2" fill="#131c2c" />

        <rect x="534" y="56" width="92" height="80" rx="4" fill="#0e1522" stroke="#182335" strokeWidth="1" />
        <rect x="544" y="66" width="72" height="34" rx="2" fill="#131c2c" />
        <rect x="544" y="106" width="72" height="22" rx="2" fill="#152033" />

        {/* Row 2: Between Av. Paulista & Al. Santos (y: 182 to 256) */}
        <rect x="14" y="184" width="60" height="70" rx="4" fill="#0e1522" stroke="#182335" strokeWidth="1" />
        <rect x="24" y="194" width="40" height="50" rx="2" fill="#131c2c" />

        <rect x="104" y="184" width="90" height="70" rx="4" fill="#0e1522" stroke="#182335" strokeWidth="1" />
        <rect x="114" y="194" width="70" height="28" rx="2" fill="#131c2c" />
        <rect x="114" y="228" width="70" height="18" rx="2" fill="#152033" />

        {/* PARQUE TRIANON (Green Space) & MASP Landmark */}
        {showLandmarks ? (
          <>
            <g id={`parque-trianon-${id}`}>
              <rect x="224" y="184" width="90" height="70" rx="4" fill="#0b1b16" stroke="#16382a" strokeWidth="1.2" />
              <circle cx="242" cy="202" r="8" fill="#102b21" />
              <circle cx="260" cy="214" r="10" fill="#14362a" />
              <circle cx="282" cy="204" r="9" fill="#102b21" />
              <circle cx="250" cy="232" r="9" fill="#123024" />
              <circle cx="274" cy="230" r="11" fill="#14362a" />
              <circle cx="295" cy="222" r="7" fill="#0f291f" />
              {showLabels && (
                <text x="269" y="246" fill="#296b52" fontSize="5.5" fontWeight="700" letterSpacing="0.8" textAnchor="middle">
                  PARQUE TRIANON
                </text>
              )}
            </g>

            {/* MASP Landmark Building on Paulista */}
            <g id={`masp-landmark-${id}`}>
              <rect x="238" y="169" width="48" height="14" rx="2" fill="#151e2e" stroke="#25354d" strokeWidth="1" />
              <line x1="240" y1="168" x2="240" y2="184" stroke={accentColor} strokeWidth="2.5" strokeLinecap="round" />
              <line x1="284" y1="168" x2="284" y2="184" stroke={accentColor} strokeWidth="2.5" strokeLinecap="round" />
              {showLabels && (
                <text x="262" y="179" fill="#94a3b8" fontSize="5.5" fontWeight="800" letterSpacing="1" textAnchor="middle">
                  MASP
                </text>
              )}
            </g>
          </>
        ) : (
          <g>
            <rect x="224" y="184" width="90" height="70" rx="4" fill="#0e1522" stroke="#182335" strokeWidth="1" />
            <rect x="234" y="194" width="70" height="50" rx="2" fill="#131c2c" />
          </g>
        )}

        <rect x="346" y="184" width="68" height="70" rx="4" fill="#0e1522" stroke="#182335" strokeWidth="1" />
        <rect x="356" y="194" width="48" height="50" rx="2" fill="#131c2c" />

        <rect x="444" y="184" width="60" height="70" rx="4" fill="#0e1522" stroke="#182335" strokeWidth="1" />
        <rect x="454" y="194" width="40" height="50" rx="2" fill="#131c2c" />

        <rect x="534" y="184" width="92" height="70" rx="4" fill="#0e1522" stroke="#182335" strokeWidth="1" />
        <rect x="544" y="194" width="72" height="50" rx="2" fill="#131c2c" />

        {/* Row 3: South of Al. Santos (y: 290 to 360) */}
        <rect x="14" y="292" width="60" height="70" rx="4" fill="#0d131d" stroke="#161f2e" strokeWidth="1" />
        <rect x="104" y="292" width="90" height="70" rx="4" fill="#0d131d" stroke="#161f2e" strokeWidth="1" />
        <rect x="224" y="292" width="90" height="70" rx="4" fill="#0d131d" stroke="#161f2e" strokeWidth="1" />
        <rect x="346" y="292" width="68" height="70" rx="4" fill="#0d131d" stroke="#161f2e" strokeWidth="1" />
        <rect x="444" y="292" width="60" height="70" rx="4" fill="#0d131d" stroke="#161f2e" strokeWidth="1" />
        <rect x="534" y="292" width="92" height="70" rx="4" fill="#0d131d" stroke="#161f2e" strokeWidth="1" />
      </g>

      {/* ========================================================
          STREET NETWORK (ROADS, LANES & INTERSECTIONS)
      ======================================================== */}
      <g id={`streets-${id}`}>
        {/* Secondary Horizontal Street (Al. Rio Claro, y: 45) */}
        <rect x="-10" y="38" width="660" height="16" fill="#111722" />
        <line x1="-10" y1="46" x2="650" y2="46" stroke="#1c2637" strokeWidth="1" strokeDasharray="3 5" />

        {/* Secondary Horizontal Street (Al. Santos, y: 272) */}
        <rect x="-10" y="260" width="660" height="26" fill="#121824" />
        <line x1="-10" y1="260" x2="650" y2="260" stroke="#1d273a" strokeWidth="1" />
        <line x1="-10" y1="286" x2="650" y2="286" stroke="#1d273a" strokeWidth="1" />
        <line x1="-10" y1="273" x2="650" y2="273" stroke="#25334c" strokeWidth="1" strokeDasharray="5 7" />

        {/* Vertical Cross Streets */}
        {/* R. da Consolação (x: 89) */}
        <rect x="76" y="-10" width="26" height="380" fill="#121824" />
        <line x1="76" y1="-10" x2="76" y2="380" stroke="#1d273a" strokeWidth="1" />
        <line x1="102" y1="-10" x2="102" y2="380" stroke="#1d273a" strokeWidth="1" />
        <line x1="89" y1="-10" x2="89" y2="380" stroke="#25334c" strokeWidth="1" strokeDasharray="4 6" />

        {/* R. Bela Cintra (x: 209) */}
        <rect x="196" y="-10" width="26" height="380" fill="#121824" />
        <line x1="196" y1="-10" x2="196" y2="380" stroke="#1d273a" strokeWidth="1" />
        <line x1="222" y1="-10" x2="222" y2="380" stroke="#1d273a" strokeWidth="1" />
        <line x1="209" y1="-10" x2="209" y2="380" stroke="#25334c" strokeWidth="1" strokeDasharray="4 6" />

        {/* R. Haddock Lobo (x: 330) */}
        <rect x="316" y="-10" width="28" height="380" fill="#121824" />
        <line x1="316" y1="-10" x2="316" y2="380" stroke="#1d273a" strokeWidth="1" />
        <line x1="344" y1="-10" x2="344" y2="380" stroke="#1d273a" strokeWidth="1" />
        <line x1="330" y1="-10" x2="330" y2="380" stroke="#25334c" strokeWidth="1" strokeDasharray="4 6" />

        {/* R. Augusta (x: 429) */}
        <rect x="416" y="-10" width="26" height="380" fill="#121824" />
        <line x1="416" y1="-10" x2="416" y2="380" stroke="#1d273a" strokeWidth="1" />
        <line x1="442" y1="-10" x2="442" y2="380" stroke="#1d273a" strokeWidth="1" />
        <line x1="429" y1="-10" x2="429" y2="380" stroke="#25334c" strokeWidth="1" strokeDasharray="4 6" />

        {/* Al. Min. Rocha Azevedo (x: 519) */}
        <rect x="506" y="-10" width="26" height="380" fill="#121824" />
        <line x1="506" y1="-10" x2="506" y2="380" stroke="#1d273a" strokeWidth="1" />
        <line x1="532" y1="-10" x2="532" y2="380" stroke="#1d273a" strokeWidth="1" />
        <line x1="519" y1="-10" x2="519" y2="380" stroke="#25334c" strokeWidth="1" strokeDasharray="4 6" />

        {/* MAIN ARTERY: AVENIDA PAULISTA (y: 142 to 178) */}
        <rect x="-10" y="140" width="660" height="40" fill="#151c29" />
        <line x1="-10" y1="140" x2="650" y2="140" stroke="#26344b" strokeWidth="1.2" />
        <line x1="-10" y1="180" x2="650" y2="180" stroke="#26344b" strokeWidth="1.2" />

        {/* Av. Paulista Center Median Strip */}
        <rect x="-10" y="159" width="660" height="2" fill="#090d14" />
        <line x1="-10" y1="151" x2="650" y2="151" stroke="#2a3952" strokeWidth="0.8" strokeDasharray="6 8" />
        <line x1="-10" y1="169" x2="650" y2="169" stroke="#2a3952" strokeWidth="0.8" strokeDasharray="6 8" />

        {/* Pedestrian Crosswalks (Faixas de Pedestres) at Intersections */}
        {[89, 209, 330, 429, 519].map((crossX) => (
          <g key={`crosswalk-${crossX}`} opacity="0.35">
            <line x1={crossX - 8} y1="142" x2={crossX - 8} y2="158" stroke="#fff" strokeWidth="1.5" strokeDasharray="2.5 2" />
            <line x1={crossX + 8} y1="142" x2={crossX + 8} y2="158" stroke="#fff" strokeWidth="1.5" strokeDasharray="2.5 2" />
            <line x1={crossX - 8} y1="162" x2={crossX - 8} y2="178" stroke="#fff" strokeWidth="1.5" strokeDasharray="2.5 2" />
            <line x1={crossX + 8} y1="162" x2={crossX + 8} y2="178" stroke="#fff" strokeWidth="1.5" strokeDasharray="2.5 2" />
          </g>
        ))}
      </g>

      {/* ========================================================
          STREET LABELS & METRO STATIONS
      ======================================================== */}
      {showLabels && (
        <g id={`street-labels-${id}`} pointerEvents="none">
          <text
            x="385"
            y="161.5"
            fill="#7e91ac"
            fontSize="7"
            fontWeight="700"
            letterSpacing="2.5"
            textAnchor="middle"
            opacity="0.7"
          >
            AVENIDA PAULISTA
          </text>
          <text
            x="150"
            y="161.5"
            fill="#7e91ac"
            fontSize="6.5"
            fontWeight="700"
            letterSpacing="2"
            textAnchor="middle"
            opacity="0.6"
          >
            AV. PAULISTA
          </text>

          <text
            x="385"
            y="274.5"
            fill="#62738d"
            fontSize="6"
            fontWeight="600"
            letterSpacing="1.8"
            textAnchor="middle"
            opacity="0.6"
          >
            ALAMEDA SANTOS
          </text>

          <text
            x="331"
            y="225"
            fill="#62738d"
            fontSize="5.5"
            fontWeight="600"
            letterSpacing="1.2"
            textAnchor="middle"
            transform="rotate(90 331 225)"
            opacity="0.6"
          >
            R. HADDOCK LOBO
          </text>

          <text
            x="430"
            y="225"
            fill="#62738d"
            fontSize="5.5"
            fontWeight="600"
            letterSpacing="1.2"
            textAnchor="middle"
            transform="rotate(90 430 225)"
            opacity="0.6"
          >
            RUA AUGUSTA
          </text>

          <text
            x="210"
            y="95"
            fill="#62738d"
            fontSize="5.5"
            fontWeight="600"
            letterSpacing="1.2"
            textAnchor="middle"
            transform="rotate(90 210 95)"
            opacity="0.6"
          >
            R. BELA CINTRA
          </text>

          <text
            x="520"
            y="225"
            fill="#62738d"
            fontSize="5"
            fontWeight="600"
            letterSpacing="1"
            textAnchor="middle"
            transform="rotate(90 520 225)"
            opacity="0.6"
          >
            AL. MIN. ROCHA AZEVEDO
          </text>

          {/* Metro Stations Icons */}
          <g transform="translate(192, 148)" opacity="0.85">
            <circle cx="0" cy="0" r="4.5" fill={accentColor} />
            <text x="0" y="2.2" fill="#fff" fontSize="5" fontWeight="900" textAnchor="middle">
              M
            </text>
            <text x="7" y="2" fill="#94a3b8" fontSize="4.5" fontWeight="600">
              Consolação
            </text>
          </g>

          <g transform="translate(305, 148)" opacity="0.85">
            <circle cx="0" cy="0" r="4.5" fill={accentColor} />
            <text x="0" y="2.2" fill="#fff" fontSize="5" fontWeight="900" textAnchor="middle">
              M
            </text>
            <text x="7" y="2" fill="#94a3b8" fontSize="4.5" fontWeight="600">
              Trianon-MASP
            </text>
          </g>
        </g>
      )}

      {/* Custom SVG Layers */}
      {children}
    </svg>
  );
}
