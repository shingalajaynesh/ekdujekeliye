'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useAdmin } from '../../admin/context/AdminContext';
import { influencerApi } from '../../../services/admin/influencerApi';
import {
  InfluencerVideoItem,
  InfluencerStats,
  InfluencerFormData,
  WorkflowStage,
  PostStatus,
  ShootStatus,
  EditingStatus
} from '../../../types/influencer';
import { InfluencerStatsCards } from './InfluencerStatsCards';
import { InfluencerFilters } from './InfluencerFilters';
import { InfluencerTable } from './InfluencerTable';
import { InfluencerMobileCard } from './InfluencerMobileCard';
import { InfluencerModal } from './InfluencerModal';
import { InfluencerDeleteModal } from './InfluencerDeleteModal';
import {
  VideoIcon,
  PlusIcon,
  RefreshCwIcon,
  AlertCircleIcon
} from '../../../components/Icons';
import toast from 'react-hot-toast';

export const InfluencersPage: React.FC = () => {
  const { programs } = useAdmin();

  // State
  const [items, setItems] = useState<InfluencerVideoItem[]>([]);
  const [stats, setStats] = useState<InfluencerStats>({
    total: 0,
    shootPending: 0,
    editingPending: 0,
    postedLive: 0,
    notPosted: 0,
    withVideoLink: 0,
    completionRate: 0
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<WorkflowStage | 'ALL'>('ALL');
  const [postStatusFilter, setPostStatusFilter] = useState<PostStatus | 'ALL'>('ALL');
  const [eventFilter, setEventFilter] = useState<string>('all');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  // Modals
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InfluencerVideoItem | null>(null);
  const [deletingItem, setDeletingItem] = useState<InfluencerVideoItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Fetch data
  const fetchData = useCallback(
    async (isSilent = false) => {
      if (!isSilent) setLoading(true);
      else setRefreshing(true);
      setError(null);

      try {
        const res = await influencerApi.getInfluencers({
          eventId: eventFilter,
          stage: stageFilter,
          postStatus: postStatusFilter,
          search: searchQuery,
          page,
          limit: 50
        });

        if (res.success) {
          setItems(res.data || []);
          if (res.stats) setStats(res.stats);
          if (res.pagination) {
            setTotalPages(res.pagination.totalPages || 1);
            setTotalCount(res.pagination.total || 0);
          }
        } else {
          setError(res.error || 'Failed to load influencer records.');
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Error fetching influencer list.';
        setError(msg);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [eventFilter, stageFilter, postStatusFilter, searchQuery, page]
  );

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Handle Save (Create / Update)
  const handleSave = async (formData: InfluencerFormData) => {
    if (editingItem) {
      const res = await influencerApi.updateInfluencer(editingItem._id, formData);
      if (res.success) {
        toast.success('Influencer video record updated.');
        fetchData(true);
      }
    } else {
      const res = await influencerApi.createInfluencer(formData);
      if (res.success) {
        toast.success('Influencer added to pipeline.');
        fetchData(true);
      }
    }
  };

  // Quick inline status updater
  const handleQuickStatus = async (
    id: string,
    updates: {
      shootStatus?: ShootStatus;
      editingStatus?: EditingStatus;
      postStatus?: PostStatus;
    }
  ) => {
    try {
      const res = await influencerApi.quickUpdateStatus(id, updates);
      if (res.success) {
        toast.success('Status updated.');
        // Optimistically update list
        setItems((prev) =>
          prev.map((item) => (item._id === id ? { ...item, ...updates } : item))
        );
        fetchData(true);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update status.';
      toast.error(msg);
    }
  };

  // Handle Delete
  const handleDeleteConfirm = async () => {
    if (!deletingItem) return;
    setIsDeleting(true);
    try {
      const res = await influencerApi.deleteInfluencer(deletingItem._id);
      if (res.success) {
        toast.success('Influencer record removed.');
        setDeletingItem(null);
        fetchData(true);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to delete record.';
      toast.error(msg);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Header with Title & Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-purple-50 border border-purple-200 text-purple-700 flex items-center justify-center flex-shrink-0">
              <VideoIcon className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
                Influencer Invitation Videos
              </h1>
              <p className="text-xs text-slate-500 font-medium">
                ઇન્ફ્લુએન્સર ઇન્વિટેશન વિડીયો કંટ્રોલ ડેશબોર્ડ (Shoot &bull; Editing &bull; Post)
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => fetchData(true)}
            disabled={refreshing}
            className="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            title="Refresh list"
          >
            <RefreshCwIcon className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setIsModalOpen(true);
            }}
            className="px-4 py-2.5 bg-purple-700 hover:bg-purple-800 text-white rounded-xl text-xs font-bold shadow-md hover:shadow-lg transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <PlusIcon className="w-4 h-4" />
            <span>Add Creator</span>
          </button>
        </div>
      </div>

      {/* 2. KPI Metrics Cards */}
      <InfluencerStatsCards stats={stats} />

      {/* 3. Filters & Search Bar */}
      <InfluencerFilters
        searchQuery={searchQuery}
        onSearchChange={(q) => {
          setSearchQuery(q);
          setPage(1);
        }}
        stageFilter={stageFilter}
        onStageChange={(s) => {
          setStageFilter(s);
          setPage(1);
        }}
        postStatusFilter={postStatusFilter}
        onPostStatusChange={(p) => {
          setPostStatusFilter(p);
          setPage(1);
        }}
        eventFilter={eventFilter}
        onEventChange={(e) => {
          setEventFilter(e);
          setPage(1);
        }}
        events={programs}
        totalResults={totalCount}
      />

      {/* 4. Error Message Alert */}
      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2.5 text-xs text-rose-800 font-bold">
          <AlertCircleIcon className="w-4 h-4 text-rose-600 flex-shrink-0" />
          <span>{error}</span>
          <button
            type="button"
            onClick={() => fetchData()}
            className="ml-auto underline hover:text-rose-900 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* 5. Main Content Area (Table for Desktop, Cards for Mobile) */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
          <div className="w-8 h-8 border-3 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-bold text-slate-600">Loading influencer video pipeline...</p>
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-purple-50 border border-purple-200 text-purple-700 flex items-center justify-center mx-auto">
            <VideoIcon className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-extrabold text-slate-900">No Influencer Records Found</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            {searchQuery || stageFilter !== 'ALL' || postStatusFilter !== 'ALL' || eventFilter !== 'all'
              ? 'No creators matched your current search filters. Try clearing filters to see all.'
              : 'Start by clicking "Add Creator" to track influencer shoot, editing, and published invitation videos.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setIsModalOpen(true);
            }}
            className="px-4 py-2 bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold rounded-xl shadow-xs inline-flex items-center gap-1.5 cursor-pointer mt-2"
          >
            <PlusIcon className="w-3.5 h-3.5" />
            <span>Add First Creator</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Desktop Table View */}
          <div className="hidden md:block">
            <InfluencerTable
              items={items}
              onEdit={(item) => {
                setEditingItem(item);
                setIsModalOpen(true);
              }}
              onDelete={(item) => setDeletingItem(item)}
              onQuickStatus={handleQuickStatus}
            />
          </div>

          {/* Mobile Cards View */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {items.map((item) => (
              <InfluencerMobileCard
                key={item._id}
                item={item}
                onEdit={(itm) => {
                  setEditingItem(itm);
                  setIsModalOpen(true);
                }}
                onDelete={(itm) => setDeletingItem(itm)}
                onQuickStatus={handleQuickStatus}
              />
            ))}
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 bg-white rounded-xl border border-slate-200 text-xs">
              <span className="text-slate-500 font-semibold">
                Page <strong className="text-slate-900">{page}</strong> of{' '}
                <strong className="text-slate-900">{totalPages}</strong>
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="px-3 py-1.5 border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed font-bold"
                >
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="px-3 py-1.5 border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed font-bold"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 6. Add/Edit Creator Modal */}
      <InfluencerModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingItem(null);
        }}
        onSave={handleSave}
        editingItem={editingItem}
        events={programs}
      />

      {/* 7. Delete Confirmation Modal */}
      <InfluencerDeleteModal
        isOpen={Boolean(deletingItem)}
        onClose={() => setDeletingItem(null)}
        onConfirm={handleDeleteConfirm}
        item={deletingItem}
        deleting={isDeleting}
      />
    </div>
  );
};
