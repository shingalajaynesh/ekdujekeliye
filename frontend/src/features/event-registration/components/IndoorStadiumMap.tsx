'use client';

import React, { useState, useMemo } from 'react';
import { MapPinIcon } from '../../../components/Icons';

export interface RegistrationZone {
  id: string;
  name: string;
  price: number;
  capacity: number;
  bookedCouples?: number;
  description?: string;
  subtitle?: string;
  badge?: string;
  gate?: string;
  amenities?: string[];
}

interface IndoorStadiumMapProps {
  zones?: RegistrationZone[];
  selectedZoneId?: string;
  onSelectZone: (zoneId: string) => void;
  className?: string;
  isAmbassador?: boolean;
}

type CanonicalTier = 'forever-love' | 'beloved' | 'pure-love' | 'warm-hug' | 'heartbeat';

interface TierConfig {
  key: CanonicalTier;
  defaultName: string;
  defaultBadge: string;
  solidFill: string;
  solidStroke: string;
  highlightStroke: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
}

const TIER_CONFIGS: Record<CanonicalTier, TierConfig> = {
  'forever-love': {
    key: 'forever-love',
    defaultName: 'Forever Love',
    defaultBadge: 'VVIP Front Row',
    solidFill: '#2E689C', // Sapphire Steel Blue (Diamond in reference photo)
    solidStroke: '#1A3E60',
    highlightStroke: '#93C5FD',
    badgeBg: 'bg-blue-50',
    badgeText: 'text-blue-900',
    badgeBorder: 'border-blue-200'
  },
  'beloved': {
    key: 'beloved',
    defaultName: 'Beloved',
    defaultBadge: 'Prime Executive',
    solidFill: '#5A1252', // Regal Royal Plum (Platinum in reference photo)
    solidStroke: '#3A0B34',
    highlightStroke: '#F472B6',
    badgeBg: 'bg-purple-50',
    badgeText: 'text-purple-950',
    badgeBorder: 'border-purple-200'
  },
  'pure-love': {
    key: 'pure-love',
    defaultName: 'Pure Love',
    defaultBadge: 'Center Heart & Wings',
    solidFill: '#BE8523', // Warm Honey Mustard Gold (Gold in reference photo)
    solidStroke: '#8A5C0E',
    highlightStroke: '#FDE047',
    badgeBg: 'bg-amber-50',
    badgeText: 'text-amber-950',
    badgeBorder: 'border-amber-200'
  },
  'warm-hug': {
    key: 'warm-hug',
    defaultName: 'Warm Hug',
    defaultBadge: 'Classic Couple',
    solidFill: '#781622', // Deep Crimson Bronze (Bronze & Silver in reference photo)
    solidStroke: '#480A12',
    highlightStroke: '#FDA4AF',
    badgeBg: 'bg-rose-50',
    badgeText: 'text-rose-900',
    badgeBorder: 'border-rose-200'
  },
  'heartbeat': {
    key: 'heartbeat',
    defaultName: 'Heartbeat',
    defaultBadge: 'World Record Pass',
    solidFill: '#4A4F2A', // Deep Architectural Olive Khaki (General in reference photo)
    solidStroke: '#2B2F18',
    highlightStroke: '#E2E8F0',
    badgeBg: 'bg-stone-100',
    badgeText: 'text-stone-800',
    badgeBorder: 'border-stone-300'
  }
};

const CX = 355;
const CY = 360;

