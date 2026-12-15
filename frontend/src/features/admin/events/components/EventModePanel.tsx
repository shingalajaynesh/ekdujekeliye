'use client';

import React from 'react';
import { Program, EventZone } from '../../../../types';
import { LuxurySelect } from '../../../../components/LuxurySelect';
import { STATUS_OPTIONS, REGISTRATION_MODE_OPTIONS } from '../types';

// Same presets the digital pass uses (features/digital-pass/utils/tierTheme.ts)
const PASS_THEME_OPTIONS = [
  { value: '', label: 'Auto (from name)' },
  { value: 'forever-love', label: 'Gold' },
  { value: 'beloved', label: 'Indigo' },
  { value: 'pure-love', label: 'Rose' },
  { value: 'warm-hug', label: 'Copper' },
  { value: 'heartbeat', label: 'Emerald' },
  { value: 'vvip', label: 'VVIP' },
  { value: 'vip', label: 'VIP' },
  { value: 'classic', label: 'Classic' }
];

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
  const updateZone = (index: number, patch: Partial<EventZone>) => {
    setFormData((prev) => {
      const zones = [...(prev.zones || [])];
      zones[index] = { ...zones[index], ...patch };
      return { ...prev, zones };
    });
  };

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
                  {(formData.capacity || 0) - (editingProgram.approvedCount ?? editingProgram.bookingsCount ?? 0)} seats open for booking
                </span>
              ) : (
                <span className="text-rose-700 font-bold bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                  Capacity full (Marked Housefull)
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

        {/* Visible to Vidura Portal Toggle */}
        <div className="sm:col-span-2 flex items-center justify-between p-3.5 bg-teal-50/70 rounded-2xl border border-teal-200/80">
          <div className="pr-2">
            <span className="text-xs font-extrabold text-teal-950 block">
              Visible in Vidura Portal (/0703/vidura)
            </span>
            <span className="text-[11px] text-teal-800/90 block leading-tight">
              Controls whether Event Admin accounts can view and operate this event slot in Vidura.
            </span>
          </div>
          <input
            type="checkbox"
            checked={formData.visibleToAdmin !== false}
            onChange={(e) => setFormData((prev) => ({ ...prev, visibleToAdmin: e.target.checked }))}
            className="w-5 h-5 text-teal-600 rounded cursor-pointer accent-teal-600 flex-shrink-0"
          />
        </div>

        {/* Visible to Staff Portal Toggle */}
        <div className="sm:col-span-2 flex items-center justify-between p-3.5 bg-blue-50/70 rounded-2xl border border-blue-200/80">
          <div className="pr-2">
            <span className="text-xs font-extrabold text-blue-950 block flex items-center gap-1.5">
              <span>Visible in Staff Portal (/staff)</span>
            </span>
            <span className="text-[11px] text-blue-800/90 block leading-tight">
              Allows gate verification staff and door operators to view, search, and check in attendees for this event.
            </span>
          </div>
          <input
            type="checkbox"
            checked={formData.visibleToStaff !== false && formData.visibleToStaff !== undefined ? formData.visibleToStaff : false}
            onChange={(e) => setFormData((prev) => ({ ...prev, visibleToStaff: e.target.checked }))}
            className="w-5 h-5 text-blue-600 rounded cursor-pointer accent-blue-600 flex-shrink-0"
          />
        </div>

        {/* Visible to Public Website Toggle */}
        <div className="sm:col-span-2 flex items-center justify-between p-3.5 bg-emerald-50/70 rounded-2xl border border-emerald-200/80">
          <div className="pr-2">
            <span className="text-xs font-extrabold text-emerald-950 block flex items-center gap-1.5">
              <span>Visible on Public Website & Home Page</span>
            </span>
            <span className="text-[11px] text-emerald-800/90 block leading-tight">
              If unchecked, this event is hidden from public discovery and only accessible via direct link or staff portal.
            </span>
          </div>
          <input
            type="checkbox"
            checked={formData.visibleToPublic !== false}
            onChange={(e) => setFormData((prev) => ({ ...prev, visibleToPublic: e.target.checked }))}
            className="w-5 h-5 text-emerald-600 rounded cursor-pointer accent-emerald-600 flex-shrink-0"
          />
        </div>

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

        {/* Fine-Grained Operational Switches: Registration Open, Payments, Communications, Early Reg */}
        <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <label className="flex items-center justify-between gap-2 p-3 bg-white rounded-xl border border-stone-200 cursor-pointer">
            <div>
              <span className="text-xs font-bold text-stone-900 block">Registrations Open</span>
              <span className="text-[10px] text-stone-500 block">Accept new couple submissions</span>
            </div>
            <input
              type="checkbox"
              checked={formData.isRegistrationOpen !== false}
              onChange={(e) => setFormData((prev) => ({ ...prev, isRegistrationOpen: e.target.checked }))}
              className="w-4 h-4 text-rose-600 rounded accent-rose-600"
            />
          </label>

          <label className="flex items-center justify-between gap-2 p-3 bg-white rounded-xl border border-stone-200 cursor-pointer">
            <div>
              <span className="text-xs font-bold text-stone-900 block">Online Payments Enabled</span>
              <span className="text-[10px] text-stone-500 block">Allow Razorpay / UPI checkout</span>
            </div>
            <input
              type="checkbox"
              checked={formData.isPaymentEnabled !== false}
              onChange={(e) => setFormData((prev) => ({ ...prev, isPaymentEnabled: e.target.checked }))}
              className="w-4 h-4 text-rose-600 rounded accent-rose-600"
            />
          </label>

          <label className="flex items-center justify-between gap-2 p-3 bg-white rounded-xl border border-stone-200 cursor-pointer">
            <div>
              <span className="text-xs font-bold text-stone-900 block">Automated WhatsApp Alerts</span>
              <span className="text-[10px] text-stone-500 block">Send reminders &amp; pass messages</span>
            </div>
            <input
              type="checkbox"
              checked={formData.communicationsEnabled !== false}
              onChange={(e) => setFormData((prev) => ({ ...prev, communicationsEnabled: e.target.checked }))}
              className="w-4 h-4 text-rose-600 rounded accent-rose-600"
            />
          </label>

          <label className="flex items-center justify-between gap-2 p-3 bg-white rounded-xl border border-stone-200 cursor-pointer">
            <div>
              <span className="text-xs font-bold text-stone-900 block">Early Bird Pre-Registration</span>
              <span className="text-[10px] text-stone-500 block">Accept registrations before dates finalize</span>
            </div>
            <input
              type="checkbox"
              checked={Boolean(formData.earlyRegistrationMode)}
              onChange={(e) => setFormData((prev) => ({ ...prev, earlyRegistrationMode: e.target.checked }))}
              className="w-4 h-4 text-rose-600 rounded accent-rose-600"
            />
          </label>
        </div>

        <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Payment Opening Note (When Payments Waitlisted)
            </label>
            <input
              type="text"
              value={formData.paymentOpeningNote || ''}
              onChange={(e) => setFormData((prev) => ({ ...prev, paymentOpeningNote: e.target.value }))}
              placeholder="e.g. Payment links open 10 days before seminar"
              className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-base sm:text-xs font-medium text-stone-900 focus:outline-none focus:border-rose-500"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Payment Account Profile Key
            </label>
            <input
              type="text"
              value={formData.paymentAccount || 'primary'}
              onChange={(e) => setFormData((prev) => ({ ...prev, paymentAccount: e.target.value }))}
              placeholder="primary"
              className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-base sm:text-xs font-mono font-medium text-stone-900 focus:outline-none focus:border-rose-500"
            />
          </div>
        </div>

        {/* World Record Attempt Toggle */}
        <div className="sm:col-span-2 flex items-center justify-between p-3.5 bg-amber-50/70 rounded-2xl border border-amber-200/80">
          <div className="pr-2">
            <span className="text-xs font-extrabold text-amber-950 block flex items-center gap-1.5">
              <span>Official World Record Attempt</span>
            </span>
            <span className="text-[11px] text-amber-800/90 block leading-tight">
              Highlights this event on the public home page with the official World Record badge.
            </span>
          </div>
          <input
            type="checkbox"
            checked={formData.isRecordAttempt || formData.isGuinnessAttempt || false}
            onChange={(e) => setFormData((prev) => ({
              ...prev,
              isRecordAttempt: e.target.checked,
              isGuinnessAttempt: e.target.checked
            }))}
            className="w-5 h-5 text-amber-600 rounded cursor-pointer accent-amber-600 flex-shrink-0"
          />
        </div>

        {(formData.isRecordAttempt || formData.isGuinnessAttempt) && (
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Custom Record Logo URL (Optional)
            </label>
            <input
              type="url"
              value={formData.recordAttemptLogoUrl || ''}
              onChange={(e) => setFormData((prev) => ({ ...prev, recordAttemptLogoUrl: e.target.value }))}
              placeholder="Leave blank to use royal gold seal automatically"
              className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-base sm:text-xs font-medium text-stone-900 focus:outline-none focus:border-rose-500"
            />
            <p className="mt-1 text-[11px] text-stone-500">
              Leave blank to automatically display the sleek royal gold record badge on the website.
            </p>
          </div>
        )}

        {/* Zone Seating & Tiered Pricing Toggle */}
        <div className="sm:col-span-2 flex items-center justify-between p-3.5 bg-rose-50/70 rounded-2xl border border-rose-200/80">
          <div className="pr-2">
            <span className="text-xs font-extrabold text-rose-950 block">
              Enable Zone Seating & Tiered Pricing
            </span>
            <span className="text-[11px] text-rose-800/90 block leading-tight">
              Allows attendees to choose from dynamically configured seating zones with distinct pricing and quotas.
            </span>
          </div>
          <input
            type="checkbox"
            checked={formData.hasZones || false}
            onChange={(e) => {
              const enabled = e.target.checked;
              const defaultZones = formData.zones && formData.zones.length > 0
                ? formData.zones
                : [{
                    id: `zone-${Date.now()}`,
                    name: '',
                    price: Number(formData.price) || 0,
                    capacity: Number(formData.capacity) || 0,
                    bookedCouples: 0,
                    description: '',
                    badge: '',
                    amenities: []
                  }];
              const totalCap = defaultZones.reduce((sum, z) => sum + (Number(z.capacity) || 0), 0);
              setFormData((prev) => ({
                ...prev,
                hasZones: enabled,
                zones: enabled ? defaultZones : prev.zones,
                capacity: enabled ? totalCap : prev.capacity,
                price: enabled ? (defaultZones[defaultZones.length - 1]?.price || prev.price) : prev.price
              }));
            }}
            className="w-5 h-5 text-rose-600 rounded cursor-pointer accent-rose-600 flex-shrink-0"
          />
        </div>
      </div>

      {/* Customizable Zone Seating Editor */}
      {formData.hasZones && (
        <div className="mt-4 p-4 bg-stone-50/80 rounded-2xl border border-stone-200 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-stone-200">
            <div>
              <h4 className="text-xs font-bold text-stone-900 uppercase tracking-wider">
                Stadium Seating Zones & Quotas
              </h4>
              <p className="text-[11px] text-stone-500">
                Customize zone names, ticket prices, couple capacity limits, and perks.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right">
                <span className="text-xs font-bold text-stone-800">
                  Total: {(formData.zones || []).reduce((sum, z) => sum + (Number(z.capacity) || 0), 0)} Couples
                </span>
                <span className="text-[11px] text-stone-500 block">
                  ({(formData.zones || []).reduce((sum, z) => sum + (Number(z.capacity) || 0), 0) * 2} Attendees)
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  const nextIdx = (formData.zones || []).length + 1;
                  const newZones = [
                    ...(formData.zones || []),
                    {
                      id: `zone-${Date.now()}-${nextIdx}`,
                      name: '',
                      price: Number(formData.price) || 1500,
                      capacity: 100,
                      bookedCouples: 0,
                      description: '',
                      subtitle: '',
                      badge: '',
                      gate: '',
                      amenities: []
                    }
                  ];
                  const newTotal = newZones.reduce((sum, z) => sum + (Number(z.capacity) || 0), 0);
                  setFormData((prev) => ({ ...prev, zones: newZones, capacity: newTotal }));
                }}
                className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-[11px] rounded-xl shadow-xs cursor-pointer transition-colors whitespace-nowrap"
              >
                + Add Category
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {(formData.zones || []).map((zone, index) => (
              <div
                key={zone.id || index}
                className="p-3.5 bg-white rounded-xl border border-stone-200 shadow-xs space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-rose-800 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                      Zone {index + 1}
                    </span>
                    {(formData.zones || []).length > 1 && Number(zone.bookedCouples || 0) === 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          const newZones = (formData.zones || []).filter((_, i) => i !== index);
                          const newTotal = newZones.reduce((sum, z) => sum + (Number(z.capacity) || 0), 0);
                          setFormData((prev) => ({ ...prev, zones: newZones, capacity: newTotal }));
                        }}
                        className="text-[10px] font-bold text-rose-600 hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={zone.badge || ''}
                    onChange={(e) => {
                      const newZones = [...(formData.zones || [])];
                      newZones[index] = { ...newZones[index], badge: e.target.value };
                      setFormData((prev) => ({ ...prev, zones: newZones }));
                    }}
                    placeholder="Badge (e.g. VVIP Front Row)"
                    className="text-[11px] font-semibold text-stone-600 bg-stone-50 border border-stone-200 px-2 py-1 rounded-lg focus:outline-none focus:border-rose-400"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                  <div className="sm:col-span-1">
                    <label className="block text-[11px] font-bold text-stone-700 mb-0.5">Zone Name</label>
                    <input
                      type="text"
                      value={zone.name}
                      onChange={(e) => {
                        const newZones = [...(formData.zones || [])];
                        newZones[index] = { ...newZones[index], name: e.target.value };
                        setFormData((prev) => ({ ...prev, zones: newZones }));
                      }}
                      className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-300 rounded-lg text-xs font-semibold text-stone-900 focus:outline-none focus:border-rose-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-stone-700 mb-0.5">Price (₹ INR)</label>
                    <input
                      type="number"
                      value={zone.price}
                      onChange={(e) => {
                        const newZones = [...(formData.zones || [])];
                        newZones[index] = { ...newZones[index], price: Number(e.target.value) };
                        setFormData((prev) => ({ ...prev, zones: newZones }));
                      }}
                      className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-300 rounded-lg text-xs font-bold text-rose-900 focus:outline-none focus:border-rose-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-stone-700 mb-0.5">Couple Limit</label>
                    <input
                      type="number"
                      value={zone.capacity}
                      onChange={(e) => {
                        const newZones = [...(formData.zones || [])];
                        newZones[index] = { ...newZones[index], capacity: Number(e.target.value), isHousefull: false, status: '' };
                        const newTotal = newZones.reduce((sum, z) => sum + (Number(z.capacity) || 0), 0);
                        const approved = editingProgram ? (editingProgram.approvedCount ?? editingProgram.bookingsCount ?? 0) : 0;
                        let newStatus = formData.status || 'upcoming';
                        if (newTotal > approved && newStatus === 'housefull') {
                          newStatus = (newTotal > 0 && (approved / newTotal >= 0.85)) ? 'few_seats' : 'upcoming';
                        } else if (newTotal > 0 && approved >= newTotal && newStatus !== 'completed' && newStatus !== 'archived') {
                          newStatus = 'housefull';
                        }
                        setFormData((prev) => ({ ...prev, zones: newZones, capacity: newTotal, status: newStatus }));
                      }}
                      className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-300 rounded-lg text-xs font-bold text-stone-900 focus:outline-none focus:border-rose-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-stone-700 mb-0.5">
                      Entry Gate <span className="font-normal text-stone-400">(Optional)</span>
                    </label>
                    <input
                      type="text"
                      value={zone.gate || ''}
                      onChange={(e) => {
                        const newZones = [...(formData.zones || [])];
                        newZones[index] = { ...newZones[index], gate: e.target.value };
                        setFormData((prev) => ({ ...prev, zones: newZones }));
                      }}
                      placeholder="Leave blank if no separate gates"
                      className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-300 rounded-lg text-xs font-semibold text-stone-900 focus:outline-none focus:border-rose-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-stone-600 mb-0.5">Tagline / Subtitle</label>
                    <input
                      type="text"
                      value={zone.subtitle || ''}
                      onChange={(e) => {
                        const newZones = [...(formData.zones || [])];
                        newZones[index] = { ...newZones[index], subtitle: e.target.value };
                        setFormData((prev) => ({ ...prev, zones: newZones }));
                      }}
                      placeholder="e.g. The Ultimate Ek Duje Ke Liye Experience"
                      className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-300 rounded-lg text-xs text-stone-700 focus:outline-none focus:border-rose-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-stone-600 mb-0.5">Perks / Description</label>
                    <input
                      type="text"
                      value={zone.description || ''}
                      onChange={(e) => {
                        const newZones = [...(formData.zones || [])];
                        newZones[index] = { ...newZones[index], description: e.target.value };
                        setFormData((prev) => ({ ...prev, zones: newZones }));
                      }}
                      placeholder="Perks, keepsake, or seating location..."
                      className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-300 rounded-lg text-xs text-stone-700 focus:outline-none focus:border-rose-500"
                    />
                  </div>
                </div>

                {/* Pass & seat settings: replaces tier names hardcoded in code */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-2.5 bg-stone-50 rounded-lg border border-stone-200">
                  <div>
                    <label htmlFor={`zone-code-${index}`} className="block text-[11px] font-bold text-stone-700 mb-0.5">
                      Seat code <span className="font-normal text-stone-400">(e.g. WH)</span>
                    </label>
                    <input
                      id={`zone-code-${index}`}
                      type="text"
                      maxLength={5}
                      value={zone.code || ''}
                      onChange={(e) => updateZone(index, { code: e.target.value.replace(/[^A-Za-z0-9]/g, '').toUpperCase() })}
                      placeholder="Auto"
                      className="w-full px-2.5 py-1.5 bg-white border border-stone-300 rounded-lg text-xs font-mono font-bold uppercase text-stone-900 focus:outline-none focus:border-rose-500"
                    />
                  </div>
                  <div>
                    <label htmlFor={`zone-theme-${index}`} className="block text-[11px] font-bold text-stone-700 mb-0.5">Pass colour</label>
                    <select
                      id={`zone-theme-${index}`}
                      value={zone.theme || ''}
                      onChange={(e) => updateZone(index, { theme: e.target.value })}
                      className="w-full px-2 py-1.5 bg-white border border-stone-300 rounded-lg text-xs font-semibold text-stone-900 focus:outline-none focus:border-rose-500"
                    >
                      {PASS_THEME_OPTIONS.map((t) => (
                        <option key={t.value} value={t.value}>{t.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor={`zone-frame-${index}`} className="block text-[11px] font-bold text-stone-700 mb-0.5">Photo frame</label>
                    <select
                      id={`zone-frame-${index}`}
                      value={zone.hasPhotoFrame === undefined || zone.hasPhotoFrame === null ? '' : String(zone.hasPhotoFrame)}
                      onChange={(e) => updateZone(index, { hasPhotoFrame: e.target.value === '' ? undefined : e.target.value === 'true' })}
                      className="w-full px-2 py-1.5 bg-white border border-stone-300 rounded-lg text-xs font-semibold text-stone-900 focus:outline-none focus:border-rose-500"
                    >
                      <option value="">Auto</option>
                      <option value="true">Yes</option>
                      <option value="false">No</option>
                    </select>
                  </div>
                  <label className="flex items-center gap-2 self-end pb-1.5 text-[11px] font-bold text-stone-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={zone.isPublic !== false}
                      onChange={(e) => updateZone(index, { isPublic: e.target.checked })}
                      className="w-4 h-4 accent-rose-600 cursor-pointer"
                    />
                    Show on public form
                  </label>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-stone-600 mb-0.5">
                    Amenities &amp; Inclusions (One item per line)
                  </label>
                  <textarea
                    rows={4}
                    value={(zone.amenities || []).join('\n')}
                    onChange={(e) => {
                      const newZones = [...(formData.zones || [])];
                      newZones[index] = {
                        ...newZones[index],
                        amenities: e.target.value.split('\n').map((s) => s.trim()).filter(Boolean)
                      };
                      setFormData((prev) => ({ ...prev, zones: newZones }));
                    }}
                    placeholder="Golden Rose&#10;Love Candle&#10;Relationship Workbook&#10;Pen&#10;Couple Bag&#10;Promise Card&#10;Thank You Card"
                    className="w-full px-2.5 py-1.5 bg-stone-50 border border-stone-300 rounded-lg text-xs text-stone-700 focus:outline-none focus:border-rose-500 font-mono"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
