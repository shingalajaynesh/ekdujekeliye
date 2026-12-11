'use client';

import { useState, useEffect, useCallback, ChangeEvent, FormEvent } from 'react';
import toast from 'react-hot-toast';
import { useAdmin } from '@/features/admin/context/AdminContext';
import { apiClient } from '@/services/apiClient';
import { API_BASE_URL } from '@/config';
import { Submission } from '@/types';
import { formatToDDMMYYYY } from '@/utils/dateFormat';
import { registrationsApi } from '@/services/admin/registrationsApi';
import { auditApi } from '@/services/admin/auditApi';
import { VipCategory, VipLinkItem, VIP_TIER_PRESETS } from '../types';

export function useVipPasses() {
  const {
    programs,
    password,
    selectedProgramId: globalProgramId,
    setSelectedProgramId: setGlobalProgramId,
    role,
    hasFeature
  } = useAdmin();

  const [vipGuests, setVipGuests] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProgramId, setSelectedProgramId] = useState<string>(globalProgramId || 'all');
  const [attendanceFilter, setAttendanceFilter] = useState('all');
  const [sponsorFilter, setSponsorFilter] = useState('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [showExportModal, setShowExportModal] = useState(false);
  const [editingGuest, setEditingGuest] = useState<Submission | null>(null);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [approvalFilter, setApprovalFilter] = useState<'all' | 'approved' | 'pending'>('all');
  const [tierFilter, setTierFilter] = useState<string>('all');

  // Dynamic VIP Links state
  const [vipLinks, setVipLinks] = useState<VipLinkItem[]>([]);
  const [loadingLinks, setLoadingLinks] = useState(false);
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [editingLink, setEditingLink] = useState<VipLinkItem | null>(null);
  const [linkCategory, setLinkCategory] = useState<VipCategory>('CUSTOM');
  const [linkName, setLinkName] = useState('');
  const [linkSponsorName, setLinkSponsorName] = useState('');
  const [linkCode, setLinkCode] = useState('');
  const [linkProgramId, setLinkProgramId] = useState('');
  const [linkMaxSeats, setLinkMaxSeats] = useState<number>(0);
  const [linkStatus, setLinkStatus] = useState<'ACTIVE' | 'HOUSEFULL' | 'CLOSED'>('ACTIVE');
  const [linkNotes, setLinkNotes] = useState('');
  const [linkInviterName, setLinkInviterName] = useState('');
  const [linkInviterPhone, setLinkInviterPhone] = useState('');
  const [linkTargetZoneId, setLinkTargetZoneId] = useState('');
  const [linkAllowAnyTier, setLinkAllowAnyTier] = useState(false);
  const [savingLink, setSavingLink] = useState(false);
  const [togglingLinkId, setTogglingLinkId] = useState<string | null>(null);
  const [deletingLinkId, setDeletingLinkId] = useState<string | null>(null);
  const [copiedLinkCode, setCopiedLinkCode] = useState<string | null>(null);

  // Modal State for Issuing VIP Pass
  const [showIssueModal, setShowIssueModal] = useState(false);
  const [husbandName, setHusbandName] = useState('');
  const [wifeName, setWifeName] = useState('');
  const [surname, setSurname] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [programId, setProgramId] = useState('');
  const [couplePhoto, setCouplePhoto] = useState<File | null>(null);
  const [couplePhotoPreview, setCouplePhotoPreview] = useState<string | null>(null);
  const [issuing, setIssuing] = useState(false);
  const [issueError, setIssueError] = useState('');
  const [issueSuccess, setIssueSuccess] = useState('');
  const [newPassUrl, setNewPassUrl] = useState('');

  // Resend WhatsApp state
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [resendStatus, setResendStatus] = useState<{
    id: string;
    message: string;
    success: boolean;
  } | null>(null);

  const [linkSubmitting, setLinkSubmitting] = useState(false);

  // Sync selectedProgramId with globalProgramId changes
  useEffect(() => {
    if (globalProgramId !== undefined && globalProgramId !== null) {
      setSelectedProgramId(globalProgramId);
    }
  }, [globalProgramId]);

  // Sync linkProgramId when programs change
  useEffect(() => {
    if (programs && programs.length > 0 && !linkProgramId) {
      setLinkProgramId(programs[0]?.id || '');
    }
  }, [programs, linkProgramId]);

  const handleSelectProgram = (val: string) => {
    setSelectedProgramId(val);
    if (setGlobalProgramId) {
      setGlobalProgramId(val);
    }
  };

  const fetchVipGuests = useCallback(async () => {
    if (role === 'staff' && programs.length === 0) {
      setVipGuests([]);
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const effectiveProgramId = (role === 'staff' && (!selectedProgramId || selectedProgramId === 'all') && programs.length > 0)
        ? programs[0].id
        : selectedProgramId;
      const timestamp = Date.now();
      const url =
        effectiveProgramId && effectiveProgramId !== 'all'
          ? `/api/submissions?isVip=true&programId=${effectiveProgramId}&limit=500&_t=${timestamp}`
          : `/api/submissions?isVip=true&limit=500&_t=${timestamp}`;
      const res: any = await apiClient(url, { skipCache: true });
      const rawList = res?.submissions || res?.data || (Array.isArray(res) ? res : []);

      const selectedProg = programs.find((p) => p.id === effectiveProgramId);
      const list = rawList.filter((g: Submission) => {
        if (!effectiveProgramId || effectiveProgramId === 'all') return true;
        return (
          g.programId === effectiveProgramId ||
          (selectedProg?.slug && g.programId === selectedProg.slug) ||
          (selectedProg?.date && g.programDate === selectedProg.date)
        );
      });
      setVipGuests(list);
    } catch (err) {
      console.error('Failed to fetch VIP guests:', err);
    } finally {
      setLoading(false);
    }
  }, [selectedProgramId, programs, role]);

  const fetchVipLinks = useCallback(async () => {
    if (role === 'staff' && programs.length === 0) {
      setVipLinks([]);
      setLoadingLinks(false);
      return;
    }
    try {
      setLoadingLinks(true);
      const effectiveProgramId = (role === 'staff' && (!selectedProgramId || selectedProgramId === 'all') && programs.length > 0)
        ? programs[0].id
        : selectedProgramId;
      const queryParam =
        effectiveProgramId && effectiveProgramId !== 'all'
          ? `?programId=${effectiveProgramId}&_t=${Date.now()}`
          : `?_t=${Date.now()}`;
      const res: any = await apiClient(`/api/admin/vip-links${queryParam}`, { skipCache: true });
      const list = res?.links || res?.data || (Array.isArray(res) ? res : []);
      setVipLinks(list);
    } catch (err) {
      console.error('Failed to fetch VIP links:', err);
    } finally {
      setLoadingLinks(false);
    }
  }, [selectedProgramId, programs, role]);

  useEffect(() => {
    fetchVipGuests();
    fetchVipLinks();
  }, [fetchVipGuests, fetchVipLinks]);

  const handleAttendance = async (
    inquiryId: string,
    attendance: 'present' | 'absent' | 'unmarked'
  ) => {
    try {
      await registrationsApi.markAttendance(inquiryId, attendance);
      setVipGuests((prev) =>
        prev.map((g) => (g.inquiryId === inquiryId ? { ...g, attendance } : g))
      );
      toast.success(`Attendance updated to ${attendance}.`);
    } catch {
      toast.error('Failed to update attendance.');
    }
  };

  const handlePhotoSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setCouplePhoto(file);
      const reader = new FileReader();
      reader.onload = () => {
        setCouplePhotoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleIssueSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!husbandName || !wifeName || !surname || !phoneNumber || !programId) {
      setIssueError('All fields are required.');
      return;
    }

    try {
      setIssuing(true);
      setIssueError('');
      setIssueSuccess('');
      setNewPassUrl('');

      const formData = new FormData();
      formData.append('husbandName', husbandName);
      formData.append('wifeName', wifeName);
      formData.append('surname', surname);
      formData.append('phoneNumber', phoneNumber);
      formData.append('programId', programId);
      if (couplePhoto) formData.append('couplePhoto', couplePhoto);

      const activePassword = password || sessionStorage.getItem('adminPassword') || '';
      const res = await fetch(`${API_BASE_URL}/api/submissions/manual`, {
        method: 'POST',
        headers: {
          Authorization: activePassword.startsWith('Bearer ')
            ? activePassword
            : `Bearer ${activePassword}`
        },
        body: formData
      });

      const data = await res.json();
      if (res.ok && data.data) {
        const passLink = `${window.location.origin}/pass/${data.data.inquiryId}`;
        setNewPassUrl(passLink);
        setIssueSuccess(`VIP Pass for ${husbandName} & ${wifeName} generated successfully!`);
        setHusbandName('');
        setWifeName('');
        setSurname('');
        setPhoneNumber('');
        setCouplePhoto(null);
        setCouplePhotoPreview(null);
        fetchVipGuests();
      } else {
        setIssueError(data.error || 'Failed to issue VIP pass.');
      }
    } catch (err: any) {
      setIssueError(err.message || 'Error issuing VIP pass.');
    } finally {
      setIssuing(false);
    }
  };

  const handleResendWhatsApp = async (guest: Submission) => {
    try {
      setResendingId(guest.inquiryId);
      setResendStatus(null);
      const res = await apiClient<{ success: boolean; message: string }>(
        '/api/whatsapp/send-test',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            recipientPhone: guest.phoneNumber,
            submissionId: guest._id || guest.inquiryId,
            templateKey: 'edkl_personal_invitation_24h_v2'
          })
        }
      );

      setResendStatus({
        id: guest.inquiryId,
        message: res.message || 'VIP Pass & Invitation sent to WhatsApp!',
        success: true
      });
      toast.success(`VIP pass & invitation sent to ${guest.phoneNumber}!`);
    } catch (err: any) {
      setResendStatus({
        id: guest.inquiryId,
        message: err.message || 'Failed to send VIP pass & invitation.',
        success: false
      });
      toast.error(err.message || 'Failed to send VIP pass & invitation.');
    } finally {
      setResendingId(null);
    }
  };

  const handleDeleteVip = async (id: string, name: string) => {
    if (!id) return;
    if (!confirm(`Are you sure you want to revoke / delete VIP pass for ${name}?`)) return;
    try {
      await apiClient(`/api/submissions/${id}`, { method: 'DELETE' });
      toast.success(`VIP pass for ${name} deleted.`);
      setVipGuests((prev) => prev.filter((g) => g._id !== id && g.inquiryId !== id));
      fetchVipGuests();
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete VIP pass.');
    }
  };

  const handleApproveVip = async (inquiryId: string, name: string) => {
    try {
      setApprovingId(inquiryId);
      await apiClient(`/api/submissions/${inquiryId}/approve`, {
        method: 'POST'
      });
      toast.success(`VIP Pass for ${name} approved successfully!`);
      setVipGuests((prev) =>
        prev.map((g) =>
          g.inquiryId === inquiryId
            ? {
                ...g,
                status: 'approved',
                payment: {
                  ...g.payment,
                  status: 'captured',
                  provider: 'manual_invite',
                  amount: 0
                }
              }
            : g
        )
      );
      fetchVipGuests();
    } catch (err: any) {
      toast.error(err.message || 'Failed to approve VIP pass.');
    } finally {
      setApprovingId(null);
    }
  };

  const handleToggleLinkStatus = async (link: VipLinkItem) => {
    try {
      setTogglingLinkId(link._id);
      const res: any = await apiClient(`/api/admin/vip-links/${link._id}/toggle`, {
        method: 'POST'
      });
      const updated = res?.link || res?.data;
      if (updated) {
        setVipLinks((prev) => prev.map((l) => (l._id === link._id ? updated : l)));
        const newStatus = updated.status;
        if (newStatus === 'HOUSEFULL') {
          toast.success(`VIP Link "${link.name}" is now marked HOUSEFULL! Registration closed.`);
        } else {
          toast.success(`VIP Link "${link.name}" is now OPEN & ACTIVE!`);
        }
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to toggle VIP link status.');
    } finally {
      setTogglingLinkId(null);
    }
  };

  const handleDeleteLink = async (link: VipLinkItem) => {
    if (
      !confirm(
        `Are you sure you want to delete VIP link "${link.name}" (${link.code})? Any visitor using this link will see page closed.`
      )
    ) {
      return;
    }
    try {
      setDeletingLinkId(link._id);
      await apiClient(`/api/admin/vip-links/${link._id}`, { method: 'DELETE' });
      setVipLinks((prev) => prev.filter((l) => l._id !== link._id));
      toast.success(`VIP link "${link.name}" deleted.`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete VIP link.');
    } finally {
      setDeletingLinkId(null);
    }
  };

  const handleOpenPresetLinkModal = (presetId: VipCategory) => {
    const preset = VIP_TIER_PRESETS.find((p) => p.id === presetId) || VIP_TIER_PRESETS[0];
    const targetProg = programs.find((p) => p.id === selectedProgramId) || programs[0];
    const dateSlug = targetProg?.date
      ? targetProg.date.toLowerCase().replace(/[^a-z0-9]/g, '')
      : 'event';
    const randCode = Math.floor(100 + Math.random() * 900);
    const slugPrefix = presetId.toLowerCase().replace(/_/g, '-');

    setEditingLink(null);
    setLinkCategory(presetId);
    setLinkName(`${preset.label}${targetProg?.name ? ` - ${targetProg.name}` : ''}`);
    setLinkSponsorName('');
    setLinkCode(`${slugPrefix}-${dateSlug}-${randCode}`);
    setLinkProgramId(targetProg?.id || '');
    setLinkMaxSeats(preset.defaultSeats);
    setLinkStatus('ACTIVE');
    setLinkInviterName('');
    setLinkInviterPhone('');
    setLinkTargetZoneId('');
    setLinkAllowAnyTier(false);
    setShowLinkModal(true);
  };

  const handleOpenCreateLinkModal = () => {
    setEditingLink(null);
    setLinkCategory('CUSTOM');
    setLinkName('');
    setLinkSponsorName('');
    setLinkCode('');
    setLinkProgramId(
      selectedProgramId && selectedProgramId !== 'all'
        ? selectedProgramId
        : programs[0]?.id || ''
    );
    setLinkMaxSeats(0);
    setLinkStatus('ACTIVE');
    setLinkNotes('');
    setLinkInviterName('');
    setLinkInviterPhone('');
    setLinkTargetZoneId('');
    setLinkAllowAnyTier(false);
    setShowLinkModal(true);
  };

  const handleOpenEditLinkModal = (link: VipLinkItem) => {
    setEditingLink(link);
    setLinkCategory(link.category || 'CUSTOM');
    setLinkName(link.name);
    setLinkSponsorName(link.sponsorName || '');
    setLinkCode(link.code);
    setLinkProgramId(link.programId || programs[0]?.id || '');
    setLinkMaxSeats(link.maxSeats || 0);
    setLinkStatus(link.status || 'ACTIVE');
    setLinkNotes(link.notes || '');
    setLinkInviterName(link.inviterName || '');
    setLinkInviterPhone(link.inviterPhone || '');
    setLinkTargetZoneId(link.targetZoneId || '');
    setLinkAllowAnyTier(Boolean(link.allowAnyTier));
    setShowLinkModal(true);
  };

  const handleSaveLink = async (e: FormEvent) => {
    e.preventDefault();
    if (!linkName.trim() || !linkCode.trim()) {
      toast.error('Link name and code are required.');
      return;
    }
    try {
      setSavingLink(true);
      const selectedProg = programs.find((p) => p.id === linkProgramId);
      const payload = {
        name: linkName.trim(),
        category: linkCategory,
        sponsorName: linkSponsorName.trim(),
        inviterName: linkInviterName.trim(),
        inviterPhone: linkInviterPhone.trim(),
        targetZoneId: linkAllowAnyTier ? null : (linkTargetZoneId || null),
        allowAnyTier: linkAllowAnyTier,
        code: linkCode
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9_-]/g, ''),
        programId: linkProgramId || undefined,
        programName: selectedProg?.name || undefined,
        programDate: selectedProg?.date || undefined,
        maxSeats: Number(linkMaxSeats) || 0,
        status: linkStatus,
        notes: linkNotes.trim()
      };

      if (editingLink) {
        const res: any = await apiClient(`/api/admin/vip-links/${editingLink._id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const updated = res?.link || res?.data;
        if (updated) {
          setVipLinks((prev) => prev.map((l) => (l._id === editingLink._id ? updated : l)));
          toast.success(`VIP link "${updated.name}" updated!`);
        }
      } else {
        const res: any = await apiClient('/api/admin/vip-links', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const created = res?.link || res?.data;
        if (created) {
          setVipLinks((prev) => [created, ...prev]);
          toast.success(`New VIP link "${created.name}" created!`);
        }
      }
      setShowLinkModal(false);
    } catch (err: any) {
      toast.error(err.message || 'Failed to save VIP link.');
    } finally {
      setSavingLink(false);
    }
  };

  const handleCopySpecificLink = (code: string) => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://www.ekdujekeliye.in';
    const url = `${origin}/vip-entry?code=${encodeURIComponent(code)}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url);
      setCopiedLinkCode(code);
      setTimeout(() => setCopiedLinkCode(null), 2500);
      toast.success(`VIP link copied! (${url})`);
    } else {
      prompt('Copy VIP link:', url);
    }
  };

  // Filter VIP list by search, attendance, sponsor, and approval status
  const filteredGuests = vipGuests.filter((g) => {
    const q = searchQuery.toLowerCase();
    const matchSearch =
      !q ||
      g.inquiryId?.toLowerCase().includes(q) ||
      g.husbandName?.toLowerCase().includes(q) ||
      g.wifeName?.toLowerCase().includes(q) ||
      g.surname?.toLowerCase().includes(q) ||
      g.phoneNumber?.includes(q) ||
      (g.vipLinkName && g.vipLinkName.toLowerCase().includes(q)) ||
      (g.vipCategory && g.vipCategory.toLowerCase().includes(q)) ||
      (g.vipLinkCode && g.vipLinkCode.toLowerCase().includes(q));

    const matchAttendance =
      attendanceFilter === 'all' ||
      (attendanceFilter === 'unmarked' && (!g.attendance || g.attendance === 'unmarked')) ||
      g.attendance === attendanceFilter;

    const matchApproval =
      approvalFilter === 'all' ||
      (approvalFilter === 'approved' && g.status !== 'pending') ||
      (approvalFilter === 'pending' && g.status === 'pending');

    const matchSponsor =
      sponsorFilter === 'all' ||
      g.vipLinkCode === sponsorFilter ||
      g.vipCategory === sponsorFilter;

    const matchTier =
      tierFilter === 'all' ||
      g.zoneId === tierFilter ||
      (g.zoneName && g.zoneName.toLowerCase() === tierFilter.toLowerCase());

    return matchSearch && matchAttendance && matchApproval && matchSponsor && matchTier;
  });

  const totalVipCount = vipGuests.length;
  const pendingApprovalCount = vipGuests.filter((g) => g.status === 'pending').length;
  const approvedVipCount = totalVipCount - pendingApprovalCount;
  const presentCount = vipGuests.filter((g) => g.attendance === 'present').length;
  const pendingCheckinCount = totalVipCount - presentCount;

  const exportVipCsv = () => {
    if (!hasFeature('export_data')) {
      toast.error('Data export is disabled for your account.');
      return;
    }
    if (filteredGuests.length === 0) {
      toast.error('No VIP guests to export.');
      return;
    }
    const headers = [
      'Pass ID',
      'Husband Name',
      'Wife Name',
      'Surname',
      'Phone Number',
      'Event Slot',
      'Tier / Zone',
      'Gate',
      'Category / Sponsor',
      'Link Code',
      'Attendance',
      'Pass URL'
    ];
    const rows = filteredGuests.map((g) => [
      g.inquiryId,
      `"${g.husbandName}"`,
      `"${g.wifeName}"`,
      `"${g.surname}"`,
      `'${g.phoneNumber}`,
      `"${g.programName || ''} (${formatToDDMMYYYY(g.programDate)})"`,
      `"${g.zoneName || 'VIP General'}"`,
      `"${g.gate || 'Main VIP'}"`,
      `"${g.vipCategory || g.vipLinkName || 'VIP'}"`,
      `"${g.vipLinkCode || ''}"`,
      g.attendance === 'present' ? 'Present' : 'Pending',
      `${window.location.origin}/pass/${g.inquiryId}`
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `EDKL_VIP_Guest_List_${new Date().toISOString().split('T')[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    void auditApi.trackAction({
      category: 'EXPORT',
      action: 'VIP_PASSES_EXPORT_CSV',
      entityType: 'VipPass',
      entityId: selectedProgramId || 'all',
      eventId: selectedProgramId || 'all',
      summary: `Exported ${filteredGuests.length} VIP pass(es) as CSV`,
      metadata: { exportedCount: filteredGuests.length, selectedProgramId }
    });
    toast.success('VIP CSV exported successfully!');
  };

  const exportVipPdf = () => {
    if (!hasFeature('export_data')) {
      toast.error('Data export is disabled for your account.');
      return;
    }
    if (filteredGuests.length === 0) {
      toast.error('No VIP guests to export.');
      return;
    }

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      toast.error('Pop-up blocked. Please allow pop-ups for this site to view the PDF report.');
      return;
    }

    const rowsHtml = filteredGuests
      .map(
        (g, idx) => `
      <tr style="border-bottom: 1px solid #e2e8f0; height: 24px;">
        <td style="padding: 5px 8px; text-align: center; border: 1px solid #cbd5e1; font-size: 10px;">${idx + 1}</td>
        <td style="padding: 5px 8px; font-weight: bold; border: 1px solid #cbd5e1; color: #d97706; font-family: monospace; font-size: 11px;">${g.inquiryId}</td>
        <td style="padding: 5px 8px; border: 1px solid #cbd5e1; font-size: 12px;"><strong>${g.husbandName} & ${g.wifeName}</strong> ${g.surname}</td>
        <td style="padding: 5px 8px; text-align: center; border: 1px solid #cbd5e1; font-family: monospace; font-size: 11px;">${g.phoneNumber}</td>
        <td style="padding: 5px 8px; border: 1px solid #cbd5e1; font-size: 10px;">${g.programName || 'VIP Special Guest'}</td>
        <td style="padding: 5px 8px; text-align: center; border: 1px solid #cbd5e1; font-weight: bold; font-size: 10px; color: ${g.attendance === 'present' ? '#059669' : '#d97706'};">
          ${g.attendance === 'present' ? '✓ Present' : 'Awaiting Entry'}
        </td>
      </tr>
    `
      )
      .join('');

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Ek Duje Ke Liye - VIP Guest Roster</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; font-size: 11px; margin: 20px; color: #0f172a; }
          table { width: 100%; border-collapse: collapse; margin-top: 14px; }
          th { background-color: #fffbeb; color: #92400e; font-weight: bold; padding: 6px 8px; border: 1px solid #fde68a; font-size: 10px; text-transform: uppercase; }
          @media print { button { display: none; } }
        </style>
      </head>
      <body>
        <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #d97706; padding-bottom: 8px;">
          <div>
            <h2 style="margin: 0; color: #92400e; font-size: 18px;">Ek Duje Ke Liye &bull; VIP Guest Roster</h2>
            <p style="margin: 3px 0 0 0; color: #475569; font-size: 11px;">Total VIP Guests: <strong>${filteredGuests.length}</strong> &bull; Present: <strong>${presentCount}</strong></p>
          </div>
          <button onclick="window.print()" style="padding: 8px 16px; background-color: #d97706; color: white; border: none; border-radius: 8px; font-weight: bold; cursor: pointer; font-size: 12px;">
            Print / Save as PDF
          </button>
        </div>
        <table>
          <thead>
            <tr>
              <th style="width: 30px;">#</th>
              <th style="width: 100px;">Pass ID</th>
              <th>VIP Couple Name</th>
              <th style="width: 110px;">Phone Number</th>
              <th>Event Slot</th>
              <th style="width: 95px;">Gate Status</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </body>
      </html>
    `);
    printWindow.document.close();
    void auditApi.trackAction({
      category: 'EXPORT',
      action: 'VIP_PASSES_EXPORT_PDF',
      entityType: 'VipPass',
      entityId: selectedProgramId || 'all',
      eventId: selectedProgramId || 'all',
      summary: `Opened PDF print roster for ${filteredGuests.length} VIP pass(es)`,
      metadata: { exportedCount: filteredGuests.length, selectedProgramId }
    });
  };

  return {
    programs,
    vipGuests,
    setVipGuests,
    loading,
    searchQuery,
    setSearchQuery,
    selectedProgramId,
    setSelectedProgramId,
    attendanceFilter,
    setAttendanceFilter,
    sponsorFilter,
    setSponsorFilter,
    copiedId,
    setCopiedId,
    selectedImage,
    setSelectedImage,
    showExportModal,
    setShowExportModal,
    editingGuest,
    setEditingGuest,
    approvingId,
    approvalFilter,
    setApprovalFilter,
    vipLinks,
    loadingLinks,
    showLinkModal,
    setShowLinkModal,
    editingLink,
    linkCategory,
    setLinkCategory,
    linkName,
    setLinkName,
    linkSponsorName,
    setLinkSponsorName,
    linkCode,
    setLinkCode,
    linkProgramId,
    setLinkProgramId,
    linkMaxSeats,
    setLinkMaxSeats,
    linkStatus,
    setLinkStatus,
    linkNotes,
    setLinkNotes,
    linkInviterName,
    setLinkInviterName,
    linkInviterPhone,
    setLinkInviterPhone,
    linkTargetZoneId,
    setLinkTargetZoneId,
    linkAllowAnyTier,
    setLinkAllowAnyTier,
    tierFilter,
    setTierFilter,
    savingLink,
    togglingLinkId,
    deletingLinkId,
    copiedLinkCode,
    showIssueModal,
    setShowIssueModal,
    husbandName,
    setHusbandName,
    wifeName,
    setWifeName,
    surname,
    setSurname,
    phoneNumber,
    setPhoneNumber,
    programId,
    setProgramId,
    couplePhoto,
    setCouplePhoto,
    couplePhotoPreview,
    setCouplePhotoPreview,
    issuing,
    issueError,
    setIssueError,
    issueSuccess,
    setIssueSuccess,
    newPassUrl,
    setNewPassUrl,
    resendingId,
    resendStatus,
    handleSelectProgram,
    fetchVipGuests,
    fetchVipLinks,
    handleAttendance,
    handlePhotoSelect,
    handleIssueSubmit,
    handleResendWhatsApp,
    handleDeleteVip,
    handleApproveVip,
    handleToggleLinkStatus,
    handleDeleteLink,
    handleOpenPresetLinkModal,
    handleOpenCreateLinkModal,
    handleOpenEditLinkModal,
    handleSaveLink,
    handleCopySpecificLink,
    filteredGuests,
    totalVipCount,
    pendingApprovalCount,
    approvedVipCount,
    presentCount,
    pendingCheckinCount,
    exportVipCsv,
    exportVipPdf
  };
}
