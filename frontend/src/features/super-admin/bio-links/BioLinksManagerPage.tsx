'use client';

import React, { useState, useEffect } from 'react';
import {
  RefreshCwIcon,
  PlusIcon,
  ExternalLinkIcon,
  CheckIcon,
  TicketIcon,
  CalendarIcon,
  SparklesIcon,
  HeartIcon,
  UsersIcon,
  MapPinIcon,
  MessageCircleIcon,
  VideoIcon,
  AwardIcon,
  EyeIcon
} from '../../../components/Icons';
import { bioLinkApi } from '../../../services/bioLinkApi';
import { BioLinkProfile, BioLinkItem } from '../../../types/bioLink';
import toast from 'react-hot-toast';
import { LoadErrorBanner } from '@/components/admin/LoadErrorBanner';
import { BioLinkAddModal } from './BioLinkAddModal';
import { BioLinksPhonePreview } from './BioLinksPhonePreview';
import { BioLinksListEditor } from './BioLinksListEditor';
import { BioLinksProfileCard } from './BioLinksProfileCard';

export function BioLinksManagerPage() {
  const [profile, setProfile] = useState<BioLinkProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [uploadingImageTarget, setUploadingImageTarget] = useState<string | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [activeTab, setActiveTab] = useState<'editor' | 'preview'>('editor');
  const [editingLinkId, setEditingLinkId] = useState<string | null>(null);

  // New Link Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [newLink, setNewLink] = useState<Partial<BioLinkItem>>({
    title: '',
    subtitle: '',
    url: '',
    badge: '',
    icon: 'Ticket',
    thumbnailUrl: '',
    group: 'Upcoming Seminars',
    city: '',
    isActive: true,
    isHighlighted: false
  });

  const updateProfileDraft = (next: BioLinkProfile) => {
    setProfile(next);
    setHasUnsavedChanges(true);
  };

  const handleUploadImageFile = (
    e: React.ChangeEvent<HTMLInputElement>,
    targetKey: string,
    onUploaded: (url: string) => void
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please select a PNG, JPG, or WebP image file.');
      return;
    }
    setUploadingImageTarget(targetKey);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await bioLinkApi.uploadImage(reader.result as string, file.name);
        if (res.success && res.url) {
          onUploaded(res.url);
          toast.success('Image uploaded to Cloudflare R2! Click Save Changes to publish.');
        } else {
          toast.error('Image upload failed.');
        }
      } catch (err: any) {
        toast.error(err?.message || 'Failed to upload image.');
      } finally {
        setUploadingImageTarget(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const data = await bioLinkApi.getAdminConfig();
      setProfile(data);
      setHasUnsavedChanges(false);
      setLoadError(null);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load Bio Link settings');
      setLoadError(err?.message || 'Could not load.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSaveAll = async () => {
    if (!profile) return;
    try {
      setSaving(true);
      const updated = await bioLinkApi.updateAdminConfig(profile);
      setProfile(updated);
      setHasUnsavedChanges(false);
      toast.success('Bio links updated successfully!');
    } catch (err: any) {
      toast.error(err.message || 'Failed to save changes');
    } finally {
      setSaving(false);
    }
  };

  const handleSyncLiveEvents = async () => {
    try {
      setSyncing(true);
      const res = await bioLinkApi.syncLiveEvents();
      setProfile(res.config);
      setHasUnsavedChanges(false);
      if (res.addedCount > 0) {
        toast.success(`Synced ${res.addedCount} new active event(s) to Bio Links!`);
      } else {
        toast('All live events are already in Bio Links.', { icon: 'ℹ️' });
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to sync live events');
    } finally {
      setSyncing(false);
    }
  };

  // Reordering helpers
  const moveLink = (index: number, direction: 'up' | 'down') => {
    if (!profile) return;
    const links = [...profile.links];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= links.length) return;

    const temp = links[index];
    links[index] = links[targetIndex];
    links[targetIndex] = temp;

    // Recalculate order field
    links.forEach((item, i) => {
      item.order = i;
    });

    updateProfileDraft({ ...profile, links });
  };

  const toggleLinkActive = (id: string) => {
    if (!profile) return;
    const links = profile.links.map((l) => (l.id === id ? { ...l, isActive: !l.isActive } : l));
    updateProfileDraft({ ...profile, links });
  };

  const toggleLinkHighlight = (id: string) => {
    if (!profile) return;
    const links = profile.links.map((l) =>
      l.id === id ? { ...l, isHighlighted: !l.isHighlighted } : l
    );
    updateProfileDraft({ ...profile, links });
  };

  const deleteLink = (id: string) => {
    if (!profile) return;
    if (!confirm('Are you sure you want to remove this link?')) return;
    const links = profile.links.filter((l) => l.id !== id);
    updateProfileDraft({ ...profile, links });
  };

  const handleAddLinkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !newLink.title || !newLink.url) {
      toast.error('Title and URL are required.');
      return;
    }

    const createdLink: BioLinkItem = {
      id: `link_${Date.now()}`,
      title: newLink.title.trim(),
      subtitle: (newLink.subtitle || '').trim(),
      url: newLink.url.trim(),
      badge: (newLink.badge || '').trim(),
      icon: newLink.icon || 'Ticket',
      thumbnailUrl: (newLink.thumbnailUrl || '').trim(),
      group: (newLink.group || 'Events').trim(),
      city: (newLink.city || '').trim(),
      isActive: newLink.isActive !== undefined ? newLink.isActive : true,
      isHighlighted: Boolean(newLink.isHighlighted),
      order: profile.links.length,
      clickCount: 0
    };

    updateProfileDraft({
      ...profile,
      links: [...profile.links, createdLink]
    });

    setNewLink({
      title: '',
      subtitle: '',
      url: '',
      badge: '',
      icon: 'Ticket',
      thumbnailUrl: '',
      group: 'Upcoming Seminars',
      city: '',
      isActive: true,
      isHighlighted: false
    });
    setShowAddModal(false);
    toast.success('Link added to list. Click Save Changes to publish.');
  };

  if (!loading && !profile && loadError) {
    // Without this the page would spin on "Loading..." forever after a failed load.
    return (
      <LoadErrorBanner
        title="Could not load Bio Link settings"
        gujaratiTitle="બાયો લિંક સેટિંગ્સ લોડ થઈ નથી"
        message={loadError}
        onRetry={loadData}
        retrying={loading}
      />
    );
  }

  if (loading || !profile) {
    return (
      <div className="p-8 text-center text-stone-500">
        <div className="w-8 h-8 border-2 border-rose-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-sm font-semibold">Loading Bio Links manager...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Banner & Action Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-black text-slate-900 tracking-tight">
              Bio Links (Linktree) Manager
            </h1>
            <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 text-xs font-bold border border-rose-200">
              Live Portal
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Manage your official link-in-bio page (accessible at{' '}
            <code className="bg-slate-100 px-1 py-0.5 rounded text-rose-600 font-mono">/links</code> and{' '}
            <code className="bg-slate-100 px-1 py-0.5 rounded text-rose-600 font-mono">/bio</code>).
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Sync Events button */}
          <button
            type="button"
            onClick={handleSyncLiveEvents}
            disabled={syncing}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-bold transition-all shadow-xs cursor-pointer disabled:opacity-60"
          >
            <RefreshCwIcon className={`w-3.5 h-3.5 text-slate-500 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? 'Syncing...' : 'Sync Live Events'}</span>
          </button>

          {/* Add Link button */}
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
          >
            <PlusIcon className="w-4 h-4" />
            <span>Add New Link</span>
          </button>

          {/* Save Changes button */}
          <button
            type="button"
            onClick={handleSaveAll}
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold uppercase tracking-wider transition-all shadow-md shadow-rose-600/20 cursor-pointer disabled:opacity-60"
          >
            <CheckIcon className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>

          {/* External preview link */}
          <a
            href="/links"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
            title="Open Live Public Bio Link in New Tab"
          >
            <ExternalLinkIcon className="w-4 h-4" />
          </a>
        </div>
      </div>

      {/* Unsaved Changes Warning Banner */}
      {hasUnsavedChanges && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900">
          <span className="text-xs font-bold">
            You have unsaved Bio Links changes. Click &ldquo;Save Changes&rdquo; to publish them to /links.
          </span>
          <button
            type="button"
            onClick={handleSaveAll}
            disabled={saving}
            className="px-3.5 py-1.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-extrabold cursor-pointer self-start sm:self-auto"
          >
            {saving ? 'Saving...' : 'Save Now'}
          </button>
        </div>
      )}

      {/* Mobile Tab Switcher */}
      <div className="flex lg:hidden bg-slate-200/80 p-1 rounded-xl">
        <button
          type="button"
          onClick={() => setActiveTab('editor')}
          className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${
            activeTab === 'editor' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          Editor Controls
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('preview')}
          className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${
            activeTab === 'preview' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          Live Mobile Preview
        </button>
      </div>

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Profile Settings & Links Editor */}
        <div className={`space-y-6 ${activeTab === 'editor' ? 'block' : 'hidden lg:block'} lg:col-span-7 xl:col-span-8`}>
          <BioLinksProfileCard
            profile={profile}
            updateProfileDraft={updateProfileDraft}
            uploadingImageTarget={uploadingImageTarget}
            handleUploadImageFile={handleUploadImageFile}
            setProfile={setProfile}
          />

          <BioLinksListEditor
            profile={profile}
            setShowAddModal={setShowAddModal}
            handleSyncLiveEvents={handleSyncLiveEvents}
            editingLinkId={editingLinkId}
            moveLink={moveLink}
            toggleLinkActive={toggleLinkActive}
            toggleLinkHighlight={toggleLinkHighlight}
            setEditingLinkId={setEditingLinkId}
            deleteLink={deleteLink}
            setProfile={setProfile}
            updateProfileDraft={updateProfileDraft}
            uploadingImageTarget={uploadingImageTarget}
            handleUploadImageFile={handleUploadImageFile}
          />
        </div>

        <BioLinksPhonePreview
          activeTab={activeTab}
          profile={profile}
        />
      </div>

      <BioLinkAddModal
        showAddModal={showAddModal}
        setShowAddModal={setShowAddModal}
        handleAddLinkSubmit={handleAddLinkSubmit}
        newLink={newLink}
        setNewLink={setNewLink}
        uploadingImageTarget={uploadingImageTarget}
        handleUploadImageFile={handleUploadImageFile}
      />
    </div>
  );
}
