'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  ImageIcon,
  SearchIcon,
  RefreshCwIcon,
  CheckCircleIcon,
  AlertTriangleIcon,
  CheckIcon,
  XIcon,
  EyeIcon,
  DownloadIcon,
  ShieldCheckIcon,
  CalendarIcon,
  UsersIcon,
  ActivityIcon,
  UploadIcon
} from '@/components/Icons';
import {
  mediaVaultApi,
  MediaVaultStats,
  MediaVaultEventBreakdown,
  VaultCouplePhotoItem
} from '@/services/admin/mediaVaultApi';
import { useAdmin } from '@/features/admin/context/AdminContext';
import toast from 'react-hot-toast';

export function CouplePhotosVaultTab() {
  const { password } = useAdmin();

  // Overview Stats
  const [stats, setStats] = useState<MediaVaultStats | null>(null);
  const [events, setEvents] = useState<MediaVaultEventBreakdown[]>([]);
  const [loadingOverview, setLoadingOverview] = useState(true);

  // Photos State
  const [photos, setPhotos] = useState<VaultCouplePhotoItem[]>([]);
  const [totalPhotos, setTotalPhotos] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loadingPhotos, setLoadingPhotos] = useState(true);

  // Filters
  const [selectedEventId, setSelectedEventId] = useState<string>('all');
  const [selectedProvider, setSelectedProvider] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Lightbox Modal
  const [selectedPhoto, setSelectedPhoto] = useState<VaultCouplePhotoItem | null>(null);

  // Migration State
  const [migratingId, setMigratingId] = useState<string | null>(null);
  const [migratingBatch, setMigratingBatch] = useState(false);
  const [batchLimit, setBatchLimit] = useState<number>(20);
  const [batchStatusText, setBatchStatusText] = useState<string | null>(null);

  // 1. Fetch Overview Stats
  const fetchOverview = useCallback(async () => {
    try {
      setLoadingOverview(true);
      const res = await mediaVaultApi.getOverview(password);
      if (res && res.success) {
        setStats(res.stats);
        setEvents(res.events || []);
      }
    } catch (err: any) {
      console.error('Failed to load media vault overview:', err);
    } finally {
      setLoadingOverview(false);
    }
  }, [password]);

  // 2. Fetch Paginated Photos
  const fetchPhotos = useCallback(async (targetPage = 1) => {
    try {
      setLoadingPhotos(true);
      const res = await mediaVaultApi.getPhotos({
        page: targetPage,
        limit: 36,
        eventId: selectedEventId,
        provider: selectedProvider,
        search: searchQuery
      }, password);

      if (res && res.success) {
        setPhotos(res.photos || []);
        setTotalPhotos(res.total || 0);
        setPage(res.page || targetPage);
        setTotalPages(res.totalPages || 1);
      }
    } catch (err: any) {
      console.error('Failed to load couple photos:', err);
      toast.error('Failed to load couple photos');
    } finally {
      setLoadingPhotos(false);
    }
  }, [password, selectedEventId, selectedProvider, searchQuery]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  useEffect(() => {
    fetchPhotos(1);
  }, [fetchPhotos]);

  // Handle Single Photo Migration
  const handleMigrateSingle = async (photo: VaultCouplePhotoItem) => {
    try {
      setMigratingId(photo.inquiryId);
      const res = await mediaVaultApi.migrateOne(photo.inquiryId, password);
      if (res.success) {
        toast.success(`Photo for ${photo.inquiryId} successfully converted to Cloudflare R2!`);
        // Update item in local list
        setPhotos(prev => prev.map(p => p.inquiryId === photo.inquiryId ? {
          ...p,
          provider: 'R2',
          isR2Migrated: true,
          viewUrl: `/api/media/${encodeURIComponent(photo.inquiryId)}/couple-photo?preset=normal`,
          thumbnailUrl: `/api/media/${encodeURIComponent(photo.inquiryId)}/couple-photo?preset=thumb`
        } : p));
        fetchOverview();
      } else {
        toast.error(res.message || 'Migration failed');
      }
    } catch (err: any) {
      console.error('Single migration error:', err);
      toast.error(err?.message || 'Failed to migrate photo');
    } finally {
      setMigratingId(null);
    }
  };

  // Handle Batch Migration
  const handleStartBatchMigration = async () => {
    if (migratingBatch) return;
    try {
      setMigratingBatch(true);
      setBatchStatusText(`Processing batch of ${batchLimit} legacy photos...`);
      const res = await mediaVaultApi.migrateBatch({
        limit: batchLimit,
        eventId: selectedEventId !== 'all' ? selectedEventId : undefined
      }, password);

      if (res.success) {
        toast.success(`Batch complete: ${res.successCount} photos migrated to Cloudflare R2!`);
        setBatchStatusText(`Done: ${res.successCount} migrated, ${res.remainingCount} remaining.`);
        fetchOverview();
        fetchPhotos(page);
      } else {
        toast.error('Batch migration encountered an issue');
      }
    } catch (err: any) {
      console.error('Batch migration error:', err);
      toast.error(err?.message || 'Batch migration failed');
    } finally {
      setMigratingBatch(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Telemetry Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Photos */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-50 border border-purple-200 text-purple-700 flex items-center justify-center shrink-0">
            <UsersIcon className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Couple Photos</p>
            <p className="text-xl font-black text-slate-900">
              {stats?.totalPhotos.toLocaleString() ?? '...'}
            </p>
          </div>
        </div>

        {/* Cloudflare R2 Active */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
            <ShieldCheckIcon className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Cloudflare R2 (WebP)</p>
              <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-100 px-1.5 py-0.2 rounded-full">
                {stats?.overallR2Percent ?? 0}%
              </span>
            </div>
            <p className="text-xl font-black text-emerald-800">
              {stats?.r2Active.toLocaleString() ?? '...'}
            </p>
          </div>
        </div>

        {/* Cloudinary Legacy */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
            <ActivityIcon className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Cloudinary Legacy</p>
            <p className="text-xl font-black text-amber-800">
              {stats?.cloudinaryLegacy.toLocaleString() ?? '...'}
            </p>
          </div>
        </div>

        {/* Google Drive Cold Archive */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center shrink-0">
            <DownloadIcon className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Google Drive Archive</p>
            <p className="text-xl font-black text-blue-800">
              {stats?.driveArchived.toLocaleString() ?? '...'}
            </p>
          </div>
        </div>
      </div>

      {/* Migration Action Box */}
      <div className="bg-gradient-to-br from-purple-900 to-indigo-950 text-white p-5 rounded-3xl shadow-lg border border-purple-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1 max-w-xl">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-purple-800/80 border border-purple-600 text-purple-200 text-[10px] font-bold uppercase tracking-wider">
            <ShieldCheckIcon className="w-3.5 h-3.5 text-emerald-400" />
            <span>Permanent Storage Architecture</span>
          </div>
          <h3 className="text-base font-black text-white">
            Migrate Legacy Cloudinary Photos to Cloudflare R2
          </h3>
          <p className="text-xs text-purple-200/90 leading-relaxed font-medium">
            Converts past event photos into ultra-lightweight WebP variants (thumb, normal, large) in Cloudflare R2 private bucket. Zero egress fees, instant load times, and independent of Cloudinary limits.
          </p>
          {batchStatusText && (
            <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-amber-300 pt-1">
              <ActivityIcon className="w-3.5 h-3.5 text-amber-300 animate-pulse" />
              <span>{batchStatusText}</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center bg-purple-950/80 rounded-xl border border-purple-700 p-1">
            <span className="text-[11px] font-bold text-purple-300 px-2 select-none">Batch:</span>
            {[10, 25, 50].map(size => (
              <button
                key={size}
                type="button"
                onClick={() => setBatchLimit(size)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  batchLimit === size
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'text-purple-300 hover:text-white'
                }`}
              >
                {size}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleStartBatchMigration}
            disabled={migratingBatch || stats?.cloudinaryLegacy === 0}
            className="px-5 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 active:from-emerald-700 text-white font-bold text-xs rounded-xl shadow-md transition-all cursor-pointer flex items-center gap-2 disabled:opacity-50"
          >
            {migratingBatch ? (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <UploadIcon className="w-4 h-4" />
            )}
            <span>{migratingBatch ? 'Migrating...' : 'Start Migration Batch'}</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row items-center justify-between gap-3">
          {/* Search Input */}
          <div className="w-full md:w-80 relative">
            <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by couple name, phone, or ID..."
              className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 placeholder-slate-400 focus:bg-white focus:border-purple-600 focus:ring-1 focus:ring-purple-600 outline-none transition-all"
            />
          </div>

          {/* Controls: Event & Provider Filters */}
          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            {/* Event Dropdown */}
            <select
              value={selectedEventId}
              onChange={(e) => setSelectedEventId(e.target.value)}
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none cursor-pointer focus:border-purple-600"
            >
              <option value="all">All Events & Seminars</option>
              {events.map((ev) => (
                <option key={ev.eventId} value={ev.eventId}>
                  {ev.eventName} ({ev.photosCount} photos)
                </option>
              ))}
            </select>

            {/* Provider Filter Tabs */}
            <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
              {[
                { id: 'all', label: 'All' },
                { id: 'r2', label: 'R2 Active' },
                { id: 'cloudinary', label: 'Cloudinary' },
                { id: 'drive', label: 'Drive' }
              ].map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedProvider(p.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    selectedProvider === p.id
                      ? 'bg-white text-purple-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => { fetchOverview(); fetchPhotos(page); }}
              className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl transition-colors cursor-pointer"
              title="Refresh photo list"
            >
              <RefreshCwIcon className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Results Counter */}
        <div className="flex items-center justify-between text-xs text-slate-500 font-medium px-1">
          <span>Found <b>{totalPhotos.toLocaleString()}</b> couple photos</span>
          <span>Page {page} of {totalPages}</span>
        </div>
      </div>

      {/* Photos Grid */}
      {loadingPhotos ? (
        <div className="p-16 text-center bg-white rounded-3xl border border-slate-200 shadow-xs">
          <div className="w-10 h-10 border-3 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs font-bold text-slate-600">Loading couple photos from vault...</p>
        </div>
      ) : photos.length === 0 ? (
        <div className="p-16 text-center bg-white rounded-3xl border border-slate-200 shadow-xs space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-purple-50 border border-purple-200 text-purple-700 flex items-center justify-center mx-auto mb-2">
            <ImageIcon className="w-6 h-6" />
          </div>
          <p className="text-sm font-bold text-slate-800">No couple photos found</p>
          <p className="text-xs text-slate-400">Try adjusting your event or provider filters.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4">
          {photos.map((photo) => (
            <div
              key={photo.inquiryId}
              className="group bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs hover:shadow-md transition-all flex flex-col"
            >
              {/* Thumbnail Container */}
              <div
                onClick={() => setSelectedPhoto(photo)}
                className="relative aspect-square bg-slate-900 overflow-hidden cursor-pointer flex items-center justify-center"
              >
                <img
                  src={photo.thumbnailUrl}
                  alt={photo.coupleName}
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = '/sample_couple.png';
                  }}
                />

                {/* Lightbox Overlay Icon */}
                <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <div className="p-2 bg-white/90 rounded-full text-slate-900 shadow-md">
                    <EyeIcon className="w-4 h-4" />
                  </div>
                </div>

                {/* Storage Provider Badge */}
                <div className="absolute top-2 right-2">
                  <span
                    className={`inline-flex items-center gap-1 text-[9px] font-extrabold px-1.5 py-0.5 rounded-md shadow-xs ${
                      photo.provider === 'R2'
                        ? 'bg-emerald-600 text-white'
                        : photo.provider === 'CLOUDINARY'
                        ? 'bg-amber-500 text-white'
                        : 'bg-blue-600 text-white'
                    }`}
                  >
                    {photo.provider === 'R2' ? 'R2' : photo.provider === 'CLOUDINARY' ? 'Cloudinary' : 'Drive'}
                  </span>
                </div>
              </div>

              {/* Photo Details */}
              <div className="p-2.5 flex-1 flex flex-col justify-between space-y-1.5">
                <div>
                  <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                    <span className="font-bold text-purple-700 truncate">{photo.inquiryId}</span>
                    {photo.hasDriveBackup && (
                      <span className="inline-flex items-center gap-0.5 text-blue-600 font-semibold" title="Archived in Google Drive">
                        <span>Drive</span>
                        <CheckIcon className="w-2.5 h-2.5 text-blue-600" />
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-bold text-slate-900 truncate mt-0.5" title={photo.coupleName}>
                    {photo.coupleName}
                  </p>
                  <p className="text-[10px] text-slate-500 font-medium truncate">
                    {photo.eventName}
                  </p>
                </div>

                {/* Action button: Migrate to R2 if legacy */}
                {!photo.isR2Migrated ? (
                  <button
                    type="button"
                    onClick={() => handleMigrateSingle(photo)}
                    disabled={migratingId === photo.inquiryId}
                    className="w-full py-1 px-2 bg-purple-50 hover:bg-purple-100 text-purple-700 text-[10px] font-bold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1"
                  >
                    {migratingId === photo.inquiryId ? (
                      <div className="w-3 h-3 border-2 border-purple-600 border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <UploadIcon className="w-3 h-3" />
                    )}
                    <span>Migrate to R2</span>
                  </button>
                ) : (
                  <span className="text-[10px] font-bold text-emerald-700 flex items-center justify-center gap-1 py-1">
                    <CheckIcon className="w-3 h-3 text-emerald-600" />
                    <span>R2 Active (WebP)</span>
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-2">
          <button
            type="button"
            onClick={() => fetchPhotos(Math.max(1, page - 1))}
            disabled={page <= 1 || loadingPhotos}
            className="px-3 py-1.5 bg-white border border-slate-200 text-slate-700 font-bold text-xs rounded-xl hover:bg-slate-50 transition-colors disabled:opacity-40 cursor-pointer"
          >
            Previous
          </button>
          <span className="text-xs font-bold text-slate-600 px-3">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            onClick={() => fetchPhotos(Math.min(totalPages, page + 1))}
            disabled={page >= totalPages || loadingPhotos}
            className="px-3 py-1.5 bg-white border border-slate-200 text-slate-700 font-bold text-xs rounded-xl hover:bg-slate-50 transition-colors disabled:opacity-40 cursor-pointer"
          >
            Next
          </button>
        </div>
      )}

      {/* Lightbox Preview Modal */}
      {selectedPhoto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-xl max-h-[92vh] overflow-hidden flex flex-col">
            {/* Modal Header */}
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div>
                <h3 className="text-sm font-black text-slate-900">
                  {selectedPhoto.coupleName}
                </h3>
                <p className="text-[11px] text-slate-500 font-mono">
                  {selectedPhoto.inquiryId} | {selectedPhoto.eventName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPhoto(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Image Body */}
            <div className="p-6 bg-slate-900 flex items-center justify-center overflow-auto max-h-[60vh]">
              <img
                src={selectedPhoto.viewUrl}
                alt={selectedPhoto.coupleName}
                className="max-w-full max-h-[55vh] object-contain rounded-xl shadow-lg"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = '/sample_couple.png';
                }}
              />
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-white border-t border-slate-100 flex items-center justify-between text-xs">
              <div className="space-y-0.5">
                <p className="font-bold text-slate-700">
                  Storage Provider: <span className="font-mono text-purple-700">{selectedPhoto.provider}</span>
                </p>
                {selectedPhoto.hasDriveBackup && (
                  <p className="text-[11px] text-slate-500">
                    Google Drive Backup: <span className="font-mono text-blue-600">{selectedPhoto.driveFileId}</span>
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={selectedPhoto.viewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-colors flex items-center gap-1.5"
                >
                  <EyeIcon className="w-3.5 h-3.5" />
                  <span>Open Full Size</span>
                </a>
                {!selectedPhoto.isR2Migrated && (
                  <button
                    type="button"
                    onClick={() => handleMigrateSingle(selectedPhoto)}
                    disabled={migratingId === selectedPhoto.inquiryId}
                    className="px-4 py-1.5 bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <UploadIcon className="w-3.5 h-3.5" />
                    <span>Migrate to R2</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
