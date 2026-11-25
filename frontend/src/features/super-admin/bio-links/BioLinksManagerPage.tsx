'use client';

import React, { useState, useEffect } from 'react';
import {
  LinkIcon,
  RefreshCwIcon,
  PlusIcon,
  Trash2Icon,
  ArrowUpIcon,
  ArrowDownIcon,
  ExternalLinkIcon,
  CheckIcon,
  InstagramIcon,
  WhatsappIcon,
  YoutubeIcon,
  GlobeIcon,
  TicketIcon,
  CalendarIcon,
  SparklesIcon,
  HeartIcon,
  UsersIcon,
  MapPinIcon,
  MessageCircleIcon,
  VideoIcon,
  AwardIcon,
  StarIcon,
  EditIcon,
  EyeIcon
} from '../../../components/Icons';
import { bioLinkApi } from '../../../services/bioLinkApi';
import { BioLinkProfile, BioLinkItem } from '../../../types/bioLink';
import toast from 'react-hot-toast';

const AVAILABLE_ICONS = [
  'Ticket',
  'Calendar',
  'Sparkles',
  'Heart',
  'Users',
  'MapPin',
  'MessageCircle',
  'Video',
  'Award',
  'Globe'
];

export function BioLinksManagerPage() {
  const [profile, setProfile] = useState<BioLinkProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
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
    isActive: true,
    isHighlighted: false
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const data = await bioLinkApi.getAdminConfig();
      setProfile(data);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load Bio Link settings');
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

    setProfile({ ...profile, links });
  };

  const toggleLinkActive = (id: string) => {
    if (!profile) return;
    const links = profile.links.map((l) => (l.id === id ? { ...l, isActive: !l.isActive } : l));
    setProfile({ ...profile, links });
  };

  const toggleLinkHighlight = (id: string) => {
    if (!profile) return;
    const links = profile.links.map((l) =>
      l.id === id ? { ...l, isHighlighted: !l.isHighlighted } : l
    );
    setProfile({ ...profile, links });
  };

  const deleteLink = (id: string) => {
    if (!profile) return;
    if (!confirm('Are you sure you want to remove this link?')) return;
    const links = profile.links.filter((l) => l.id !== id);
    setProfile({ ...profile, links });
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
      isActive: newLink.isActive !== undefined ? newLink.isActive : true,
      isHighlighted: Boolean(newLink.isHighlighted),
      order: profile.links.length,
      clickCount: 0
    };

    setProfile({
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
      isActive: true,
      isHighlighted: false
    });
    setShowAddModal(false);
    toast.success('Link added to list. Click Save Changes to publish.');
  };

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
          {/* Profile Details Card */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-rose-600" />
              <span>Bio Page Header &amp; Social Links</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Profile Title
                </label>
                <input
                  type="text"
                  value={profile.profileTitle}
                  onChange={(e) => setProfile({ ...profile, profileTitle: e.target.value })}
                  placeholder="Ek Duje Ke Liye"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Tagline / Host Name
                </label>
                <input
                  type="text"
                  value={profile.profileTagline}
                  onChange={(e) => setProfile({ ...profile, profileTagline: e.target.value })}
                  placeholder="by MANISH VAGHASIYA"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Bio Description (Gujarati / Hindi / English)
              </label>
              <textarea
                value={profile.profileBio}
                onChange={(e) => setProfile({ ...profile, profileBio: e.target.value })}
                rows={2}
                placeholder="એક દૂજે કે લિયે • પતિ-પત્ની વચ્ચે પ્રેમ, વિશ્વાસ અને મધુર સંવાદ કેળવવા માટેનો વિશિષ્ટ સેમિનાર."
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 resize-none"
              />
            </div>

            {/* Social Links Row */}
            <div className="pt-2 border-t border-slate-100">
              <span className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                Social Accounts
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center flex-shrink-0">
                    <InstagramIcon className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    value={profile.socialLinks?.instagram || ''}
                    onChange={(e) =>
                      setProfile({
                        ...profile,
                        socialLinks: { ...profile.socialLinks, instagram: e.target.value }
                      })
                    }
                    placeholder="https://instagram.com/ekdujekeliye01"
                    className="flex-1 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0">
                    <WhatsappIcon className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    value={profile.socialLinks?.whatsapp || ''}
                    onChange={(e) =>
                      setProfile({
                        ...profile,
                        socialLinks: { ...profile.socialLinks, whatsapp: e.target.value }
                      })
                    }
                    placeholder="918320594829"
                    className="flex-1 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-red-50 text-red-600 flex items-center justify-center flex-shrink-0">
                    <YoutubeIcon className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    value={profile.socialLinks?.youtube || ''}
                    onChange={(e) =>
                      setProfile({
                        ...profile,
                        socialLinks: { ...profile.socialLinks, youtube: e.target.value }
                      })
                    }
                    placeholder="https://youtube.com/@manishvaghasiya"
                    className="flex-1 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center flex-shrink-0">
                    <GlobeIcon className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    value={profile.socialLinks?.website || ''}
                    onChange={(e) =>
                      setProfile({
                        ...profile,
                        socialLinks: { ...profile.socialLinks, website: e.target.value }
                      })
                    }
                    placeholder="https://www.ekdujekeliye.in"
                    className="flex-1 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Links List Manager */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-rose-600" />
                  <span>Links &amp; Event Buttons ({profile.links.length})</span>
                </h2>
                <span className="text-[11px] text-slate-500">
                  Use ↑ and ↓ arrows to reorder. Toggle switches to hide or feature.
                </span>
              </div>

              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 text-xs font-bold transition-all cursor-pointer"
              >
                <PlusIcon className="w-3.5 h-3.5" />
                <span>Add Link</span>
              </button>
            </div>

            {profile.links.length === 0 ? (
              <div className="py-10 text-center text-slate-400 border-2 border-dashed border-slate-200 rounded-xl">
                <LinkIcon className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p className="text-xs font-semibold">No bio links configured yet.</p>
                <button
                  type="button"
                  onClick={handleSyncLiveEvents}
                  className="mt-2 text-xs font-bold text-rose-600 hover:underline"
                >
                  Click here to auto-sync your live events &rarr;
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {profile.links.map((link, index) => {
                  const isEditing = editingLinkId === link.id;

                  return (
                    <div
                      key={link.id}
                      className={`p-3.5 rounded-xl border transition-all ${
                        !link.isActive
                          ? 'bg-slate-50 border-slate-200 opacity-60'
                          : link.isHighlighted
                          ? 'bg-rose-50/40 border-rose-300 shadow-2xs'
                          : 'bg-white border-slate-200 shadow-2xs'
                      }`}
                    >
                      {/* Top Bar: Reorder arrows, Title, Controls */}
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          {/* Reorder Buttons */}
                          <div className="flex flex-col gap-0.5">
                            <button
                              type="button"
                              onClick={() => moveLink(index, 'up')}
                              disabled={index === 0}
                              className="p-1 rounded text-slate-400 hover:text-slate-800 disabled:opacity-20 cursor-pointer"
                              title="Move Up"
                            >
                              <ArrowUpIcon className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveLink(index, 'down')}
                              disabled={index === profile.links.length - 1}
                              className="p-1 rounded text-slate-400 hover:text-slate-800 disabled:opacity-20 cursor-pointer"
                              title="Move Down"
                            >
                              <ArrowDownIcon className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {/* Link Title & Group Badge */}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-bold text-slate-900 truncate">
                                {link.title}
                              </span>
                              {link.badge && (
                                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-rose-100 text-rose-800">
                                  {link.badge}
                                </span>
                              )}
                              <span className="text-[10px] font-semibold text-slate-400">
                                [{link.group || 'Events'}]
                              </span>
                            </div>
                            <span className="text-[11px] text-slate-500 font-mono truncate block mt-0.5">
                              {link.url}
                            </span>
                          </div>
                        </div>

                        {/* Action Switches */}
                        <div className="flex items-center gap-2 flex-shrink-0">
                          {/* Active Toggle */}
                          <button
                            type="button"
                            onClick={() => toggleLinkActive(link.id)}
                            className={`px-2 py-1 rounded-md text-[10px] font-extrabold uppercase tracking-wider cursor-pointer transition-colors ${
                              link.isActive
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-200 text-slate-600'
                            }`}
                            title={link.isActive ? 'Active (Click to Hide)' : 'Hidden (Click to Show)'}
                          >
                            {link.isActive ? 'Active' : 'Hidden'}
                          </button>

                          {/* Highlight Toggle */}
                          <button
                            type="button"
                            onClick={() => toggleLinkHighlight(link.id)}
                            className={`px-2 py-1 rounded-md text-[10px] font-extrabold uppercase tracking-wider cursor-pointer transition-colors ${
                              link.isHighlighted
                                ? 'bg-rose-600 text-white'
                                : 'bg-slate-100 text-slate-600 hover:bg-rose-50'
                            }`}
                            title="Toggle Highlight / Glow"
                          >
                            {link.isHighlighted ? (
                              <span className="inline-flex items-center gap-1">
                                <StarIcon className="w-2.5 h-2.5 fill-current" />
                                <span>Featured</span>
                              </span>
                            ) : (
                              'Normal'
                            )}
                          </button>

                          {/* Edit inline toggle */}
                          <button
                            type="button"
                            onClick={() => setEditingLinkId(isEditing ? null : link.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                            title="Edit Link Details"
                          >
                            <EditIcon className="w-3.5 h-3.5" />
                          </button>

                          {/* Delete Link */}
                          <button
                            type="button"
                            onClick={() => deleteLink(link.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                            title="Delete Link"
                          >
                            <Trash2Icon className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Expanded Inline Editor */}
                      {isEditing && (
                        <div className="mt-3 pt-3 border-t border-slate-200/80 grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                              Button Title
                            </label>
                            <input
                              type="text"
                              value={link.title}
                              onChange={(e) => {
                                const val = e.target.value;
                                const links = profile.links.map((l) =>
                                  l.id === link.id ? { ...l, title: val } : l
                                );
                                setProfile({ ...profile, links });
                              }}
                              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                              Subtitle / Details
                            </label>
                            <input
                              type="text"
                              value={link.subtitle || ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                const links = profile.links.map((l) =>
                                  l.id === link.id ? { ...l, subtitle: val } : l
                                );
                                setProfile({ ...profile, links });
                              }}
                              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                              Destination URL
                            </label>
                            <input
                              type="text"
                              value={link.url}
                              onChange={(e) => {
                                const val = e.target.value;
                                const links = profile.links.map((l) =>
                                  l.id === link.id ? { ...l, url: val } : l
                                );
                                setProfile({ ...profile, links });
                              }}
                              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                              Category / Group Header
                            </label>
                            <input
                              type="text"
                              value={link.group || ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                const links = profile.links.map((l) =>
                                  l.id === link.id ? { ...l, group: val } : l
                                );
                                setProfile({ ...profile, links });
                              }}
                              placeholder="e.g. Grand Finale 2026, Upcoming Seminars"
                              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                              Badge Tag (Optional)
                            </label>
                            <input
                              type="text"
                              value={link.badge || ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                const links = profile.links.map((l) =>
                                  l.id === link.id ? { ...l, badge: val } : l
                                );
                                setProfile({ ...profile, links });
                              }}
                              placeholder="e.g. Grand Finale, 100% Sold Out"
                              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                              Icon Symbol
                            </label>
                            <select
                              value={link.icon || 'Ticket'}
                              onChange={(e) => {
                                const val = e.target.value;
                                const links = profile.links.map((l) =>
                                  l.id === link.id ? { ...l, icon: val } : l
                                );
                                setProfile({ ...profile, links });
                              }}
                              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                            >
                              {AVAILABLE_ICONS.map((iconName) => (
                                <option key={iconName} value={iconName}>
                                  {iconName}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="col-span-2">
                            <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                              Thumbnail Image URL (Optional)
                            </label>
                            <input
                              type="text"
                              value={link.thumbnailUrl || ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                const links = profile.links.map((l) =>
                                  l.id === link.id ? { ...l, thumbnailUrl: val } : l
                                );
                                setProfile({ ...profile, links });
                              }}
                              placeholder="e.g. /logo.png or image URL (leave empty to use icon)"
                              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Interactive Live Mobile Phone Mockup Preview */}
        <div
          className={`${
            activeTab === 'preview' ? 'block' : 'hidden lg:block'
          } lg:col-span-5 xl:col-span-4 sticky top-6`}
        >
          <div className="bg-slate-900 p-4 rounded-[40px] shadow-2xl border-4 border-slate-800 max-w-sm mx-auto">
            {/* Phone Screen Speaker & Notch */}
            <div className="w-24 h-4 bg-slate-800 rounded-full mx-auto mb-3" />

            {/* Screen Inner Canvas */}
            <div className="bg-[#f5e1e4] rounded-[28px] p-4 text-[#362630] min-h-[580px] max-h-[640px] overflow-y-auto text-center space-y-3.5 shadow-inner">
              {/* Avatar */}
              <div className="w-16 h-16 rounded-full bg-white p-1 shadow-sm mx-auto mt-2 flex items-center justify-center overflow-hidden border border-black/5">
                <img
                  src={profile.avatarUrl || '/logo.png'}
                  alt="Avatar"
                  className="w-full h-full object-contain rounded-full"
                />
              </div>

              {/* Title & Tagline */}
              <div>
                <h3 className="text-sm font-bold text-[#362630] leading-tight tracking-tight">
                  {profile.profileTitle || 'Ek Duje Ke Liye'}
                </h3>
              </div>

              {/* Bio */}
              <p className="text-[10px] text-[#362630] leading-relaxed px-2 line-clamp-3 whitespace-pre-line font-medium">
                {profile.profileBio}
              </p>

              {/* Socials */}
              <div className="flex items-center justify-center gap-2 pt-0.5">
                {profile.socialLinks?.instagram && (
                  <div className="w-6 h-6 rounded-full text-[#362630] flex items-center justify-center">
                    <InstagramIcon className="w-4 h-4" />
                  </div>
                )}
                {profile.socialLinks?.whatsapp && (
                  <div className="w-6 h-6 rounded-full text-[#362630] flex items-center justify-center">
                    <WhatsappIcon className="w-4 h-4" />
                  </div>
                )}
                {profile.socialLinks?.youtube && (
                  <div className="w-6 h-6 rounded-full text-[#362630] flex items-center justify-center">
                    <YoutubeIcon className="w-4 h-4" />
                  </div>
                )}
                {profile.socialLinks?.website && (
                  <div className="w-6 h-6 rounded-full text-[#362630] flex items-center justify-center">
                    <GlobeIcon className="w-3.5 h-3.5" />
                  </div>
                )}
              </div>

              {/* Link items preview (Signature Linktree Rounded-Full Pill Buttons) */}
              <div className="space-y-2 pt-1">
                {profile.links
                  .filter((l) => l.isActive)
                  .map((link, idx, arr) => {
                    const prevLink = idx > 0 ? arr[idx - 1] : null;
                    const showHeader = link.group && (!prevLink || prevLink.group !== link.group);
                    return (
                      <React.Fragment key={link.id}>
                        {showHeader && (
                          <div className="text-[10px] font-bold text-[#362630] pt-1 pb-0.5 tracking-tight text-center">
                            {link.group}
                          </div>
                        )}
                        <div
                          className={`w-full min-h-[46px] bg-white rounded-full shadow-xs px-2 py-1.5 flex items-center justify-between text-center relative border transition-all ${
                            link.isHighlighted
                              ? 'border-rose-400 ring-1 ring-rose-300'
                              : 'border-black/5'
                          }`}
                        >
                          <div className="w-8 h-8 rounded-full bg-[#f5e1e4] flex items-center justify-center overflow-hidden flex-shrink-0 border border-black/5">
                            {link.thumbnailUrl ? (
                              <img
                                src={link.thumbnailUrl}
                                alt=""
                                className="w-full h-full object-cover rounded-full"
                              />
                            ) : (
                              <span className="text-[10px] font-bold text-[#362630]">
                                {link.title.charAt(0)}
                              </span>
                            )}
                          </div>
                          <div className="flex-1 px-2 text-center">
                            <span className="text-[11px] font-semibold text-[#362630] line-clamp-1 leading-tight tracking-tight">
                              {link.title}
                            </span>
                          </div>
                          <div className="w-6 h-6 flex items-center justify-center text-[#362630]/60 flex-shrink-0">
                            <span className="text-xs">⋮</span>
                          </div>
                        </div>
                      </React.Fragment>
                    );
                  })}
              </div>

              <div className="pt-3 text-[9px] font-semibold text-[#362630]/60">
                Ek Duje Ke Liye • by Manish Vaghasiya
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Add New Link Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                Add New Bio Link
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-700 font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddLinkSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Button Title *
                </label>
                <input
                  type="text"
                  required
                  value={newLink.title || ''}
                  onChange={(e) => setNewLink({ ...newLink, title: e.target.value })}
                  placeholder="e.g. Book Grand Finale Passes"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Subtitle / Subtext
                </label>
                <input
                  type="text"
                  value={newLink.subtitle || ''}
                  onChange={(e) => setNewLink({ ...newLink, subtitle: e.target.value })}
                  placeholder="e.g. Couples Grand Finale • Pandit Dindayal Upadhyay Indoor Stadium, Athwalines, Surat"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  URL / Target Destination *
                </label>
                <input
                  type="text"
                  required
                  value={newLink.url || ''}
                  onChange={(e) => setNewLink({ ...newLink, url: e.target.value })}
                  placeholder="e.g. /event/couple-seminar-25-october-2026 or https://..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Group Header
                  </label>
                  <input
                    type="text"
                    value={newLink.group || ''}
                    onChange={(e) => setNewLink({ ...newLink, group: e.target.value })}
                    placeholder="e.g. Seminars"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Badge Tag
                  </label>
                  <input
                    type="text"
                    value={newLink.badge || ''}
                    onChange={(e) => setNewLink({ ...newLink, badge: e.target.value })}
                    placeholder="e.g. Grand Finale"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Icon Symbol
                  </label>
                  <select
                    value={newLink.icon || 'Ticket'}
                    onChange={(e) => setNewLink({ ...newLink, icon: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
                  >
                    {AVAILABLE_ICONS.map((iconName) => (
                      <option key={iconName} value={iconName}>
                        {iconName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2 pt-6">
                  <input
                    type="checkbox"
                    id="newLinkHighlight"
                    checked={Boolean(newLink.isHighlighted)}
                    onChange={(e) => setNewLink({ ...newLink, isHighlighted: e.target.checked })}
                    className="w-4 h-4 text-rose-600 rounded"
                  />
                  <label htmlFor="newLinkHighlight" className="text-xs font-bold text-slate-700 cursor-pointer">
                    Featured Glow
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Thumbnail Image URL (Optional)
                </label>
                <input
                  type="text"
                  value={newLink.thumbnailUrl || ''}
                  onChange={(e) => setNewLink({ ...newLink, thumbnailUrl: e.target.value })}
                  placeholder="e.g. /logo.png or image URL (leave empty to use icon)"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer shadow-md shadow-rose-600/20"
                >
                  Add Link
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
