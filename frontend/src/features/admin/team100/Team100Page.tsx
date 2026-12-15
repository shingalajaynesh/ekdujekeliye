'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useAdmin } from '../context/AdminContext';
import { team100Api } from '../../../services/admin/team100Api';
import {
  Team100Member,
  Team100Stats,
  Team100PromoCode,
  Team100CoupleRegistration,
  Team100MemberRegistrationsResponse
} from '../../../types/team100';
import toast from 'react-hot-toast';
import { LoadErrorBanner } from '@/components/admin/LoadErrorBanner';
import { Team100CouplesRosterModal } from './Team100CouplesRosterModal';
import { Team100MemberFormModal } from './Team100MemberFormModal';
import { Team100TierLinksModal } from './Team100TierLinksModal';
import { Team100AmbassadorsTable } from './Team100AmbassadorsTable';
import { Team100FilterToolbar } from './Team100FilterToolbar';
import { Team100StatsCards } from './Team100StatsCards';
import { Team100Header } from './Team100Header';
import { CANONICAL_5_TIERS } from './team100Shared';

export const Team100Page: React.FC = () => {
  const { programs, selectedProgramId: globalProgramId, setActiveSection, role, currentUser, hasFeature } = useAdmin();
  const canViewRegistrations = role === 'superadmin' || hasFeature('registrations');

  const isSuperAdmin = useMemo(() => {
    if (role === 'superadmin') return true;
    if (currentUser?.role === 'SUPER_ADMIN') return true;
    if (typeof window !== 'undefined') {
      const pathname = window.location.pathname || '';
      if (
        pathname.startsWith('/1177/krishna') ||
        pathname.startsWith('/krishna') ||
        pathname.startsWith('/super-admin') ||
        sessionStorage.getItem('superAdminRole') === 'superadmin' ||
        localStorage.getItem('superAdminRole') === 'superadmin' ||
        sessionStorage.getItem('edkl_krishna_token') ||
        localStorage.getItem('edkl_krishna_token')
      ) {
        return true;
      }
    }
    return false;
  }, [role, currentUser]);

  const [members, setMembers] = useState<Team100Member[]>([]);
  const [stats, setStats] = useState<Team100Stats>({
    totalMembers: 0,
    activeMembers: 0,
    totalCouples: 0,
    totalRevenue: 0,
    topPerformer: null
  });
  const [loading, setLoading] = useState(true);
  // A failed load stays visible, so an empty list is never shown as real.
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [selectedProgramId, setSelectedProgramId] = useState<string>(globalProgramId || 'all');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<Team100Member | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Drawer / Modal for Tier Links Sharing
  const [selectedMemberForLinks, setSelectedMemberForLinks] = useState<Team100Member | null>(null);
  const [togglingTierId, setTogglingTierId] = useState<string | null>(null);

  // Ambassador Registered Couples Roster Modal State
  const [selectedMemberForCouples, setSelectedMemberForCouples] = useState<Team100Member | null>(null);
  const [couplesLoading, setCouplesLoading] = useState(false);
  const [memberCouplesData, setMemberCouplesData] = useState<Team100MemberRegistrationsResponse | null>(null);
  const [couplesSearchQuery, setCouplesSearchQuery] = useState('');

  // Form State
  const [formName, setFormName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formProgramId, setFormProgramId] = useState('');
  const [formTargetCount, setFormTargetCount] = useState<number>(50);
  const [formAllocatedSeats, setFormAllocatedSeats] = useState<number>(50);
  const [formNotes, setFormNotes] = useState('');
  const [formStatus, setFormStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');
  const [formPromoCodes, setFormPromoCodes] = useState<Team100PromoCode[]>([]);

  // Fetch Team 100 members
  const fetchMembers = useCallback(async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    else setRefreshing(true);
    try {
      const res = await team100Api.getMembers(selectedProgramId);
      if (res.success) {
        setMembers(res.members || []);
        setLoadError(null);
        setStats(res.stats || {
          totalMembers: 0,
          activeMembers: 0,
          totalCouples: 0,
          topPerformer: null
        });
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to load Team 100 members.');
      setLoadError(err instanceof Error && err.message ? err.message : 'Could not load.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedProgramId]);

  useEffect(() => {
    fetchMembers();
  }, [fetchMembers]);

  // Copy code or link
  const handleCopy = (text: string, label: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedCode(text);
      toast.success(`${label} copied!`, { id: `copy-${text}` });
      setTimeout(() => setCopiedCode(null), 2000);
    }
  };

  // Open Create Modal
  const handleOpenCreateModal = () => {
    setEditingMember(null);
    setFormName('');
    setFormPhone('');
    setFormProgramId(
      selectedProgramId && selectedProgramId !== 'all'
        ? selectedProgramId
        : programs[0]?.id || 'prog-25oct-mega-seminar-2026'
    );
    setFormTargetCount(50);
    setFormAllocatedSeats(50);
    setFormNotes('');
    setFormPromoCodes([]);
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEditModal = (member: Team100Member) => {
    setEditingMember(member);
    setFormName(member.name);
    setFormPhone(member.phone);
    setFormProgramId(member.programId);
    setFormTargetCount(member.targetCount || 50);
    setFormAllocatedSeats(member.allocatedSeats || member.targetCount || 50);
    setFormStatus(member.status || 'ACTIVE');
    setFormNotes(member.notes || '');

    const currentCodes = Array.isArray(member.promoCodes) ? member.promoCodes : [];
    const cleanFirst = (member.name || '').trim().split(/\s+/)[0].toUpperCase().replace(/[^A-Z0-9]/g, '') || 'EDKL';
    const completeCodes = CANONICAL_5_TIERS.map(canonical => {
      const existing = currentCodes.find(p => p.tierId === canonical.tierId || p.tierPrice === canonical.tierPrice);
      const isHeartbeat = canonical.tierPrice === 999;
      return {
        tierId: canonical.tierId,
        tierName: canonical.tierName,
        tierPrice: canonical.tierPrice,
        code: existing?.code || `${cleanFirst}${canonical.prefix}`,
        isActive: isHeartbeat
          ? (existing ? (existing.isActive !== undefined ? existing.isActive : true) : true)
          : Boolean(existing?.isActive)
      };
    });
    setFormPromoCodes(completeCodes);
    setIsModalOpen(true);
  };

  // 1-Click Interactive Tier Toggle in Links Modal
  const handleToggleTierInModal = async (tierId: string) => {
    if (!selectedMemberForLinks) return;
    setTogglingTierId(tierId);

    const cleanFirst = (selectedMemberForLinks.name || '').trim().split(/\s+/)[0].toUpperCase().replace(/[^A-Z0-9]/g, '') || 'EDKL';
    const currentCodes = Array.isArray(selectedMemberForLinks.promoCodes) ? [...selectedMemberForLinks.promoCodes] : [];

    const updatedCodes = CANONICAL_5_TIERS.map(canonical => {
      const existing = currentCodes.find(p => p.tierId === canonical.tierId || p.tierPrice === canonical.tierPrice);
      const isTarget = canonical.tierId === tierId;
      const currentActive = existing
        ? (canonical.tierPrice === 999 ? (existing.isActive !== undefined ? existing.isActive : true) : Boolean(existing.isActive))
        : canonical.defaultActive;
      const nextActive = isTarget ? !currentActive : currentActive;
      return {
        tierId: canonical.tierId,
        tierName: canonical.tierName,
        tierPrice: canonical.tierPrice,
        code: existing?.code || `${cleanFirst}${canonical.prefix}`,
        isActive: nextActive
      };
    });

    try {
      const res = await team100Api.updateMember(selectedMemberForLinks._id, {
        promoCodes: updatedCodes
      });
      if (res.success) {
        setSelectedMemberForLinks(prev => prev ? { ...prev, promoCodes: updatedCodes } : null);
        setMembers(prev => prev.map(m => m._id === selectedMemberForLinks._id ? { ...m, promoCodes: updatedCodes } : m));
        const toggledItem = updatedCodes.find(p => p.tierId === tierId);
        toast.success(`"${toggledItem?.tierName}" pass is now ${toggledItem?.isActive ? 'ACTIVE (Live)' : 'DISABLED'}!`);
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to update tier status');
    } finally {
      setTogglingTierId(null);
    }
  };

  // Toggle Member Status
  const handleToggleStatus = async (member: Team100Member) => {
    const nextStatus = member.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    setTogglingId(member._id);
    try {
      await team100Api.updateMember(member._id, { status: nextStatus });
      setMembers(prev =>
        prev.map(m => (m._id === member._id ? { ...m, status: nextStatus } : m))
      );
      toast.success(`Ambassador "${member.name}" is now ${nextStatus}!`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to update member status.');
    } finally {
      setTogglingId(null);
    }
  };

  // Delete Member
  const handleDeleteMember = async (member: Team100Member) => {
    if (!window.confirm(`Are you sure you want to remove "${member.name}" from Team 100?`)) return;
    setDeletingId(member._id);
    try {
      await team100Api.deleteMember(member._id);
      setMembers(prev => prev.filter(m => m._id !== member._id));
      toast.success(`"${member.name}" removed from Team 100.`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete member.');
    } finally {
      setDeletingId(null);
    }
  };

  // Submit Create / Edit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      toast.error('Ambassador name is required.');
      return;
    }
    const cleanDigits = formPhone.replace(/\D/g, '').slice(-10);
    if (!cleanDigits || cleanDigits.length !== 10) {
      toast.error('Valid 10-digit mobile number is required.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingMember) {
        await team100Api.updateMember(editingMember._id, {
          name: formName.trim(),
          phone: cleanDigits,
          targetCount: Number(formTargetCount) || 50,
          allocatedSeats: Number(formAllocatedSeats) || 50,
          status: formStatus,
          notes: formNotes.trim(),
          promoCodes: formPromoCodes
        });
        toast.success(`Member "${formName}" updated successfully!`);
      } else {
        const res = await team100Api.createMember({
          name: formName.trim(),
          phone: cleanDigits,
          programId: formProgramId || 'prog-25oct-mega-seminar-2026',
          targetCount: Number(formTargetCount) || 50,
          allocatedSeats: Number(formAllocatedSeats) || 50,
          notes: formNotes.trim()
        });
        toast.success(res.message || `"${formName}" enrolled into Team 100!`);
      }

      setIsModalOpen(false);
      await fetchMembers(true);
    } catch (err: any) {
      toast.error(err.message || 'Failed to save member.');
    } finally {
      setSubmitting(false);
    }
  };

  // Filtered Members
  const filteredMembers = useMemo(() => {
    return members.filter(m => {
      if (statusFilter !== 'ALL' && m.status !== statusFilter) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      const codeMatches = (m.promoCodes || []).some(p => p.code.toLowerCase().includes(q));
      return (
        m.name.toLowerCase().includes(q) ||
        m.phone.includes(q) ||
        m.referralCode.toLowerCase().includes(q) ||
        codeMatches
      );
    });
  }, [members, statusFilter, searchQuery]);

  // Overall Allocated Seats Sum
  const totalAllocatedSeats = useMemo(() => {
    return members.reduce((sum, m) => sum + (m.allocatedSeats || m.targetCount || 50), 0);
  }, [members]);

  // Overall Total Revenue Sum
  const totalRevenueSum = useMemo(() => {
    if (stats.totalRevenue !== undefined && stats.totalRevenue > 0) return stats.totalRevenue;
    return members.reduce((sum, m) => sum + (m.totalRevenue || 0), 0);
  }, [stats.totalRevenue, members]);

  // Open Registered Couples Roster Modal
  const handleOpenCouplesModal = async (member: Team100Member) => {
    setSelectedMemberForCouples(member);
    setCouplesLoading(true);
    setMemberCouplesData(null);
    setCouplesSearchQuery('');
    try {
      const res = await team100Api.getMemberRegistrations(member._id);
      if (res.success) {
        setMemberCouplesData(res);
      } else {
        toast.error('Failed to load registered couples.');
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to load registered couples.');
    } finally {
      setCouplesLoading(false);
    }
  };

  // Jump to Registrations Page pre-filtered for this Ambassador
  const handleOpenInRegistrations = (member: Team100Member) => {
    if (!canViewRegistrations) return;
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('edkl_admin_reg_search', member.referralCode);
      sessionStorage.setItem('edkl_admin_reg_entry_type', 'team100');
    }
    setActiveSection('registrations');
    setSelectedMemberForCouples(null);
  };

  // Filtered couples in modal
  const filteredModalCouples = useMemo(() => {
    if (!memberCouplesData?.registrations) return [];
    if (!couplesSearchQuery.trim()) return memberCouplesData.registrations;
    const q = couplesSearchQuery.toLowerCase().trim();
    return memberCouplesData.registrations.filter(c =>
      c.husbandName.toLowerCase().includes(q) ||
      c.wifeName.toLowerCase().includes(q) ||
      c.surname.toLowerCase().includes(q) ||
      c.phoneNumber.includes(q) ||
      c.inquiryId.toLowerCase().includes(q) ||
      c.zoneName.toLowerCase().includes(q)
    );
  }, [memberCouplesData, couplesSearchQuery]);

  return (
    <div className="space-y-6 pb-12 w-full min-w-0">
      {loadError && (
        <LoadErrorBanner
          title="Could not load TEAM 100 ambassadors"
          gujaratiTitle="TEAM 100 સભ્યો લોડ થયા નથી"
          message={loadError}
          hasStaleData={members.length > 0}
          onRetry={() => fetchMembers()}
          retrying={loading}
        />
      )}
      <Team100Header
        fetchMembers={fetchMembers}
        refreshing={refreshing}
        handleOpenCreateModal={handleOpenCreateModal}
      />

      <Team100StatsCards
        isSuperAdmin={isSuperAdmin}
        stats={stats}
        totalRevenueSum={totalRevenueSum}
        totalAllocatedSeats={totalAllocatedSeats}
      />

      <Team100FilterToolbar
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        setStatusFilter={setStatusFilter}
        statusFilter={statusFilter}
        members={members}
      />

      <Team100AmbassadorsTable
        loading={loading}
        filteredMembers={filteredMembers}
        searchQuery={searchQuery}
        handleCopy={handleCopy}
        copiedCode={copiedCode}
        handleOpenCouplesModal={handleOpenCouplesModal}
        isSuperAdmin={isSuperAdmin}
        setSelectedMemberForLinks={setSelectedMemberForLinks}
        handleOpenEditModal={handleOpenEditModal}
        handleToggleStatus={handleToggleStatus}
        togglingId={togglingId}
        handleDeleteMember={handleDeleteMember}
        deletingId={deletingId}
      />

      <Team100TierLinksModal
        selectedMemberForLinks={selectedMemberForLinks}
        setSelectedMemberForLinks={setSelectedMemberForLinks}
        handleCopy={handleCopy}
        togglingTierId={togglingTierId}
        handleToggleTierInModal={handleToggleTierInModal}
        copiedCode={copiedCode}
      />

      <Team100MemberFormModal
        isModalOpen={isModalOpen}
        editingMember={editingMember}
        setIsModalOpen={setIsModalOpen}
        handleSubmit={handleSubmit}
        formName={formName}
        setFormName={setFormName}
        formPhone={formPhone}
        setFormPhone={setFormPhone}
        formAllocatedSeats={formAllocatedSeats}
        setFormAllocatedSeats={setFormAllocatedSeats}
        setFormTargetCount={setFormTargetCount}
        formProgramId={formProgramId}
        setFormProgramId={setFormProgramId}
        programs={programs}
        setFormStatus={setFormStatus}
        formStatus={formStatus}
        formPromoCodes={formPromoCodes}
        setFormPromoCodes={setFormPromoCodes}
        formNotes={formNotes}
        setFormNotes={setFormNotes}
        submitting={submitting}
      />

      <Team100CouplesRosterModal
        selectedMemberForCouples={selectedMemberForCouples}
        setSelectedMemberForCouples={setSelectedMemberForCouples}
        memberCouplesData={memberCouplesData}
        isSuperAdmin={isSuperAdmin}
        canViewRegistrations={canViewRegistrations}
        handleOpenInRegistrations={handleOpenInRegistrations}
        couplesSearchQuery={couplesSearchQuery}
        setCouplesSearchQuery={setCouplesSearchQuery}
        couplesLoading={couplesLoading}
        filteredModalCouples={filteredModalCouples}
      />
    </div>
  );
};

export default Team100Page;
