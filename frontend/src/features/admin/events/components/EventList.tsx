'use client';

import React from 'react';
import { Program } from '../../../../types';
import { TicketIcon } from '../../../../components/Icons';
import { EventCard } from './EventCard';

interface EventListProps {
  filteredPrograms: Program[];
  todayStr: string;
  duplicatingId: string | null;
  exportingPdfId: string | null;
  isSuperAdmin: boolean;
  canExportPdf?: boolean;
  onStartEdit: (prog: Program) => void;
  onDuplicate: (prog: Program) => void;
  onExportCheckInPdf: (prog: Program) => void;
  onDelete: (id: string, name: string) => void;
  onCreateNew: () => void;
}

export const EventList: React.FC<EventListProps> = ({
  filteredPrograms,
  todayStr,
  duplicatingId,
  exportingPdfId,
  isSuperAdmin,
  canExportPdf = true,
  onStartEdit,
  onDuplicate,
  onExportCheckInPdf,
  onDelete,
  onCreateNew
}) => {
  if (filteredPrograms.length === 0) {
    return (
      <div className="bg-white p-8 sm:p-12 text-center rounded-2xl border border-stone-200 text-stone-500 space-y-3">
        <TicketIcon className="w-10 h-10 text-stone-300 mx-auto" />
        <p className="text-sm font-semibold text-stone-700">No event slots found matching your filter.</p>
        <button
          type="button"
          onClick={onCreateNew}
          className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer min-h-[40px]"
        >
          + Create New Event Slot
        </button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
      {filteredPrograms.map((prog) => (
        <EventCard
          key={prog.id}
          prog={prog}
          todayStr={todayStr}
          duplicatingId={duplicatingId}
          exportingPdfId={exportingPdfId}
          isSuperAdmin={isSuperAdmin}
          canExportPdf={canExportPdf}
          onStartEdit={onStartEdit}
          onDuplicate={onDuplicate}
          onExportCheckInPdf={onExportCheckInPdf}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
};
