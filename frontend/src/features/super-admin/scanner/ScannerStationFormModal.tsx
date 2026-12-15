import React from 'react';
import type { ScannerStationData } from '../../admin/scanner/types';
import { XIcon, KeyIcon } from '../../../components/Icons';

export interface ScannerStationFormModalProps {
  showAddModal: boolean;
  setShowAddModal: React.Dispatch<React.SetStateAction<boolean>>;
  handleSaveStation: (e: React.FormEvent<Element>) => Promise<void>;
  editingStation: ScannerStationData | null;
  formStationNumber: string;
  setFormStationNumber: React.Dispatch<React.SetStateAction<string>>;
  formName: string;
  setFormName: React.Dispatch<React.SetStateAction<string>>;
  dynamicGates: string[];
  formGate: string;
  setFormGate: React.Dispatch<React.SetStateAction<string>>;
  formCustomGate: string;
  setFormCustomGate: React.Dispatch<React.SetStateAction<string>>;
  formQuota: string;
  setFormQuota: React.Dispatch<React.SetStateAction<string>>;
  setFormPin: React.Dispatch<React.SetStateAction<string>>;
  formPin: string;
  formOperatorPhone: string;
  setFormOperatorPhone: React.Dispatch<React.SetStateAction<string>>;
  formOperatorName: string;
  setFormOperatorName: React.Dispatch<React.SetStateAction<string>>;
  dynamicTierOptions: { id: string; label: string; gate?: string | undefined; }[];
  formTiers: string[];
  handleToggleTier: (tierId: string) => void;
  isSavingStation: boolean;
}

