import React, { useState, useEffect, useRef } from 'react';

/* -------------------------------------------------------------------------- */
/* DATE MODULE UTILITIES & CONVERTERS                                         */
/* -------------------------------------------------------------------------- */
const MONTH_NAMES = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

export const formatToEventDateString = (isoOrText: string): string => {
  if (!isoOrText) return '';
  const trimmed = isoOrText.trim();
  if (trimmed.includes('T')) {
    const datePart = trimmed.split('T')[0];
    return formatToEventDateString(datePart);
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [y, m, d] = trimmed.split('-');
    const mIdx = parseInt(m, 10) - 1;
    return `${d.padStart(2, '0')} ${MONTH_NAMES[mIdx] || m} ${y}`;
  }
  const slashMatch = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (slashMatch) {
    const d = slashMatch[1].padStart(2, '0');
    const mIdx = parseInt(slashMatch[2], 10) - 1;
    return `${d} ${MONTH_NAMES[mIdx] || slashMatch[2]} ${slashMatch[3]}`;
  }
  const parts = trimmed.split(/\s+/);
  if (parts.length === 3) {
    const d = parts[0].padStart(2, '0');
    const mStr = parts[1].toUpperCase();
    const y = parts[2];
    if (MONTH_NAMES.includes(mStr)) {
      return `${d} ${mStr} ${y}`;
    }
  }
  return trimmed;
};

const toIsoDateInput = (str: string): string => {
  if (!str) return '';
  const trimmed = str.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parts = trimmed.split(/\s+/);
  if (parts.length === 3) {
    const day = parts[0].padStart(2, '0');
    const mIdx = MONTH_NAMES.indexOf(parts[1].toUpperCase());
    if (mIdx !== -1) {
      const month = String(mIdx + 1).padStart(2, '0');
      const year = parts[2];
      return `${year}-${month}-${day}`;
    }
  }
  const parsed = new Date(str);
  if (!isNaN(parsed.getTime())) {
    const year = parsed.getFullYear();
    const month = String(parsed.getMonth() + 1).padStart(2, '0');
    const day = String(parsed.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  return '';
};

const getEventDatePreview = (dateStr: string): string => {
  const iso = toIsoDateInput(dateStr);
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (isNaN(dt.getTime())) return '';
  return dt.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
};

/* -------------------------------------------------------------------------- */
/* ALL-INCLUSIVE COMMERCIAL POLICY NOTE GENERATOR                             */
/* -------------------------------------------------------------------------- */
export const buildAllInclusivePolicyNote = (amount: number): string => {
  const formatted = Number(amount || 0).toLocaleString('en-IN');
  return `આ નક્કી થયેલી કુલ રકમ (₹${formatted}) માં શ્રી મનીષ વઘાસિયા ફી, તમામ ટ્રાવેલિંગ ખર્ચ તથા કપલ કિટનો સંપૂર્ણ ખર્ચ સમાવિષ્ટ (Included) છે. હોટલ રૂમ (2 રૂમ 5 વ્યક્તિ માટે) અને ભોજનની વ્યવસ્થા આયોજકે પોતાના ખર્ચે અલગથી કરવાની રહેશે (હોટેલનો સમાવેશ નથી).\n\nThis agreed total package (₹${formatted}) includes Speaker Honorarium, Round-Trip Travel Logistics, and all Couple Kit materials. Hotel accommodation (2 verified rooms for 5 team members) and meals remain strictly the organizer's separate responsibility and expense (hotel lodging is NOT included).`;
};

/* -------------------------------------------------------------------------- */
/* INTERACTIVE LUXURY DATE MODULE COMPONENT                                   */
/* -------------------------------------------------------------------------- */
interface EventDateModuleProps {
  value: string;
  onChange: (val: string) => void;
}

export const EventDateModule: React.FC<EventDateModuleProps> = ({ value, onChange }) => {
  const hiddenDateRef = useRef<HTMLInputElement>(null);
  const [isoValue, setIsoValue] = useState(() => toIsoDateInput(value));

  useEffect(() => {
    setIsoValue(toIsoDateInput(value));
  }, [value]);

  const handleIsoSelect = (isoStr: string) => {
    setIsoValue(isoStr);
    if (isoStr) {
      const formatted = formatToEventDateString(isoStr);
      onChange(formatted);
    }
  };

  const handleManualTextChange = (text: string) => {
    onChange(text);
    const iso = toIsoDateInput(text);
    if (iso) setIsoValue(iso);
  };

  const triggerCalendar = () => {
    const el = hiddenDateRef.current;
    if (!el) return;
    try {
      if (typeof el.showPicker === 'function') {
        el.showPicker();
      } else {
        el.focus();
      }
    } catch {
      el.focus();
    }
  };

  const dayPreview = getEventDatePreview(value);

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <label className="block text-xs font-bold text-stone-700">
          Event Date *
        </label>
        {dayPreview && (
          <span className="text-[10px] sm:text-[11px] font-bold text-rose-800 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200/80">
            {dayPreview}
          </span>
        )}
      </div>

      <div className="relative flex items-center">
        <input
          type="text"
          required
          value={value}
          onChange={(e) => handleManualTextChange(e.target.value)}
          placeholder="e.g. 27 OCT 2026"
          className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-stone-300 bg-white text-stone-900 text-xs sm:text-sm font-bold tracking-wide uppercase focus:border-rose-700 focus:ring-2 focus:ring-rose-700/20 transition-all placeholder:font-normal placeholder:normal-case placeholder:text-stone-400"
        />

        {/* Calendar Picker Trigger Icon */}
        <button
          type="button"
          onClick={triggerCalendar}
          className="absolute right-1.5 p-1.5 text-stone-400 hover:text-rose-800 hover:bg-rose-50 rounded-lg transition-colors"
          title="Open Calendar Picker"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        </button>

        {/* Hidden HTML5 Native Date Picker */}
        <input
          ref={hiddenDateRef}
          type="date"
          value={isoValue}
          onChange={(e) => handleIsoSelect(e.target.value)}
          className="sr-only"
          tabIndex={-1}
        />
      </div>

      <div className="flex items-center gap-1.5 mt-1 text-[10px] text-stone-500 font-medium">
        <span>Format:</span>
        <span className="font-mono font-bold text-stone-700 bg-stone-100 px-1 py-0.2 rounded border border-stone-200">
          DD MMM YYYY
        </span>
        <span>(e.g. 27 OCT 2026)</span>
      </div>
    </div>
  );
};
