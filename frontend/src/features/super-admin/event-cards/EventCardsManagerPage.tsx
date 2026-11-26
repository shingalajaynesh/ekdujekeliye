'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  ImageIcon,
  EyeIcon,
  DownloadIcon,
  Share2Icon,
  PercentIcon,
  PlusIcon,
  PencilIcon,
  Trash2Icon,
  ExternalLinkIcon,
  CopyIcon,
  CheckIcon,
  XIcon,
  StarIcon,
  AlertTriangleIcon,
  UploadIcon,
  CameraIcon
} from '../../../components/Icons';
import { useAdmin } from '../../admin/context/AdminContext';
import { eventCardAdminApi } from '../../../services/admin/eventCardApi';
import { ArchGeometry, EventCardData, EventCardAnalytics } from '../../../types/eventCard';
import {
  ARCH_GEOMETRY,
  FRAME_HEIGHT,
  FRAME_WIDTH,
  detectCutoutFromImage,
  renderEventCard
} from '../../event-card/utils/eventCardCanvas';
import toast from 'react-hot-toast';

const DEFAULT_MODAL_ARCH: ArchGeometry = {
  shape: 'arch',
  centerX: ARCH_GEOMETRY.centerX,
  centerY: ARCH_GEOMETRY.centerY,
  radius: ARCH_GEOMETRY.radius,
  radiusX: 0,
  radiusY: 0,
  leftX: ARCH_GEOMETRY.leftX,
  rightX: ARCH_GEOMETRY.rightX,
  bottomY: ARCH_GEOMETRY.bottomY,
  topApexY: 398.5,
  contentCenterY: ARCH_GEOMETRY.contentCenterY,
  width: 463,
  height: 601.5
};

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

      {/* Cards Table List */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Active Event Cards & Frames</h2>
            <p className="text-xs text-slate-500 font-medium">Click on links to test live cards or copy URL to share</p>
          </div>
          <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full">
            {cards.length} Cards Configured
          </span>
        </div>

        {loading ? (
          <div className="p-12 text-center">
            <div className="w-8 h-8 border-3 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-xs font-bold text-slate-500">Loading cards and analytics...</p>
          </div>
        ) : cards.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-purple-50 border border-purple-200 text-purple-700 flex items-center justify-center mx-auto">
              <ImageIcon className="w-6 h-6" />
            </div>
            <p className="text-sm font-bold text-slate-800">No event cards created yet</p>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Create your first dynamic event card with custom slug, title, date, venue, and frame cutout for couples to personalize.
            </p>
            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="px-4 py-2 bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold rounded-xl transition-all shadow-md inline-flex items-center gap-1.5 cursor-pointer"
            >
              <PlusIcon className="w-4 h-4" />
              <span>Create First Card</span>
            </button>
          </div>
        ) : (
          <>
            {/* Mobile Responsive Card List */}
            <div className="md:hidden divide-y divide-slate-100">
              {cards.map((card) => {
                const views = Number(card.viewsCount || 0);
                const downloads = Number(card.downloadsCount || 0);
                const conv = views > 0 ? ((downloads / views) * 100).toFixed(1) + '%' : '0.0%';
                return (
                  <div key={`mobile-${card._id || card.slug}`} className="p-4 space-y-3">
                    <div className="flex items-start gap-3">
                      <div className="w-12 h-20 rounded-lg bg-stone-900 border border-stone-300 overflow-hidden shrink-0">
                        <img
                          src={card.frameImageUrl || '/frame_template.png'}
                          alt={card.title}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = '/frame_template.png';
                          }}
                        />
                      </div>
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {card.isDefault && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 rounded-full">
                              <StarIcon className="w-3 h-3 text-amber-700" />
                              <span>Default</span>
                            </span>
                          )}
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${card.isActive ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-slate-100 text-slate-500 border border-slate-200'}`}>
                            {card.isActive ? 'Active' : 'Paused'}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-slate-900 leading-tight">{card.title}</p>
                        <p className="text-[11px] text-slate-500 font-medium">{card.city} &bull; {card.eventDate || 'Date TBD'}</p>
                        <div className="flex items-center gap-2 pt-0.5">
                          <span className="font-mono font-bold text-[11px] bg-purple-50 text-purple-900 border border-purple-200 px-2 py-0.5 rounded-md">
                            /event-card/{card.slug}
                          </span>
                          <a href={`/event-card/${card.slug}`} target="_blank" rel="noopener noreferrer" className="text-purple-700 text-[11px] font-bold hover:underline">
                            Open
                          </a>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-600 bg-slate-50 px-3 py-1.5 rounded-lg">
                      <span>Visits: <strong className="text-slate-900">{views}</strong></span>
                      <span>Downloads: <strong className="text-emerald-800">{downloads}</strong></span>
                      <span>Conv: <strong className="text-amber-800">{conv}</strong></span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenEditModal(card)}
                        className="px-2.5 py-1.5 text-[11px] font-bold text-purple-800 bg-purple-50 hover:bg-purple-100 border border-purple-200 rounded-lg cursor-pointer inline-flex items-center gap-1"
                      >
                        <PencilIcon className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      {!card.isDefault && card.isActive && (
                        <button
                          type="button"
                          onClick={() => handleSetDefault(card)}
                          className="px-2.5 py-1.5 text-[11px] font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg cursor-pointer"
                        >
                          Make Default
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleToggleActive(card)}
                        className="px-2.5 py-1.5 text-[11px] font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                      >
                        {card.isActive ? 'Pause' : 'Activate'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCard(card)}
                        className="px-2.5 py-1.5 text-[11px] font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg cursor-pointer ml-auto"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-extrabold text-[10px]">
                <tr>
                  <th className="py-3 px-4">Frame & Event</th>
                  <th className="py-3 px-4">Slug / Link</th>
                  <th className="py-3 px-4">Venue & City</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-center">Visits</th>
                  <th className="py-3 px-4 text-center">Downloads</th>
                  <th className="py-3 px-4 text-center">Shares</th>
                  <th className="py-3 px-4 text-center">Conv. %</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cards.map((card) => {
                  const views = Number(card.viewsCount || 0);
                  const downloads = Number(card.downloadsCount || 0);
                  const shares = Number(card.sharesCount || 0);
                  const conv = views > 0 ? ((downloads / views) * 100).toFixed(1) + '%' : '0.0%';

                  return (
                    <tr key={card._id || card.slug} className="hover:bg-slate-50/70 transition-colors">
                      {/* Frame Thumbnail & Title */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-16 rounded-lg bg-stone-900 border border-stone-300 overflow-hidden relative shrink-0 shadow-2xs">
                            {/* Frame overlay */}
                            <img
                              src={card.frameImageUrl || '/frame_template.png'}
                              alt={card.title}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                (e.target as HTMLImageElement).src = '/frame_template.png';
                              }}
                            />
                          </div>
                          <div className="space-y-0.5">
                            <span className="inline-block text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.2 rounded-full">
                              {card.badgeText || card.city}
                            </span>
                            <p className="text-xs font-bold text-slate-900 leading-tight">{card.title}</p>
                            <p className="text-[10px] text-slate-500 font-medium">{card.eventDate || 'Date TBD'}</p>
                          </div>
                        </div>
                      </td>

                      {/* Slug & Link */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-bold text-xs bg-purple-50 text-purple-900 border border-purple-200 px-2 py-0.5 rounded-md">
                              /event-card/{card.slug}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyLink(card.slug)}
                              title="Copy Live Link"
                              className="p-1 text-slate-400 hover:text-slate-800 hover:bg-slate-200 rounded transition-colors cursor-pointer"
                            >
                              {copiedSlug === card.slug ? (
                                <CheckIcon className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <CopyIcon className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <a
                              href={`/event-card/${card.slug}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Open Live Card Page"
                              className="p-1 text-slate-400 hover:text-purple-700 hover:bg-purple-100 rounded transition-colors"
                            >
                              <ExternalLinkIcon className="w-3.5 h-3.5" />
                            </a>
                          </div>
                        </div>
                      </td>

                      {/* Venue & City */}
                      <td className="py-3.5 px-4 max-w-[200px]">
                        <p className="text-xs font-semibold text-slate-800">{card.city}</p>
                        <p className="text-[10px] text-slate-500 truncate" title={card.venue}>{card.venue || 'No venue set'}</p>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex flex-col gap-1 items-start">
                          {card.isDefault && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 rounded-full">
                              <StarIcon className="w-3 h-3 text-amber-700" />
                              <span>Default Card</span>
                            </span>
                          )}
                          <span
                            className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              card.isActive
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : 'bg-slate-100 text-slate-500 border border-slate-200'
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${card.isActive ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                            <span>{card.isActive ? 'Active' : 'Paused'}</span>
                          </span>
                        </div>
                      </td>

                      {/* Metrics: Visits */}
                      <td className="py-3.5 px-4 text-center font-bold text-slate-800 font-mono">
                        {views.toLocaleString()}
                      </td>

                      {/* Metrics: Downloads */}
                      <td className="py-3.5 px-4 text-center font-bold text-emerald-800 font-mono">
                        {downloads.toLocaleString()}
                      </td>

                      {/* Metrics: Shares */}
                      <td className="py-3.5 px-4 text-center font-bold text-purple-800 font-mono">
                        {shares.toLocaleString()}
                      </td>

                      {/* Metrics: Conversion */}
                      <td className="py-3.5 px-4 text-center font-extrabold text-amber-800 font-mono">
                        {conv}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {!card.isDefault && card.isActive && (
                            <button
                              type="button"
                              onClick={() => handleSetDefault(card)}
                              className="px-2 py-1 text-[10px] font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg transition-colors cursor-pointer"
                              title="Set this card as default landing card for /event-card"
                            >
                              Make Default
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleToggleActive(card)}
                            className="px-2 py-1 text-[10px] font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                          >
                            {card.isActive ? 'Pause' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(card)}
                            className="px-2.5 py-1 text-[10px] font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1"
                            title="Edit Card Details"
                          >
                            <PencilIcon className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCard(card)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title="Delete Card"
                          >
                            <Trash2Icon className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>

      {/* Create / Edit Modal Dialog */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[92vh] overflow-hidden flex flex-col">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  {editingCard ? 'ઇવેન્ટ કાર્ડ એડિટ કરો (Edit Event Card)' : 'નવું ઇવેન્ટ કાર્ડ બનાવો (New Event Card)'}
                </h3>
                <p className="text-xs text-slate-500 font-medium">
                  {editingCard ? `Editing /event-card/${editingCard.slug}` : 'Setup dynamic slug, city, and custom event frame'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form Content */}
            <form onSubmit={handleSaveCard} className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              {formError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl font-bold flex items-center gap-2">
                  <AlertTriangleIcon className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {frameUploadSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl font-bold flex items-center gap-2">
                  <CheckIcon className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{frameUploadSuccess}</span>
                </div>
              )}

              {/* Slug & City Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-extrabold text-slate-700 uppercase tracking-wider text-[10px]">
                    URL Slug (e.g. 3oct, 25oct &bull; leave blank to auto-generate)
                  </label>
                  <div className="flex items-center rounded-xl border border-slate-300 overflow-hidden focus-within:border-purple-600 focus-within:ring-1 focus-within:ring-purple-600 bg-white">
                    <span className="px-2.5 text-[11px] font-mono text-slate-400 bg-slate-50 border-r border-slate-200 select-none">
                      /event-card/
                    </span>
                    <input
                      type="text"
                      value={formSlug}
                      onChange={(e) => setFormSlug(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ''))}
                      placeholder="auto-generated"
                      className="w-full px-2.5 py-2 text-xs font-mono font-bold text-slate-900 outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="font-extrabold text-slate-700 uppercase tracking-wider text-[10px]">
                    City
                  </label>
                  <input
                    type="text"
                    value={formCity}
                    onChange={(e) => setFormCity(e.target.value)}
                    placeholder="Ahmedabad / Surat / Vadodara"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 font-semibold focus:border-purple-600 focus:ring-1 focus:ring-purple-600 outline-none"
                  />
                </div>
              </div>

              {/* Event Title */}
              <div className="space-y-1">
                <label className="font-extrabold text-slate-700 uppercase tracking-wider text-[10px]">
                  Card Title *
                </label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="Ek Dooje Ke Liye - Ahmedabad Mega Seminar"
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 font-bold focus:border-purple-600 focus:ring-1 focus:ring-purple-600 outline-none"
                />
              </div>

              {/* Subtitle / Venue description */}
              <div className="space-y-1">
                <label className="font-extrabold text-slate-700 uppercase tracking-wider text-[10px]">
                  Subtitle / Highlight
                </label>
                <input
                  type="text"
                  value={formSubtitle}
                  onChange={(e) => setFormSubtitle(e.target.value)}
                  placeholder="Live Life-Transforming Couple Seminar by Manish Vaghasiya"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 font-medium focus:border-purple-600 focus:ring-1 focus:ring-purple-600 outline-none"
                />
              </div>

              {/* Date & Badge Text Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-extrabold text-slate-700 uppercase tracking-wider text-[10px]">
                    Event Date
                  </label>
                  <input
                    type="text"
                    value={formEventDate}
                    onChange={(e) => setFormEventDate(e.target.value)}
                    placeholder="03 October 2026"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 font-semibold focus:border-purple-600 focus:ring-1 focus:ring-purple-600 outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-extrabold text-slate-700 uppercase tracking-wider text-[10px]">
                    Badge Tag (Shown in header)
                  </label>
                  <input
                    type="text"
                    value={formBadgeText}
                    onChange={(e) => setFormBadgeText(e.target.value)}
                    placeholder="Ahmedabad Special • 03 Oct"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 font-semibold focus:border-purple-600 focus:ring-1 focus:ring-purple-600 outline-none"
                  />
                </div>
              </div>

              {/* Venue, Coach & Display Order */}
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="font-extrabold text-slate-700 uppercase tracking-wider text-[10px]">
                    Venue Address / Hall Name
                  </label>
                  <input
                    type="text"
                    value={formVenue}
                    onChange={(e) => setFormVenue(e.target.value)}
                    placeholder="Shree Sardar Vallabhbhai Patel Auditorium Hall, Nikol, Ahmedabad"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 font-medium focus:border-purple-600 focus:ring-1 focus:ring-purple-600 outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-extrabold text-slate-700 uppercase tracking-wider text-[10px]">
                      Coach / Speaker Name
                    </label>
                    <input
                      type="text"
                      value={formCoachName}
                      onChange={(e) => setFormCoachName(e.target.value)}
                      placeholder="Manish Vaghasiya"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 font-semibold focus:border-purple-600 focus:ring-1 focus:ring-purple-600 outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-extrabold text-slate-700 uppercase tracking-wider text-[10px]">
                      Sort Order (Lower shows first)
                    </label>
                    <input
                      type="number"
                      value={formOrder}
                      onChange={(e) => setFormOrder(Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 font-mono font-bold focus:border-purple-600 focus:ring-1 focus:ring-purple-600 outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* ============================================================== */}
              {/* Event Frame Overlay Management (Upload, Auto-Detect, Live Canvas) */}
              {/* ============================================================== */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="font-extrabold text-slate-800 uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                    <CameraIcon className="w-3.5 h-3.5 text-purple-700" />
                    <span>Event Card Frame Cutout Image (Photo-Only Maker)</span>
                  </label>
                  <span className="text-[10px] font-bold text-purple-700 bg-purple-100 px-2 py-0.5 rounded-full font-mono">
                    {formFrameWidth} &times; {formFrameHeight} px &bull; {formArchGeometry.shape || 'arch'}
                  </span>
                </div>

                {/* Live Composite Preview & Controls */}
                <div className="flex flex-col sm:flex-row items-center gap-4 bg-white p-3 rounded-xl border border-slate-200">
                  {/* Live Sample Couple Composite Canvas */}
                  <div className="w-24 h-40 rounded-lg bg-stone-900 border border-stone-300 overflow-hidden relative shrink-0 shadow-sm flex items-center justify-center">
                    <canvas
                      ref={previewCanvasRef}
                      className="w-full h-full object-contain"
                    />
                  </div>

                  {/* Upload Actions & Auto-Detect */}
                  <div className="flex-1 space-y-2 w-full">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/webp,image/jpeg"
                        onChange={handleFrameFileUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploadingFrame}
                        className="px-3 py-1.5 bg-purple-700 hover:bg-purple-800 active:bg-purple-900 text-white font-bold text-xs rounded-xl transition-all cursor-pointer shadow-xs flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <UploadIcon className="w-3.5 h-3.5" />
                        <span>{uploadingFrame ? 'Uploading...' : 'Upload PNG Frame'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleAutoDetectCutout()}
                        disabled={detectingCutout}
                        className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-bold text-[11px] rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                        title="Auto-detect frame dimensions and transparent cutout bounds"
                      >
                        {detectingCutout ? 'Detecting...' : 'Auto-Detect Cutout'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setFormFrameImageUrl('/frame_template.png');
                          setFormFrameWidth(FRAME_WIDTH);
                          setFormFrameHeight(FRAME_HEIGHT);
                          setFormArchGeometry({ ...DEFAULT_MODAL_ARCH });
                        }}
                        className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] rounded-xl transition-colors cursor-pointer"
                        title="Use default Ek Dooje Ke Liye Frame template"
                      >
                        Default Frame
                      </button>
                    </div>

                    {/* Manual Image Path Input */}
                    <div className="space-y-1">
                      <input
                        type="text"
                        value={formFrameImageUrl}
                        onChange={(e) => setFormFrameImageUrl(e.target.value)}
                        placeholder="/frame_template.png"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono text-slate-800 text-[11px] focus:border-purple-600 focus:ring-1 focus:ring-purple-600 outline-none bg-slate-50"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[10px] text-slate-400">
                          Upload PNG with transparent cutout; preview updates live with sample couple photo.
                        </p>
                        <button
                          type="button"
                          onClick={() => setShowGeometryControls((prev) => !prev)}
                          className="text-[10px] font-bold text-purple-700 hover:underline shrink-0 cursor-pointer"
                        >
                          {showGeometryControls ? 'Hide Geometry' : 'Edit Cutout Geometry'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Cutout Geometry Fine-Tuning */}
                {showGeometryControls && (
                  <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-3">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      <div className="space-y-0.5">
                        <label className="text-[10px] font-extrabold text-slate-600 uppercase">Shape</label>
                        <select
                          value={formArchGeometry.shape || 'arch'}
                          onChange={(e) =>
                            setFormArchGeometry((prev) => ({
                              ...prev,
                              shape: e.target.value as ArchGeometry['shape']
                            }))
                          }
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-slate-900 font-bold text-[11px] bg-white"
                        >
                          <option value="arch">Arch</option>
                          <option value="circle">Circle</option>
                          <option value="ellipse">Ellipse</option>
                          <option value="rectangle">Rectangle</option>
                        </select>
                      </div>
                      <div className="space-y-0.5">
                        <label className="text-[10px] font-extrabold text-slate-600 uppercase">Frame Width</label>
                        <input
                          type="number"
                          value={formFrameWidth}
                          onChange={(e) => setFormFrameWidth(Number(e.target.value) || FRAME_WIDTH)}
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-300 font-mono font-bold text-[11px]"
                        />
                      </div>
                      <div className="space-y-0.5">
                        <label className="text-[10px] font-extrabold text-slate-600 uppercase">Frame Height</label>
                        <input
                          type="number"
                          value={formFrameHeight}
                          onChange={(e) => setFormFrameHeight(Number(e.target.value) || FRAME_HEIGHT)}
                          className="w-full px-2 py-1.5 rounded-lg border border-slate-300 font-mono font-bold text-[11px]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                      {(
                        [
                          ['centerX', 'Center X'],
                          ['centerY', 'Center Y'],
                          ['radius', 'Radius'],
                          ['leftX', 'Left X'],
                          ['rightX', 'Right X'],
                          ['bottomY', 'Bottom Y'],
                          ['width', 'Width'],
                          ['height', 'Height'],
                          ['contentCenterY', 'Photo Ctr Y']
                        ] as const
                      ).map(([field, label]) => (
                        <div key={field} className="space-y-0.5">
                          <label className="text-[9px] font-bold text-slate-500 uppercase">{label}</label>
                          <input
                            type="number"
                            value={Math.round(Number(formArchGeometry[field] ?? 0))}
                            onChange={(e) => {
                              const val = Number(e.target.value) || 0;
                              setFormArchGeometry((prev) => ({ ...prev, [field]: val }));
                            }}
                            className="w-full px-2 py-1 rounded-lg border border-slate-300 font-mono text-[11px] text-slate-800"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Custom WhatsApp Share Message */}
              <div className="space-y-1">
                <label className="font-extrabold text-slate-700 uppercase tracking-wider text-[10px]">
                  WhatsApp Share Message (Optional customization)
                </label>
                <textarea
                  rows={3}
                  value={formShareMessage}
                  onChange={(e) => setFormShareMessage(e.target.value)}
                  placeholder="Leave empty to use automatic Gujarati message template"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-800 font-medium focus:border-purple-600 focus:ring-1 focus:ring-purple-600 outline-none resize-none"
                />
              </div>

              {/* Checkboxes: Active & Default */}
              <div className="pt-2 flex flex-col sm:flex-row sm:items-center gap-4 bg-slate-50 p-3 rounded-xl border border-slate-200">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={formIsActive}
                    onChange={(e) => setFormIsActive(e.target.checked)}
                    className="w-4 h-4 text-purple-600 rounded border-slate-300 focus:ring-purple-500 cursor-pointer"
                  />
                  <span className="font-bold text-slate-800">Card is Active</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={formIsDefault}
                    onChange={(e) => setFormIsDefault(e.target.checked)}
                    className="w-4 h-4 text-purple-600 rounded border-slate-300 focus:ring-purple-500 cursor-pointer"
                  />
                  <span className="font-bold text-amber-900">Set as Default Active Card</span>
                </label>
              </div>

              {/* Modal Buttons */}
              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploadingFrame}
                  className="px-5 py-2 bg-gradient-to-r from-purple-700 to-indigo-700 hover:from-purple-800 hover:to-indigo-800 text-white font-bold rounded-xl shadow-md transition-all cursor-pointer disabled:opacity-60 flex items-center gap-1.5"
                >
                  {saving && <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                  <span>{saving ? 'Saving...' : editingCard ? 'Update Card' : 'Create Card'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
