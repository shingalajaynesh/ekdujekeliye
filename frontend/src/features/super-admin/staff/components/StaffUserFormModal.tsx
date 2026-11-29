'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  FeatureCatalogItem,
  LoginMethodCatalogItem,
  StaffUserItem,
  AllowedLoginMethods,
  staffUsersApi
} from '../../../../services/admin/staffUsersApi';
import { Program } from '../../../../types/event';
import {
  XIcon,
  SearchIcon,
  ClockIcon,
  KeyIcon,
  ShieldCheckIcon,
  CalendarIcon
} from '../../../../components/Icons';
import { getFeatureIcon, isoToIstDateTimeInput, istDateTimeInputToIso } from './featureIcons';
import toast from 'react-hot-toast';

interface StaffUserFormModalProps {
  isOpen: boolean;
  editingUser: StaffUserItem | null;
  programs: Program[];
  featureCatalog: FeatureCatalogItem[];
  loginMethods: LoginMethodCatalogItem[];
  globalFeatureFlags: Record<string, boolean>;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}

const DEFAULT_LOGIN_FLAGS: AllowedLoginMethods = {
  whatsappOtp: true,
  emailOtp: true,
  googleOAuth: true,
  emailPassword: true,
  quickPin: true,
  passkey: true
};

export const StaffUserFormModal: React.FC<StaffUserFormModalProps> = ({
  isOpen,
  editingUser,
  programs,
  featureCatalog,
  loginMethods,
  globalFeatureFlags,
  onClose,
  onSaved
}) => {
  const isEditing = Boolean(editingUser);
  const isMasterSuper = Boolean(editingUser?.role === 'SUPER_ADMIN');

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'STAFF' | 'EVENT_ADMIN'>('STAFF');
  const [notes, setNotes] = useState('');

  // Event Scope
  const [eventAccessMode, setEventAccessMode] = useState<'ALL' | 'SELECTED'>('SELECTED');
  const [assignedEvents, setAssignedEvents] = useState<string[]>([]);
  const [eventSearch, setEventSearch] = useState('');

  // Login Methods
  const [allowedLoginMethods, setAllowedLoginMethods] = useState<AllowedLoginMethods>(DEFAULT_LOGIN_FLAGS);
  const [resetQuickPin, setResetQuickPin] = useState(false);
  const [clearPasskeys, setClearPasskeys] = useState(false);
  const [revokeSessions, setRevokeSessions] = useState(false);

  // Temporary Access Timing
  const [accessMode, setAccessMode] = useState<'PERMANENT' | 'TEMPORARY'>('PERMANENT');
  const [accessStartsAtInput, setAccessStartsAtInput] = useState('');
  const [accessExpiresAtInput, setAccessExpiresAtInput] = useState('');
  const [accessExpiryNote, setAccessExpiryNote] = useState('');

  // Dynamic Feature Toggles
  const [features, setFeatures] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);

  // Escape key close
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;

    if (editingUser) {
      setName(editingUser.name || '');
      setPhone(editingUser.phone || '');
      setEmail(editingUser.email || '');
      setRole(editingUser.role === 'EVENT_ADMIN' ? 'EVENT_ADMIN' : 'STAFF');
      setNotes(editingUser.notes || '');

      const mode = editingUser.eventAccessMode ||
        (editingUser.assignedEvents?.includes('all') ? 'ALL' : (editingUser.assignedEvents?.length ? 'SELECTED' : 'ALL'));
      setEventAccessMode(mode);
      setAssignedEvents((editingUser.assignedEvents || []).filter((id) => id !== 'all'));

      setAllowedLoginMethods({
        ...DEFAULT_LOGIN_FLAGS,
        ...(editingUser.allowedLoginMethods || {})
      });
      setResetQuickPin(false);
      setClearPasskeys(false);
      setRevokeSessions(false);

      setAccessMode(editingUser.accessMode === 'TEMPORARY' ? 'TEMPORARY' : 'PERMANENT');
      setAccessStartsAtInput(isoToIstDateTimeInput(editingUser.accessStartsAt));
      setAccessExpiresAtInput(isoToIstDateTimeInput(editingUser.accessExpiresAt));
      setAccessExpiryNote(editingUser.accessExpiryNote || '');

      const merged: Record<string, boolean> = {};
      for (const item of featureCatalog) {
        if (typeof editingUser.features?.[item.key] === 'boolean') {
          merged[item.key] = editingUser.features[item.key];
        } else if (typeof editingUser.effectiveFeatures?.[item.key] === 'boolean') {
          merged[item.key] = editingUser.effectiveFeatures[item.key];
        } else {
          merged[item.key] = Boolean(item.defaultByRole?.[editingUser.role]);
        }
      }
      setFeatures(merged);
    } else {
      setName('');
      setPhone('');
      setEmail('');
      setRole('STAFF');
      setNotes('');
      setEventAccessMode('SELECTED');
      setAssignedEvents([]);
      setEventSearch('');
      setAllowedLoginMethods(DEFAULT_LOGIN_FLAGS);
      setResetQuickPin(false);
      setClearPasskeys(false);
      setRevokeSessions(false);
      setAccessMode('PERMANENT');
      setAccessStartsAtInput('');
      setAccessExpiresAtInput('');
      setAccessExpiryNote('');

      const defaults: Record<string, boolean> = {};
      for (const item of featureCatalog) {
        defaults[item.key] = Boolean(item.defaultByRole?.STAFF);
      }
      setFeatures(defaults);
    }
  }, [isOpen, editingUser, featureCatalog]);

  const applyRoleDefaults = (targetRole: 'STAFF' | 'EVENT_ADMIN') => {
    const next: Record<string, boolean> = {};
    for (const item of featureCatalog) {
      next[item.key] = Boolean(item.defaultByRole?.[targetRole]);
    }
    setFeatures(next);
  };

  const applyTimingPresetMinutes = (minutes: number) => {
    const now = new Date();
    const end = new Date(now.getTime() + minutes * 60 * 1000);
    setAccessMode('TEMPORARY');
    setAccessStartsAtInput(isoToIstDateTimeInput(now.toISOString()));
    setAccessExpiresAtInput(isoToIstDateTimeInput(end.toISOString()));
  };

  const applyEndOfTodayIst = () => {
    const now = new Date();
    const istDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now);
    setAccessMode('TEMPORARY');
    setAccessStartsAtInput(isoToIstDateTimeInput(now.toISOString()));
    setAccessExpiresAtInput(`${istDate}T23:59`);
  };

  const groupedFeatures = useMemo(() => {
    const groups = new Map<string, FeatureCatalogItem[]>();
    for (const item of featureCatalog) {
      const cat = item.category || 'Other';
      if (!groups.has(cat)) groups.set(cat, []);
      groups.get(cat)!.push(item);
    }
    return Array.from(groups.entries());
  }, [featureCatalog]);

  const filteredPrograms = useMemo(() => {
    const q = eventSearch.trim().toLowerCase();
    if (!q) return programs;
    return programs.filter((p) =>
      p.name.toLowerCase().includes(q) ||
      (p.shortName && p.shortName.toLowerCase().includes(q)) ||
      (p.city && p.city.toLowerCase().includes(q)) ||
      (p.date && p.date.toLowerCase().includes(q))
    );
  }, [programs, eventSearch]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || phone.replace(/\D/g, '').length !== 10) {
      toast.error('Full name and a valid 10-digit mobile number are required.');
      return;
    }

    let startsIso: string | null = null;
    let expiresIso: string | null = null;
    if (accessMode === 'TEMPORARY' && !isMasterSuper) {
      startsIso = istDateTimeInputToIso(accessStartsAtInput) || new Date().toISOString();
      expiresIso = istDateTimeInputToIso(accessExpiresAtInput);
      if (!expiresIso) {
        toast.error('Please pick an expiry date & time for temporary access.');
        return;
      }
      if (new Date(expiresIso).getTime() <= new Date(startsIso).getTime()) {
        toast.error('Expiry time must be later than start time.');
        return;
      }
    }

    setSaving(true);
    const toastId = toast.loading(isEditing ? 'Saving team member updates...' : 'Creating team member account...');
    try {
      const res = isEditing && editingUser
        ? await staffUsersApi.updateStaffUser(
            editingUser.id,
            isMasterSuper
              ? {
                  name: name.trim(),
                  email: email.trim().toLowerCase(),
                  notes: notes.trim()
                }
              : {
                  name: name.trim(),
                  phone: phone.replace(/\D/g, '').slice(-10),
                  email: email.trim().toLowerCase(),
                  role,
                  eventAccessMode,
                  assignedEvents: eventAccessMode === 'ALL' ? ['all'] : assignedEvents,
                  features,
                  allowedLoginMethods,
                  notes: notes.trim(),
                  accessMode,
                  accessStartsAt: accessMode === 'TEMPORARY' ? startsIso : null,
                  accessExpiresAt: accessMode === 'TEMPORARY' ? expiresIso : null,
                  accessExpiryNote: accessMode === 'TEMPORARY' ? accessExpiryNote.trim() : '',
                  resetQuickPin,
                  clearPasskeys,
                  revokeSessions
                }
          )
        : await staffUsersApi.createStaffUser({
            name: name.trim(),
            phone: phone.replace(/\D/g, '').slice(-10),
            email: email.trim().toLowerCase(),
            role,
            eventAccessMode,
            assignedEvents: eventAccessMode === 'ALL' ? ['all'] : assignedEvents,
            features,
            allowedLoginMethods,
            notes: notes.trim(),
            accessMode,
            accessStartsAt: accessMode === 'TEMPORARY' ? startsIso : null,
            accessExpiresAt: accessMode === 'TEMPORARY' ? expiresIso : null,
            accessExpiryNote: accessMode === 'TEMPORARY' ? accessExpiryNote.trim() : ''
          });

      toast.success(res.message || 'Saved successfully!', { id: toastId });
      await onSaved();
      onClose();
    } catch (err: any) {
      toast.error(err.message || 'Failed to save team member.', { id: toastId });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl sm:rounded-3xl max-w-3xl w-full shadow-2xl border border-slate-200 max-h-[92dvh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-7 py-4 border-b border-slate-100 bg-slate-50/70">
          <div>
            <h3 className="text-lg font-black text-slate-900">
              {isEditing ? `Edit User: ${editingUser?.name}` : 'Add Team Member'}
            </h3>
            <p className="text-xs text-slate-500">
              Configure profile, allowed login channels, event scope, temporary access timing, and dynamic feature switchboard.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-10 h-10 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 sm:p-7 space-y-6">
          {/* 1. Identity & Role */}
          <section className="space-y-4">
            <h4 className="text-xs font-black uppercase tracking-wider text-purple-800 flex items-center gap-2">
              <ShieldCheckIcon className="w-4 h-4" />
              <span>1. User Identity &amp; Role</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Amit Patel"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-900 focus:bg-white focus:border-purple-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Role *</label>
                <select
                  value={role}
                  disabled={isMasterSuper}
                  onChange={(e) => {
                    const nextRole = e.target.value as 'STAFF' | 'EVENT_ADMIN';
                    setRole(nextRole);
                    if (!isEditing) applyRoleDefaults(nextRole);
                  }}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm font-bold text-slate-900 focus:bg-white focus:outline-none disabled:opacity-60"
                >
                  <option value="STAFF">Karna (Gate / Scanner / Staff)</option>
                  <option value="EVENT_ADMIN">Vidura (Event Administrator)</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Mobile Number (10 digits) *</label>
                <input
                  type="tel"
                  required
                  disabled={isMasterSuper}
                  placeholder="9876543210"
                  maxLength={10}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm font-mono text-slate-900 focus:bg-white focus:border-purple-600 focus:outline-none disabled:opacity-60"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Email Address (Google / Email OTP / Clerk)</label>
                <input
                  type="email"
                  placeholder="e.g. member@gmail.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-900 focus:bg-white focus:border-purple-600 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Admin Notes (Internal)</label>
              <input
                type="text"
                placeholder="e.g. Assigned to Gate B reception or Book dispatch team"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm text-slate-900 focus:bg-white focus:border-purple-600 focus:outline-none"
              />
            </div>
          </section>

          {isMasterSuper ? (
            <section className="p-4 rounded-2xl border border-purple-200 bg-purple-50 text-xs text-purple-900 space-y-1.5">
              <p className="font-black uppercase tracking-wider flex items-center gap-1.5">
                <ShieldCheckIcon className="w-4 h-4 text-purple-700" />
                Krishna Master Account Protection Active
              </p>
              <p className="text-purple-800">
                Only profile details (<strong>Name</strong>, <strong>Email</strong>, and <strong>Notes</strong>) can be edited here.
                Role, primary phone, all login methods, all event scopes, and all dynamic features remain permanently unlocked and protected.
              </p>
            </section>
          ) : (
          <>
          {/* 2. Login Channel Controls */}
          <section className="space-y-3 border-t border-slate-100 pt-5">
            <h4 className="text-xs font-black uppercase tracking-wider text-purple-800 flex items-center gap-2">
              <KeyIcon className="w-4 h-4" />
              <span>2. Allowed Login &amp; Unlock Methods</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {loginMethods.map((m) => (
                <label
                  key={m.key}
                  className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-all ${allowedLoginMethods[m.key]
                      ? 'bg-purple-50/70 border-purple-200 text-slate-900'
                      : 'bg-slate-50 border-slate-200 text-slate-500 opacity-75'
                    }`}
                >
                  <input
                    type="checkbox"
                    checked={Boolean(allowedLoginMethods[m.key])}
                    onChange={(e) =>
                      setAllowedLoginMethods((prev) => ({ ...prev, [m.key]: e.target.checked }))
                    }
                    className="mt-0.5 w-4 h-4 text-purple-600 rounded"
                  />
                  <div className="min-w-0">
                    <span className="text-xs font-bold block">{m.label}</span>
                    <span className="text-[11px] text-slate-500 leading-tight block">{m.description}</span>
                  </div>
                </label>
              ))}
            </div>

            {isEditing && (
              <div className="flex flex-wrap gap-3 pt-1">
                <label className="flex items-center gap-2 text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 px-3 py-2 rounded-xl cursor-pointer">
                  <input
                    type="checkbox"
                    checked={resetQuickPin}
                    onChange={(e) => setResetQuickPin(e.target.checked)}
                    className="w-4 h-4 text-amber-600 rounded"
                  />
                  <span>Reset Quick PIN</span>
                </label>
                <label className="flex items-center gap-2 text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 px-3 py-2 rounded-xl cursor-pointer">
                  <input
                    type="checkbox"
                    checked={clearPasskeys}
                    onChange={(e) => setClearPasskeys(e.target.checked)}
                    className="w-4 h-4 text-amber-600 rounded"
                  />
                  <span>Clear Biometric Passkeys</span>
                </label>
                <label className="flex items-center gap-2 text-xs font-bold text-rose-800 bg-rose-50 border border-rose-200 px-3 py-2 rounded-xl cursor-pointer">
                  <input
                    type="checkbox"
                    checked={revokeSessions}
                    onChange={(e) => setRevokeSessions(e.target.checked)}
                    className="w-4 h-4 text-rose-600 rounded"
                  />
                  <span>Force Logout All Active Devices</span>
                </label>
              </div>
            )}
          </section>

          {/* 3. Event Selection & Scope */}
          <section className="space-y-3 border-t border-slate-100 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-black uppercase tracking-wider text-purple-800 flex items-center gap-2">
                <CalendarIcon className="w-4 h-4" />
                <span>3. Event Assignment &amp; Selection</span>
              </h4>
              <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setEventAccessMode('ALL')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${eventAccessMode === 'ALL'
                      ? 'bg-purple-700 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  All Events
                </button>
                <button
                  type="button"
                  onClick={() => setEventAccessMode('SELECTED')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${eventAccessMode === 'SELECTED'
                      ? 'bg-purple-700 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  Specific Events ({assignedEvents.length})
                </button>
              </div>
            </div>

            {eventAccessMode === 'ALL' ? (
              <div className="p-3 bg-purple-50 border border-purple-200 rounded-xl text-xs font-semibold text-purple-900">
                This user can view and operate across <strong>all active and upcoming events</strong> (subject to portal visibility and feature switchboard).
              </div>
            ) : (
              <div className="space-y-2">
                <div className="relative">
                  <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Filter events by name, city, or date..."
                    value={eventSearch}
                    onChange={(e) => setEventSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-xs text-slate-900 focus:bg-white focus:outline-none"
                  />
                </div>
                <div className="max-h-44 overflow-y-auto p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                  {filteredPrograms.length === 0 ? (
                    <p className="text-xs text-slate-500 text-center py-2">No events match filter.</p>
                  ) : (
                    filteredPrograms.map((p) => {
                      const isChecked = assignedEvents.includes(p.id);
                      return (
                        <label key={p.id} className="flex items-center justify-between gap-2 text-xs text-slate-800 cursor-pointer hover:bg-white p-1.5 rounded-lg">
                          <span className="flex items-center gap-2.5 min-w-0">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setAssignedEvents((prev) => Array.from(new Set([...prev, p.id])));
                                } else {
                                  setAssignedEvents((prev) => prev.filter((id) => id !== p.id));
                                }
                              }}
                              className="w-4 h-4 text-purple-600 rounded border-slate-300"
                            />
                            <span className="font-semibold truncate">{p.name}</span>
                          </span>
                          <span className="text-[11px] text-slate-500 font-mono flex-shrink-0">
                            {p.city} &bull; {p.date}
                          </span>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </section>

          {/* 4. Temporary Access Timing */}
          {!isMasterSuper && (
            <section className="space-y-3 border-t border-slate-100 pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-black uppercase tracking-wider text-purple-800 flex items-center gap-2">
                  <ClockIcon className="w-4 h-4" />
                  <span>4. Access Timing Window (IST)</span>
                </h4>
                <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setAccessMode('PERMANENT')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${accessMode === 'PERMANENT'
                        ? 'bg-emerald-700 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                      }`}
                  >
                    Permanent
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAccessMode('TEMPORARY');
                      if (!accessExpiresAtInput) applyTimingPresetMinutes(240);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${accessMode === 'TEMPORARY'
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                      }`}
                  >
                    Temporary / Scheduled
                  </button>
                </div>
              </div>

              {accessMode === 'TEMPORARY' && (
                <div className="p-4 bg-amber-50/60 border border-amber-200 rounded-2xl space-y-3">
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: '1 Hour', mins: 60 },
                      { label: '2 Hours', mins: 120 },
                      { label: '4 Hours', mins: 240 },
                      { label: '8 Hours', mins: 480 },
                      { label: '24 Hours', mins: 1440 },
                      { label: '3 Days', mins: 4320 },
                      { label: '7 Days', mins: 10080 }
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => applyTimingPresetMinutes(preset.mins)}
                        className="px-2.5 py-1 bg-white hover:bg-amber-100 border border-amber-200 rounded-lg text-[11px] font-bold text-amber-900 cursor-pointer"
                      >
                        {preset.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={applyEndOfTodayIst}
                      className="px-2.5 py-1 bg-white hover:bg-amber-100 border border-amber-200 rounded-lg text-[11px] font-bold text-amber-900 cursor-pointer"
                    >
                      Today End (11:59 PM IST)
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-bold text-slate-700 block mb-1">Start Date &amp; Time (IST)</label>
                      <input
                        type="datetime-local"
                        value={accessStartsAtInput}
                        onChange={(e) => setAccessStartsAtInput(e.target.value)}
                        className="w-full p-2.5 bg-white border border-amber-200 rounded-xl text-base sm:text-xs font-mono text-slate-900 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-700 block mb-1">Expire Date &amp; Time (IST) *</label>
                      <input
                        type="datetime-local"
                        required
                        value={accessExpiresAtInput}
                        onChange={(e) => setAccessExpiresAtInput(e.target.value)}
                        className="w-full p-2.5 bg-white border border-amber-200 rounded-xl text-base sm:text-xs font-mono text-slate-900 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">Access Reason / Note</label>
                    <input
                      type="text"
                      placeholder="e.g. Gate duty for Surat event evening"
                      value={accessExpiryNote}
                      onChange={(e) => setAccessExpiryNote(e.target.value)}
                      className="w-full p-2.5 bg-white border border-amber-200 rounded-xl text-base sm:text-xs text-slate-900 focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </section>
          )}

          {/* 5. Plug & Play Feature Switchboard */}
          <section className="space-y-4 border-t border-slate-100 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-black uppercase tracking-wider text-purple-800">
                5. Plug &amp; Play Feature Switchboard ({Object.values(features).filter(Boolean).length}/{featureCatalog.length} ON)
              </h4>
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => applyRoleDefaults(role)}
                  className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold rounded-lg cursor-pointer"
                >
                  Apply Role Template
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const allOn: Record<string, boolean> = {};
                    featureCatalog.forEach((f) => { allOn[f.key] = true; });
                    setFeatures(allOn);
                  }}
                  className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-bold rounded-lg cursor-pointer"
                >
                  All ON
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const allOff: Record<string, boolean> = {};
                    featureCatalog.forEach((f) => { allOff[f.key] = false; });
                    setFeatures(allOff);
                  }}
                  className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-[11px] font-bold rounded-lg cursor-pointer"
                >
                  All OFF
                </button>
              </div>
            </div>

            <div className="space-y-4">
              {groupedFeatures.map(([category, items]) => (
                <div key={category} className="space-y-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 block">
                    {category}
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {items.map((f) => {
                      const IconComp = getFeatureIcon(f.icon);
                      const isGlobalOff = globalFeatureFlags?.[f.key] === false && !isMasterSuper;
                      const isChecked = Boolean(features[f.key]);
                      return (
                        <label
                          key={f.key}
                          className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border text-xs cursor-pointer transition-all ${isGlobalOff
                              ? 'bg-rose-50/40 border-rose-200 text-slate-500'
                              : isChecked
                                ? 'bg-purple-50/70 border-purple-300 text-purple-950 font-bold'
                                : 'bg-slate-50 border-slate-200 text-slate-600'
                            }`}
                          title={f.description}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={(e) =>
                                setFeatures((prev) => ({ ...prev, [f.key]: e.target.checked }))
                              }
                              className="w-4 h-4 text-purple-600 rounded flex-shrink-0"
                            />
                            <IconComp className={`w-3.5 h-3.5 flex-shrink-0 ${isChecked ? 'text-purple-700' : 'text-slate-400'}`} />
                            <span className="truncate">{f.label}</span>
                          </span>
                          {isGlobalOff ? (
                            <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 flex-shrink-0">
                              GLOBAL OFF
                            </span>
                          ) : f.sensitive ? (
                            <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 flex-shrink-0">
                              SENSITIVE
                            </span>
                          ) : null}
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>
            </>
          )}

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 sticky bottom-0 bg-white pb-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[42px] px-6 py-2 bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs rounded-xl shadow-md disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving...' : (isEditing ? 'Save Changes' : 'Create Account')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
