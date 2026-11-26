import React, { useMemo } from 'react';
import { Program } from '@/types/event';
import { formatToDDMMYYYY } from '@/utils/dateFormat';

interface QuickRepliesBarProps {
  onSelectReply: (text: string) => void;
  activeEvent?: Program | null;
}

export const QuickRepliesBar: React.FC<QuickRepliesBarProps> = ({ onSelectReply, activeEvent }) => {
  const quickReplies = useMemo(() => {
    const venueLine = activeEvent?.venue
      ? `કાર્યક્રમ સ્થળ: ${activeEvent.venue}${activeEvent.city ? `, ${activeEvent.city}` : ''}.`
      : 'કાર્યક્રમનું સ્થળ અને સરનામું તમારા ડિજિટલ પાસમાં દર્શાવેલ છે.';
    const timeLine = activeEvent?.time
      ? `કાર્યક્રમ સમય: ${activeEvent.time}${activeEvent.date ? ` (${formatToDDMMYYYY(activeEvent.date)})` : ''}.`
      : 'રિપોર્ટિંગ સમય કાર્યક્રમ શરૂ થવાની 30 મિનિટ પહેલાંનો રહેશે.';

    return [
      { label: 'સ્વાગત / મદદ', text: 'નમસ્તે! એક દુજે કે લિયે કાર્યક્રમમાં આપનું હાર્દિક સ્વાગત છે. અમે તમને કેવી રીતે મદદ કરી શકીએ?' },
      { label: 'ડિજિટલ પાસ', text: 'તમારું રજીસ્ટ્રેશન અને પેમેન્ટ કન્ફર્મ છે. આપનો ડિજિટલ પાસ જોવા માટે મોકલેલ લિંક પર ક્લિક કરશો.' },
      { label: 'સ્થળ (Venue)', text: venueLine },
      { label: 'સમય (Time)', text: timeLine },
      { label: 'પાર્કિંગ માહિતી', text: 'ઓડિટોરિયમ પાસે પૂરતી પાર્કિંગ સુવિધા ઉપલબ્ધ છે.' },
      { label: 'ટીમ ચેક કરે છે', text: 'અમારી ટીમ તમારી વિગતો ચેક કરી રહી છે, થોડી વારમાં જાણ કરીએ છીએ.' }
    ];
  }, [activeEvent]);

  return (
    <div className="bg-[#FAF9F6] px-2.5 sm:px-3 py-1.5 border-t border-slate-200/80 flex items-center gap-1.5 overflow-x-auto text-[11px] scrollbar-none select-none">
      <span className="text-[10px] font-extrabold text-[#881337] uppercase tracking-wider whitespace-nowrap flex-shrink-0">
        ઝડપી જવાબ:
      </span>
      {quickReplies.map((item, i) => (
        <button
          key={i}
          type="button"
          onClick={() => onSelectReply(item.text)}
          className="px-2.5 py-1.5 sm:py-1 bg-white hover:bg-rose-50 hover:text-[#881337] hover:border-rose-300 text-slate-700 rounded-full whitespace-nowrap font-medium text-[11px] transition-colors border border-slate-200/80 shadow-2xs cursor-pointer flex-shrink-0 min-h-[30px] sm:min-h-0"
          title={item.text}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
};
