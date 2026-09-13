'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { registrationsApi } from '../../../../services/admin/registrationsApi';
import { Submission } from '../../../../types';

export function useRegistrationSelection() {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [targetProgramId, setTargetProgramId] = useState('');

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = (submissions: Submission[]) => {
    if (selectedIds.length === submissions.length && submissions.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(submissions.map((s) => s.inquiryId));
    }
  };

  const clearSelection = () => {
    setSelectedIds([]);
  };

  const handleBulkMove = async (onSuccess?: () => void) => {
    if (selectedIds.length === 0 || !targetProgramId) {
      toast.error('Please select registrations and a target program slot.');
      return;
    }
    if (!confirm(`Move ${selectedIds.length} registrations to selected event?`)) return;

    try {
      await registrationsApi.bulkMove(selectedIds, targetProgramId);
      toast.success(`Successfully moved ${selectedIds.length} registrations. Passes & WhatsApp invitations queued!`);
      setSelectedIds([]);
      setTargetProgramId('');
      if (onSuccess) {
        onSuccess();
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to move registrations.');
    }
  };

  return {
    selectedIds,
    setSelectedIds,
    targetProgramId,
    setTargetProgramId,
    toggleSelect,
    toggleSelectAll,
    clearSelection,
    handleBulkMove
  };
}
