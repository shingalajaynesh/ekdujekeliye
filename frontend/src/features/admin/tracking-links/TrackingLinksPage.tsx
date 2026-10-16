'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import toast from 'react-hot-toast';
import {
  LinkIcon,
  PlusIcon,
  RefreshCwIcon,
  Share2Icon,
  CopyIcon,
  ExternalLinkIcon,
  UsersIcon,
  DollarSignIcon,
  ShieldCheckIcon,
  Trash2Icon,
  CheckCircle2Icon,
  XCircleIcon,
  SearchIcon,
  XIcon,
  EyeIcon,
  PhoneIcon
} from '../../../components/Icons';
import { trackingLinkApi } from '../../../services/admin/trackingLinkApi';
import { TrackingLink, TrackingLinkStats, TrackingRegistrationItem } from '../../../types/tracking';

export function TrackingLinksPage() {
  const [links, setLinks] = useState<TrackingLink[]>([]);
  const [stats, setStats] = useState<TrackingLinkStats>({
    totalLinks: 0,
    totalRegistrations: 0,
    totalRevenue: 0
  });
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Modals state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newTargetZoneId, setNewTargetZoneId] = useState('zone-heartbeat');
  const [newNotes, setNewNotes] = useState('');

  // View registrations modal
  const [selectedLinkForRegistrations, setSelectedLinkForRegistrations] = useState<TrackingLink | null>(null);
  const [registrations, setRegistrations] = useState<TrackingRegistrationItem[]>([]);
  const [loadingRegistrations, setLoadingRegistrations] = useState(false);
  const [regSearchQuery, setRegSearchQuery] = useState('');

  const fetchLinks = useCallback(async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    try {
      const res = await trackingLinkApi.getLinks('prog-25oct-mega-seminar-2026');
      if (res.success) {
        setLinks(res.links || []);
        setStats(res.stats || { totalLinks: 0, totalRegistrations: 0, totalRevenue: 0 });
      }
    } catch (err: any) {
      if (!isSilent) {
        toast.error(err.message || 'ટ્રેકિંગ લિંક્સ લોડ કરવામાં ભૂલ આવી');
      }
    } finally {
      if (!isSilent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLinks(false);
  }, [fetchLinks]);

  // Create new tracking link
  const handleCreateLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      toast.error('કૃપા કરીને પાર્ટનરનું નામ દાખલ કરો');
      return;
    }
    const cleanCode = newCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!cleanCode || cleanCode.length < 2) {
      toast.error('ટ્રેકિંગ કોડ ઓછામાં ઓછો 2 અક્ષરનો હોવો જોઈએ');
      return;
    }

    setIsCreating(true);
    try {
      const res = await trackingLinkApi.createLink({
        name: newName.trim(),
        code: cleanCode,
        phone: newPhone.trim(),
        targetZoneId: newTargetZoneId,
        programId: 'prog-25oct-mega-seminar-2026',
        notes: newNotes.trim()
      });

      if (res.success) {
        toast.success(`ટ્રેકિંગ લિંક "${cleanCode}" સફળતાપૂર્વક બની ગઈ!`);
        setIsCreateModalOpen(false);
        setNewName('');
        setNewCode('');
        setNewPhone('');
        setNewNotes('');
        fetchLinks(true);
      }
    } catch (err: any) {
      toast.error(err.message || 'લિંક બનાવવામાં નિષ્ફળતા આવી');
    } finally {
      setIsCreating(false);
    }
  };

  // Toggle active/inactive
  const handleToggleStatus = async (link: TrackingLink) => {
    const nextStatus = link.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      const res = await trackingLinkApi.updateLink(link._id, { status: nextStatus });
      if (res.success) {
        toast.success(`લિંક ${nextStatus === 'ACTIVE' ? 'સક્રિય' : 'નિષ્ક્રિય'} કરવામાં આવી`);
        setLinks(prev => prev.map(l => (l._id === link._id ? { ...l, status: nextStatus } : l)));
      }
    } catch (err: any) {
      toast.error(err.message || 'સ્ટેટસ બદલવામાં ભૂલ આવી');
    }
  };

  // Delete tracking link
  const handleDeleteLink = async (link: TrackingLink) => {
    if (!window.confirm(`શું તમે ખરેખર ટ્રેકિંગ લિંક "${link.name} (${link.code})" ડિલીટ કરવા માંગો છો?`)) {
      return;
    }
    try {
      const res = await trackingLinkApi.deleteLink(link._id);
      if (res.success) {
        toast.success(`લિંક "${link.code}" સફળતાપૂર્વક ડિલીટ થઈ`);
        setLinks(prev => prev.filter(l => l._id !== link._id));
      }
    } catch (err: any) {
      toast.error(err.message || 'ડિલીટ કરવામાં ભૂલ આવી');
    }
  };

  // Open Registrations Modal
  const handleViewRegistrations = async (link: TrackingLink) => {
    setSelectedLinkForRegistrations(link);
    setLoadingRegistrations(true);
    try {
      const res = await trackingLinkApi.getLinkRegistrations(link._id);
      if (res.success) {
        setRegistrations(res.registrations || []);
      }
    } catch (err: any) {
      toast.error(err.message || 'રજીસ્ટ્રેશન વિગતો લોડ થઈ શકી નથી');
    } finally {
      setLoadingRegistrations(false);
    }
  };

  // Helper links
  const getRegistrationUrl = (code: string, zoneId = 'zone-heartbeat') => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.ekdujekeliye.in';
    return `${origin}/event/prog-25oct-mega-seminar-2026?ref=${encodeURIComponent(code)}&tier=${encodeURIComponent(zoneId)}`;
  };

  const getPublicTrackUrl = (code: string) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.ekdujekeliye.in';
    return `${origin}/track/${encodeURIComponent(code)}`;
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} કૉપિ થઈ ગઈ!`, { icon: '📋' });
  };

  const shareOnWhatsApp = (link: TrackingLink) => {
    const regUrl = getRegistrationUrl(link.code, link.targetZoneId);
    const text = `નમસ્તે! હું ${link.name}.\n\nએક દુજે કે લિયે ગિનીસ વર્લ્ડ રેકોર્ડ કપલ સેમિનાર (25 Oct, સુરત) માટે મારી ખાસ ${link.targetZoneName || 'હાર્ટબીટ'} પાસ (₹${link.targetPrice || 999}) લિંક:\n${regUrl}\n\nઆ લિંક દ્વારા તમારું ઓનલાઇન રજીસ્ટ્રેશન કન્ફર્મ કરો. (ઓનલાઇન પેમેન્ટ ફક્ત Razorpay દ્વારા માન્ય છે)`;
    const waUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(waUrl, '_blank');
  };

  // Filter links
  const filteredLinks = useMemo(() => {
    if (!searchQuery.trim()) return links;
    const q = searchQuery.toLowerCase().trim();
    return links.filter(
      l =>
        l.name.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q) ||
        (l.phone && l.phone.includes(q))
    );
  }, [links, searchQuery]);

  // Filter registrations inside modal
  const filteredModalRegistrations = useMemo(() => {
    if (!regSearchQuery.trim()) return registrations;
    const q = regSearchQuery.toLowerCase().trim();
    return registrations.filter(
      r =>
        r.coupleName.toLowerCase().includes(q) ||
        r.inquiryId.toLowerCase().includes(q) ||
        (r.phone && r.phone.includes(q))
    );
  }, [registrations, regSearchQuery]);

  return (
    <div className="space-y-6 pb-12">
      {/* Top Banner & Title */}
      <div className="bg-gradient-to-r from-rose-900 via-stone-900 to-amber-950 text-white rounded-3xl p-6 sm:p-8 shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-8 -translate-y-8 w-64 h-64 bg-rose-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/20 border border-rose-400/30 text-rose-300 text-xs font-bold uppercase tracking-wider">
              <LinkIcon className="w-3.5 h-3.5" />
              <span>Strictly Online Payment (Razorpay Only)</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              Campaign Tracking Links &bull; ટ્રેકિંગ લિંક્સ
            </h1>
            <p className="text-stone-300 text-xs sm:text-sm leading-relaxed">
              સુપર એડમિન દ્વારા પાર્ટનર્સ માટે ખાસ ટ્રેકિંગ લિંક્સ બનાવો. આ લિંક પરથી ફક્ત <strong>Razorpay ઓનલાઇન પેમેન્ટ</strong> સ્વીકારાશે (Cash રજીસ્ટ્રેશન સંપૂર્ણપણે બ્લોક રહેશે). પાર્ટનર માટે પબ્લિક સ્કોરબોર્ડ લિંક (<code className="text-amber-300">/track/[code]</code>) પણ ઉપલબ્ધ રહેશે.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => fetchLinks(false)}
              disabled={loading}
              className="p-3 bg-white/10 hover:bg-white/20 active:scale-95 text-white rounded-2xl transition border border-white/10 cursor-pointer"
              title="રીફ્રેશ કરો"
            >
              <RefreshCwIcon className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={() => setIsCreateModalOpen(true)}
              className="px-5 py-3 bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 active:scale-95 text-white font-extrabold text-xs sm:text-sm rounded-2xl transition shadow-lg shadow-rose-600/30 flex items-center gap-2 cursor-pointer"
            >
              <PlusIcon className="w-4 h-4" />
              <span>+ Add Tracking Link (નવી લિંક બનાવો)</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center font-bold shrink-0 border border-rose-100">
            <LinkIcon className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-bold text-stone-500 uppercase tracking-wider block">Total Tracking Links</span>
            <span className="text-2xl font-black text-stone-900">{stats.totalLinks}</span>
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold shrink-0 border border-emerald-100">
            <UsersIcon className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-bold text-stone-500 uppercase tracking-wider block">Confirmed Couples (Online)</span>
            <span className="text-2xl font-black text-emerald-700">{stats.totalRegistrations}</span>
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold shrink-0 border border-amber-100">
            <DollarSignIcon className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-bold text-stone-500 uppercase tracking-wider block">Online Revenue (Razorpay)</span>
            <span className="text-2xl font-black text-amber-700">₹{stats.totalRevenue.toLocaleString('en-IN')}</span>
          </div>
        </div>
      </div>

      {/* Search & Actions Bar */}
      <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-96">
          <SearchIcon className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search by partner name, code, phone..."
            className="w-full pl-10 pr-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs sm:text-sm text-stone-900 focus:outline-none focus:border-rose-500 focus:bg-white transition"
          />
        </div>

        <div className="text-xs font-bold text-stone-500">
          Showing {filteredLinks.length} of {links.length} tracking links
        </div>
      </div>

      {/* Table of Tracking Links */}
      <div className="bg-white border border-stone-200 rounded-3xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-8 h-8 border-3 border-rose-600 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs font-bold text-stone-500">લોડ થઈ રહ્યું છે...</p>
          </div>
        ) : filteredLinks.length === 0 ? (
          <div className="p-12 text-center space-y-4">
            <div className="w-16 h-16 bg-stone-100 rounded-full flex items-center justify-center mx-auto text-stone-400">
              <LinkIcon className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-extrabold text-stone-800">કોઈ ટ્રેકિંગ લિંક મળી નથી</h3>
              <p className="text-xs text-stone-500">
                {searchQuery ? 'સર્ચ ક્વેરી સાથે કોઈ લિંક મેળ ખાતી નથી.' : 'નવી લિંક ઉમેરવા માટે ઉપર "+ Add Tracking Link" બટન દબાવો.'}
              </p>
            </div>
            {!searchQuery && (
              <button
                onClick={() => setIsCreateModalOpen(true)}
                className="px-4 py-2 bg-stone-900 text-white rounded-xl text-xs font-bold hover:bg-stone-800 transition"
              >
                + Add First Tracking Link
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-stone-50/80 border-b border-stone-200 text-stone-600 uppercase text-[10px] tracking-wider font-extrabold">
                  <th className="py-3.5 px-4">Partner &amp; Code</th>
                  <th className="py-3.5 px-4">Seating Tier</th>
                  <th className="py-3.5 px-4">Direct Registration Link</th>
                  <th className="py-3.5 px-4">Public Stats (/track)</th>
                  <th className="py-3.5 px-4 text-center">Confirmed</th>
                  <th className="py-3.5 px-4 text-center">Revenue</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredLinks.map(link => {
                  const regUrl = getRegistrationUrl(link.code, link.targetZoneId);
                  const trackUrl = getPublicTrackUrl(link.code);

                  return (
                    <tr key={link._id} className="hover:bg-rose-50/30 transition-colors">
                      {/* Partner Name & Code */}
                      <td className="py-4 px-4 align-top">
                        <div className="space-y-1">
                          <div className="font-extrabold text-stone-900 text-sm">{link.name}</div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-black text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200 text-[11px]">
                              {link.code}
                            </span>
                            {link.phone && (
                              <span className="text-[11px] text-stone-500 font-medium flex items-center gap-1">
                                <PhoneIcon className="w-3 h-3 text-stone-400" />
                                {link.phone}
                              </span>
                            )}
                          </div>
                          {link.notes && <p className="text-[10px] text-stone-500 italic mt-0.5">{link.notes}</p>}
                        </div>
                      </td>

                      {/* Tier & Payment Mode */}
                      <td className="py-4 px-4 align-top">
                        <div className="space-y-1">
                          <span className="font-bold text-stone-800 block">
                            {link.targetZoneName || 'Heartbeat'} (₹{link.targetPrice || 999})
                          </span>
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                            <ShieldCheckIcon className="w-3 h-3 text-emerald-600" />
                            Razorpay Online Only
                          </span>
                        </div>
                      </td>

                      {/* Direct Registration Link */}
                      <td className="py-4 px-4 align-top">
                        <div className="space-y-1.5 max-w-xs">
                          <div className="p-2 bg-stone-50 rounded-lg border border-stone-200 font-mono text-[10px] text-stone-700 truncate select-all">
                            {regUrl}
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => copyToClipboard(regUrl, 'રજીસ્ટ્રેશન લિંક')}
                              className="px-2.5 py-1 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded font-bold text-[10px] flex items-center gap-1 transition cursor-pointer"
                            >
                              <CopyIcon className="w-3 h-3" />
                              Copy
                            </button>
                            <button
                              type="button"
                              onClick={() => shareOnWhatsApp(link)}
                              className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded font-bold text-[10px] flex items-center gap-1 transition cursor-pointer"
                            >
                              <Share2Icon className="w-3 h-3 text-emerald-600" />
                              WhatsApp
                            </button>
                          </div>
                        </div>
                      </td>

                      {/* Public Stats Page Link */}
                      <td className="py-4 px-4 align-top">
                        <div className="space-y-1.5 max-w-xs">
                          <div className="p-2 bg-amber-50/60 rounded-lg border border-amber-200 font-mono text-[10px] text-amber-900 truncate select-all">
                            {trackUrl}
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => copyToClipboard(trackUrl, 'પબ્લિક સ્કોરબોર્ડ લિંક')}
                              className="px-2.5 py-1 bg-amber-100 hover:bg-amber-200 text-amber-900 rounded font-bold text-[10px] flex items-center gap-1 transition cursor-pointer"
                            >
                              <CopyIcon className="w-3 h-3" />
                              Copy
                            </button>
                            <a
                              href={`/track/${encodeURIComponent(link.code)}`}
                              target="_blank"
                              rel="noreferrer"
                              className="px-2.5 py-1 bg-stone-900 hover:bg-stone-800 text-white rounded font-bold text-[10px] flex items-center gap-1 transition"
                            >
                              <ExternalLinkIcon className="w-3 h-3" />
                              Open
                            </a>
                          </div>
                        </div>
                      </td>

                      {/* Confirmed Couples Count */}
                      <td className="py-4 px-4 align-top text-center">
                        <span className="font-extrabold text-sm text-stone-900 block">
                          {link.registeredCount || 0}
                        </span>
                        <span className="text-[10px] text-stone-500 font-medium">Couples</span>
                      </td>

                      {/* Revenue */}
                      <td className="py-4 px-4 align-top text-center">
                        <span className="font-extrabold text-sm text-emerald-700 block">
                          ₹{(link.totalRevenue || 0).toLocaleString('en-IN')}
                        </span>
                        <span className="text-[10px] text-stone-400 font-medium">{link.clickCount || 0} clicks</span>
                      </td>

                      {/* Status Toggle */}
                      <td className="py-4 px-4 align-top text-center">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(link)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-extrabold text-[10px] uppercase tracking-wider transition cursor-pointer ${
                            link.status === 'ACTIVE'
                              ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                              : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                          }`}
                        >
                          {link.status === 'ACTIVE' ? (
                            <>
                              <CheckCircle2Icon className="w-3 h-3 text-emerald-600" />
                              Active
                            </>
                          ) : (
                            <>
                              <XCircleIcon className="w-3 h-3 text-stone-500" />
                              Inactive
                            </>
                          )}
                        </button>
                      </td>

                      {/* Actions */}
                      <td className="py-4 px-4 align-top text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleViewRegistrations(link)}
                            className="p-2 text-stone-700 hover:text-stone-900 hover:bg-stone-100 rounded-lg transition cursor-pointer"
                            title="રજીસ્ટ્રેશન વિગતો જુઓ"
                          >
                            <EyeIcon className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteLink(link)}
                            className="p-2 text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                            title="ડિલીટ કરો"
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
        )}
      </div>

      {/* CREATE TRACKING LINK MODAL */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-6 shadow-2xl relative">
            <div className="flex items-center justify-between pb-4 border-b border-stone-200">
              <div className="space-y-1">
                <h3 className="text-lg font-black text-stone-900">Create New Tracking Link</h3>
                <p className="text-xs text-stone-500">નવી ઓનલાઇન કેમ્પેઈન ટ્રેકિંગ લિંક બનાવો</p>
              </div>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="p-2 text-stone-400 hover:text-stone-700 rounded-full transition cursor-pointer"
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateLink} className="space-y-4">
              {/* Partner Name */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-stone-800">
                  Partner / Associate Name (પાર્ટનરનું નામ) <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={e => {
                    setNewName(e.target.value);
                    if (!newCode) {
                      const slug = e.target.value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
                      setNewCode(slug.slice(0, 15));
                    }
                  }}
                  placeholder="e.g. Jaydeep Vekariya"
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs sm:text-sm text-stone-900 focus:outline-none focus:border-rose-500 focus:bg-white"
                />
              </div>

              {/* Code */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-stone-800">
                  Referral / Tracking Code (રેફરલ કોડ) <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newCode}
                  onChange={e => setNewCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
                  placeholder="e.g. JAYDEEP"
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs sm:text-sm font-mono uppercase tracking-wider text-stone-900 focus:outline-none focus:border-rose-500 focus:bg-white"
                />
                <span className="text-[10px] text-stone-500">લિંક URL: ...?ref={newCode || 'CODE'}</span>
              </div>

              {/* WhatsApp Phone */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-stone-800">
                  Partner WhatsApp Mobile (પાર્ટનરનો મોબાઈલ નંબર)
                </label>
                <input
                  type="tel"
                  value={newPhone}
                  onChange={e => setNewPhone(e.target.value)}
                  placeholder="e.g. 9724502954"
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs sm:text-sm text-stone-900 focus:outline-none focus:border-rose-500 focus:bg-white"
                />
              </div>

              {/* Target Seating Tier */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-stone-800">Seating Tier (બેઠક શ્રેણી)</label>
                <select
                  value={newTargetZoneId}
                  onChange={e => setNewTargetZoneId(e.target.value)}
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs sm:text-sm text-stone-900 focus:outline-none focus:border-rose-500 focus:bg-white cursor-pointer"
                >
                  <option value="zone-heartbeat">Heartbeat Pass (હાર્ટબીટ પાસ) — ₹999</option>
                  <option value="zone-warm-hug">Warm Hug Pass — ₹1,499</option>
                  <option value="zone-royal-circle">Royal Circle Pass — ₹1,999</option>
                </select>
              </div>

              {/* Strict Notice */}
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl space-y-1 text-emerald-900">
                <div className="font-extrabold text-xs flex items-center gap-1.5">
                  <ShieldCheckIcon className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Strict Online Payment Enforcement</span>
                </div>
                <p className="text-[11px] leading-relaxed text-emerald-800">
                  આ ટ્રેકિંગ લિંક માટે ફક્ત <strong>Razorpay ઓનલાઇન પેમેન્ટ</strong> સ્વીકારાશે. રોકડ (Cash) રજીસ્ટ્રેશન બ્લોક રહેશે.
                </p>
              </div>

              {/* Notes */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-stone-800">Notes (નોંધ - ઓપ્શનલ)</label>
                <input
                  type="text"
                  value={newNotes}
                  onChange={e => setNewNotes(e.target.value)}
                  placeholder="e.g. Surat Youth Chapter"
                  className="w-full px-4 py-2 bg-stone-50 border border-stone-300 rounded-xl text-xs text-stone-900"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2.5 border border-stone-300 rounded-xl text-xs font-bold text-stone-700 hover:bg-stone-50 transition cursor-pointer"
                >
                  રદ કરો
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="px-5 py-2.5 bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-white font-extrabold text-xs rounded-xl transition shadow-md cursor-pointer disabled:opacity-50"
                >
                  {isCreating ? 'બની રહ્યું છે...' : 'લિંક બનાવો (Create Link)'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* VIEW REGISTRATIONS MODAL */}
      {selectedLinkForRegistrations && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-4xl w-full p-6 sm:p-8 space-y-6 shadow-2xl relative max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-stone-200">
              <div className="space-y-1">
                <h3 className="text-lg font-black text-stone-900">
                  Registered Couples: {selectedLinkForRegistrations.name}
                </h3>
                <p className="text-xs text-stone-500 font-mono">
                  Code: {selectedLinkForRegistrations.code} &bull; Total: {registrations.length} registrations
                </p>
              </div>
              <button
                onClick={() => setSelectedLinkForRegistrations(null)}
                className="p-2 text-stone-400 hover:text-stone-700 rounded-full transition cursor-pointer"
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>

            {/* Filter */}
            <div className="relative">
              <SearchIcon className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={regSearchQuery}
                onChange={e => setRegSearchQuery(e.target.value)}
                placeholder="Search registered couples by name, phone, or token..."
                className="w-full pl-10 pr-4 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 focus:outline-none focus:border-rose-500"
              />
            </div>

            {/* Table */}
            <div className="overflow-y-auto flex-1 border border-stone-200 rounded-2xl">
              {loadingRegistrations ? (
                <div className="p-8 text-center text-xs text-stone-500 font-bold">
                  વિગતો લોડ થઈ રહી છે...
                </div>
              ) : filteredModalRegistrations.length === 0 ? (
                <div className="p-8 text-center text-xs text-stone-500">
                  આ ટ્રેકિંગ લિંક પર હજી કોઈ રજીસ્ટ્રેશન નોંધાયું નથી.
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-stone-50 sticky top-0 border-b border-stone-200">
                    <tr className="text-[10px] font-extrabold uppercase tracking-wider text-stone-500">
                      <th className="py-2.5 px-3">Inquiry ID</th>
                      <th className="py-2.5 px-3">Couple Name</th>
                      <th className="py-2.5 px-3">Phone</th>
                      <th className="py-2.5 px-3">Amount</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {filteredModalRegistrations.map(r => (
                      <tr key={r.inquiryId} className="hover:bg-rose-50/20">
                        <td className="py-2.5 px-3 font-mono font-bold text-rose-700">{r.inquiryId}</td>
                        <td className="py-2.5 px-3 font-bold text-stone-900">{r.coupleName}</td>
                        <td className="py-2.5 px-3 text-stone-600">{r.phone}</td>
                        <td className="py-2.5 px-3 font-bold text-emerald-700">₹{r.amount}</td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold text-[10px] uppercase ${
                              r.paymentStatus === 'captured' || r.status === 'approved'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {r.paymentStatus === 'captured' || r.status === 'approved' ? 'Confirmed' : 'Pending'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-stone-500 text-[10px]">
                          {r.registeredAt ? new Date(r.registeredAt).toLocaleDateString('en-IN') : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setSelectedLinkForRegistrations(null)}
                className="px-5 py-2 bg-stone-900 text-white rounded-xl text-xs font-bold hover:bg-stone-800 transition cursor-pointer"
              >
                બંધ કરો
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
