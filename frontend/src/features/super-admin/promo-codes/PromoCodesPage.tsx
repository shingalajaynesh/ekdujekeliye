'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useAdmin } from '../../admin/context/AdminContext';
import { promoApi } from '../../../services/admin/promoApi';
import { AdminPromoCode, PromoStats, PromoCodeFormData } from '../../../types/promo';
import {
  TagIcon,
  PercentIcon,
  DollarSignIcon,
  CheckCircleIcon,
  SearchIcon,
  RefreshCwIcon,
  PlusIcon,
  CopyIcon,
  Trash2Icon,
  Edit3Icon,
  CalendarIcon,
  AlertCircleIcon,
  ClockIcon,
  TicketIcon
} from '../../../components/Icons';
import { formatToDDMMYYYY } from '../../../utils/dateFormat';
import toast from 'react-hot-toast';

export const PromoCodesPage: React.FC = () => {
  const { programs } = useAdmin();

  // State
  const [promoCodes, setPromoCodes] = useState<AdminPromoCode[]>([]);
  const [stats, setStats] = useState<PromoStats>({
    totalCodes: 0,
    activeCodes: 0,
    totalUsedCount: 0,
    flatCoupons: 0,
    percentageCoupons: 0
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'FLAT' | 'PERCENTAGE'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'PAUSED'>('ALL');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPromo, setEditingPromo] = useState<AdminPromoCode | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Form State
  const initialFormState: PromoCodeFormData = {
    code: '',
    description: '',
    discountType: 'FLAT',
    discountValue: '',
    maxDiscount: '',
    minOrderAmount: '',
    applicableEvents: [],
    applicableZones: [],
    usageLimit: '',
    validFrom: new Date().toISOString().split('T')[0],
    validUntil: '',
    isActive: true
  };
  const [formData, setFormData] = useState<PromoCodeFormData>(initialFormState);

  // Fetch Promo Codes
  const fetchPromos = useCallback(async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    else setRefreshing(true);
    try {
      const res = await promoApi.getPromoCodes();
      if (res.success && res.data) {
        setPromoCodes(res.data.promoCodes || []);
        setStats(res.data.stats || {
          totalCodes: 0,
          activeCodes: 0,
          totalUsedCount: 0,
          flatCoupons: 0,
          percentageCoupons: 0
        });
      }
    } catch (err: any) {
      toast.error(err.message || 'પ્રોમો કોડ લોડ કરવામાં ભૂલ આવી (Failed to load promo codes).');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchPromos();
  }, [fetchPromos]);

  // Copy Code to Clipboard
  const handleCopyCode = (code: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(code);
      setCopiedCode(code);
      toast.success(`"${code}" કોપી થઈ ગયો! (Copied to clipboard)`, { id: `copy-${code}` });
      setTimeout(() => setCopiedCode(null), 2000);
    }
  };

  // Open Create Modal
  const handleOpenCreateModal = () => {
    setEditingPromo(null);
    setFormData(initialFormState);
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEditModal = (promo: AdminPromoCode) => {
    setEditingPromo(promo);
    setFormData({
      code: promo.code,
      description: promo.description || '',
      discountType: promo.discountType,
      discountValue: promo.discountValue,
      maxDiscount: promo.maxDiscount ?? '',
      minOrderAmount: promo.minOrderAmount ?? '',
      applicableEvents: promo.applicableEvents || [],
      applicableZones: promo.applicableZones || [],
      usageLimit: promo.usageLimit ?? '',
      validFrom: promo.validFrom ? new Date(promo.validFrom).toISOString().split('T')[0] : '',
      validUntil: promo.validUntil ? new Date(promo.validUntil).toISOString().split('T')[0] : '',
      isActive: promo.isActive
    });
    setIsModalOpen(true);
  };

  // Close Modal
  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingPromo(null);
    setFormData(initialFormState);
  };

  // Toggle Promo Active Status
  const handleToggleStatus = async (promo: AdminPromoCode) => {
    const targetState = !promo.isActive;
    setTogglingId(promo._id);

    // Optimistic UI update
    setPromoCodes((prev) =>
      prev.map((p) => (p._id === promo._id ? { ...p, isActive: targetState } : p))
    );
    setStats((prev) => ({
      ...prev,
      activeCodes: targetState ? prev.activeCodes + 1 : Math.max(0, prev.activeCodes - 1)
    }));

    try {
      const res = await promoApi.togglePromoCode(promo._id);
      toast.success(
        res.message ||
          `"${promo.code}" હવે ${targetState ? 'સક્રિય (Active)' : 'નિષ્ક્રિય (Paused)'} છે.`
      );
    } catch (err: any) {
      // Revert on error
      setPromoCodes((prev) =>
        prev.map((p) => (p._id === promo._id ? { ...p, isActive: promo.isActive } : p))
      );
      setStats((prev) => ({
        ...prev,
        activeCodes: promo.isActive ? prev.activeCodes + 1 : Math.max(0, prev.activeCodes - 1)
      }));
      toast.error(err.message || 'સ્થિતિ બદલવામાં ભૂલ આવી (Failed to toggle status).');
    } finally {
      setTogglingId(null);
    }
  };

  // Delete Promo Code
  const handleDeletePromo = async (promo: AdminPromoCode) => {
    const confirmMessage = `શું તમે ખરેખર "${promo.code}" પ્રોમો કોડ ડિલીટ કરવા માંગો છો? આ બંને ડેટાબેઝમાંથી કાયમ માટે હટી જશે.`;
    if (!window.confirm(confirmMessage)) return;

    setDeletingId(promo._id);
    try {
      await promoApi.deletePromoCode(promo._id);
      toast.success(`પ્રોમો કોડ "${promo.code}" સફળતાપૂર્વક ડિલીટ થયો.`);
      setPromoCodes((prev) => prev.filter((p) => p._id !== promo._id));
      setStats((prev) => ({
        ...prev,
        totalCodes: Math.max(0, prev.totalCodes - 1),
        activeCodes: promo.isActive ? Math.max(0, prev.activeCodes - 1) : prev.activeCodes
      }));
    } catch (err: any) {
      toast.error(err.message || 'ડિલીટ કરવામાં ભૂલ આવી (Failed to delete promo code).');
    } finally {
      setDeletingId(null);
    }
  };

  // Submit Create / Edit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.code.trim()) {
      toast.error('પ્રોમો કોડ દાખલ કરો (Promo code is required).');
      return;
    }
    const val = Number(formData.discountValue);
    if (isNaN(val) || val <= 0) {
      toast.error('માન્ય ડિસ્કાઉન્ટ રકમ દાખલ કરો (Valid discount value required).');
      return;
    }
    if (formData.discountType === 'PERCENTAGE' && val > 100) {
      toast.error('ટકાવારી 100% થી વધુ ન હોઈ શકે (Percentage cannot exceed 100%).');
      return;
    }

    setSubmitting(true);
    try {
      const payload: PromoCodeFormData = {
        ...formData,
        code: formData.code.trim().toUpperCase(),
        discountValue: Number(formData.discountValue),
        maxDiscount: formData.maxDiscount !== '' && formData.maxDiscount !== null ? Number(formData.maxDiscount) : null,
        minOrderAmount: formData.minOrderAmount !== '' ? Number(formData.minOrderAmount) : 0,
        usageLimit: formData.usageLimit !== '' && formData.usageLimit !== null ? Number(formData.usageLimit) : null,
        validFrom: formData.validFrom || undefined,
        validUntil: formData.validUntil || undefined
      };

      if (editingPromo) {
        const res = await promoApi.updatePromoCode(editingPromo._id, payload);
        toast.success(res.message || `પ્રોમો કોડ "${payload.code}" અપડેટ થયો.`);
      } else {
        const res = await promoApi.createPromoCode(payload);
        toast.success(res.message || `પ્રોમો કોડ "${payload.code}" સફળતાપૂર્વક બન્યો.`);
      }

      handleCloseModal();
      await fetchPromos(true);
    } catch (err: any) {
      toast.error(err.message || 'સેવ કરવામાં ભૂલ આવી (Failed to save promo code).');
    } finally {
      setSubmitting(false);
    }
  };

  // Filtered List
  const filteredPromos = useMemo(() => {
    return promoCodes.filter((promo) => {
      // Type Filter
      if (typeFilter !== 'ALL' && promo.discountType !== typeFilter) return false;

      // Status Filter
      if (statusFilter === 'ACTIVE' && !promo.isActive) return false;
      if (statusFilter === 'PAUSED' && promo.isActive) return false;

      // Search Filter
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        promo.code.toLowerCase().includes(q) ||
        (promo.description && promo.description.toLowerCase().includes(q))
      );
    });
  }, [promoCodes, typeFilter, statusFilter, searchQuery]);

  return (
    <div className="space-y-6 pb-12">
      {/* Top Header Card with Luxury Styling */}
      <div className="bg-gradient-to-r from-amber-950 via-purple-950 to-slate-950 text-white rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden border border-amber-500/20">
        <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-purple-500/10 rounded-full blur-3xl pointer-events-none -ml-20 -mb-20" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-3 py-1 bg-amber-500/20 border border-amber-400/40 rounded-full text-[11px] font-black uppercase tracking-wider text-amber-200">
                Coupons & Discounts
              </span>
              <span className="text-xs text-amber-300 font-medium">| ડાયનેમિક પ્રોમો કોડ મેનેજમેન્ટ</span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 border border-emerald-400/30 text-emerald-300">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Dual-DB Synced
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white flex items-center gap-2.5">
              Promo Codes & Coupon Manager
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              Create, update, pause, and monitor discount coupons dynamically. Every change synchronizes automatically across both primary database and the 25 Oct Guinness World Record mega database.
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <button
              onClick={() => fetchPromos(true)}
              disabled={refreshing}
              className="px-3.5 py-2.5 bg-white/10 hover:bg-white/15 border border-white/20 text-white font-bold text-xs rounded-xl shadow transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 min-h-[44px]"
              title="રીફ્રેશ કરો (Refresh promo list)"
            >
              <RefreshCwIcon className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>{refreshing ? 'Syncing...' : 'Sync'}</span>
            </button>

            <button
              onClick={handleOpenCreateModal}
              className="px-5 py-2.5 bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-black text-xs rounded-xl shadow-lg shadow-amber-500/25 transition-all flex items-center gap-2 cursor-pointer min-h-[44px]"
            >
              <PlusIcon className="w-4 h-4 stroke-[3]" />
              <span>નવો પ્રોમો કોડ બનાવો (Create Code)</span>
            </button>
          </div>
        </div>
      </div>

      {/* Stats Overview Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Codes */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Total Promo Codes
            </span>
            <div className="w-9 h-9 rounded-xl bg-purple-50 border border-purple-100 flex items-center justify-center text-purple-600">
              <TagIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900">{stats.totalCodes}</span>
            <span className="text-[11px] font-semibold text-slate-500">કુલ કોડ્સ</span>
          </div>
          <p className="text-[10px] text-slate-400 mt-1">
            {stats.flatCoupons} Flat / {stats.percentageCoupons} Percentage
          </p>
        </div>

        {/* Active Codes */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider">
              Active Coupons
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
              <CheckCircleIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-emerald-700">{stats.activeCodes}</span>
            <span className="text-[11px] font-semibold text-emerald-600">સક્રિય કોડ્સ</span>
          </div>
          <p className="text-[10px] text-slate-400 mt-1">
            {stats.totalCodes > 0 ? Math.round((stats.activeCodes / stats.totalCodes) * 100) : 0}% active right now
          </p>
        </div>

        {/* Total Redemptions */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-amber-600 uppercase tracking-wider">
              Total Redemptions
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600">
              <TicketIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-amber-700">{stats.totalUsedCount}</span>
            <span className="text-[11px] font-semibold text-amber-600">વપરાયેલ વાઉચર્સ</span>
          </div>
          <p className="text-[10px] text-slate-400 mt-1">Combined successful uses</p>
        </div>

        {/* Sync Status Card */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-indigo-600 uppercase tracking-wider">
              Dual Database Sync
            </span>
            <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
              <RefreshCwIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-sm font-black text-indigo-900">100% Synced</span>
            <span className="text-[11px] font-semibold text-indigo-600">Active</span>
          </div>
          <p className="text-[10px] text-slate-400 mt-1">ekdujekeliye + ekdujekeliye_oct25</p>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Search Bar */}
        <div className="relative flex-1">
          <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search promo code or description... (પ્રોમો કોડ શોધો)"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all"
          />
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Status Filter */}
          <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200 text-xs font-bold">
            <button
              onClick={() => setStatusFilter('ALL')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                statusFilter === 'ALL'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Status
            </button>
            <button
              onClick={() => setStatusFilter('ACTIVE')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                statusFilter === 'ACTIVE'
                  ? 'bg-white text-emerald-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Active
            </button>
            <button
              onClick={() => setStatusFilter('PAUSED')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                statusFilter === 'PAUSED'
                  ? 'bg-white text-amber-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Paused
            </button>
          </div>

          {/* Type Filter */}
          <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200 text-xs font-bold">
            <button
              onClick={() => setTypeFilter('ALL')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                typeFilter === 'ALL'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Types
            </button>
            <button
              onClick={() => setTypeFilter('FLAT')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                typeFilter === 'FLAT'
                  ? 'bg-white text-purple-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Flat (₹)
            </button>
            <button
              onClick={() => setTypeFilter('PERCENTAGE')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                typeFilter === 'PERCENTAGE'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Percent (%)
            </button>
          </div>
        </div>
      </div>

      {/* Promo Codes List / Cards */}
      {loading ? (
        <div className="bg-white rounded-2xl p-12 border border-slate-200 text-center space-y-3">
          <div className="w-8 h-8 border-3 border-amber-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-bold text-slate-500">પ્રોમો કોડ્સ લોડ થઈ રહ્યા છે... (Loading promo codes)</p>
        </div>
      ) : filteredPromos.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 border border-slate-200 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto text-xl">
            <TagIcon className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-800">કોઈ પ્રોમો કોડ મળ્યો નથી (No promo codes found)</h3>
            <p className="text-xs text-slate-500">
              {searchQuery ? 'તમારા સર્ચ ફિલ્ટર અનુસાર કોઈ કોડ નથી.' : 'નવો ડિસ્કાઉન્ટ પ્રોમો કોડ બનાવવા માટે "નવો પ્રોમો કોડ બનાવો" બટન દબાવો.'}
            </p>
          </div>
          {!searchQuery && (
            <button
              onClick={handleOpenCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs rounded-xl shadow-md transition-all cursor-pointer"
            >
              <PlusIcon className="w-4 h-4" />
              <span>પ્રથમ પ્રોમો કોડ બનાવો</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredPromos.map((promo) => {
            const isToggling = togglingId === promo._id;
            const isDeleting = deletingId === promo._id;
            const isCopied = copiedCode === promo.code;

            return (
              <div
                key={promo._id}
                className={`bg-white rounded-2xl border transition-all duration-200 relative overflow-hidden flex flex-col justify-between ${
                  promo.isActive
                    ? 'border-slate-200/90 shadow-sm hover:shadow-md hover:border-amber-300/80'
                    : 'border-slate-200 bg-slate-50/60 opacity-85'
                }`}
              >
                {/* Status Indicator Bar */}
                <div
                  className={`h-1.5 w-full ${
                    promo.isActive
                      ? promo.discountType === 'FLAT'
                        ? 'bg-gradient-to-r from-amber-500 to-yellow-400'
                        : 'bg-gradient-to-r from-purple-600 to-indigo-500'
                      : 'bg-slate-300'
                  }`}
                />

                <div className="p-5 space-y-4 flex-1">
                  {/* Code Header & Status Toggle */}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleCopyCode(promo.code)}
                          className="group inline-flex items-center gap-1.5 font-mono text-base font-black text-slate-900 bg-slate-100 hover:bg-amber-50 hover:text-amber-900 px-3 py-1 rounded-xl border border-slate-200/80 transition-all cursor-pointer"
                          title="Click to copy code"
                        >
                          <span>{promo.code}</span>
                          <CopyIcon className="w-3.5 h-3.5 text-slate-400 group-hover:text-amber-600 transition-colors" />
                        </button>
                        {isCopied && (
                          <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md animate-fade-in">
                            Copied!
                          </span>
                        )}
                      </div>
                      {promo.description && (
                        <p className="text-xs text-slate-500 mt-1 font-medium line-clamp-2">
                          {promo.description}
                        </p>
                      )}
                    </div>

                    {/* Active/Paused Pill */}
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                        promo.isActive
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                          : 'bg-amber-50 text-amber-700 border border-amber-200/80'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          promo.isActive ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                        }`}
                      />
                      {promo.isActive ? 'Active' : 'Paused'}
                    </span>
                  </div>

                  {/* Discount Offer Highlight */}
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Discount Offer
                      </span>
                      <div className="text-lg font-black text-slate-900 flex items-baseline gap-1">
                        {promo.discountType === 'FLAT' ? (
                          <>
                            <span className="text-amber-600">₹{promo.discountValue}</span>
                            <span className="text-xs font-semibold text-slate-600">FLAT OFF</span>
                          </>
                        ) : (
                          <>
                            <span className="text-purple-600">{promo.discountValue}%</span>
                            <span className="text-xs font-semibold text-slate-600">
                              OFF {promo.maxDiscount ? `(Max ₹${promo.maxDiscount})` : ''}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Min Order
                      </span>
                      <p className="text-xs font-black text-slate-700">
                        {promo.minOrderAmount && promo.minOrderAmount > 0
                          ? `₹${promo.minOrderAmount}`
                          : 'No Minimum'}
                      </p>
                    </div>
                  </div>

                  {/* Usage & Rules Metrics */}
                  <div className="space-y-2 text-xs">
                    {/* Redemptions count */}
                    <div className="flex items-center justify-between text-slate-600">
                      <span className="text-[11px] font-semibold text-slate-500">Usage Progress:</span>
                      <span className="font-bold text-slate-900">
                        {promo.usedCount}
                        {promo.usageLimit !== null && promo.usageLimit !== undefined
                          ? ` / ${promo.usageLimit}`
                          : ' (Unlimited)'}
                      </span>
                    </div>

                    {/* Progress Bar if limited */}
                    {promo.usageLimit && (
                      <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                        <div
                          className="bg-amber-500 h-full rounded-full transition-all"
                          style={{
                            width: `${Math.min(100, Math.round((promo.usedCount / promo.usageLimit) * 100))}%`
                          }}
                        />
                      </div>
                    )}

                    {/* Scope: Applicable Events */}
                    <div className="flex items-center justify-between text-slate-600 pt-1">
                      <span className="text-[11px] font-semibold text-slate-500">Event Scope:</span>
                      <span className="font-bold text-slate-800 truncate max-w-[170px]" title={promo.applicableEvents?.join(', ') || 'All Events'}>
                        {promo.applicableEvents && promo.applicableEvents.length > 0
                          ? `${promo.applicableEvents.length} Event(s) only`
                          : 'Universal (All Events)'}
                      </span>
                    </div>

                    {/* Expiry / Validity */}
                    <div className="flex items-center justify-between text-slate-600">
                      <span className="text-[11px] font-semibold text-slate-500">Valid Until:</span>
                      <span className="font-bold text-slate-700">
                        {promo.validUntil
                          ? new Date(promo.validUntil).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric'
                            })
                          : 'No Expiry'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Card Actions Footer */}
                <div className="px-5 py-3.5 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between gap-2">
                  {/* Status Toggle Button */}
                  <button
                    onClick={() => handleToggleStatus(promo)}
                    disabled={isToggling}
                    className={`text-xs font-bold px-3 py-1.5 rounded-xl border transition-all cursor-pointer flex items-center gap-1.5 ${
                      promo.isActive
                        ? 'bg-white hover:bg-amber-50 text-amber-800 border-amber-200'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600'
                    }`}
                  >
                    <span>
                      {isToggling
                        ? 'Updating...'
                        : promo.isActive
                        ? 'Pause Code (નિષ્ક્રિય)'
                        : 'Activate (સક્રિય કરો)'}
                    </span>
                  </button>

                  <div className="flex items-center gap-1">
                    {/* Edit Button */}
                    <button
                      onClick={() => handleOpenEditModal(promo)}
                      className="p-2 text-slate-600 hover:text-purple-600 hover:bg-purple-50 rounded-xl transition-all cursor-pointer"
                      title="એડિટ કરો (Edit Promo Code)"
                    >
                      <Edit3Icon className="w-4 h-4" />
                    </button>

                    {/* Delete Button */}
                    <button
                      onClick={() => handleDeletePromo(promo)}
                      disabled={isDeleting}
                      className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-all cursor-pointer disabled:opacity-50"
                      title="ડિલીટ કરો (Delete Promo Code)"
                    >
                      <Trash2Icon className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Promo Code Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm animate-fade-in overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full p-4 sm:p-8 shadow-2xl border border-slate-200 relative my-auto max-h-[calc(100dvh-2rem)] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-start justify-between pb-4 border-b border-slate-100">
              <div>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-50 border border-amber-200 text-amber-800">
                  {editingPromo ? 'Edit Promo Code' : 'New Promo Code'}
                </span>
                <h2 className="text-xl font-black text-slate-900 mt-1">
                  {editingPromo ? `પ્રોમો કોડ એડિટ કરો (${editingPromo.code})` : 'નવો ડિસ્કાઉન્ટ પ્રોમો કોડ'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Save will immediately write to both <code className="text-amber-700 font-mono">ekdujekeliye</code> & <code className="text-purple-700 font-mono">ekdujekeliye_oct25</code> databases.
                </p>
              </div>

              <button
                onClick={handleCloseModal}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 font-bold transition-all cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4 pt-4">
              {/* Promo Code & Discount Type */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Coupon Code (પ્રોમો કોડ) *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. MEGA500"
                    value={formData.code}
                    onChange={(e) =>
                      setFormData({ ...formData, code: e.target.value.toUpperCase().replace(/\s+/g, '') })
                    }
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 uppercase focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Discount Type (ડિસ્કાઉન્ટ પ્રકાર) *
                  </label>
                  <select
                    value={formData.discountType}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        discountType: e.target.value as 'FLAT' | 'PERCENTAGE'
                      })
                    }
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                  >
                    <option value="FLAT">Flat Amount Off (₹ ફ્લેટ રકમ)</option>
                    <option value="PERCENTAGE">Percentage Off (% ટકાવારી)</option>
                  </select>
                </div>
              </div>

              {/* Discount Value & Max Discount */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {formData.discountType === 'FLAT'
                      ? 'Discount Amount (₹ રકમ) *'
                      : 'Discount Percentage (%) *'}
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={formData.discountType === 'PERCENTAGE' ? 100 : undefined}
                    placeholder={formData.discountType === 'FLAT' ? 'e.g. 500' : 'e.g. 10'}
                    value={formData.discountValue}
                    onChange={(e) =>
                      setFormData({ ...formData, discountValue: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Max Discount Limit (મહત્તમ છૂટ ₹)
                  </label>
                  <input
                    type="number"
                    min={1}
                    disabled={formData.discountType === 'FLAT'}
                    placeholder={formData.discountType === 'FLAT' ? 'Not applicable for Flat' : 'e.g. 1000'}
                    value={formData.discountType === 'FLAT' ? '' : (formData.maxDiscount ?? '')}
                    onChange={(e) =>
                      setFormData({ ...formData, maxDiscount: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 disabled:bg-slate-100 disabled:text-slate-400"
                  />
                </div>
              </div>

              {/* Minimum Order Amount & Usage Limit */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Min Order Amount (ઓછામાં ઓછો ઓર્ડર ₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    placeholder="e.g. 0 or 999"
                    value={formData.minOrderAmount ?? ''}
                    onChange={(e) =>
                      setFormData({ ...formData, minOrderAmount: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Usage Limit (મહત્તમ વપરાશ મર્યાદા)
                  </label>
                  <input
                    type="number"
                    min={1}
                    placeholder="Empty for unlimited uses"
                    value={formData.usageLimit ?? ''}
                    onChange={(e) =>
                      setFormData({ ...formData, usageLimit: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Description / Note (વર્ણન)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Special VIP discount for early bird registrations"
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                />
              </div>

              {/* Event Scope Selection */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Applicable Event Scope (ઇવેન્ટ સ્કોપ)
                </label>
                <select
                  value={
                    formData.applicableEvents && formData.applicableEvents.length > 0
                      ? formData.applicableEvents[0]
                      : ''
                  }
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      applicableEvents: e.target.value ? [e.target.value] : []
                    })
                  }
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                >
                  <option value="">Universal — All Events & Seminars (બધી ઇવેન્ટ્સ)</option>
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.city || 'Seminar'} - {formatToDDMMYYYY(p.date) || 'Upcoming'})
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-slate-400 mt-1">
                  Leave on Universal to apply across all existing and upcoming events.
                </p>
              </div>

              {/* Validity Dates */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Valid From (શરૂ તારીખ)
                  </label>
                  <input
                    type="date"
                    value={formData.validFrom || ''}
                    onChange={(e) =>
                      setFormData({ ...formData, validFrom: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Valid Until (સમાપ્તિ તારીખ)
                  </label>
                  <input
                    type="date"
                    value={formData.validUntil || ''}
                    onChange={(e) =>
                      setFormData({ ...formData, validUntil: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                  />
                </div>
              </div>

              {/* Active Toggle Switch */}
              <div className="flex items-center justify-between p-3.5 bg-slate-50 border border-slate-100 rounded-xl">
                <div>
                  <span className="text-xs font-bold text-slate-900">Set Active Immediately</span>
                  <p className="text-[11px] text-slate-500">
                    Coupon will be live for checkout validation right away.
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.isActive}
                    onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500"></div>
                </label>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-all cursor-pointer"
                >
                  Cancel (રદ કરો)
                </button>

                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-black text-xs rounded-xl shadow-md transition-all cursor-pointer disabled:opacity-50 flex items-center gap-2"
                >
                  {submitting ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                      <span>Synchronizing...</span>
                    </>
                  ) : (
                    <span>{editingPromo ? 'Update Coupon' : 'Save & Sync Coupon'}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
