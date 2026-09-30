'use client';

import React, { useState, useEffect } from 'react';
import {
  InfluencerVideoItem,
  InfluencerFormData,
  InfluencerPlatform,
  ShootStatus,
  EditingStatus,
  PostStatus
} from '../../../types/influencer';
import { Program } from '../../../types/event';
import { XIcon, VideoIcon, CheckCircleIcon, AlertCircleIcon } from '../../../components/Icons';
import toast from 'react-hot-toast';

interface InfluencerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: InfluencerFormData) => Promise<void>;
  editingItem: InfluencerVideoItem | null;
  events: Program[];
}

export const InfluencerModal: React.FC<InfluencerModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editingItem,
  events
}) => {
  const [formData, setFormData] = useState<InfluencerFormData>({
    name: '',
    phone: '',
    platform: 'Instagram',
    socialHandle: '',
    eventId: '',
    shootStatus: 'PENDING',
    shootDate: '',
    editingStatus: 'PENDING',
    postStatus: 'PENDING',
    videoLink: '',
    postedAt: '',
    notes: ''
  });

  const [saving, setSaving] = useState(false);
  const [phoneError, setPhoneError] = useState('');

  useEffect(() => {
    if (editingItem) {
      setFormData({
        name: editingItem.name || '',
        phone: editingItem.phone || '',
        platform: editingItem.platform || 'Instagram',
        socialHandle: editingItem.socialHandle || '',
        eventId: editingItem.eventId || '',
        shootStatus: editingItem.shootStatus || 'PENDING',
        shootDate: editingItem.shootDate ? new Date(editingItem.shootDate).toISOString().split('T')[0] : '',
        editingStatus: editingItem.editingStatus || 'PENDING',
        postStatus: editingItem.postStatus || 'PENDING',
        videoLink: editingItem.videoLink || '',
        postedAt: editingItem.postedAt ? new Date(editingItem.postedAt).toISOString().split('T')[0] : '',
        notes: editingItem.notes || ''
      });
    } else {
      setFormData({
        name: '',
        phone: '',
        platform: 'Instagram',
        socialHandle: '',
        eventId: '',
        shootStatus: 'PENDING',
        shootDate: '',
        editingStatus: 'PENDING',
        postStatus: 'PENDING',
        videoLink: '',
        postedAt: '',
        notes: ''
      });
    }
    setPhoneError('');
  }, [editingItem, isOpen]);

  if (!isOpen) return null;

  const validatePhone = (val: string) => {
    const clean = val.replace(/\D/g, '');
    if (clean.length < 10) {
      setPhoneError('Please enter a valid 10-digit phone number.');
      return false;
    }
    setPhoneError('');
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error('Influencer name is required.');
      return;
    }
    if (!formData.phone.trim() || !validatePhone(formData.phone)) {
      toast.error('Please enter a valid contact phone number.');
      return;
    }

    setSaving(true);
    try {
      await onSave(formData);
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save influencer details.';
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div
        className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl my-8 overflow-hidden text-slate-800"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-purple-50 border border-purple-200 text-purple-700 flex items-center justify-center flex-shrink-0">
              <VideoIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 id="modal-title" className="text-sm font-extrabold text-slate-900">
                {editingItem ? 'Edit Influencer Video Record' : 'Add Influencer Invitation Video'}
              </h3>
              <p className="text-[11px] text-slate-500 font-medium">
                {editingItem ? 'ઇન્ફ્લુએન્સર વિગતો સુધારો' : 'નવો ઇન્ફ્લુએન્સર વિડીયો રેકોર્ડ ઉમેરો'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-xl transition-all cursor-pointer"
            aria-label="Close modal"
          >
            <XIcon className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* Row 1: Name and Phone */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Influencer / Creator Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Ramesh Patel"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:border-purple-600 focus:ring-1 focus:ring-purple-600 transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Contact Phone / WhatsApp <span className="text-rose-500">*</span>
              </label>
              <input
                type="tel"
                required
                placeholder="e.g. 9876543210"
                value={formData.phone}
                onChange={(e) => {
                  setFormData({ ...formData, phone: e.target.value });
                  if (phoneError) validatePhone(e.target.value);
                }}
                className={`w-full px-3.5 py-2.5 bg-slate-50 border ${
                  phoneError ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200'
                } rounded-xl text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:border-purple-600 focus:ring-1 focus:ring-purple-600 transition-all`}
              />
              {phoneError && (
                <p className="text-[10px] text-rose-600 mt-1 font-semibold flex items-center gap-1">
                  <AlertCircleIcon className="w-3 h-3 flex-shrink-0" />
                  {phoneError}
                </p>
              )}
            </div>
          </div>

          {/* Row 2: Platform and Social Handle */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Platform
              </label>
              <select
                value={formData.platform}
                onChange={(e) => setFormData({ ...formData, platform: e.target.value as InfluencerPlatform })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:border-purple-600 focus:ring-1 focus:ring-purple-600 transition-all cursor-pointer"
              >
                <option value="Instagram">Instagram</option>
                <option value="YouTube">YouTube</option>
                <option value="Facebook">Facebook</option>
                <option value="Twitter">Twitter / X</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Social Handle / Profile Link
              </label>
              <input
                type="text"
                placeholder="e.g. @creator_official or profile URL"
                value={formData.socialHandle}
                onChange={(e) => setFormData({ ...formData, socialHandle: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:border-purple-600 focus:ring-1 focus:ring-purple-600 transition-all"
              />
            </div>
          </div>

          {/* Row 3: Associated Event */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Associated Event
            </label>
            <select
              value={formData.eventId}
              onChange={(e) => setFormData({ ...formData, eventId: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:border-purple-600 focus:ring-1 focus:ring-purple-600 transition-all cursor-pointer"
            >
              <option value="">All Events / General Marketing (સામાન્ય માર્કેટિંગ)</option>
              {events.map((evt) => (
                <option key={evt.id} value={evt.id}>
                  {evt.name || evt.shortName || evt.id} ({evt.date || 'TBD'})
                </option>
              ))}
            </select>
          </div>

          {/* Workflow Stage Pipeline Divider */}
          <div className="pt-2 pb-1 border-t border-slate-100">
            <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              Workflow Status (Shoot &bull; Editing &bull; Post)
            </h4>
          </div>

          {/* Status Selectors: Shoot, Editing, Post */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 bg-slate-50/80 rounded-xl border border-slate-200/80">
            {/* 1. Shoot Status */}
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                1. Shoot Status (શૂટ)
              </label>
              <select
                value={formData.shootStatus}
                onChange={(e) => setFormData({ ...formData, shootStatus: e.target.value as ShootStatus })}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none focus:border-purple-600 cursor-pointer"
              >
                <option value="PENDING">Pending (બાકી)</option>
                <option value="SCHEDULED">Scheduled (નિયત)</option>
                <option value="COMPLETED">Completed (પૂર્ણ)</option>
              </select>
            </div>

            {/* 2. Editing Status */}
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                2. Editing Status (એડિટિંગ)
              </label>
              <select
                value={formData.editingStatus}
                onChange={(e) => setFormData({ ...formData, editingStatus: e.target.value as EditingStatus })}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none focus:border-purple-600 cursor-pointer"
              >
                <option value="PENDING">Pending (બાકી)</option>
                <option value="IN_PROGRESS">In Progress (ચાલુ)</option>
                <option value="COMPLETED">Completed (પૂર્ણ)</option>
              </select>
            </div>

            {/* 3. Post Status */}
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                3. Post Status (પોસ્ટ)
              </label>
              <select
                value={formData.postStatus}
                onChange={(e) => {
                  const val = e.target.value as PostStatus;
                  setFormData({
                    ...formData,
                    postStatus: val,
                    postedAt: val === 'POSTED' && !formData.postedAt ? new Date().toISOString().split('T')[0] : formData.postedAt
                  });
                }}
                className={`w-full px-3 py-2 bg-white border ${
                  formData.postStatus === 'POSTED' ? 'border-emerald-300 text-emerald-800 font-extrabold' : 'border-slate-200 text-slate-800'
                } rounded-lg text-xs font-semibold focus:outline-none focus:border-purple-600 cursor-pointer`}
              >
                <option value="PENDING">Not Posted (બાકી)</option>
                <option value="POSTED">Posted Live (પોસ્ટ થઈ ગયું)</option>
              </select>
            </div>
          </div>

          {/* Row 4: Video Link & Dates */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Video / Post URL (વિડીયો લિંક)
              </label>
              <input
                type="url"
                placeholder="https://instagram.com/reel/... or https://youtu.be/..."
                value={formData.videoLink}
                onChange={(e) => setFormData({ ...formData, videoLink: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:border-purple-600 focus:ring-1 focus:ring-purple-600 transition-all"
              />
              <span className="text-[10px] text-slate-500 block mt-1">
                Reel, YouTube video, or preview link
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {formData.postStatus === 'POSTED' ? 'Live Post Date' : 'Scheduled Shoot Date'}
              </label>
              <input
                type="date"
                value={formData.postStatus === 'POSTED' ? formData.postedAt : formData.shootDate}
                onChange={(e) => {
                  if (formData.postStatus === 'POSTED') {
                    setFormData({ ...formData, postedAt: e.target.value });
                  } else {
                    setFormData({ ...formData, shootDate: e.target.value });
                  }
                }}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:border-purple-600 focus:ring-1 focus:ring-purple-600 transition-all cursor-pointer"
              />
            </div>
          </div>

          {/* Row 5: Notes & Collaboration details */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Collaboration Notes / Deliverables (નોંધ)
            </label>
            <textarea
              rows={3}
              placeholder="e.g. 1 Instagram Reel + 2 Stories, shoot location, special instructions..."
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:border-purple-600 focus:ring-1 focus:ring-purple-600 transition-all resize-none"
            />
          </div>

          {/* Footer Actions */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2.5 border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-bold transition-all cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 bg-purple-700 hover:bg-purple-800 text-white rounded-xl text-xs font-bold shadow-md hover:shadow-lg transition-all flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {saving ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <CheckCircleIcon className="w-4 h-4" />
                  <span>{editingItem ? 'Update Record' : 'Save Influencer'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
