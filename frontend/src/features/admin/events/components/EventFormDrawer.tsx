'use client';

import React from 'react';
import { Program } from '../../../../types';
import {
  TicketIcon,
  XIcon,
  FileTextIcon,
  AlertTriangleIcon,
  UploadIcon,
  CheckIcon,
  CameraIcon
} from '../../../../components/Icons';
import { SectionId, SECTIONS } from '../types';
import { EventModePanel } from './EventModePanel';
import { PassTemplateEditor } from './PassTemplateEditor';
import { parseDateToISO } from '../../../../utils/dateFormat';
import { OFFICIAL_HELPLINE } from '@/constants/helpline';

interface EventFormDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  editingProgram: Program | null;
  activeSection: SectionId;
  setActiveSection: (sec: SectionId) => void;
  mobileOpenSections: Record<SectionId, boolean>;
  toggleMobileSection: (sec: SectionId) => void;
  formData: Partial<Program>;
  setFormData: React.Dispatch<React.SetStateAction<Partial<Program>>>;
  uploadingField: string | null;
  error: string;
  submitting: boolean;
  exportingPdfId: string | null;
  fileInputHeroRef: React.RefObject<HTMLInputElement | null>;
  fileInputPosterRef: React.RefObject<HTMLInputElement | null>;
  fileInputSpeakerRef: React.RefObject<HTMLInputElement | null>;
  fileInputCardRef: React.RefObject<HTMLInputElement | null>;
  onDirectAssetUpload: (
    e: React.ChangeEvent<HTMLInputElement>,
    assetType: 'heroImage' | 'posterImage' | 'speakerImage' | 'cardTemplate'
  ) => void;
  onExportCheckInPdf: (prog: Program) => void;
  canExportPdf?: boolean;
  onSubmit: (e: React.FormEvent) => void;
  goToNextSection: (currentId: SectionId) => void;
  goToPrevSection: (currentId: SectionId) => void;
}

