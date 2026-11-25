'use client';

import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Save, Plus, Trash2, UserPlus, Shield } from 'lucide-react';
import { mvApi } from '@/services/mvApi';
import { useAuth } from '@/features/auth/AuthContext';
import type { BankAccount, BillingIssuer, MvRole, MvSettings, MvUser } from '@/types/mv';

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export default function SettingsMastersPage() {
  const { settings, refreshSettings, canManageSettings } = useAuth();
  const [draft, setDraft] = useState<MvSettings>({});
  const [users, setUsers] = useState<MvUser[]>([]);
  const [saving, setSaving] = useState(false);

  // New user form
  const [newUsername, setNewUsername] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<MvRole>('BOOKING_OPS');
  const [newPassword, setNewPassword] = useState('');
  const [newPin, setNewPin] = useState('');
  const [creatingUser, setCreatingUser] = useState(false);

  useEffect(() => {
    if (settings) {
      setDraft(JSON.parse(JSON.stringify(settings)) as MvSettings);
    }
  }, [settings]);

  const loadUsers = useCallback(async () => {
    if (!canManageSettings) return;
    try {
      const res = await mvApi.getUsers();
      setUsers(res.data || []);
    } catch {
      // Ignore if unauthorized
    }
  }, [canManageSettings]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageSettings) return;
    setSaving(true);
    try {
      await mvApi.updateSettings(draft);
      await refreshSettings();
      toast.success('Master settings saved');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save settings');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUsername.trim() || !newPassword) {
      toast.error('Username and password are required.');
      return;
    }
    setCreatingUser(true);
    try {
      await mvApi.createUser({
        username: newUsername.trim().toLowerCase(),
        fullName: newFullName.trim() || newUsername.trim(),
        phone: newPhone.trim(),
        email: newEmail.trim(),
        role: newRole,
        password: newPassword,
        pin: newPin.trim() || undefined
      });
      toast.success('Team account created');
      setNewUsername('');
      setNewFullName('');
      setNewPhone('');
      setNewEmail('');
      setNewPassword('');
      setNewPin('');
      void loadUsers();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to create user');
    } finally {
      setCreatingUser(false);
    }
  };

  const handleToggleUserActive = async (u: MvUser) => {
    try {
      await mvApi.updateUser(u.id, { isActive: !(u.isActive !== false) });
      toast.success(`Updated ${u.username}`);
      void loadUsers();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to update user');
    }
  };

  const banks = draft.bankAccounts || [];
  const issuers = draft.billingIssuers || [];
  const shooters = draft.shooters || [];
  const angadiyaPartners = draft.angadiyaPartners || [];

  const addBank = () => {
    const next: BankAccount = {
      id: makeId('bank'),
      label: '',
      accountHolderName: '',
      bankName: '',
      branchName: '',
      accountNumber: '',
      ifscCode: '',
      upiId: '',
      isDefault: banks.length === 0,
      isActive: true
    };
    setDraft({ ...draft, bankAccounts: [...banks, next] });
  };

  const addIssuer = () => {
    const next: BillingIssuer = {
      id: makeId('issuer'),
      displayName: '',
      legalName: '',
      panNumber: '',
      gstin: '',
      stateName: 'Gujarat',
      stateCode: '24',
      address: '',
      email: '',
      phone: '',
      sacCode: draft.invoiceConfig?.defaultSacCode || '999691',
      defaultBankAccountId: banks[0]?.id || '',
      isGstEligible: false,
      isDefaultGst: false,
      isDefaultNonGst: false,
      isActive: true
    };
    setDraft({ ...draft, billingIssuers: [...issuers, next] });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Office Masters & Team Access</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Configure bank accounts, GST/Non-GST billing issuers, shooters, Angadiya partners, and WhatsApp links.
          </p>
        </div>
        {canManageSettings && (
          <button
            type="button"
            disabled={saving}
            onClick={(e) => void handleSaveSettings(e)}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-[#881337] px-5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#9f1239] disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving Masters...' : 'Save All Masters'}
          </button>
        )}
      </div>

      {!canManageSettings && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          Read-only view: Only the Owner role can edit bank accounts, billing issuers, or team permissions.
        </div>
      )}

      <form onSubmit={handleSaveSettings} className="space-y-6">
        {/* General Contact Settings */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <h2 className="text-sm font-bold text-slate-900">General, Inquiry Desk & Photo Folder</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Portal Title</label>
              <input
                type="text"
                disabled={!canManageSettings}
                value={draft.portalTitle || ''}
                onChange={(e) => setDraft({ ...draft, portalTitle: e.target.value })}
                className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Speaker Name</label>
              <input
                type="text"
                disabled={!canManageSettings}
                value={draft.speakerName || ''}
                onChange={(e) => setDraft({ ...draft, speakerName: e.target.value })}
                className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Brand / Entity Name</label>
              <input
                type="text"
                disabled={!canManageSettings}
                value={draft.brandName || ''}
                onChange={(e) => setDraft({ ...draft, brandName: e.target.value })}
                className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Office Inquiry WhatsApp Phone</label>
              <input
                type="text"
                disabled={!canManageSettings}
                value={draft.officeInquiryPhone || ''}
                onChange={(e) => setDraft({ ...draft, officeInquiryPhone: e.target.value })}
                placeholder="10-digit office desk number"
                className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Technical Coordinator Name & Phone</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  disabled={!canManageSettings}
                  value={draft.technicalCoordinatorName || ''}
                  onChange={(e) => setDraft({ ...draft, technicalCoordinatorName: e.target.value })}
                  placeholder="Name"
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 px-2.5 py-2 text-sm disabled:bg-slate-50"
                />
                <input
                  type="text"
                  disabled={!canManageSettings}
                  value={draft.technicalCoordinatorPhone || ''}
                  onChange={(e) => setDraft({ ...draft, technicalCoordinatorPhone: e.target.value })}
                  placeholder="Phone"
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 px-2.5 py-2 text-sm disabled:bg-slate-50"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Speaker Photos Google Drive URL</label>
              <input
                type="url"
                disabled={!canManageSettings}
                value={draft.photoDriveFolderUrl || ''}
                onChange={(e) => setDraft({ ...draft, photoDriveFolderUrl: e.target.value })}
                className="w-full min-h-[40px] rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
              />
            </div>
          </div>
        </div>

        {/* Bank Accounts */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Bank Accounts (For Receipts, WhatsApp & Invoices)</h2>
              <p className="text-xs text-slate-500">Multiple proprietor/family/firm bank accounts supported.</p>
            </div>
            {canManageSettings && (
              <button
                type="button"
                onClick={addBank}
                className="min-h-[38px] inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Bank
              </button>
            )}
          </div>

          <div className="space-y-3">
            {banks.map((b, idx) => (
              <div key={b.id} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 text-xs">
                <input
                  type="text"
                  disabled={!canManageSettings}
                  value={b.label}
                  onChange={(e) => {
                    const copy = [...banks];
                    copy[idx] = { ...copy[idx], label: e.target.value };
                    setDraft({ ...draft, bankAccounts: copy });
                  }}
                  placeholder="Short Label (e.g. MV SBI)"
                  className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-2.5 py-1.5"
                />
                <input
                  type="text"
                  disabled={!canManageSettings}
                  value={b.accountHolderName}
                  onChange={(e) => {
                    const copy = [...banks];
                    copy[idx] = { ...copy[idx], accountHolderName: e.target.value };
                    setDraft({ ...draft, bankAccounts: copy });
                  }}
                  placeholder="Account Holder Name"
                  className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-2.5 py-1.5"
                />
                <input
                  type="text"
                  disabled={!canManageSettings}
                  value={b.bankName}
                  onChange={(e) => {
                    const copy = [...banks];
                    copy[idx] = { ...copy[idx], bankName: e.target.value };
                    setDraft({ ...draft, bankAccounts: copy });
                  }}
                  placeholder="Bank Name"
                  className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-2.5 py-1.5"
                />
                <input
                  type="text"
                  disabled={!canManageSettings}
                  value={b.branchName}
                  onChange={(e) => {
                    const copy = [...banks];
                    copy[idx] = { ...copy[idx], branchName: e.target.value };
                    setDraft({ ...draft, bankAccounts: copy });
                  }}
                  placeholder="Branch Name"
                  className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-2.5 py-1.5"
                />
                <input
                  type="text"
                  disabled={!canManageSettings}
                  value={b.accountNumber}
                  onChange={(e) => {
                    const copy = [...banks];
                    copy[idx] = { ...copy[idx], accountNumber: e.target.value };
                    setDraft({ ...draft, bankAccounts: copy });
                  }}
                  placeholder="Account Number"
                  className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 font-mono"
                />
                <input
                  type="text"
                  disabled={!canManageSettings}
                  value={b.ifscCode}
                  onChange={(e) => {
                    const copy = [...banks];
                    copy[idx] = { ...copy[idx], ifscCode: e.target.value.toUpperCase() };
                    setDraft({ ...draft, bankAccounts: copy });
                  }}
                  placeholder="IFSC Code"
                  className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 font-mono uppercase"
                />
                <input
                  type="text"
                  disabled={!canManageSettings}
                  value={b.upiId}
                  onChange={(e) => {
                    const copy = [...banks];
                    copy[idx] = { ...copy[idx], upiId: e.target.value };
                    setDraft({ ...draft, bankAccounts: copy });
                  }}
                  placeholder="UPI ID (Optional)"
                  className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-2.5 py-1.5"
                />
                <div className="flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={!canManageSettings}
                      checked={b.isDefault}
                      onChange={(e) => {
                        const copy = banks.map((item, i) => ({
                          ...item,
                          isDefault: i === idx ? e.target.checked : false
                        }));
                        setDraft({ ...draft, bankAccounts: copy });
                      }}
                    />
                    Default
                  </label>
                  {canManageSettings && (
                    <button
                      type="button"
                      onClick={() => setDraft({ ...draft, bankAccounts: banks.filter((_, i) => i !== idx) })}
                      className="text-rose-600 hover:underline inline-flex items-center gap-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Billing Issuers */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Billing Issuers (GST Firms & Non-GST Entities)</h2>
              <p className="text-xs text-slate-500">Supports GST Tax Invoice firms and multiple Non-GST individual issuers.</p>
            </div>
            {canManageSettings && (
              <button
                type="button"
                onClick={addIssuer}
                className="min-h-[38px] inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Issuer
              </button>
            )}
          </div>

          <div className="space-y-3">
            {issuers.map((iss, idx) => (
              <div key={iss.id} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 text-xs">
                <input
                  type="text"
                  disabled={!canManageSettings}
                  value={iss.displayName}
                  onChange={(e) => {
                    const copy = [...issuers];
                    copy[idx] = { ...copy[idx], displayName: e.target.value };
                    setDraft({ ...draft, billingIssuers: copy });
                  }}
                  placeholder="Display Name"
                  className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-2.5 py-1.5"
                />
                <input
                  type="text"
                  disabled={!canManageSettings}
                  value={iss.legalName}
                  onChange={(e) => {
                    const copy = [...issuers];
                    copy[idx] = { ...copy[idx], legalName: e.target.value };
                    setDraft({ ...draft, billingIssuers: copy });
                  }}
                  placeholder="Legal Name"
                  className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-2.5 py-1.5"
                />
                <input
                  type="text"
                  disabled={!canManageSettings}
                  value={iss.panNumber}
                  onChange={(e) => {
                    const copy = [...issuers];
                    copy[idx] = { ...copy[idx], panNumber: e.target.value.toUpperCase() };
                    setDraft({ ...draft, billingIssuers: copy });
                  }}
                  placeholder="PAN Number"
                  className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 font-mono uppercase"
                />
                <input
                  type="text"
                  disabled={!canManageSettings}
                  value={iss.gstin}
                  onChange={(e) => {
                    const copy = [...issuers];
                    copy[idx] = { ...copy[idx], gstin: e.target.value.toUpperCase() };
                    setDraft({ ...draft, billingIssuers: copy });
                  }}
                  placeholder="GSTIN (blank for Non-GST)"
                  className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 font-mono uppercase"
                />
                <select
                  disabled={!canManageSettings}
                  value={iss.defaultBankAccountId}
                  onChange={(e) => {
                    const copy = [...issuers];
                    copy[idx] = { ...copy[idx], defaultBankAccountId: e.target.value };
                    setDraft({ ...draft, billingIssuers: copy });
                  }}
                  className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-2.5 py-1.5"
                >
                  <option value="">Linked Bank Account...</option>
                  {banks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.label || b.bankName}
                    </option>
                  ))}
                </select>
                <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-3">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={!canManageSettings}
                      checked={iss.isGstEligible}
                      onChange={(e) => {
                        const copy = [...issuers];
                        copy[idx] = { ...copy[idx], isGstEligible: e.target.checked };
                        setDraft({ ...draft, billingIssuers: copy });
                      }}
                    />
                    GST Eligible
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={!canManageSettings}
                      checked={iss.isDefaultGst}
                      onChange={(e) => {
                        const copy = issuers.map((it, i) => ({
                          ...it,
                          isDefaultGst: i === idx ? e.target.checked : false
                        }));
                        setDraft({ ...draft, billingIssuers: copy });
                      }}
                    />
                    Default GST Issuer
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={!canManageSettings}
                      checked={iss.isDefaultNonGst}
                      onChange={(e) => {
                        const copy = issuers.map((it, i) => ({
                          ...it,
                          isDefaultNonGst: i === idx ? e.target.checked : false
                        }));
                        setDraft({ ...draft, billingIssuers: copy });
                      }}
                    />
                    Default Non-GST Issuer
                  </label>
                  {canManageSettings && (
                    <button
                      type="button"
                      onClick={() => setDraft({ ...draft, billingIssuers: issuers.filter((_, i) => i !== idx) })}
                      className="text-rose-600 hover:underline inline-flex items-center gap-1 ml-auto"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Shooters, Angadiya, Cash Receivers & Invoice Config */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Videographers / Shooters</h2>
              {canManageSettings && (
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      shooters: [...shooters, { id: makeId('sh'), name: '', phone: '', specialty: 'Photo/Video', isActive: true }]
                    })
                  }
                  className="text-xs font-semibold text-[#881337] hover:underline"
                >
                  + Add
                </button>
              )}
            </div>
            <div className="space-y-2">
              {shooters.map((s, idx) => (
                <div key={s.id} className="grid grid-cols-12 gap-1.5 text-xs items-center">
                  <input
                    type="text"
                    disabled={!canManageSettings}
                    value={s.name}
                    onChange={(e) => {
                      const copy = [...shooters];
                      copy[idx] = { ...copy[idx], name: e.target.value };
                      setDraft({ ...draft, shooters: copy });
                    }}
                    placeholder="Name"
                    className="col-span-5 min-h-[36px] rounded-lg border border-slate-300 px-2"
                  />
                  <input
                    type="text"
                    disabled={!canManageSettings}
                    value={s.specialty}
                    onChange={(e) => {
                      const copy = [...shooters];
                      copy[idx] = { ...copy[idx], specialty: e.target.value };
                      setDraft({ ...draft, shooters: copy });
                    }}
                    placeholder="Role"
                    className="col-span-5 min-h-[36px] rounded-lg border border-slate-300 px-2"
                  />
                  {canManageSettings && (
                    <button
                      type="button"
                      onClick={() => setDraft({ ...draft, shooters: shooters.filter((_, i) => i !== idx) })}
                      className="col-span-2 text-rose-600 text-center"
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Angadiya Firms</h2>
              {canManageSettings && (
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      angadiyaPartners: [
                        ...angadiyaPartners,
                        { id: makeId('ang'), firmName: '', defaultBranch: '', notes: '', isActive: true }
                      ]
                    })
                  }
                  className="text-xs font-semibold text-[#881337] hover:underline"
                >
                  + Add
                </button>
              )}
            </div>
            <div className="space-y-2">
              {angadiyaPartners.map((a, idx) => (
                <div key={a.id} className="grid grid-cols-12 gap-1.5 text-xs items-center">
                  <input
                    type="text"
                    disabled={!canManageSettings}
                    value={a.firmName}
                    onChange={(e) => {
                      const copy = [...angadiyaPartners];
                      copy[idx] = { ...copy[idx], firmName: e.target.value };
                      setDraft({ ...draft, angadiyaPartners: copy });
                    }}
                    placeholder="Firm name"
                    className="col-span-10 min-h-[36px] rounded-lg border border-slate-300 px-2"
                  />
                  {canManageSettings && (
                    <button
                      type="button"
                      onClick={() => setDraft({ ...draft, angadiyaPartners: angadiyaPartners.filter((_, i) => i !== idx) })}
                      className="col-span-2 text-rose-600 text-center"
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Cash / Angadiya Receivers (Comma-Separated)</h2>
            <textarea
              rows={3}
              disabled={!canManageSettings}
              value={(draft.cashReceivers || []).join(', ')}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  cashReceivers: e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean)
                })
              }
              placeholder="Names of people who receive Cash or Angadiya"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs sm:text-sm disabled:bg-slate-50"
            />
          </div>
        </div>
      </form>

      {/* Team Access Management (OWNER ONLY) */}
      {canManageSettings && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-[#881337]" />
            <h2 className="text-sm font-bold text-slate-900">Private Portal Staff Accounts</h2>
          </div>

          <form onSubmit={handleCreateUser} className="grid grid-cols-1 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
            <input
              type="text"
              required
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              placeholder="Username *"
              className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              value={newFullName}
              onChange={(e) => setNewFullName(e.target.value)}
              placeholder="Full Name"
              className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            />
            <input
              type="tel"
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder="Phone"
              className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            />
            <input
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="Email (optional)"
              className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            />
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as MvRole)}
              className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
            >
              <option value="BOOKING_OPS">BOOKING_OPS</option>
              <option value="ACCOUNTS">ACCOUNTS</option>
              <option value="MEDIA_DESIGN">MEDIA_DESIGN</option>
              <option value="OWNER">OWNER</option>
            </select>
            <input
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Password *"
              className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            />
            <input
              type="password"
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              placeholder="PIN (optional)"
              className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            />
            <button
              type="submit"
              disabled={creatingUser}
              className="min-h-[38px] inline-flex items-center justify-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Add User
            </button>
          </form>

          <div className="divide-y divide-slate-100 text-xs">
            {users.map((u) => (
              <div key={u.id} className="py-2.5 flex items-center justify-between gap-3">
                <div>
                  <span className="font-bold text-slate-900">{u.fullName}</span>{' '}
                  <span className="font-mono text-slate-500">(@{u.username})</span>
                  <span className="ml-2 rounded-md bg-rose-50 text-[#881337] px-2 py-0.5 font-semibold">{u.role}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleToggleUserActive(u)}
                  className={`min-h-[34px] rounded-lg border px-3 py-1 font-semibold ${
                    u.isActive !== false
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-slate-200 bg-slate-100 text-slate-500'
                  }`}
                >
                  {u.isActive !== false ? 'Active' : 'Disabled'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
