'use client';

import { useState, useEffect, FormEvent } from 'react';
import toast from 'react-hot-toast';
import { useAdmin } from '@/features/admin/context/AdminContext';
import { feedbackApi } from '@/services/admin/feedbackApi';
import { FeedbackItem, FeedbackStats, FeedbackListFilter } from '@/types/feedback';

export function useFeedbackDashboard() {
  const { selectedProgramId, setSelectedProgramId, programs } = useAdmin();

  const [stats, setStats] = useState<FeedbackStats | null>(null);
  const [loadingStats, setLoadingStats] = useState<boolean>(true);

  const [feedbacks, setFeedbacks] = useState<FeedbackItem[]>([]);
  const [loadingList, setLoadingList] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);

  // Filters & Tabs
  const [activeTab, setActiveTab] = useState<'all' | 'testimonials'>('all');
  const [search, setSearch] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'submitted' | 'pending'>('all');
  const [ratingFilter, setRatingFilter] = useState<'all' | '5' | '4' | '3' | 'low'>('all');
  const [testimonialFilter, setTestimonialFilter] = useState<'all' | 'allowed' | 'not_allowed'>('all');

  // Detail Modal
  const [selectedFeedback, setSelectedFeedback] = useState<FeedbackItem | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // In-Page Event Slot Filter (Synchronized with global admin context)
  const [selectedEventSlot, setSelectedEventSlot] = useState<string>(selectedProgramId || 'all');

  useEffect(() => {
    if (selectedProgramId) {
      setSelectedEventSlot(selectedProgramId);
    }
  }, [selectedProgramId]);

  const activeEventId = selectedEventSlot;

  const fetchStats = async () => {
    try {
      setLoadingStats(true);
      const data = await feedbackApi.getStats(activeEventId);
      setStats(data);
    } catch (err: any) {
      console.error('Failed to load feedback stats:', err);
      setLoadError(err?.message || 'Could not load feedback.');
    } finally {
      setLoadingStats(false);
    }
  };

  const fetchList = async () => {
    try {
      setLoadingList(true);
      const filter: FeedbackListFilter = {
        eventId: activeEventId,
        status: activeTab === 'testimonials' ? 'submitted' : statusFilter,
        rating: ratingFilter,
        testimonial: activeTab === 'testimonials' ? 'allowed' : testimonialFilter,
        search: search.trim(),
        page,
        limit: 25
      };
      const res = await feedbackApi.getList(filter);
      if (res && res.success) {
        setFeedbacks(res.data || []);
        setTotalCount(res.pagination?.total || 0);
        setTotalPages(res.pagination?.totalPages || 1);
        setLoadError(null);
      } else {
        setLoadError('Could not load feedback.');
      }
    } catch (err: any) {
      console.error('Failed to load feedback list:', err);
      setLoadError(err?.message || 'Could not load feedback.');
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, [activeEventId]);

  useEffect(() => {
    fetchList();
  }, [activeEventId, activeTab, statusFilter, ratingFilter, testimonialFilter, page]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchList();
  };

  const handleToggleTestimonial = async (item: FeedbackItem) => {
    try {
      setTogglingId(item._id);
      const res = await feedbackApi.toggleTestimonial(item._id);
      if (res && res.success) {
        toast.success(
          res.isTestimonialAllowed
            ? 'Testimonial approved for website showcase!'
            : 'Testimonial marked as private.'
        );
        setFeedbacks((prev) =>
          prev.map((f) =>
            f._id === item._id ? { ...f, isTestimonialAllowed: res.isTestimonialAllowed } : f
          )
        );
        if (selectedFeedback && selectedFeedback._id === item._id) {
          setSelectedFeedback({ ...selectedFeedback, isTestimonialAllowed: res.isTestimonialAllowed });
        }
        fetchStats();
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to update testimonial status');
    } finally {
      setTogglingId(null);
    }
  };

  const handleDeleteFeedback = async (id: string, coupleName: string) => {
    if (
      !window.confirm(
        `Are you sure you want to delete review for "${coupleName}"? This cannot be undone.`
      )
    ) {
      return;
    }

    try {
      setDeletingId(id);
      const res = await feedbackApi.deleteFeedback(id);
      if (res && res.success) {
        toast.success('Feedback record deleted successfully.');
        setFeedbacks((prev) => prev.filter((f) => f._id !== id));
        if (selectedFeedback && selectedFeedback._id === id) {
          setSelectedFeedback(null);
        }
        fetchStats();
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete record');
    } finally {
      setDeletingId(null);
    }
  };

  const copyFeedbackLink = (token: string, inquiryId: string) => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://www.ekdujekeliye.in';
    const link = `${origin}/feedback/${token || inquiryId}`;
    navigator.clipboard.writeText(link);
    toast.success('Couple feedback link copied to clipboard!');
  };

  const copyTestimonialQuote = (item: FeedbackItem) => {
    const text = `"${item.feedbackText}"\n— ${item.coupleName || 'Respected Couple'} (Ek Duje Ke Liye Seminar)`;
    navigator.clipboard.writeText(text);
    toast.success('Testimonial quote copied for social media / website!');
  };

  const handleEventSlotChange = (val: string) => {
    setSelectedEventSlot(val);
    setSelectedProgramId(val);
    setPage(1);
  };

  return {
    programs,
    stats,
    loadingStats,
    feedbacks,
    loadingList,
    loadError,
    totalCount,
    page,
    setPage,
    totalPages,
    activeTab,
    setActiveTab,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    ratingFilter,
    setRatingFilter,
    testimonialFilter,
    setTestimonialFilter,
    selectedFeedback,
    setSelectedFeedback,
    togglingId,
    deletingId,
    selectedEventSlot,
    activeEventId,
    fetchStats,
    fetchList,
    handleSearchSubmit,
    handleToggleTestimonial,
    handleDeleteFeedback,
    copyFeedbackLink,
    copyTestimonialQuote,
    handleEventSlotChange
  };
}
