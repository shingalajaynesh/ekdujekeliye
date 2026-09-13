'use client';

import React from 'react';
import { Program } from '../../../../types';
import { LuxurySelect } from '../../../../components/LuxurySelect';
import { STATUS_OPTIONS, REGISTRATION_MODE_OPTIONS } from '../types';

interface EventModePanelProps {
  formData: Partial<Program>;
  setFormData: React.Dispatch<React.SetStateAction<Partial<Program>>>;
  editingProgram: Program | null;
}

export const EventModePanel: React.FC<EventModePanelProps> = ({
  formData,
  setFormData,
  editingProgram
}) => {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
        <div>
          <label className="block text-xs font-bold text-stone-700 mb-1">
            Total Couple Capacity *
          </label>
          <input
            type="number"
            required
            value={formData.capacity || ''}
            onChange={(e) => {
              const newCap = Number(e.target.value);
              const approved = editingProgram ? (editingProgram.approvedCount ?? editingProgram.bookingsCount ?? 0) : 0;
              let newStatus = formData.status || 'upcoming';
              if (newCap > approved && (newStatus === 'housefull' || !newStatus)) {
                newStatus = (newCap > 0 && (approved / newCap >= 0.85)) ? 'few_seats' : 'upcoming';
              } else if (newCap > 0 && approved >= newCap && newStatus !== 'completed' && newStatus !== 'archived') {
                newStatus = 'housefull';
              }
              setFormData((prev) => ({ ...prev, capacity: newCap, status: newStatus }));
            }}
            placeholder="e.g. 500"
            className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-base sm:text-xs font-medium text-stone-900 focus:outline-none focus:border-rose-500"
          />
          {editingProgram && (
            <div className="mt-1.5 text-[11px] font-semibold text-stone-500 flex items-center justify-between flex-wrap gap-1">
              <span>Confirmed: <b className="text-stone-800">{editingProgram.approvedCount ?? editingProgram.bookingsCount ?? 0}</b> couples</span>
              {(formData.capacity || 0) > (editingProgram.approvedCount ?? editingProgram.bookingsCount ?? 0) ? (
                <span className="text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  ✓ {(formData.capacity || 0) - (editingProgram.approvedCount ?? editingProgram.bookingsCount ?? 0)} seats open for booking
                </span>
              ) : (
                <span className="text-rose-700 font-bold bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                  🚨 Capacity full (Marked Housefull)
                </span>
              )}
            </div>
          )}
        </div>

        <div>
          <label className="block text-xs font-bold text-stone-700 mb-1">
            Couple Pass Fee (₹ INR) *
          </label>
          <input
            type="number"
            required
            value={formData.price !== undefined ? formData.price : 1500}
            onChange={(e) => {
              const val = Number(e.target.value);
              setFormData((prev) => ({ ...prev, price: val }));
            }}
            placeholder="1500"
            className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-base sm:text-xs font-medium text-stone-900 focus:outline-none focus:border-rose-500"
          />
        </div>

        {/* Status Dropdown using LuxurySelect */}
        <div>
          <label className="block text-xs font-bold text-stone-700 mb-1">
            Event Slot Status
          </label>
          <LuxurySelect
            value={formData.status || 'upcoming'}
            onChange={(val) => setFormData((prev) => ({ ...prev, status: val }))}
            options={STATUS_OPTIONS}
            variant="outline"
          />
        </div>

        {/* Registration Mode using LuxurySelect */}
        <div>
          <label className="block text-xs font-bold text-stone-700 mb-1">
            Registration Mode
          </label>
          <LuxurySelect
            value={formData.registrationMode || 'internal'}
            onChange={(val) => setFormData((prev) => ({ ...prev, registrationMode: val as any }))}
            options={REGISTRATION_MODE_OPTIONS}
            variant="outline"
          />
        </div>

        {formData.registrationMode === 'external' && (
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-stone-700 mb-1">
              External Registration Redirect URL *
            </label>
            <input
              type="url"
              required
              value={formData.externalRegistrationUrl || ''}
              onChange={(e) => setFormData((prev) => ({ ...prev, externalRegistrationUrl: e.target.value }))}
              placeholder="https://event-link.com"
              className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-base sm:text-xs font-medium text-stone-900 focus:outline-none focus:border-rose-500 font-mono"
            />
          </div>
        )}

        {/* Pause Registrations Toggle */}
        <div className="sm:col-span-2 flex items-center justify-between p-3.5 bg-stone-50 rounded-2xl border border-stone-200">
          <div className="pr-2">
            <span className="text-xs font-extrabold text-stone-900 block">
              Temporarily Close / Pause Inquiries
            </span>
            <span className="text-[11px] text-stone-500 block leading-tight">
              If checked, public visitors cannot submit registrations for this slot.
            </span>
          </div>
          <input
            type="checkbox"
            checked={formData.isInquiryClosed || false}
            onChange={(e) => setFormData((prev) => ({ ...prev, isInquiryClosed: e.target.checked }))}
            className="w-5 h-5 text-rose-600 rounded cursor-pointer accent-rose-600 flex-shrink-0"
          />
        </div>
      </div>
    </div>
  );
};