function makeAnnularSector(cx: number, cy: number, rIn: number, rOut: number, startDeg: number, endDeg: number): string {
  const radS = (Math.PI / 180) * startDeg;
  const radE = (Math.PI / 180) * endDeg;
  const x1Out = cx + rOut * Math.cos(radS);
  const y1Out = cy + rOut * Math.sin(radS);
  const x2Out = cx + rOut * Math.cos(radE);
  const y2Out = cy + rOut * Math.sin(radE);
  const x1In = cx + rIn * Math.cos(radE);
  const y1In = cy + rIn * Math.sin(radE);
  const x2In = cx + rIn * Math.cos(radS);
  const y2In = cy + rIn * Math.sin(radS);

  const largeArc = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
  return `M ${x1Out.toFixed(1)} ${y1Out.toFixed(1)} A ${rOut} ${rOut} 0 ${largeArc} 1 ${x2Out.toFixed(1)} ${y2Out.toFixed(1)} L ${x1In.toFixed(1)} ${y1In.toFixed(1)} A ${rIn} ${rIn} 0 ${largeArc} 0 ${x2In.toFixed(1)} ${y2In.toFixed(1)} Z`;
}

export function IndoorStadiumMap({
  zones = [],
  selectedZoneId,
  onSelectZone,
  className = '',
  isAmbassador = false
}: IndoorStadiumMapProps) {
  const [hoveredTier, setHoveredTier] = useState<CanonicalTier | null>(null);

  // Dynamic matching between canonical tiers and database event.zones
  const tierZoneMap = useMemo(() => {
    const map: Record<CanonicalTier, RegistrationZone | null> = {
      'forever-love': null,
      'beloved': null,
      'pure-love': null,
      'warm-hug': null,
      'heartbeat': null
    };

    if (!zones || zones.length === 0) return map;

    for (const z of zones) {
      const id = z.id.toLowerCase();
      const name = z.name.toLowerCase();

      if (id.includes('forever-love') || name.includes('forever') || id.includes('diamond')) {
        map['forever-love'] = z;
      } else if (id.includes('beloved') || name.includes('beloved') || id.includes('platinum')) {
        map['beloved'] = z;
      } else if (id.includes('pure-love') || name.includes('pure') || id.includes('gold')) {
        map['pure-love'] = z;
      } else if (id.includes('warm-hug') || name.includes('warm') || id.includes('bronze') || id.includes('silver')) {
        map['warm-hug'] = z;
      } else if (id.includes('heartbeat') || name.includes('heartbeat') || id.includes('general')) {
        map['heartbeat'] = z;
      }
    }

    return map;
  }, [zones]);

  // Determine currently active tier key from selectedZoneId
  const activeTierKey = useMemo<CanonicalTier>(() => {
    if (!selectedZoneId) return isAmbassador ? 'heartbeat' : 'warm-hug';
    for (const [key, zone] of Object.entries(tierZoneMap)) {
      if (zone && zone.id === selectedZoneId) {
        return key as CanonicalTier;
      }
    }
    const lowerId = selectedZoneId.toLowerCase();
    if (lowerId.includes('heartbeat')) return 'heartbeat';
    if (lowerId.includes('warm-hug')) return 'warm-hug';
    if (lowerId.includes('pure-love')) return 'pure-love';
    if (lowerId.includes('beloved')) return 'beloved';
    if (lowerId.includes('forever-love')) return 'forever-love';
    return isAmbassador ? 'heartbeat' : 'warm-hug';
  }, [selectedZoneId, tierZoneMap, isAmbassador]);

  // Inspected tier for HUD details
  const displayTierKey = hoveredTier || activeTierKey;
  const displayConfig = TIER_CONFIGS[displayTierKey];
  const displayZone = tierZoneMap[displayTierKey];

  const handleSectorClick = (tierKey: CanonicalTier) => {
    const targetZone = tierZoneMap[tierKey];
    if (targetZone) {
      const isLocked = !isAmbassador && tierKey === 'heartbeat';
      const isFull = isLocked || Boolean(targetZone.capacity && (targetZone.bookedCouples || 0) >= targetZone.capacity);
      if (isFull) return;
      onSelectZone(targetZone.id);
    }
  };

  const getSectorStyle = (tierKey: CanonicalTier, customFill?: string, customStroke?: string) => {
    const isSelected = activeTierKey === tierKey;
    const isHovered = hoveredTier === tierKey;
    const config = TIER_CONFIGS[tierKey];
    const zone = tierZoneMap[tierKey];
    const isLocked = !isAmbassador && tierKey === 'heartbeat';
    const isFull = isLocked || Boolean(zone?.capacity && (zone?.bookedCouples || 0) >= (zone?.capacity || 0));

    return {
      fill: isFull ? '#94A3B8' : (customFill || config.solidFill),
      stroke: isSelected ? config.highlightStroke : (customStroke || config.solidStroke),
      strokeWidth: isSelected ? 3.5 : isHovered ? 2.5 : 1.5,
      opacity: isFull ? 0.45 : isSelected ? 1 : isHovered ? 0.98 : 0.92,
      cursor: isFull ? 'not-allowed' : 'pointer',
      transition: 'all 0.18s ease-in-out',
      filter: isSelected ? 'drop-shadow(0 4px 8px rgba(0, 0, 0, 0.35))' : undefined
    };
  };

  return (
    <div className={`w-full bg-[#FAF9F6] border border-stone-200 rounded-3xl p-3 sm:p-6 lg:p-7 shadow-xs space-y-4 font-sans ${className}`}>
      {/* 1. Header Bar: Venue Context & Selection HUD */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-stone-200">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase tracking-wider font-extrabold text-stone-700 bg-stone-200/80 border border-stone-300 px-2.5 py-0.5 rounded-md flex items-center gap-1.5">
              <MapPinIcon className="w-3.5 h-3.5 text-stone-600" />
              <span>Pandit Dindayal Upadhyay Indoor Stadium, Surat</span>
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-black text-stone-900 tracking-tight">
            Seating Chart &mdash; Indoor Stadium
          </h3>
          <p className="text-xs text-stone-600 font-medium">
            Click any zone on the stadium layout to select your couple admission pass.
          </p>
        </div>

        {/* Selected / Hovered Zone Badge */}
        <div className="flex items-center gap-3 bg-white border border-stone-200 p-2 sm:p-2.5 rounded-2xl shadow-xs min-w-0">
          <div
            className="w-4 h-4 rounded-full flex-shrink-0 border border-black/10"
            style={{ backgroundColor: displayConfig.solidFill }}
          />
          <div className="min-w-0 text-left">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs sm:text-sm font-black text-stone-900 truncate">
                {displayZone?.name || displayConfig.defaultName}
              </span>
              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${!isAmbassador && displayTierKey === 'heartbeat' ? 'bg-rose-50 text-rose-800 border-rose-200' : `${displayConfig.badgeBg} ${displayConfig.badgeText} ${displayConfig.badgeBorder}`}`}>
                {!isAmbassador && displayTierKey === 'heartbeat' ? '🔒 Housefull / Team 100 Exclusive' : (displayZone?.badge || displayConfig.defaultBadge)}
              </span>
            </div>
            <div className="text-[11px] text-stone-600 font-bold">
              {displayZone ? `₹${displayZone.price.toLocaleString('en-IN')}` : 'Couple Pass'}
              <span className="text-stone-400 font-normal"> / 2 Persons (Husband &amp; Wife)</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Responsive Vector Arena Layout Exactly Matching the Reference Photo */}
      <div className="relative w-full bg-white border border-stone-200 rounded-2xl p-2 sm:p-4 flex items-center justify-center overflow-hidden">
        <div className="w-full max-w-[620px] mx-auto">
          <svg
            viewBox="0 0 710 720"
            className="w-full h-auto select-none block mx-auto"
            style={{ shapeRendering: 'geometricPrecision' }}
            aria-label="Indoor Stadium Seating Chart"
            role="region"
          >
            <defs>
              <filter id="map-text-shadow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="1.5" stdDeviation="1.2" floodColor="#000000" floodOpacity="0.8" />
              </filter>
            </defs>

            {/* Outer Circular Stadium Footprint */}
            <circle
              cx={CX}
              cy={CY}
              r="332"
              fill="#FFFFFF"
              stroke="#94A3B8"
              strokeWidth="2"
            />

            {/* Behind Stage Seating Rows (Concentric spectator bowl arcs matching reference photo) */}
            <g opacity="0.75">
              {[225, 245, 265, 285, 305, 325].map((r) => {
                const rS = (Math.PI / 180) * 22;
                const rE = (Math.PI / 180) * 158;
                const x1 = CX + r * Math.cos(rS);
                const y1 = CY + r * Math.sin(rS);
                const x2 = CX + r * Math.cos(rE);
                const y2 = CY + r * Math.sin(rE);
                return (
                  <path
                    key={r}
                    d={`M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`}
                    fill="none"
                    stroke="#CBD5E1"
                    strokeWidth="1.2"
                    strokeDasharray="3 2"
                  />
                );
              })}

              {/* Radial Aisle Stairs */}
              {[45, 70, 90, 110, 135].map((deg) => {
                const rad = (Math.PI / 180) * deg;
                const x1 = CX + 220 * Math.cos(rad);
                const y1 = CY + 220 * Math.sin(rad);
                const x2 = CX + 332 * Math.cos(rad);
                const y2 = CY + 332 * Math.sin(rad);
                return (
                  <line
                    key={deg}
                    x1={x1.toFixed(1)}
                    y1={y1.toFixed(1)}
                    x2={x2.toFixed(1)}
                    y2={y2.toFixed(1)}
                    stroke="#FFFFFF"
                    strokeWidth="3"
                  />
                );
              })}
            </g>

            {/* ============================================================= */}
            {/* 1. HEARTBEAT (General — Upper Curved Arc in 3 Segments)       */}
            {/* ============================================================= */}
            <g
              onClick={() => handleSectorClick('heartbeat')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleSectorClick('heartbeat');
                }
              }}
              onMouseEnter={() => setHoveredTier('heartbeat')}
              onMouseLeave={() => setHoveredTier(null)}
              role="button"
              tabIndex={0}
              aria-label="Zone Heartbeat"
            >
              {/* Left Segment */}
              <path
                d={makeAnnularSector(CX, CY, 265, 332, -142, -108)}
                style={getSectorStyle('heartbeat')}
              />
              {/* Center Segment */}
              <path
                d={makeAnnularSector(CX, CY, 265, 332, -104, -76)}
                style={getSectorStyle('heartbeat')}
              />
              {/* Right Segment */}
              <path
                d={makeAnnularSector(CX, CY, 265, 332, -72, -38)}
                style={getSectorStyle('heartbeat')}
              />

              {/* Heartbeat Text in 3 Places with Shadow Filter */}
              <text
                x={(CX + 298.5 * Math.cos((Math.PI / 180) * -125)).toFixed(1)}
                y={(CY + 298.5 * Math.sin((Math.PI / 180) * -125)).toFixed(1)}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#FFFFFF"
                fontSize="12"
                fontWeight="900"
                letterSpacing="1.2"
                filter="url(#map-text-shadow)"
                transform={`rotate(-35 ${(CX + 298.5 * Math.cos((Math.PI / 180) * -125)).toFixed(1)} ${(CY + 298.5 * Math.sin((Math.PI / 180) * -125)).toFixed(1)})`}
              >
                HEARTBEAT
              </text>
              <text
                x={CX}
                y={CY - 298.5}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#FFFFFF"
                fontSize="13"
                fontWeight="900"
                letterSpacing="1.8"
                filter="url(#map-text-shadow)"
              >
                HEARTBEAT
              </text>
              <text
                x={(CX + 298.5 * Math.cos((Math.PI / 180) * -55)).toFixed(1)}
                y={(CY + 298.5 * Math.sin((Math.PI / 180) * -55)).toFixed(1)}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#FFFFFF"
                fontSize="12"
                fontWeight="900"
                letterSpacing="1.2"
                filter="url(#map-text-shadow)"
                transform={`rotate(35 ${(CX + 298.5 * Math.cos((Math.PI / 180) * -55)).toFixed(1)} ${(CY + 298.5 * Math.sin((Math.PI / 180) * -55)).toFixed(1)})`}
              >
                HEARTBEAT
              </text>
            </g>

            {/* ============================================================= */}
            {/* 2. WARM HUG (Bronze Red Horseshoe & Teal Silver Columns)       */}
            {/* ============================================================= */}
            <g
              onClick={() => handleSectorClick('warm-hug')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleSectorClick('warm-hug');
                }
              }}
              onMouseEnter={() => setHoveredTier('warm-hug')}
              onMouseLeave={() => setHoveredTier(null)}
              role="button"
              tabIndex={0}
              aria-label="Zone Warm Hug"
            >
              {/* Bronze Top Curved Arc (3 Segments) */}
              <path
                d={makeAnnularSector(CX, CY, 212, 260, -142, -108)}
                style={getSectorStyle('warm-hug')}
              />
              <path
                d={makeAnnularSector(CX, CY, 212, 260, -104, -76)}
                style={getSectorStyle('warm-hug')}
              />
              <path
                d={makeAnnularSector(CX, CY, 212, 260, -72, -38)}
                style={getSectorStyle('warm-hug')}
              />

              {/* Text on Top Bronze Curved Segments */}
              <text
                x={(CX + 236 * Math.cos((Math.PI / 180) * -125)).toFixed(1)}
                y={(CY + 236 * Math.sin((Math.PI / 180) * -125)).toFixed(1)}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#FFFFFF"
                fontSize="11"
                fontWeight="900"
                letterSpacing="1.2"
                filter="url(#map-text-shadow)"
                transform={`rotate(-35 ${(CX + 236 * Math.cos((Math.PI / 180) * -125)).toFixed(1)} ${(CY + 236 * Math.sin((Math.PI / 180) * -125)).toFixed(1)})`}
              >
                WARM HUG
              </text>
              <text
                x={CX}
                y={CY - 236}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#FFFFFF"
                fontSize="12"
                fontWeight="900"
                letterSpacing="1.8"
                filter="url(#map-text-shadow)"
              >
                WARM HUG
              </text>
              <text
                x={(CX + 236 * Math.cos((Math.PI / 180) * -55)).toFixed(1)}
                y={(CY + 236 * Math.sin((Math.PI / 180) * -55)).toFixed(1)}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#FFFFFF"
                fontSize="11"
                fontWeight="900"
                letterSpacing="1.2"
                filter="url(#map-text-shadow)"
                transform={`rotate(35 ${(CX + 236 * Math.cos((Math.PI / 180) * -55)).toFixed(1)} ${(CY + 236 * Math.sin((Math.PI / 180) * -55)).toFixed(1)})`}
              >
                WARM HUG
              </text>

              {/* Left Outer Bronze Flank */}
              <path
                d={makeAnnularSector(CX, CY, 268, 332, -205, -147)}
                style={getSectorStyle('warm-hug')}
              />
              <text
                x="56"
                y="380"
                textAnchor="middle"
                dominantBaseline="central"
                fill="#FFFFFF"
                fontSize="13"
                fontWeight="900"
                letterSpacing="2"
                filter="url(#map-text-shadow)"
                transform="rotate(-90 56 380)"
              >
                WARM HUG
              </text>

              {/* Right Outer Bronze Flank */}
              <path
                d={makeAnnularSector(CX, CY, 268, 332, -33, 25)}
                style={getSectorStyle('warm-hug')}
              />
              <text
                x="654"
                y="380"
                textAnchor="middle"
                dominantBaseline="central"
                fill="#FFFFFF"
                fontSize="13"
                fontWeight="900"
                letterSpacing="2"
                filter="url(#map-text-shadow)"
                transform="rotate(90 654 380)"
              >
                WARM HUG
              </text>

              {/* Outer Curved Silver Columns (Teal) */}
              <path
                d={makeAnnularSector(CX, CY, 218, 264, -205, -147)}
                style={getSectorStyle('warm-hug', '#416E75', '#254246')}
              />
              <text
                x="117"
                y="375"
                textAnchor="middle"
                dominantBaseline="central"
                fill="#FFFFFF"
                fontSize="11"
                fontWeight="900"
                letterSpacing="1.5"
                filter="url(#map-text-shadow)"
                transform="rotate(-90 117 375)"
              >
                WARM HUG
              </text>

              <path
                d={makeAnnularSector(CX, CY, 218, 264, -33, 25)}
                style={getSectorStyle('warm-hug', '#416E75', '#254246')}
              />
              <text
                x="593"
                y="375"
                textAnchor="middle"
                dominantBaseline="central"
                fill="#FFFFFF"
                fontSize="11"
                fontWeight="900"
                letterSpacing="1.5"
                filter="url(#map-text-shadow)"
                transform="rotate(90 593 375)"
              >
                WARM HUG
              </text>

              {/* Inner Silver Columns (Teal) */}
              <polygon
                points="168,260 248,235 248,416 168,416"
                style={getSectorStyle('warm-hug', '#416E75', '#254246')}
              />
              <text
                x="208"
                y="325"
                textAnchor="middle"
                dominantBaseline="central"
                fill="#FFFFFF"
                fontSize="11"
                fontWeight="900"
                letterSpacing="1.5"
                filter="url(#map-text-shadow)"
                transform="rotate(-90 208 325)"
              >
                WARM HUG
              </text>

              <polygon
                points="542,260 462,235 462,416 542,416"
                style={getSectorStyle('warm-hug', '#416E75', '#254246')}
              />
              <text
                x="502"
                y="325"
                textAnchor="middle"
                dominantBaseline="central"
                fill="#FFFFFF"
                fontSize="11"
                fontWeight="900"
                letterSpacing="1.5"
                filter="url(#map-text-shadow)"
                transform="rotate(90 502 325)"
              >
                WARM HUG
              </text>
            </g>

            {/* ============================================================= */}
            {/* 3. PURE LOVE WINGS (Gold Wings flanking Diamond)              */}
            {/* ============================================================= */}
            <g
              onClick={() => handleSectorClick('pure-love')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleSectorClick('pure-love');
                }
              }}
              onMouseEnter={() => setHoveredTier('pure-love')}
              onMouseLeave={() => setHoveredTier(null)}
              role="button"
              tabIndex={0}
              aria-label="Zone Pure Love Wings"
            >
              {/* Left Gold Wing */}
              <polygon
                points="168,419 248,419 248,470 168,442"
                style={getSectorStyle('pure-love')}
              />
              <text
                x="210"
                y="440"
                textAnchor="middle"
                dominantBaseline="central"
                fill="#FFFFFF"
                fontSize="9.5"
                fontWeight="900"
                letterSpacing="0.5"
                filter="url(#map-text-shadow)"
                transform="rotate(-15 210 440)"
              >
                PURE LOVE
              </text>

              {/* Right Gold Wing */}
              <polygon
                points="542,419 462,419 462,470 542,442"
                style={getSectorStyle('pure-love')}
              />
              <text
                x="500"
                y="440"
                textAnchor="middle"
                dominantBaseline="central"
                fill="#FFFFFF"
                fontSize="9.5"
                fontWeight="900"
                letterSpacing="0.5"
                filter="url(#map-text-shadow)"
                transform="rotate(15 500 440)"
              >
                PURE LOVE
              </text>

              {/* ============================================================= */}
              {/* PURE LOVE (Main Central Floor Block — Gold in photo)          */}
              {/* ============================================================= */}
              <rect
                x="258"
                y="236"
                width="194"
                height="102"
                rx="3"
                style={getSectorStyle('pure-love')}
              />
              <text
                x="355"
                y="287"
                textAnchor="middle"
                dominantBaseline="central"
                fill="#FFFFFF"
                fontSize="16"
                fontWeight="900"
                letterSpacing="2"
                filter="url(#map-text-shadow)"
              >
                PURE LOVE
              </text>
            </g>

            {/* ============================================================= */}
            {/* 4. BELOVED (Central Floor Row 2 — Platinum in photo)          */}
            {/* ============================================================= */}
            <g
              onClick={() => handleSectorClick('beloved')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleSectorClick('beloved');
                }
              }}
              onMouseEnter={() => setHoveredTier('beloved')}
              onMouseLeave={() => setHoveredTier(null)}
              role="button"
              tabIndex={0}
              aria-label="Zone Beloved"
            >
              <rect
                x="258"
                y="345"
                width="194"
                height="70"
                rx="3"
                style={getSectorStyle('beloved')}
              />
              <text
                x="355"
                y="380"
                textAnchor="middle"
                dominantBaseline="central"
                fill="#FFFFFF"
                fontSize="15"
                fontWeight="900"
                letterSpacing="2"
                filter="url(#map-text-shadow)"
              >
                BELOVED
              </text>
            </g>

            {/* ============================================================= */}
            {/* 5. FOREVER LOVE (Front Row Floor — Diamond in photo)          */}
            {/* ============================================================= */}
            <g
              onClick={() => handleSectorClick('forever-love')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleSectorClick('forever-love');
                }
              }}
              onMouseEnter={() => setHoveredTier('forever-love')}
              onMouseLeave={() => setHoveredTier(null)}
              role="button"
              tabIndex={0}
              aria-label="Zone Forever Love"
            >
              <rect
                x="258"
                y="422"
                width="194"
                height="46"
                rx="3"
                style={getSectorStyle('forever-love')}
              />
              <text
                x="355"
                y="445"
                textAnchor="middle"
                dominantBaseline="central"
                fill="#FFFFFF"
                fontSize="13"
                fontWeight="900"
                letterSpacing="1.5"
                filter="url(#map-text-shadow)"
              >
                FOREVER LOVE
              </text>
            </g>

            {/* ============================================================= */}
            {/* 6. KEYNOTE STAGE (Solid Black Stage Platform at Bottom)       */}
            {/* ============================================================= */}
            <g>
              <rect
                x="258"
                y="485"
                width="194"
                height="72"
                rx="3"
                fill="#1A1D20"
                stroke="#0D0F10"
                strokeWidth="1.5"
              />
              <text
                x="355"
                y="521"
                textAnchor="middle"
                dominantBaseline="central"
                fill="#FFFFFF"
                fontSize="16"
                fontWeight="900"
                letterSpacing="3"
                filter="url(#map-text-shadow)"
              >
                STAGE
              </text>
            </g>
          </svg>
        </div>
      </div>

      {/* 3. Solid Swatch Legend (Matching Original Reference Photo Layout) */}
      <div className="pt-2">
        <p className="text-[10px] uppercase tracking-wider font-extrabold text-stone-500 mb-2">
          Seating Tiers &amp; Pricing:
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 text-xs">
          {(Object.keys(TIER_CONFIGS) as CanonicalTier[]).map((key) => {
            const config = TIER_CONFIGS[key];
            const zone = tierZoneMap[key];
            const isSelected = activeTierKey === key;

            return (
              <button
                key={key}
                type="button"
                onClick={() => handleSectorClick(key)}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                  isSelected
                    ? 'bg-white border-stone-900 ring-2 ring-stone-900/10 shadow-xs'
                    : 'bg-white border-stone-200 hover:border-stone-400'
                }`}
              >
                <span
                  className="w-4 h-4 rounded-full flex-shrink-0 border border-black/10"
                  style={{ backgroundColor: config.solidFill }}
                />
                <div className="min-w-0">
                  <span className="font-extrabold text-stone-900 block truncate text-[11px]">
                    {zone?.name || config.defaultName}
                  </span>
                  <span className="text-[10px] text-stone-500 font-bold block">
                    {zone ? `₹${zone.price.toLocaleString('en-IN')}` : 'Pass'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
