'use client';

import React from 'react';

/**
 * Authentic Notary-Grade Manas Life Coach Official Rubber Stamp
 * Features double-ring geometry, circular curved text, and authentic ink aesthetics.
 */
export const ManasLifeCoachRubberStamp: React.FC<{
  className?: string;
  size?: number;
}> = ({ className = '', size }) => {
  return (
    <div
      className={`inline-block select-none transform -rotate-3 hover:rotate-0 transition-transform duration-300 ${className}`}
      style={size ? { width: size, height: size } : undefined}
      title="Manas Life Coach Official Seal"
    >
      <svg
        viewBox="0 0 160 160"
        width="100%"
        height="100%"
        className="text-rose-950 drop-shadow-xs"
        style={{ color: '#881337' }} // Deep Rose / Official Rubber Stamp Ink
      >
        <defs>
          {/* Circular text paths */}
          <path
            id="stampTopArc"
            d="M 22,80 A 58,58 0 1,1 138,80"
            fill="none"
          />
          <path
            id="stampBottomArc"
            d="M 138,80 A 58,58 0 0,1 22,80"
            fill="none"
          />
        </defs>

        {/* Outer serrated / dashed border */}
        <circle
          cx="80"
          cy="80"
          r="76"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeDasharray="4 2"
          fill="rgba(255, 241, 242, 0.25)"
        />

        {/* Outer solid rim */}
        <circle
          cx="80"
          cy="80"
          r="71"
          stroke="currentColor"
          strokeWidth="2"
          fill="none"
        />

        {/* Inner solid border */}
        <circle
          cx="80"
          cy="80"
          r="48"
          stroke="currentColor"
          strokeWidth="1.5"
          fill="none"
        />

        {/* Center decorative ring */}
        <circle
          cx="80"
          cy="80"
          r="44"
          stroke="currentColor"
          strokeWidth="0.8"
          strokeDasharray="2 1.5"
          fill="rgba(255, 228, 230, 0.15)"
        />

        {/* Top curved text */}
        <text
          fontSize="9.5"
          fontWeight="900"
          fontFamily="system-ui, sans-serif"
          letterSpacing="1.8"
          fill="currentColor"
        >
          <textPath href="#stampTopArc" startOffset="50%" textAnchor="middle">
            MANAS LIFE COACH • EK DUJE KE LIYE
          </textPath>
        </text>

        {/* Bottom curved text */}
        <text
          fontSize="8.5"
          fontWeight="800"
          fontFamily="system-ui, sans-serif"
          letterSpacing="1.5"
          fill="currentColor"
        >
          <textPath href="#stampBottomArc" startOffset="50%" textAnchor="middle">
            • OFFICIAL NOTARY SEAL • SURAT •
          </textPath>
        </text>

        {/* Center Emblem & Text */}
        <g textAnchor="middle" fill="currentColor">
          {/* Authority Marks */}
          <text x="80" y="65" fontSize="12" fontWeight="bold">
            • • •
          </text>

          {/* Core Seal Text */}
          <text
            x="80"
            y="78"
            fontSize="10"
            fontWeight="900"
            letterSpacing="1.2"
          >
            OFFICIALLY
          </text>
          <text
            x="80"
            y="91"
            fontSize="10"
            fontWeight="900"
            letterSpacing="1.2"
          >
            SEALED
          </text>
          <text
            x="80"
            y="102"
            fontSize="6.5"
            fontWeight="700"
            letterSpacing="0.8"
            fill="currentColor"
            opacity="0.9"
          >
            FIRST PARTY
          </text>
        </g>
      </svg>
    </div>
  );
};

/**
 * Authentic Flowing Calligraphy Digital Signature of Shri Manish Vaghasiya
 */
export const ManishVaghasiyaSignature: React.FC<{
  className?: string;
  width?: number | string;
  height?: number | string;
}> = ({ className = '', width = 200, height = 75 }) => {
  return (
    <div className={`inline-block select-none ${className}`} style={{ width, height }}>
      <svg
        viewBox="0 0 260 90"
        width="100%"
        height="100%"
        className="overflow-visible"
      >
        {/* Elegant Calligraphic Signature Path */}
        <path
          d="M 20,62 C 22,35 28,18 36,18 C 42,18 45,35 48,58 C 50,42 58,26 66,26 C 72,26 73,42 75,56 C 79,40 85,32 92,32 C 98,32 100,42 101,55 C 104,45 109,38 116,38 C 122,38 123,48 125,58 C 129,42 138,22 148,22 C 158,22 153,48 152,60 C 156,46 168,30 178,30 C 185,30 186,42 188,54 C 192,42 201,36 210,36 C 218,36 220,48 221,58 C 225,52 232,46 240,46 C 248,46 250,56 252,62"
          fill="none"
          stroke="#1e1b4b" // Deep Indigo Blue ink
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Dynamic Flourish & Underscore Sweep */}
        <path
          d="M 28,70 C 65,72 135,76 215,68 C 242,65 258,58 248,54 C 235,50 185,62 145,68 C 110,74 65,78 35,76"
          fill="none"
          stroke="#1e1b4b"
          strokeWidth="2.2"
          strokeLinecap="round"
        />

        {/* Final dot of authority */}
        <circle cx="254" cy="56" r="2.2" fill="#1e1b4b" />
      </svg>
    </div>
  );
};

/**
 * Bilateral First-Party Execution Panel (Manas Life Coach Seal + Manish Vaghasiya Signature)
 */
export const FirstPartyExecutionCard: React.FC<{
  className?: string;
}> = ({ className = '' }) => {
  return (
    <div
      className={`border border-stone-200 rounded-2xl p-4 sm:p-5 bg-white shadow-2xs space-y-4 ${className}`}
    >
      <div className="flex items-center justify-between border-b border-rose-100 pb-2.5">
        <div>
          <span className="text-[10px] sm:text-[11px] font-black uppercase tracking-wider text-rose-800 block">
            First Party (પક્ષકાર ૧) • Execution
          </span>
          <h4 className="text-sm sm:text-base font-black text-stone-900">
            MANAS LIFE COACH
          </h4>
        </div>
        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold uppercase tracking-wide">
          Official & Sealed
        </span>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-1">
        {/* Signature Box */}
        <div className="space-y-1.5 text-center sm:text-left flex-1">
          <div className="text-[11px] font-bold text-stone-500 uppercase tracking-wider">
            Authorized First Party Signature:
          </div>
          <div className="py-1 inline-block">
            <ManishVaghasiyaSignature width={190} height={60} />
          </div>
          <div className="border-t border-stone-200 pt-1.5">
            <div className="text-sm font-black text-stone-900">
              શ્રી મનીષ વઘાસિયા (Shri Manish Vaghasiya)
            </div>
            <div className="text-xs font-semibold text-rose-800">
              Founder, Master Life Coach & Author
            </div>
            <div className="text-[11px] text-stone-500 font-medium">
              Manas Life Coach • Surat, Gujarat (India)
            </div>
          </div>
        </div>

        {/* Notary Rubber Stamp */}
        <div className="flex flex-col items-center justify-center flex-shrink-0 pt-2 sm:pt-0">
          <ManasLifeCoachRubberStamp className="w-24 h-24 sm:w-28 sm:h-28" />
          <span className="text-[10px] font-mono font-bold text-rose-900/80 mt-1 uppercase tracking-wider">
            Seal of Authority
          </span>
        </div>
      </div>
    </div>
  );
};