export function ScannerStationFormModal({ showAddModal, setShowAddModal, handleSaveStation, editingStation, formStationNumber, setFormStationNumber, formName, setFormName, dynamicGates, formGate, setFormGate, formCustomGate, setFormCustomGate, formQuota, setFormQuota, setFormPin, formPin, formOperatorPhone, setFormOperatorPhone, formOperatorName, setFormOperatorName, dynamicTierOptions, formTiers, handleToggleTier, isSavingStation }: ScannerStationFormModalProps) {
  return (
    <>
      {/* MODAL 2: Add / Edit Station Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowAddModal(false);
          }}
        >
          <form
            onSubmit={handleSaveStation}
            className="bg-white rounded-3xl max-w-lg w-full shadow-2xl flex flex-col my-auto max-h-[90vh] overflow-hidden animate-in fade-in-50 duration-150 border border-stone-200"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-stone-100 px-5 sm:px-6 py-4 flex-shrink-0 bg-stone-50/50">
              <div className="space-y-0.5">
                <h3 className="text-base font-black text-stone-900 uppercase tracking-tight">
                  {editingStation ? `Edit Scanner Station #${editingStation.stationNumber}` : 'Add New Scanner Station'}
                </h3>
                <p className="text-[11px] text-stone-500 font-medium">
                  Configure gate, quota, and assign 10-digit guard mobile
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-stone-400 hover:text-stone-700 p-2 rounded-xl hover:bg-stone-100 transition-colors cursor-pointer"
                title="Close (Esc)"
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Form Body */}
            <div className="space-y-3.5 text-xs p-5 sm:px-6 py-4 overflow-y-auto flex-1">
              <div>
                <label className="font-black text-stone-700 block mb-1">
                  Station Number (Auto-assigned if empty):
                </label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={formStationNumber}
                  onChange={(e) => setFormStationNumber(e.target.value)}
                  placeholder="Auto (e.g. 1)"
                  className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-stone-900 font-bold focus:bg-white focus:outline-rose-600"
                />
              </div>

              <div>
                <label className="font-black text-stone-700 block mb-1">Station Description / Label:</label>
                <input
                  type="text"
                  placeholder="e.g. Scanner 01 - Main Gate East"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-stone-900 font-medium focus:bg-white focus:outline-rose-600"
                />
              </div>

              <div>
                <label className="font-black text-stone-700 block mb-1">
                  {dynamicGates.length > 0 ? 'Gate Assignment:' : 'Venue Entry Assignment:'}
                </label>
                <select
                  value={formGate}
                  onChange={(e) => setFormGate(e.target.value)}
                  className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-stone-900 font-bold focus:bg-white focus:outline-rose-600 cursor-pointer"
                >
                  <option value="All Gates">
                    {dynamicGates.length > 0 ? 'All Gates (Universal)' : 'All Gates (Single Common Entry)'}
                  </option>
                  {dynamicGates.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                  <option value="Gate Other">Custom / Other Entry Label</option>
                </select>
                {formGate === 'Gate Other' && (
                  <input
                    type="text"
                    value={formCustomGate}
                    onChange={(e) => setFormCustomGate(e.target.value)}
                    placeholder="Enter custom gate or door name (e.g. Side Door)"
                    className="mt-2 w-full bg-white border border-stone-300 rounded-xl px-3 py-2 text-stone-900 font-bold focus:outline-rose-600"
                  />
                )}
              </div>

              <div>
                <label className="font-black text-stone-700 block mb-1">
                  Enforce Quota / Capacity Limit (0 = Unlimited):
                </label>
                <input
                  type="number"
                  min="0"
                  value={formQuota}
                  onChange={(e) => setFormQuota(e.target.value)}
                  placeholder="e.g. 999 or 0 for unlimited"
                  className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-stone-900 font-bold focus:bg-white focus:outline-rose-600"
                />
                <span className="text-[10px] text-stone-400 mt-0.5 block">
                  Scanner blocks admission with a Red Alert once this number is reached.
                </span>
              </div>

              {/* Station Security PIN */}
              <div className="space-y-1 bg-stone-50/80 border border-stone-200/80 rounded-2xl p-3">
                <div className="flex items-center justify-between">
                  <label className="font-black text-stone-700 block">Station Security PIN (4-Digits):</label>
                  <button
                    type="button"
                    onClick={() => setFormPin(Math.floor(1000 + Math.random() * 9000).toString())}
                    className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-600 hover:text-rose-800 cursor-pointer"
                  >
                    <KeyIcon className="w-3 h-3" />
                    <span>Generate New PIN</span>
                  </button>
                </div>
                <input
                  type="text"
                  maxLength={6}
                  required
                  value={formPin}
                  onChange={(e) => setFormPin(e.target.value)}
                  placeholder="e.g. 4829"
                  className="w-full bg-white border border-stone-300 rounded-xl px-3 py-2 text-stone-900 font-mono font-black text-sm tracking-widest focus:outline-rose-600"
                />
              </div>

              {/* Guard Assignment (Required 10-Digit Mobile Number) */}
              <div className="bg-rose-50/40 border border-rose-200/80 rounded-2xl p-3.5 space-y-2">
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="font-black text-stone-900 block text-xs">
                      Guard Mobile Number <span className="text-rose-600">*</span>:
                    </label>
                    <span className="text-[10px] text-rose-600 font-bold uppercase tracking-wider">Required to Save</span>
                  </div>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    placeholder="e.g. 9825012345 (10 digits)"
                    value={formOperatorPhone}
                    onChange={(e) => setFormOperatorPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    className="w-full bg-white border border-stone-300 rounded-xl px-3 py-2 text-stone-900 font-black text-sm tracking-wider focus:outline-rose-600"
                  />
                  <span className="text-[10px] text-stone-500 font-medium block">
                    Security guard will enter this mobile number and the station PIN above at <span className="font-mono font-bold">/0703/garuda</span> to log in.
                  </span>
                </div>

                <div className="pt-1">
                  <label className="font-bold text-stone-700 block mb-1 text-[11px]">Guard Name (Optional):</label>
                  <input
                    type="text"
                    placeholder="e.g. Vikram Singh"
                    value={formOperatorName}
                    onChange={(e) => setFormOperatorName(e.target.value)}
                    className="w-full bg-white border border-stone-300 rounded-xl px-3 py-1.5 text-stone-900 text-xs focus:outline-rose-600"
                  />
                </div>
              </div>

              <div>
                <label className="font-black text-stone-700 block mb-1.5">
                  Allowed Event Categories (Other categories trigger mismatch alert):
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {dynamicTierOptions.map((tier) => {
                    const isSelected = formTiers.includes(tier.id);
                    return (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => handleToggleTier(tier.id)}
                        className={`p-2 text-left rounded-xl border text-[11px] font-bold transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-rose-50 border-rose-400 text-rose-950 font-black'
                            : 'bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100'
                        }`}
                      >
                        {tier.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Modal Footer (Sticky at bottom!) */}
            <div className="px-5 sm:px-6 py-3.5 border-t border-stone-100 flex items-center justify-end gap-2.5 flex-shrink-0 bg-stone-50/80">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold rounded-xl text-xs transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingStation}
                className="px-5 py-2.5 bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white font-extrabold rounded-xl text-xs transition-all shadow-sm cursor-pointer flex items-center gap-1.5"
              >
                {isSavingStation && <span className="animate-spin">⏳</span>}
                <span>{isSavingStation ? 'Saving Station...' : editingStation ? 'Save Changes' : 'Create Scanner'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
