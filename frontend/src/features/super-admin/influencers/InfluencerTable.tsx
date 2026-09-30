'use client';

import React from 'react';
import {
  InfluencerVideoItem,
  ShootStatus,
  EditingStatus,
  PostStatus
} from '../../../types/influencer';
import {
  VideoIcon,
  PhoneIcon,
  WhatsappIcon,
  ExternalLinkIcon,
  CopyIcon,
  EditIcon,
  Trash2Icon,
  CheckCircleIcon,
  ClockIcon,
  CalendarIcon
} from '../../../components/Icons';
import { formatToDDMMYYYY } from '../../../utils/dateFormat';
import toast from 'react-hot-toast';

interface InfluencerTableProps {
  items: InfluencerVideoItem[];
  onEdit: (item: InfluencerVideoItem) => void;
  onDelete: (item: InfluencerVideoItem) => void;
  onQuickStatus: (
    id: string,
    updates: {
      shootStatus?: ShootStatus;
      editingStatus?: EditingStatus;
      postStatus?: PostStatus;
    }
  ) => Promise<void>;
}

export const InfluencerTable: React.FC<InfluencerTableProps> = ({
  items,
  onEdit,
  onDelete,
  onQuickStatus
}) => {
  const handleCopy = (text: string, label: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      toast.success(`${label} copied to clipboard!`);
    }
  };

  const getCleanPhone = (phone: string) => {
    return phone.replace(/\D/g, '').slice(-10);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      <div className="overflow-x-auto touch-scroll">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-extrabold uppercase text-[10px] tracking-wider">
              <th className="py-3.5 px-4">Creator / Influencer</th>
              <th className="py-3.5 px-3">Contact & Chat</th>
              <th className="py-3.5 px-3">Event / Campaign</th>
              <th className="py-3.5 px-3">Shoot Status</th>
              <th className="py-3.5 px-3">Editing Status</th>
              <th className="py-3.5 px-3">Post & Video Link</th>
              <th className="py-3.5 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((item) => {
              const cleanDigits = getCleanPhone(item.phone);
              const waLink = `https://wa.me/91${cleanDigits}?text=${encodeURIComponent(
                `Namaste ${item.name}, thank you for collaborating with Ek Duje Ke Liye!`
              )}`;

              return (
                <tr key={item._id} className="hover:bg-slate-50/70 transition-colors">
                  {/* 1. Creator info */}
                  <td className="py-3 px-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-extrabold text-slate-900 text-xs">
                          {item.name}
                        </span>
                        <span className="px-1.5 py-0.5 rounded-md text-[9px] font-extrabold uppercase tracking-wide bg-purple-50 text-purple-700 border border-purple-200">
                          {item.platform}
                        </span>
                      </div>
                      {item.socialHandle ? (
                        <div className="text-[11px] text-slate-500 font-medium truncate mt-0.5">
                          {item.socialHandle.startsWith('http') ? (
                            <a
                              href={item.socialHandle}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-purple-600 hover:text-purple-800 hover:underline flex items-center gap-1"
                            >
                              <span>{item.socialHandle}</span>
                              <ExternalLinkIcon className="w-2.5 h-2.5 flex-shrink-0" />
                            </a>
                          ) : (
                            <span className="text-slate-600 font-semibold">{item.socialHandle}</span>
                          )}
                        </div>
                      ) : (
                        <span className="text-[10px] text-slate-400 italic">No handle specified</span>
                      )}
                    </div>
                  </td>

                  {/* 2. Contact and quick links */}
                  <td className="py-3 px-3">
                    <div className="space-y-1">
                      <div className="font-mono text-[11px] font-bold text-slate-800 flex items-center gap-1">
                        <span>{item.phone}</span>
                        <button
                          type="button"
                          onClick={() => handleCopy(item.phone, 'Phone number')}
                          className="p-0.5 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
                          title="Copy phone"
                        >
                          <CopyIcon className="w-2.5 h-2.5" />
                        </button>
                      </div>
                      <div className="flex items-center gap-1.5 pt-0.5">
                        <a
                          href={waLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2 py-0.5 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold text-[10px] flex items-center gap-1 transition-all"
                          title="Open WhatsApp chat"
                        >
                          <WhatsappIcon className="w-2.5 h-2.5" />
                          <span>WhatsApp</span>
                        </a>
                        <a
                          href={`tel:${cleanDigits}`}
                          className="p-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-[10px] transition-all"
                          title="Call phone"
                        >
                          <PhoneIcon className="w-2.5 h-2.5" />
                        </a>
                      </div>
                    </div>
                  </td>

                  {/* 3. Event */}
                  <td className="py-3 px-3">
                    {item.eventName ? (
                      <span className="px-2 py-1 rounded-lg bg-slate-100 text-slate-800 border border-slate-200 text-[11px] font-bold inline-block max-w-[150px] truncate">
                        {item.eventName}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-md bg-slate-50 text-slate-500 border border-slate-200 text-[10px] font-semibold">
                        General / All Events
                      </span>
                    )}
                  </td>

                  {/* 4. Shoot Status */}
                  <td className="py-3 px-3">
                    <div className="space-y-1">
                      <select
                        value={item.shootStatus}
                        onChange={(e) => onQuickStatus(item._id, { shootStatus: e.target.value as ShootStatus })}
                        className={`px-2 py-1 rounded-lg text-[10px] font-extrabold border cursor-pointer ${
                          item.shootStatus === 'COMPLETED'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : item.shootStatus === 'SCHEDULED'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        <option value="PENDING">Pending (બાકી)</option>
                        <option value="SCHEDULED">Scheduled (નિયત)</option>
                        <option value="COMPLETED">Completed (પૂર્ણ)</option>
                      </select>
                      {item.shootDate && (
                        <div className="text-[10px] text-slate-500 font-medium flex items-center gap-1">
                          <CalendarIcon className="w-2.5 h-2.5" />
                          <span>{formatToDDMMYYYY(item.shootDate)}</span>
                        </div>
                      )}
                    </div>
                  </td>

                  {/* 5. Editing Status */}
                  <td className="py-3 px-3">
                    <select
                      value={item.editingStatus}
                      onChange={(e) => onQuickStatus(item._id, { editingStatus: e.target.value as EditingStatus })}
                      className={`px-2 py-1 rounded-lg text-[10px] font-extrabold border cursor-pointer ${
                        item.editingStatus === 'COMPLETED'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : item.editingStatus === 'IN_PROGRESS'
                          ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                          : 'bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      <option value="PENDING">Pending (બાકી)</option>
                      <option value="IN_PROGRESS">In Progress (ચાલુ)</option>
                      <option value="COMPLETED">Completed (પૂર્ણ)</option>
                    </select>
                  </td>

                  {/* 6. Post Status & Video Link */}
                  <td className="py-3 px-3">
                    <div className="space-y-1.5">
                      <select
                        value={item.postStatus}
                        onChange={(e) => onQuickStatus(item._id, { postStatus: e.target.value as PostStatus })}
                        className={`px-2 py-1 rounded-lg text-[10px] font-extrabold border cursor-pointer ${
                          item.postStatus === 'POSTED'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        <option value="PENDING">Not Posted (બાકી)</option>
                        <option value="POSTED">Posted Live (લાઈવ)</option>
                      </select>

                      {item.videoLink ? (
                        <div className="flex items-center gap-1.5">
                          <a
                            href={item.videoLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2 py-0.5 rounded-md bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 font-bold text-[10px] flex items-center gap-1 transition-all"
                            title="Open video link"
                          >
                            <ExternalLinkIcon className="w-2.5 h-2.5 flex-shrink-0" />
                            <span>Watch Video</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => handleCopy(item.videoLink || '', 'Video link')}
                            className="p-1 text-slate-400 hover:text-slate-700 rounded"
                            title="Copy video link"
                          >
                            <CopyIcon className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-[10px] text-slate-400 italic block">No link added yet</span>
                      )}
                    </div>
                  </td>

                  {/* 7. Row Actions */}
                  <td className="py-3 px-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onEdit(item)}
                        className="p-1.5 text-slate-500 hover:text-purple-700 hover:bg-purple-50 border border-slate-200 rounded-lg transition-colors cursor-pointer"
                        title="Edit record"
                      >
                        <EditIcon className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(item)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 rounded-lg transition-colors cursor-pointer"
                        title="Delete record"
                      >
                        <Trash2Icon className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