export const EventFormDrawer: React.FC<EventFormDrawerProps> = ({
  isOpen,
  onClose,
  editingProgram,
  activeSection,
  setActiveSection,
  mobileOpenSections,
  toggleMobileSection,
  formData,
  setFormData,
  uploadingField,
  error,
  submitting,
  exportingPdfId,
  fileInputHeroRef,
  fileInputPosterRef,
  fileInputSpeakerRef,
  fileInputCardRef,
  onDirectAssetUpload,
  onExportCheckInPdf,
  canExportPdf = true,
  onSubmit,
  goToNextSection,
  goToPrevSection
}) => {
  if (!isOpen) return null;

  const renderScheduleFields = () => (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
        <div className="sm:col-span-2">
          <label className="block text-xs font-bold text-stone-700 mb-1">
            Event Program Title *
          </label>
          <input
            type="text"
            required
            value={formData.name || ''}
            onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
            placeholder="e.g. Ek Duje Ke Liye - Surat Grand Auditorium"
            className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-base sm:text-xs font-medium text-stone-900 focus:outline-none focus:border-rose-500"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-stone-700 mb-1">
            City *
          </label>
          <input
            type="text"
            required
            value={formData.city || ''}
            onChange={(e) => setFormData((prev) => ({ ...prev, city: e.target.value }))}
            placeholder="e.g. Surat"
            className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-base sm:text-xs font-medium text-stone-900 focus:outline-none focus:border-rose-500"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-stone-700 mb-1">
            Short Name (Optional)
          </label>
          <input
            type="text"
            value={formData.shortName || ''}
            onChange={(e) => setFormData((prev) => ({ ...prev, shortName: e.target.value }))}
            placeholder="e.g. Surat Seminar"
            className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-base sm:text-xs font-medium text-stone-900 focus:outline-none focus:border-rose-500"
          />
        </div>

        {/* Date Confirmation Switch */}
        <div className="sm:col-span-2 flex items-center justify-between p-3.5 bg-stone-50 rounded-2xl border border-stone-200">
          <div className="pr-2">
            <span className="text-xs font-extrabold text-stone-900 block">
              Confirmed Event Date
            </span>
            <span className="text-[11px] text-stone-500 block leading-tight">
              Toggle OFF if date is not finalized yet (will display as &quot;Date To Be Announced&quot;).
            </span>
          </div>
          <input
            type="checkbox"
            checked={formData.isDateFinal}
            onChange={(e) => setFormData((prev) => ({ ...prev, isDateFinal: e.target.checked }))}
            className="w-5 h-5 text-rose-600 rounded cursor-pointer accent-rose-600 flex-shrink-0"
          />
        </div>

        {formData.isDateFinal && (
          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">Event Date *</label>
            <input
              type="date"
              required={formData.isDateFinal}
              value={parseDateToISO(formData.date) || ''}
              onChange={(e) => setFormData((prev) => ({ ...prev, date: e.target.value }))}
              className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-base sm:text-xs font-medium text-stone-900 focus:outline-none focus:border-rose-500"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-bold text-stone-700 mb-1">Seminar Time</label>
          <input
            type="text"
            value={formData.time || '8:30 PM'}
            onChange={(e) => setFormData((prev) => ({ ...prev, time: e.target.value }))}
            placeholder="8:30 PM"
            className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-base sm:text-xs font-medium text-stone-900 focus:outline-none focus:border-rose-500"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-bold text-stone-700 mb-1">
            URL Slug (Leave blank to auto-generate)
          </label>
          <input
            type="text"
            value={formData.slug || ''}
            onChange={(e) => setFormData((prev) => ({ ...prev, slug: e.target.value }))}
            placeholder="e.g. surat-7-september-2026"
            className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-base sm:text-xs font-medium text-stone-900 focus:outline-none focus:border-rose-500"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-bold text-stone-700 mb-1">Venue Name</label>
          <input
            type="text"
            value={formData.venue || ''}
            onChange={(e) => setFormData((prev) => ({ ...prev, venue: e.target.value }))}
            placeholder="e.g. City Auditorium, Ring Road"
            className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-base sm:text-xs font-medium text-stone-900 focus:outline-none focus:border-rose-500"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-bold text-stone-700 mb-1">Full Venue Address</label>
          <input
            type="text"
            value={formData.venueAddress || ''}
            onChange={(e) => setFormData((prev) => ({ ...prev, venueAddress: e.target.value }))}
            placeholder="Detailed road, landmark, city, pincode..."
            className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-base sm:text-xs font-medium text-stone-900 focus:outline-none focus:border-rose-500"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-bold text-stone-700 mb-1">Google Maps Link</label>
          <input
            type="url"
            value={formData.mapUrl || ''}
            onChange={(e) => setFormData((prev) => ({ ...prev, mapUrl: e.target.value }))}
            placeholder="https://maps.app.goo.gl/..."
            className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-base sm:text-xs font-medium text-stone-900 focus:outline-none focus:border-rose-500"
          />
        </div>
      </div>
    </div>
  );

  const renderMediaFields = () => (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Hero Banner Upload */}
        <div className="p-4 bg-stone-50 rounded-2xl border border-stone-200 space-y-3">
          <span className="text-xs font-bold text-stone-900 block">Hero Banner Image</span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => fileInputHeroRef.current?.click()}
              disabled={uploadingField === 'heroImage'}
              className="px-3 py-2 bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer flex items-center gap-1.5 transition-all disabled:opacity-50 min-h-[40px]"
            >
              <UploadIcon className="w-3.5 h-3.5" />
              <span>{uploadingField === 'heroImage' ? 'Uploading...' : 'Upload Banner'}</span>
            </button>
            <input
              ref={fileInputHeroRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => onDirectAssetUpload(e, 'heroImage')}
            />
            {formData.heroImage && (
              <button
                type="button"
                onClick={() => setFormData((prev) => ({ ...prev, heroImage: '' }))}
                className="text-xs text-rose-700 font-bold hover:underline cursor-pointer"
              >
                Remove
              </button>
            )}
          </div>

          <input
            type="text"
            value={formData.heroImage || ''}
            onChange={(e) => setFormData((prev) => ({ ...prev, heroImage: e.target.value }))}
            placeholder="Or paste direct image URL..."
            className="w-full px-3 py-2 bg-white border border-stone-300 rounded-xl text-base sm:text-xs font-mono text-stone-800"
          />

          {formData.heroImage && (
            <div className="relative w-full h-28 sm:h-32 rounded-xl overflow-hidden border border-stone-300">
              <img src={formData.heroImage} alt="Hero Banner" className="w-full h-full object-cover" />
            </div>
          )}
        </div>

        {/* Poster Image Upload */}
        <div className="p-4 bg-stone-50 rounded-2xl border border-stone-200 space-y-3">
          <span className="text-xs font-bold text-stone-900 block">Poster / Thumbnail Image</span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => fileInputPosterRef.current?.click()}
              disabled={uploadingField === 'posterImage'}
              className="px-3 py-2 bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer flex items-center gap-1.5 transition-all disabled:opacity-50 min-h-[40px]"
            >
              <UploadIcon className="w-3.5 h-3.5" />
              <span>{uploadingField === 'posterImage' ? 'Uploading...' : 'Upload Poster'}</span>
            </button>
            <input
              ref={fileInputPosterRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => onDirectAssetUpload(e, 'posterImage')}
            />
            {formData.posterImage && (
              <button
                type="button"
                onClick={() => setFormData((prev) => ({ ...prev, posterImage: '' }))}
                className="text-xs text-rose-700 font-bold hover:underline cursor-pointer"
              >
                Remove
              </button>
            )}
          </div>

          <input
            type="text"
            value={formData.posterImage || ''}
            onChange={(e) => setFormData((prev) => ({ ...prev, posterImage: e.target.value }))}
            placeholder="Or paste direct poster URL..."
            className="w-full px-3 py-2 bg-white border border-stone-300 rounded-xl text-base sm:text-xs font-mono text-stone-800"
          />

          {formData.posterImage && (
            <div className="relative w-full h-28 sm:h-32 rounded-xl overflow-hidden border border-stone-300">
              <img src={formData.posterImage} alt="Poster" className="w-full h-full object-cover" />
            </div>
          )}
        </div>

        {/* Event Photo Memories / Photographer Album Link */}
        <div className="sm:col-span-2 p-4 bg-rose-50/70 rounded-2xl border border-rose-200 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-rose-950 flex items-center gap-1.5">
              <CameraIcon className="w-4 h-4 text-rose-700" />
              <span>Event Digital Memories / Photo Album Link</span>
            </span>
            <span className="text-[10px] font-extrabold text-rose-700 bg-rose-100/90 px-2 py-0.5 rounded-full uppercase tracking-wider">
              Post-Event Link
            </span>
          </div>
          <p className="text-[11px] text-stone-600 leading-relaxed">
            Paste the photographer&apos;s album URL (e.g. BlinkPic with Ucode, Google Drive, or Google Photos). When attendees click &quot;View Event Photos&quot; on WhatsApp, this link will open on their digital memories page.
          </p>
          <input
            type="url"
            value={formData.photoLink || ''}
            onChange={(e) => setFormData((prev) => ({ ...prev, photoLink: e.target.value }))}
            placeholder="https://blinkpic.in/auth/login?groupCode=X5ZHM6 or Google Drive link"
            className="w-full px-3.5 py-2.5 bg-white border border-rose-300 rounded-xl text-base sm:text-xs font-mono text-stone-900 focus:outline-none focus:border-rose-600 focus:ring-1 focus:ring-rose-600"
          />
          {formData.photoLink && (
            <div className="flex items-center justify-between text-[11px] text-rose-800 bg-white/80 px-3 py-1.5 rounded-lg border border-rose-200">
              <span className="truncate max-w-[280px] sm:max-w-md">Target: {formData.photoLink}</span>
              <a
                href={formData.photoLink}
                target="_blank"
                rel="noreferrer"
                className="font-bold underline hover:text-rose-950 shrink-0 ml-2"
              >
                Test Link ↗
              </a>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-3 pt-2">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">Headline (Optional)</label>
            <input
              type="text"
              value={formData.headline || ''}
              onChange={(e) => setFormData((prev) => ({ ...prev, headline: e.target.value }))}
              placeholder="A transformative relationship seminar for married & engaged couples"
              className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-base sm:text-xs font-medium text-stone-900 focus:outline-none focus:border-rose-500"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">Sub-Headline (Optional)</label>
            <input
              type="text"
              value={formData.subheadline || ''}
              onChange={(e) => setFormData((prev) => ({ ...prev, subheadline: e.target.value }))}
              placeholder="Strengthen bond, communication & lifelong joy"
              className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-base sm:text-xs font-medium text-stone-900 focus:outline-none focus:border-rose-500"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-bold text-stone-700 mb-1">Event Description</label>
          <textarea
            rows={3}
            value={formData.description || ''}
            onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
            placeholder="Summary and highlights of the seminar program..."
            className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-base sm:text-xs font-medium text-stone-900 focus:outline-none focus:border-rose-500"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Key Highlights (One per line)
            </label>
            <textarea
              rows={3}
              value={Array.isArray(formData.highlights) ? formData.highlights.join('\n') : (formData.highlights || '')}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  highlights: e.target.value.split('\n')
                }))
              }
              placeholder="Interactive couple workshop&#10;Practical communication tools&#10;Gifting & keepsakes included"
              className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-base sm:text-xs font-medium text-stone-900 focus:outline-none focus:border-rose-500"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Registration Instructions (Public Page)
            </label>
            <textarea
              rows={3}
              value={Array.isArray(formData.instructions) ? formData.instructions.join('\n') : (formData.instructions || '')}
              onChange={(e) => setFormData((prev) => ({ ...prev, instructions: e.target.value }))}
              placeholder="Arrival guidelines, dress code, photo ID instructions..."
              className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-base sm:text-xs font-medium text-stone-900 focus:outline-none focus:border-rose-500"
            />
          </div>
        </div>
      </div>
    </div>
  );

  const renderSpeakerFields = () => (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
        <div>
          <label className="block text-xs font-bold text-stone-700 mb-1">Speaker / Host Name</label>
          <input
            type="text"
            value={formData.speakerName || ''}
            onChange={(e) => setFormData((prev) => ({ ...prev, speakerName: e.target.value }))}
            placeholder="Manish Vaghasiya"
            className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-base sm:text-xs font-medium text-stone-900 focus:outline-none focus:border-rose-500"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-stone-700 mb-1">Speaker Title / Credentials</label>
          <input
            type="text"
            value={formData.speakerTitle || ''}
            onChange={(e) => setFormData((prev) => ({ ...prev, speakerTitle: e.target.value }))}
            placeholder="Couple Relationship Counselor & Life Coach"
            className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-base sm:text-xs font-medium text-stone-900 focus:outline-none focus:border-rose-500"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-stone-700 mb-1">Helpline Phone Number</label>
          <input
            type="tel"
            value={formData.contactPhone || ''}
            onChange={(e) => setFormData((prev) => ({ ...prev, contactPhone: e.target.value }))}
            placeholder={OFFICIAL_HELPLINE.display}
            className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-base sm:text-xs font-medium text-stone-900 focus:outline-none focus:border-rose-500"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-stone-700 mb-1">Helpline WhatsApp Number</label>
          <input
            type="tel"
            value={formData.contactWhatsapp || ''}
            onChange={(e) => setFormData((prev) => ({ ...prev, contactWhatsapp: e.target.value }))}
            placeholder={OFFICIAL_HELPLINE.display}
            className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-base sm:text-xs font-medium text-stone-900 focus:outline-none focus:border-rose-500"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-bold text-stone-700 mb-1">Contact Support Email</label>
          <input
            type="email"
            value={formData.contactEmail || ''}
            onChange={(e) => setFormData((prev) => ({ ...prev, contactEmail: e.target.value }))}
            placeholder="support@ekdujekeliye.in"
            className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-base sm:text-xs font-medium text-stone-900 focus:outline-none focus:border-rose-500"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-bold text-stone-700 mb-1">Speaker Biography (Optional)</label>
          <textarea
            rows={3}
            value={formData.speakerBio || ''}
            onChange={(e) => setFormData((prev) => ({ ...prev, speakerBio: e.target.value }))}
            placeholder="Experience, workshops led, and couple transformation background..."
            className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-base sm:text-xs font-medium text-stone-900 focus:outline-none focus:border-rose-500"
          />
        </div>

        {/* Speaker Image Upload */}
        <div className="sm:col-span-2 p-4 bg-stone-50 rounded-2xl border border-stone-200 space-y-3">
          <span className="text-xs font-bold text-stone-900 block">Speaker / Host Photo</span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => fileInputSpeakerRef.current?.click()}
              disabled={uploadingField === 'speakerImage'}
              className="px-3 py-2 bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer flex items-center gap-1.5 transition-all disabled:opacity-50 min-h-[40px]"
            >
              <UploadIcon className="w-3.5 h-3.5" />
              <span>{uploadingField === 'speakerImage' ? 'Uploading...' : 'Upload Speaker Photo'}</span>
            </button>
            <input
              ref={fileInputSpeakerRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => onDirectAssetUpload(e, 'speakerImage')}
            />
            {formData.speakerImage && (
              <button
                type="button"
                onClick={() => setFormData((prev) => ({ ...prev, speakerImage: '' }))}
                className="text-xs text-rose-700 font-bold hover:underline cursor-pointer"
              >
                Remove
              </button>
            )}
          </div>

          <input
            type="text"
            value={formData.speakerImage || ''}
            onChange={(e) => setFormData((prev) => ({ ...prev, speakerImage: e.target.value }))}
            placeholder="Or paste speaker image URL..."
            className="w-full px-3 py-2 bg-white border border-stone-300 rounded-xl text-base sm:text-xs font-mono text-stone-800"
          />
        </div>
      </div>
    </div>
  );

  const renderPassSeoFields = () => (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
        <div>
          <label className="block text-xs font-bold text-stone-700 mb-1">Pass Title Override</label>
          <input
            type="text"
            value={formData.passTitle || ''}
            onChange={(e) => setFormData((prev) => ({ ...prev, passTitle: e.target.value }))}
            placeholder="Leave blank for default pass header"
            className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-base sm:text-xs font-medium text-stone-900 focus:outline-none focus:border-rose-500"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-stone-700 mb-1">CTA Button Label Override</label>
          <input
            type="text"
            value={formData.ctaLabel || ''}
            onChange={(e) => setFormData((prev) => ({ ...prev, ctaLabel: e.target.value }))}
            placeholder="e.g. Reserve Couple Seat Now"
            className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-base sm:text-xs font-medium text-stone-900 focus:outline-none focus:border-rose-500"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-bold text-stone-700 mb-1">SEO Meta Title</label>
          <input
            type="text"
            value={formData.seoTitle || ''}
            onChange={(e) => setFormData((prev) => ({ ...prev, seoTitle: e.target.value }))}
            placeholder="Ek Duje Ke Liye - Seminar in Surat"
            className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-base sm:text-xs font-medium text-stone-900 focus:outline-none focus:border-rose-500"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-bold text-stone-700 mb-1">Digital Pass Entry Instructions</label>
          <textarea
            rows={2}
            value={formData.passInstructions || ''}
            onChange={(e) => setFormData((prev) => ({ ...prev, passInstructions: e.target.value }))}
            placeholder="Special guidelines printed directly on attendee digital entry pass..."
            className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-base sm:text-xs font-medium text-stone-900 focus:outline-none focus:border-rose-500"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-bold text-stone-700 mb-1">SEO Meta Description</label>
          <textarea
            rows={2}
            value={formData.seoDescription || ''}
            onChange={(e) => setFormData((prev) => ({ ...prev, seoDescription: e.target.value }))}
            placeholder="Meta description for search engine discovery..."
            className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl text-base sm:text-xs font-medium text-stone-900 focus:outline-none focus:border-rose-500"
          />
        </div>
      </div>
    </div>
  );

  const renderSectionContent = (secId: SectionId) => {
    switch (secId) {
      case 'schedule':
        return renderScheduleFields();
      case 'pricing':
        return (
          <EventModePanel
            formData={formData}
            setFormData={setFormData}
            editingProgram={editingProgram}
          />
        );
      case 'media':
        return renderMediaFields();
      case 'invitation':
        return (
          <PassTemplateEditor
            formData={formData}
            setFormData={setFormData}
            uploadingField={uploadingField}
            fileInputCardRef={fileInputCardRef}
            onDirectAssetUpload={onDirectAssetUpload}
          />
        );
      case 'speaker':
        return renderSpeakerFields();
      case 'pass_seo':
        return renderPassSeoFields();
      default:
        return null;
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-t-3xl sm:rounded-3xl border border-stone-200 shadow-2xl w-full max-w-5xl overflow-hidden flex flex-col h-[94dvh] sm:h-[90vh] max-h-[calc(100dvh-1rem)] animate-in fade-in slide-in-from-bottom-4 sm:slide-in-from-bottom-0 sm:zoom-in-95 duration-150">
        {/* Modal Header Banner */}
        <div className="p-4 sm:p-5 border-b border-stone-100 flex items-center justify-between bg-stone-50/80 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-700 flex-shrink-0">
              <TicketIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-stone-900 text-sm sm:text-base leading-tight">
                {editingProgram ? `Edit: ${editingProgram.name}` : 'Create New Event Slot'}
              </h3>
              <p className="text-stone-500 text-[11px] sm:text-xs mt-0.5 line-clamp-1">
                All updates reflect across Homepage, Pass, WhatsApp, and Razorpay.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {editingProgram && canExportPdf && (
              <button
                type="button"
                disabled={exportingPdfId === editingProgram.id}
                onClick={() => onExportCheckInPdf(editingProgram)}
                className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs rounded-xl border border-rose-200 flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                title="Export Check-In PDF (50 tokens per sheet)"
              >
                <FileTextIcon className="w-3.5 h-3.5 text-rose-600" />
                <span>{exportingPdfId === editingProgram.id ? 'Generating...' : 'Check-In PDF'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-stone-400 hover:text-stone-700 rounded-xl hover:bg-stone-200/60 transition-colors cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center"
              aria-label="Close Modal"
            >
              <XIcon className="w-5 h-5 sm:w-4 sm:h-4" />
            </button>
          </div>
        </div>

        {/* Desktop 2-Column Layout */}
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          {/* Left Sidebar Navigation (Desktop only - 0 slider) */}
          <div className="hidden md:flex flex-col w-72 border-r border-stone-200 bg-stone-50/50 p-3 space-y-1.5 flex-shrink-0 overflow-y-auto">
            <span className="text-[10px] font-extrabold text-stone-400 uppercase tracking-wider px-3 py-1 block">
              Configuration Sections
            </span>
            {SECTIONS.map((sec) => {
              const IconComp = sec.icon;
              const isActive = activeSection === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setActiveSection(sec.id)}
                  className={`w-full p-3 rounded-2xl text-left transition-all cursor-pointer flex items-start gap-3 ${
                    isActive
                      ? 'bg-white border border-stone-200 text-stone-900 shadow-xs ring-1 ring-rose-500/20'
                      : 'text-stone-600 hover:bg-stone-100/70 hover:text-stone-900 border border-transparent'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${
                      isActive
                        ? 'bg-rose-600 text-white shadow-xs'
                        : 'bg-stone-100 text-stone-500'
                    }`}
                  >
                    <IconComp className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between">
                      <span className={`text-xs font-bold block truncate ${isActive ? 'text-rose-700' : 'text-stone-800'}`}>
                        {sec.title}
                      </span>
                      <span className="text-[10px] text-stone-400 font-extrabold ml-1">
                        {sec.stepNumber}
                      </span>
                    </div>
                    <span className="text-[10px] text-stone-400 block line-clamp-1 mt-0.5">
                      {sec.subtitle}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Form Area: Desktop Active Tab Panel + Mobile Stacked Accordion */}
          <form onSubmit={onSubmit} className="flex-1 flex flex-col overflow-hidden bg-white">
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
              {error && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl flex items-center gap-2">
                  <AlertTriangleIcon className="w-4 h-4 text-rose-600 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* MOBILE VIEW (< md): Stacked Luxury Accordion Cards */}
              <div className="md:hidden space-y-3">
                {SECTIONS.map((sec) => {
                  const IconComp = sec.icon;
                  const isOpen = mobileOpenSections[sec.id];
                  return (
                    <div
                      key={sec.id}
                      className={`rounded-2xl border transition-all overflow-hidden ${
                        isOpen
                          ? 'border-rose-300 bg-white shadow-sm ring-1 ring-rose-500/10'
                          : 'border-stone-200 bg-stone-50/70 hover:bg-stone-50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleMobileSection(sec.id)}
                        className="w-full p-3.5 flex items-center justify-between text-left transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${
                              isOpen ? 'bg-rose-600 text-white' : 'bg-stone-200/80 text-stone-600'
                            }`}
                          >
                            <IconComp className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-extrabold text-stone-400">
                                {sec.stepNumber}.
                              </span>
                              <span className={`text-xs font-extrabold ${isOpen ? 'text-rose-700' : 'text-stone-800'}`}>
                                {sec.title}
                              </span>
                            </div>
                            <span className="text-[10px] text-stone-500 block truncate">
                              {sec.subtitle}
                            </span>
                          </div>
                        </div>
                        <span
                          className={`text-xs font-black px-2 py-1 rounded-lg transition-transform ${
                            isOpen ? 'text-rose-600 rotate-180' : 'text-stone-400'
                          }`}
                        >
                          ▼
                        </span>
                      </button>

                      {isOpen && (
                        <div className="p-3.5 sm:p-4 border-t border-stone-100 bg-white space-y-4 animate-in fade-in duration-150">
                          {renderSectionContent(sec.id)}
                          <div className="pt-2 flex items-center justify-between border-t border-stone-100">
                            <span className="text-[10px] text-stone-400 font-semibold">
                              Step {sec.stepNumber} of 06
                            </span>
                            {sec.id !== 'pass_seo' && (
                              <button
                                type="button"
                                onClick={() => goToNextSection(sec.id)}
                                className="px-3 py-1.5 bg-stone-900 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer flex items-center gap-1"
                              >
                                <span>Next Step</span>
                                <span>→</span>
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* DESKTOP VIEW (>= md): Active Panel with Header & Footer */}
              <div className="hidden md:block space-y-4 animate-in fade-in duration-150">
                <div className="border-b border-stone-100 pb-3">
                  <h4 className="text-sm font-extrabold text-stone-900">
                    {SECTIONS.find((s) => s.id === activeSection)?.stepNumber}. {SECTIONS.find((s) => s.id === activeSection)?.title}
                  </h4>
                  <p className="text-xs text-stone-500">
                    {SECTIONS.find((s) => s.id === activeSection)?.subtitle}
                  </p>
                </div>

                {renderSectionContent(activeSection)}

                <div className="flex items-center justify-between pt-4 border-t border-stone-100">
                  {activeSection !== 'schedule' ? (
                    <button
                      type="button"
                      onClick={() => goToPrevSection(activeSection)}
                      className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-xs rounded-xl transition-all cursor-pointer"
                    >
                      ← Back
                    </button>
                  ) : <div />}

                  {activeSection !== 'pass_seo' ? (
                    <button
                      type="button"
                      onClick={() => goToNextSection(activeSection)}
                      className="px-4 py-2 bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs rounded-xl transition-all cursor-pointer"
                    >
                      Next Step →
                    </button>
                  ) : (
                    <span className="text-[11px] text-emerald-700 font-bold">
                      ✓ All 6 sections configured
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Modal Bottom Actions Bar (Compact & Mobile-Optimized) */}
            <div className="p-3 sm:p-4 border-t border-stone-200 bg-white/95 sm:bg-stone-50/90 backdrop-blur-sm flex items-center justify-between gap-2.5 flex-shrink-0 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
              <div className="hidden sm:block text-xs text-stone-500 font-medium truncate max-w-[280px]">
                {editingProgram ? (
                  <span title={editingProgram.name}>
                    Editing: <strong className="text-stone-800">{editingProgram.name}</strong>
                  </span>
                ) : (
                  'New Slot Draft'
                )}
              </div>
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 sm:flex-initial px-4 py-2.5 bg-stone-100 hover:bg-stone-200 active:bg-stone-300 text-stone-700 font-bold text-xs rounded-xl transition-colors cursor-pointer min-h-[42px] text-center"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-2 sm:flex-initial px-6 py-2.5 bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-700 hover:to-rose-800 active:scale-98 text-white font-extrabold text-xs rounded-xl transition-all shadow-md shadow-rose-600/20 cursor-pointer disabled:opacity-50 min-h-[42px] flex items-center justify-center gap-1.5"
                >
                  {submitting ? (
                    <span>Saving...</span>
                  ) : (
                    <>
                      <CheckIcon className="w-3.5 h-3.5 text-white" />
                      <span>{editingProgram ? 'Save Changes' : 'Create Slot'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
