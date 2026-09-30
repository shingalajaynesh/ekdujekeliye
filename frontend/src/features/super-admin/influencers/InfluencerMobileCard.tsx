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
  CalendarIcon
} from '../../../components/Icons';
import { formatToDDMMYYYY } from '../../../utils/dateFormat';
import toast from 'react-hot-toast';

interface InfluencerMobileCardProps {
  item: InfluencerVideoItem;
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

export const InfluencerMobileCard: React.FC<InfluencerMobileCardProps> = ({
  item,
  onEdit,
  onDelete,
  onQuickStatus
}) => {
  const handleCopy = (text: string, label: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      toast.success(`${label} copied!`);
    }
  };

  const cleanDigits = item.phone.replace(/\D/g, '').slice(-10);
  const waLink = `https://wa.me/91${cleanDigits}?text=${encodeURIComponent(
    `Namaste ${item.name}, thank you for collaborating with Ek Duje Ke Liye!`
  )}`;

  return (
    <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
      {/* Header: Name, Platform, and Actions */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <h4 className="font-extrabold text-slate-900 text-sm">{item.name}</h4>
            <span className="px-1.5 py-0.5 rounded-md text-[9px] font-extrabold uppercase bg-purple-50 text-purple-700 border border-purple-200">
              {item.platform}
            </span>
          </div>
          {item.socialHandle && (
            <p className="text-xs text-purple-700 font-semibold truncate mt-0.5">
              {item.socialHandle}
            </p>
          )}
        </div>

        <div className="flex items-center gap-1 flex-shrink-0">
          <button
            type="button"
            onClick={() => onEdit(item)}
            className="p-1.5 text-slate-500 hover:text-purple-700 hover:bg-slate-100 rounded-lg transition-colors"
            title="Edit"
          >
            <EditIcon className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(item)}
            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
            title="Delete"
          >
            <Trash2Icon className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Phone & Quick Contact Buttons */}
      <div className="flex items-center justify-between gap-2 p-2.5 bg-slate-50 rounded-xl border border-slate-100">
        <div className="font-mono text-xs font-bold text-slate-800 flex items-center gap-1">
          <span>{item.phone}</span>
          <button
            type="button"
            onClick={() => handleCopy(item.phone, 'Phone number')}
            className="p-0.5 text-slate-400 hover:text-slate-700"
          >
            <CopyIcon className="w-3 h-3" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={waLink}
            target="_blank"
            rel="noopener noreferrer"
            className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[11px] flex items-center gap-1"
          >
            <WhatsappIcon className="w-3 h-3" />
            <span>Chat</span>
          </a>
          <a
            href={`tel:${cleanDigits}`}
            className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs"
          >
            <PhoneIcon className="w-3 h-3" />
          </a>
        </div>
      </div>

      {/* Event Tag */}
      {item.eventName && (
        <div className="text-[11px] text-slate-600 font-medium">
          Event: <strong className="text-slate-800">{item.eventName}</strong>
        </div>
      )}

      {/* Workflow Stage Controls */}
      <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-100">
        {/* Shoot */}
        <div>
          <span className="text-[10px] font-bold text-slate-400 block mb-0.5 uppercase">1. Shoot</span>
          <select
            value={item.shootStatus}
            onChange={(e) => onQuickStatus(item._id, { shootStatus: e.target.value as ShootStatus })}
            className={`w-full px-2 py-1 rounded-lg text-[10px] font-extrabold border ${
              item.shootStatus === 'COMPLETED'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : item.shootStatus === 'SCHEDULED'
                ? 'bg-amber-50 text-amber-800 border-amber-200'
                : 'bg-slate-50 text-slate-700 border-slate-200'
            }`}
          >
            <option value="PENDING">Pending</option>
            <option value="SCHEDULED">Scheduled</option>
            <option value="COMPLETED">Done</option>
          </select>
        </div>

        {/* Editing */}
        <div>
          <span className="text-[10px] font-bold text-slate-400 block mb-0.5 uppercase">2. Edit</span>
          <select
            value={item.editingStatus}
            onChange={(e) => onQuickStatus(item._id, { editingStatus: e.target.value as EditingStatus })}
            className={`w-full px-2 py-1 rounded-lg text-[10px] font-extrabold border ${
              item.editingStatus === 'COMPLETED'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : item.editingStatus === 'IN_PROGRESS'
                ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                : 'bg-slate-50 text-slate-700 border-slate-200'
            }`}
          >
            <option value="PENDING">Pending</option>
            <option value="IN_PROGRESS">Editing</option>
            <option value="COMPLETED">Done</option>
          </select>
        </div>

        {/* Post */}
        <div>
          <span className="text-[10px] font-bold text-slate-400 block mb-0.5 uppercase">3. Post</span>
          <select
            value={item.postStatus}
            onChange={(e) => onQuickStatus(item._id, { postStatus: e.target.value as PostStatus })}
            className={`w-full px-2 py-1 rounded-lg text-[10px] font-extrabold border ${
              item.postStatus === 'POSTED'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-rose-50 text-rose-700 border-rose-200'
            }`}
          >
            <option value="PENDING">Not Posted</option>
            <option value="POSTED">Live</option>
          </select>
        </div>
      </div>

      {/* Video Link */}
      {item.videoLink ? (
        <div className="flex items-center justify-between gap-2 p-2 bg-purple-50/60 rounded-xl border border-purple-100">
          <a
            href={item.videoLink}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-bold text-purple-700 hover:text-purple-900 flex items-center gap-1.5 truncate"
          >
            <VideoIcon className="w-3.5 h-3.5 flex-shrink-0" />
            <span className="truncate">Open Video Post</span>
            <ExternalLinkIcon className="w-3 h-3 flex-shrink-0" />
          </a>
          <button
            type="button"
            onClick={() => handleCopy(item.videoLink || '', 'Video link')}
            className="p-1 text-purple-600 hover:text-purple-800 rounded flex-shrink-0"
            title="Copy link"
          >
            <CopyIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <p className="text-[11px] text-slate-400 italic">No video link uploaded yet</p>
      )}
    </div>
  );
};
