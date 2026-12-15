import React from 'react';
import type { FreeSeatLinkItem, FreeSeatRegistrationItem } from '../../../types/freeSeats';
import { XIcon, UsersIcon, SearchIcon, PhoneIcon, ExternalLinkIcon } from '../../../components/Icons';
import { getOptimizedPhotoUrl } from '@/utils/mediaPresets';
import { formatToDDMMYYYY } from '@/utils/dateFormat';

export interface FreeSeatsRegistrationsDrawerProps {
  selectedLinkForRegistrations: FreeSeatLinkItem | null;
  setSelectedLinkForRegistrations: React.Dispatch<React.SetStateAction<FreeSeatLinkItem | null>>;
  registrations: FreeSeatRegistrationItem[];
  loadingRegistrations: boolean;
  setReviewPhoto: React.Dispatch<React.SetStateAction<{ url: string; coupleName: string; inquiryId: string; } | null>>;
}

export function FreeSeatsRegistrationsDrawer({ selectedLinkForRegistrations, setSelectedLinkForRegistrations, registrations, loadingRegistrations, setReviewPhoto }: FreeSeatsRegistrationsDrawerProps) {
  return (
    <>
      {/* VIEW REGISTERED COUPLES DRAWER */}
      {selectedLinkForRegistrations && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex justify-end animate-in fade-in-50">
          <div className="bg-white w-full max-w-xl h-full shadow-2xl flex flex-col border-l border-slate-200 animate-in slide-in-from-right duration-200">
            {/* Drawer Header */}
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-rose-700 bg-rose-100 px-2 py-0.5 rounded-full">
                    {selectedLinkForRegistrations.linkType}
                  </span>
                  <span className="font-mono text-xs font-bold text-slate-600">
                    /{selectedLinkForRegistrations.code}
                  </span>
                </div>
                <h3 className="text-base font-black text-slate-900">
                  {selectedLinkForRegistrations.name}
                </h3>
                <p className="text-xs text-slate-500 font-medium">
                  {selectedLinkForRegistrations.targetZoneName} (ગેટ: {selectedLinkForRegistrations.gate || 'Main'})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLinkForRegistrations(null)}
                className="p-2 rounded-full hover:bg-slate-200 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>

            {/* Registrations List */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider">
                  રજીસ્ટર્ડ કપલ્સ ({registrations.length})
                </h4>
                {selectedLinkForRegistrations.maxSeats > 0 && (
                  <span className="text-xs font-bold text-slate-500">
                    ક્વોટા: {registrations.length} / {selectedLinkForRegistrations.maxSeats} Seats
                  </span>
                )}
              </div>

              {loadingRegistrations ? (
                <div className="py-20 text-center space-y-3">
                  <div className="w-8 h-8 border-4 border-rose-500 border-t-transparent rounded-full animate-spin mx-auto" />
                  <p className="text-xs font-bold text-slate-400">કપલ્સ ડેટા લોડ થઈ રહ્યો છે...</p>
                </div>
              ) : registrations.length === 0 ? (
                <div className="py-16 text-center space-y-2">
                  <UsersIcon className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="text-xs font-bold text-slate-500">
                    આ લિંક દ્વારા હજી સુધી કોઈ કપલે રજીસ્ટ્રેશન કર્યું નથી.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {registrations.map((reg) => (
                    <div
                      key={reg.inquiryId}
                      className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between gap-3 hover:bg-slate-100/70 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        {reg.couplePhoto && reg.couplePhoto !== '/sample_couple.png' ? (
                          <button
                            type="button"
                            onClick={() => setReviewPhoto({ url: reg.couplePhoto!, coupleName: reg.coupleName, inquiryId: reg.inquiryId })}
                            className="w-12 h-12 rounded-xl overflow-hidden border border-slate-300 shrink-0 hover:ring-2 hover:ring-rose-500 cursor-pointer relative group bg-stone-100"
                            title="કપલ ફોટો રીવ્યુ કરો (Click to Review Photo)"
                          >
                            <img
                              src={getOptimizedPhotoUrl(reg.couplePhoto, 'thumbnail')}
                              alt={reg.coupleName}
                              className="w-full h-full object-cover"
                              loading="lazy"
                              onError={(e) => {
                                const target = e.currentTarget;
                                if (reg.couplePhoto && !target.src.includes('preset=normal')) {
                                  target.src = getOptimizedPhotoUrl(reg.couplePhoto, 'normal');
                                }
                              }}
                            />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-xs font-bold transition-opacity">
                              <SearchIcon className="w-4 h-4" />
                            </div>
                          </button>
                        ) : (
                          <div className="w-12 h-12 rounded-xl bg-slate-200 flex items-center justify-center text-slate-400 text-[10px] font-bold shrink-0 text-center leading-tight">
                            No Photo
                          </div>
                        )}

                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-extrabold text-rose-700 bg-rose-100 px-2 py-0.5 rounded-md">
                              {reg.inquiryId}
                            </span>
                            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded-md">
                              પાસ કન્ફર્મ
                            </span>
                          </div>
                          <div className="font-extrabold text-slate-900 text-sm">
                            {reg.coupleName}
                          </div>
                          <div className="text-[11px] text-slate-500 flex items-center gap-2 font-medium">
                            <span className="inline-flex items-center gap-1">
                              <PhoneIcon className="w-3 h-3 text-slate-400 shrink-0" />
                              <span>{reg.phone}</span>
                            </span>
                            <span>•</span>
                            <span>ગેટ: {reg.gate}</span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right space-y-1">
                        <span className="text-[10px] text-slate-400 block">
                          {formatToDDMMYYYY(reg.registeredAt)}
                        </span>
                        <a
                          href={`/pass/${encodeURIComponent(reg.inquiryId)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-extrabold text-rose-600 hover:text-rose-700 hover:underline"
                        >
                          <span>પાસ જુઓ</span>
                          <ExternalLinkIcon className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
