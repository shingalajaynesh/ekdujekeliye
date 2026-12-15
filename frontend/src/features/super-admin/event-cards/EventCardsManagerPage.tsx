'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  ImageIcon,
  EyeIcon,
  DownloadIcon,
  Share2Icon,
  PercentIcon,
  PlusIcon,
  AlertTriangleIcon
} from '../../../components/Icons';
import { useAdmin } from '../../admin/context/AdminContext';
import { eventCardAdminApi } from '../../../services/admin/eventCardApi';
import { ArchGeometry, EventCardData, EventCardAnalytics } from '../../../types/eventCard';
import {
  FRAME_HEIGHT,
  FRAME_WIDTH,
  detectCutoutFromImage,
  renderEventCard
} from '../../event-card/utils/eventCardCanvas';
import toast from 'react-hot-toast';
import { EventCardFormModal } from './EventCardFormModal';
import { EventCardsTable } from './EventCardsTable';
import { DEFAULT_MODAL_ARCH } from './eventCardDefaults';

export function EventCardsManagerPage() {
  const { password } = useAdmin();

  const [cards, setCards] = useState<EventCardData[]>([]);
  const [analytics, setAnalytics] = useState<EventCardAnalytics>({
    totalCards: 0,
    totalViews: 0,
    totalDownloads: 0,
    totalShares: 0,
    overallConversionRate: '0.0%'
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingCard, setEditingCard] = useState<EventCardData | null>(null);
  const [saving, setSaving] = useState<boolean>(false);
  const [uploadingFrame, setUploadingFrame] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [frameUploadSuccess, setFrameUploadSuccess] = useState<string | null>(null);

  // Form Fields
  const [formSlug, setFormSlug] = useState<string>('');
  const [formTitle, setFormTitle] = useState<string>('');
  const [formSubtitle, setFormSubtitle] = useState<string>('');
  const [formEventDate, setFormEventDate] = useState<string>('');
  const [formCity, setFormCity] = useState<string>('Ahmedabad');
  const [formVenue, setFormVenue] = useState<string>('');
  const [formCoachName, setFormCoachName] = useState<string>('Manish Vaghasiya');
  const [formBadgeText, setFormBadgeText] = useState<string>('Special Event Card');
  const [formFrameImageUrl, setFormFrameImageUrl] = useState<string>('/frame_template.png');
  const [formFrameWidth, setFormFrameWidth] = useState<number>(FRAME_WIDTH);
  const [formFrameHeight, setFormFrameHeight] = useState<number>(FRAME_HEIGHT);
  const [formArchGeometry, setFormArchGeometry] = useState<ArchGeometry>({ ...DEFAULT_MODAL_ARCH });
  const [formOrder, setFormOrder] = useState<number>(0);
  const [formShareMessage, setFormShareMessage] = useState<string>('');
  const [formIsActive, setFormIsActive] = useState<boolean>(true);
  const [formIsDefault, setFormIsDefault] = useState<boolean>(false);
  const [detectingCutout, setDetectingCutout] = useState<boolean>(false);
  const [showGeometryControls, setShowGeometryControls] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const samplePhotoRef = useRef<HTMLImageElement | null>(null);

  const fetchCards = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await eventCardAdminApi.getEventCards(password);
      if (res && res.success) {
        setCards(res.cards || []);
        if (res.analytics) {
          setAnalytics(res.analytics);
        }
      } else {
        setCards([]);
      }
    } catch (err: any) {
      console.error('Failed to load event cards from database:', err);
      setError(err?.message || 'Failed to load event cards from server.');
      setCards([]);
    } finally {
      setLoading(false);
    }
  }, [password]);

  useEffect(() => {
    fetchCards();
  }, [fetchCards]);

  const handleCopyLink = (slug: string) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.ekdujekeliye.in';
    const url = `${origin}/event-card/${slug}`;
    navigator.clipboard.writeText(url);
    setCopiedSlug(slug);
    setTimeout(() => setCopiedSlug(null), 2500);
  };

  useEffect(() => {
    if (!isModalOpen) return;
    let cancelled = false;

    const renderPreview = () => {
      if (cancelled || !previewCanvasRef.current || !samplePhotoRef.current) return;
      renderEventCard({
        canvas: previewCanvasRef.current,
        photoImage: samplePhotoRef.current,
        userZoom: 1.0,
        userOffsetX: 0,
        userOffsetY: 0,
        userRotation: 0,
        fitMode: 'cover',
        frameImageUrl: formFrameImageUrl || '/frame_template.png',
        frameWidth: formFrameWidth || FRAME_WIDTH,
        frameHeight: formFrameHeight || FRAME_HEIGHT,
        archGeometry: {
          ...DEFAULT_MODAL_ARCH,
          ...formArchGeometry
        }
      });
    };

    if (samplePhotoRef.current && samplePhotoRef.current.complete && samplePhotoRef.current.naturalWidth > 0) {
      renderPreview();
    } else {
      const sampleImg = new Image();
      sampleImg.crossOrigin = 'anonymous';
      sampleImg.onload = () => {
        samplePhotoRef.current = sampleImg;
        renderPreview();
      };
      sampleImg.src = '/sample_couple.png';
    }

    return () => {
      cancelled = true;
    };
  }, [isModalOpen, formFrameImageUrl, formFrameWidth, formFrameHeight, formArchGeometry]);

  const handleAutoDetectCutout = async (targetUrl?: string, showSuccessToast = true) => {
    const urlToScan = (targetUrl || formFrameImageUrl || '/frame_template.png').trim();
    if (!urlToScan) return;
    setDetectingCutout(true);
    try {
      const detected = await detectCutoutFromImage(urlToScan);
      setFormFrameWidth(detected.frameWidth);
      setFormFrameHeight(detected.frameHeight);
      setFormArchGeometry({
        ...DEFAULT_MODAL_ARCH,
        ...detected.archGeometry,
        width: detected.archGeometry.width ?? 463,
        height: detected.archGeometry.height ?? 601.5
      });
      if (showSuccessToast) {
        toast.success(`Cutout detected (${detected.archGeometry.shape || 'arch'}, ${detected.frameWidth}×${detected.frameHeight})`);
      }
    } catch (detectErr: any) {
      if (showSuccessToast) {
        toast.error(detectErr?.message || 'Could not inspect frame PNG cutout automatically.');
      }
    } finally {
      setDetectingCutout(false);
    }
  };

  const handleOpenCreateModal = () => {
    setEditingCard(null);
    setFormSlug('');
    setFormTitle('');
    setFormSubtitle('');
    setFormEventDate('');
    setFormCity('Ahmedabad');
    setFormVenue('');
    setFormCoachName('Manish Vaghasiya');
    setFormBadgeText('Special Event Card');
    setFormFrameImageUrl('/frame_template.png');
    setFormFrameWidth(FRAME_WIDTH);
    setFormFrameHeight(FRAME_HEIGHT);
    setFormArchGeometry({ ...DEFAULT_MODAL_ARCH });
    setFormOrder(cards.length);
    setFormShareMessage('');
    setFormIsActive(true);
    setFormIsDefault(cards.length === 0);
    setShowGeometryControls(false);
    setFormError(null);
    setFrameUploadSuccess(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (card: EventCardData) => {
    setEditingCard(card);
    setFormSlug(card.slug || '');
    setFormTitle(card.title || '');
    setFormSubtitle(card.subtitle || '');
    setFormEventDate(card.eventDate || '');
    setFormCity(card.city || 'Ahmedabad');
    setFormVenue(card.venue || '');
    setFormCoachName(card.coachName || 'Manish Vaghasiya');
    setFormBadgeText(card.badgeText || 'Special Event Card');
    setFormFrameImageUrl(card.frameImageUrl || '/frame_template.png');
    setFormFrameWidth(Number(card.frameWidth) || FRAME_WIDTH);
    setFormFrameHeight(Number(card.frameHeight) || FRAME_HEIGHT);
    setFormArchGeometry({
      ...DEFAULT_MODAL_ARCH,
      ...(card.archGeometry || {})
    });
    setFormOrder(Number(card.order) || 0);
    setFormShareMessage(card.shareMessage || '');
    setFormIsActive(card.isActive);
    setFormIsDefault(card.isDefault);
    setShowGeometryControls(false);
    setFormError(null);
    setFrameUploadSuccess(null);
    setIsModalOpen(true);
  };

  const handleFrameFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setFormError('Please select a PNG image file.');
      return;
    }

    setUploadingFrame(true);
    setFormError(null);
    setFrameUploadSuccess(null);

    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const dataUrl = reader.result as string;
        try {
          const res = await eventCardAdminApi.uploadFrameImage(dataUrl, file.name, password);
          if (res.success && res.url) {
            setFormFrameImageUrl(res.url);
            if (res.frameWidth && res.frameHeight && res.archGeometry) {
              setFormFrameWidth(res.frameWidth);
              setFormFrameHeight(res.frameHeight);
              setFormArchGeometry({
                ...DEFAULT_MODAL_ARCH,
                ...res.archGeometry
              });
              setFrameUploadSuccess(
                `Frame "${file.name}" uploaded & auto-detected (${res.archGeometry.shape || 'arch'}, ${res.frameWidth}×${res.frameHeight})!`
              );
            } else {
              setFrameUploadSuccess(`Frame "${file.name}" uploaded successfully!`);
              await handleAutoDetectCutout(res.url, false);
            }
          } else {
            setFormError('Upload failed. Using image data directly.');
            setFormFrameImageUrl(dataUrl);
            await handleAutoDetectCutout(dataUrl, false);
          }
        } catch (uploadErr: any) {
          console.error('Frame upload failed, using local Data URL fallback:', uploadErr);
          setFormFrameImageUrl(dataUrl);
          await handleAutoDetectCutout(dataUrl, false);
          setFrameUploadSuccess('Image loaded locally into frame preview.');
        } finally {
          setUploadingFrame(false);
        }
      };
      reader.readAsDataURL(file);
    } catch (err: any) {
      setFormError(err?.message || 'Failed to read image file.');
      setUploadingFrame(false);
    }
  };

  const handleSaveCard = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    let cleanSlug = formSlug.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
    if (!cleanSlug) {
      const base = (formTitle || formEventDate || formCity || 'card')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 30);
      cleanSlug = base || `card-${Date.now().toString(36)}`;
    }

    if (!formTitle.trim()) {
      setFormError('Event title is required.');
      return;
    }

    setSaving(true);
    try {
      const payload: Partial<EventCardData> = {
        slug: cleanSlug,
        title: formTitle.trim(),
        subtitle: formSubtitle.trim(),
        eventDate: formEventDate.trim(),
        city: formCity.trim(),
        venue: formVenue.trim(),
        coachName: formCoachName.trim() || 'Manish Vaghasiya',
        badgeText: formBadgeText.trim(),
        frameImageUrl: formFrameImageUrl.trim(),
        frameWidth: Number(formFrameWidth) || FRAME_WIDTH,
        frameHeight: Number(formFrameHeight) || FRAME_HEIGHT,
        archGeometry: formArchGeometry,
        namingConfig: { enabled: false },
        shareMessage: formShareMessage.trim(),
        isActive: formIsActive,
        isDefault: formIsDefault,
        order: Number(formOrder) || 0
      };

      if (editingCard && editingCard._id) {
        await eventCardAdminApi.updateEventCard(editingCard._id, payload, password);
        toast.success(`ઇવેન્ટ કાર્ડ "${cleanSlug}" અપડેટ થઈ ગયું! (Updated)`);
      } else {
        await eventCardAdminApi.createEventCard(payload, password);
        toast.success(`નવું ઇવેન્ટ કાર્ડ "${cleanSlug}" સફળતાપૂર્વક બની ગયું! (Created)`);
      }

      setIsModalOpen(false);
      await fetchCards();
    } catch (err: any) {
      console.error('Save card error:', err);
      const msg = err?.message || 'Failed to save event card.';
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (card: EventCardData) => {
    if (!card._id) return;
    try {
      await eventCardAdminApi.updateEventCard(card._id, {
        isActive: !card.isActive
      }, password);
      toast.success(card.isActive ? 'ઇવેન્ટ કાર્ડ થોભાવવામાં આવ્યું (Paused)' : 'ઇવેન્ટ કાર્ડ સક્રિય કરવામાં આવ્યું (Activated)');
      await fetchCards();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to toggle card status.');
    }
  };

  const handleSetDefault = async (card: EventCardData) => {
    if (!card._id || card.isDefault) return;
    try {
      await eventCardAdminApi.updateEventCard(card._id, {
        isDefault: true,
        isActive: true
      }, password);
      toast.success(`"${card.title}" મુખ્ય લેન્ડિંગ કાર્ડ તરીકે સેટ થયું! (Default)`);
      await fetchCards();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to set card as default.');
    }
  };

  const handleDeleteCard = async (card: EventCardData) => {
    if (!card._id) return;
    const confirmed = window.confirm(
      `શું તમે ખરેખર "${card.title}" (${card.slug}) ઇવેન્ટ કાર્ડ ડિલીટ કરવા માંગો છો? આ કાર્ડ ડેટાબેઝમાંથી કાયમ માટે હટી જશે.\n\nAre you sure you want to permanently delete this event card?`
    );
    if (!confirmed) return;

    try {
      // Optimistically remove from state immediately
      setCards((prev) => prev.filter((c) => String(c._id) !== String(card._id)));
      await eventCardAdminApi.deleteEventCard(card._id, password);
      toast.success(`કાર્ડ "${card.title}" કાયમ માટે ડિલીટ થઈ ગયું! (Deleted)`);
      await fetchCards();
    } catch (err: any) {
      console.error('Delete error:', err);
      toast.error(err?.message || 'Failed to delete event card.');
      await fetchCards();
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-purple-50 border border-purple-200 text-purple-800 text-[11px] font-extrabold uppercase tracking-wider mb-1">
            <ImageIcon className="w-3.5 h-3.5 text-purple-700" />
            <span>Event Poster & Invitation Cards</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            ઇવેન્ટ કાર્ડ્સ & ડાઉનલોડ એનાલિટિક્સ
          </h1>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            Manage custom photo frames for each seminar/event, dynamic slugs (e.g. /event-card/3oct, /event-card/25oct), and track downloads.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchCards}
            disabled={loading}
            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5"
          >
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleOpenCreateModal}
            className="px-4 py-2 bg-gradient-to-r from-purple-700 to-indigo-700 hover:from-purple-800 hover:to-indigo-800 text-white text-xs font-bold rounded-xl transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
          >
            <PlusIcon className="w-4 h-4" />
            <span>નવું કાર્ડ ઉમેરો (Create Card)</span>
          </button>
        </div>
      </div>

      {/* Analytics KPI Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Page Views */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center shrink-0">
            <EyeIcon className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Page Visits</p>
            <p className="text-xl font-black text-slate-900">{analytics.totalViews.toLocaleString()}</p>
          </div>
        </div>

        {/* Total Downloads */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
            <DownloadIcon className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Downloads</p>
            <p className="text-xl font-black text-emerald-800">{analytics.totalDownloads.toLocaleString()}</p>
          </div>
        </div>

        {/* Total Shares */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-50 border border-purple-200 text-purple-700 flex items-center justify-center shrink-0">
            <Share2Icon className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">WhatsApp Shares</p>
            <p className="text-xl font-black text-purple-800">{analytics.totalShares.toLocaleString()}</p>
          </div>
        </div>

        {/* Overall Conversion Rate */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
            <PercentIcon className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Conversion Rate</p>
            <p className="text-xl font-black text-amber-800">{analytics.overallConversionRate}</p>
          </div>
        </div>
      </div>

      {/* Error state with retry */}
      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-semibold flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangleIcon className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={fetchCards}
            className="px-3 py-1 bg-white hover:bg-rose-100 text-rose-900 border border-rose-300 rounded-lg text-xs font-bold transition-colors cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      <EventCardsTable
        cards={cards}
        loading={loading}
        handleOpenCreateModal={handleOpenCreateModal}
        handleOpenEditModal={handleOpenEditModal}
        handleSetDefault={handleSetDefault}
        handleToggleActive={handleToggleActive}
        handleDeleteCard={handleDeleteCard}
        handleCopyLink={handleCopyLink}
        copiedSlug={copiedSlug}
      />

      <EventCardFormModal
        isModalOpen={isModalOpen}
        editingCard={editingCard}
        setIsModalOpen={setIsModalOpen}
        handleSaveCard={handleSaveCard}
        formError={formError}
        frameUploadSuccess={frameUploadSuccess}
        formSlug={formSlug}
        setFormSlug={setFormSlug}
        formCity={formCity}
        setFormCity={setFormCity}
        formTitle={formTitle}
        setFormTitle={setFormTitle}
        formSubtitle={formSubtitle}
        setFormSubtitle={setFormSubtitle}
        formEventDate={formEventDate}
        setFormEventDate={setFormEventDate}
        formBadgeText={formBadgeText}
        setFormBadgeText={setFormBadgeText}
        formVenue={formVenue}
        setFormVenue={setFormVenue}
        formCoachName={formCoachName}
        setFormCoachName={setFormCoachName}
        formOrder={formOrder}
        setFormOrder={setFormOrder}
        formFrameWidth={formFrameWidth}
        formFrameHeight={formFrameHeight}
        formArchGeometry={formArchGeometry}
        previewCanvasRef={previewCanvasRef}
        fileInputRef={fileInputRef}
        handleFrameFileUpload={handleFrameFileUpload}
        uploadingFrame={uploadingFrame}
        handleAutoDetectCutout={handleAutoDetectCutout}
        detectingCutout={detectingCutout}
        setFormFrameImageUrl={setFormFrameImageUrl}
        setFormFrameWidth={setFormFrameWidth}
        setFormFrameHeight={setFormFrameHeight}
        setFormArchGeometry={setFormArchGeometry}
        formFrameImageUrl={formFrameImageUrl}
        setShowGeometryControls={setShowGeometryControls}
        showGeometryControls={showGeometryControls}
        formShareMessage={formShareMessage}
        setFormShareMessage={setFormShareMessage}
        formIsActive={formIsActive}
        setFormIsActive={setFormIsActive}
        formIsDefault={formIsDefault}
        setFormIsDefault={setFormIsDefault}
        saving={saving}
      />
    </div>
  );
}
