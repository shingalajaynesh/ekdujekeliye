'use client';

import React from 'react';
import toast from 'react-hot-toast';
import { SparklesIcon } from '@/components/Icons';
import { FreeSeatZoneOption } from '@/types/freeSeats';

interface DynamicTierSelectorProps {
  zones: FreeSeatZoneOption[];
  selectedZoneId: string;
  onSelect: (zoneId: string) => void;
  title?: string;
  subtitle?: string;
  badgeText?: string;
  passPriceBadge?: string;
}

export function DynamicTierSelector({
  zones,
  selectedZoneId,
  onSelect,
  title = 'પસંદગીની બેઠક શ્રેણી પસંદ કરો (Select Pass Tier) *',
  subtitle = 'આ લિંક પર તમે ઉપલબ્ધ બેઠક શ્રેણીઓમાંથી તમારી પસંદગીની શ્રેણી પસંદ કરી શકો છો:',
  badgeText = '100% Free',
  passPriceBadge = '₹0 FREE'
}: DynamicTierSelectorProps) {
  if (!zones || zones.length === 0) return null;

  return (
    <div className="space-y-3 p-4 sm:p-5 bg-gradient-to-br from-amber-50/80 via-white to-purple-50/80 rounded-2xl border-2 border-amber-300 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <SparklesIcon className="w-4 h-4 text-amber-600 shrink-0" />
          <h4 className="text-xs font-black text-stone-900 uppercase tracking-wider">
            {title}
          </h4>
        </div>
        {badgeText && (
          <span className="text-[10px] font-black text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full border border-emerald-300 whitespace-nowrap">
            {badgeText}
          </span>
        )}
      </div>

      {subtitle && (
        <p className="text-[11px] text-stone-600 font-medium">{subtitle}</p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
        {zones.map((z) => {
          const isSelected = selectedZoneId === z.id;
          const isSoldOut = Boolean(z.isSoldOut);
          return (
            <button
              key={z.id}
              type="button"
              onClick={() => {
                if (isSoldOut) {
                  toast.error(`"${z.name}" ઝોન સંપૂર્ણ ભરાઈ ગયેલ છે (Housefull).`);
                  return;
                }
                onSelect(z.id);
              }}
              className={`p-3 rounded-xl border-2 transition-all flex items-center justify-between gap-2.5 text-left ${
                isSoldOut
                  ? 'bg-stone-100 border-stone-200 opacity-60 cursor-not-allowed'
                  : isSelected
                  ? 'bg-amber-500/10 border-amber-500 ring-2 ring-amber-500/20 shadow-sm cursor-pointer'
                  : 'bg-white border-stone-200 hover:border-stone-300 cursor-pointer'
              }`}
            >
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-1.5">
                  <div
                    className={`w-3.5 h-3.5 rounded-full border-2 shrink-0 flex items-center justify-center ${
                      isSoldOut
                        ? 'border-stone-300 bg-stone-200'
                        : isSelected
                        ? 'border-amber-600 bg-amber-600'
                        : 'border-stone-400'
                    }`}
                  >
                    {!isSoldOut && isSelected && (
                      <div className="w-1.5 h-1.5 rounded-full bg-white" />
                    )}
                  </div>
                  <span
                    className={`text-xs font-black truncate ${
                      isSoldOut ? 'text-stone-400 line-through' : 'text-stone-900'
                    }`}
                  >
                    {z.name}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[10px] font-bold text-stone-500 pl-5 flex-wrap">
                  {z.gate && <span>ગેટ: {z.gate}</span>}
                  {z.remainingSeats !== null &&
                    z.remainingSeats !== undefined &&
                    !isSoldOut && (
                      <span className="text-amber-700">
                        {z.remainingSeats} બાકી
                      </span>
                    )}
                  {isSoldOut && (
                    <span className="text-rose-600 font-black">Housefull (પૂર્ણ)</span>
                  )}
                </div>
              </div>

              <div className="text-right shrink-0">
                {isSoldOut ? (
                  <span className="text-[10px] font-black text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                    FULL
                  </span>
                ) : (
                  <>
                    {Number(z.price || 0) > 0 && (
                      <span className="text-[10px] line-through text-stone-400 block font-bold">
                        ₹{Number(z.price).toLocaleString('en-IN')}
                      </span>
                    )}
                    <span className="text-xs font-black text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                      {passPriceBadge}
                    </span>
                  </>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
