'use client';

import React, { useState, useRef } from 'react';
import { useAdmin } from '../../context/AdminContext';
import { eventsApi } from '../../../../services/admin/eventsApi';
import { registrationsApi } from '../../../../services/admin/registrationsApi';
import { auditApi } from '../../../../services/admin/auditApi';
import { Program, Submission } from '../../../../types';
import toast from 'react-hot-toast';
import { clearApiClientCache } from '../../../../services/apiClient';
import { safeSessionStorage } from '../../../../utils/safeStorage';
import {
  SectionId,
  SECTIONS,
  CategoryFilter,
  INITIAL_EVENT_FORM
} from '../types';
import { parseDateToISO, formatToDDMMYYYY } from '../../../../utils/dateFormat';

export function useEvents() {
  const { programs, refreshPrograms, loadingPrograms, role, hasFeature } = useAdmin();
  const isSuperAdmin = role === 'superadmin';
  const canExportPdf = hasFeature('export_data');

  // Modal State
  const [activeSection, setActiveSection] = useState<SectionId>('schedule');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProgram, setEditingProgram] = useState<Program | null>(null);

  // Mobile Accordion Open States (Allows tapping to expand any section on mobile)
  const [mobileOpenSections, setMobileOpenSections] = useState<Record<SectionId, boolean>>({
    schedule: true,
    pricing: false,
    media: false,
    invitation: false,
    speaker: false,
    pass_seo: false
  });

  // Asset Uploading State
  const [uploadingField, setUploadingField] = useState<string | null>(null);

  // Form State
  const [formData, setFormData] = useState<Partial<Program>>(INITIAL_EVENT_FORM);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);
  const [exportingPdfId, setExportingPdfId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const fileInputHeroRef = useRef<HTMLInputElement>(null);
  const fileInputPosterRef = useRef<HTMLInputElement>(null);
  const fileInputSpeakerRef = useRef<HTMLInputElement>(null);
  const fileInputCardRef = useRef<HTMLInputElement>(null);

  const resetForm = () => {
    setFormData(INITIAL_EVENT_FORM);
    setEditingProgram(null);
    setActiveSection('schedule');
    setMobileOpenSections({
      schedule: true,
      pricing: false,
      media: false,
      invitation: false,
      speaker: false,
      pass_seo: false
    });
    setError('');
    setUploadingField(null);
  };

  const handleOpenCreate = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const handleStartEdit = (prog: Program) => {
    setEditingProgram(prog);
    const capacity = prog.capacity || 1000;
    const approved = prog.approvedCount ?? prog.bookingsCount ?? 0;
    let initialStatus = prog.status || 'upcoming';
    if (initialStatus === 'housefull' && approved < capacity) {
      initialStatus = (approved / capacity >= 0.85) ? 'few_seats' : 'upcoming';
    } else if (capacity > 0 && approved >= capacity && initialStatus !== 'completed' && initialStatus !== 'archived') {
      initialStatus = 'housefull';
    }

    setFormData({
      ...prog,
      status: initialStatus,
      isDateFinal: prog.isDateFinal !== false,
      price: prog.price !== undefined ? prog.price : 1500,
      capacity,
      cardTemplate: prog.cardTemplate || prog.cardTemplateUrl || '',
      cardTemplateUrl: prog.cardTemplateUrl || prog.cardTemplate || '',
      personalizedInvitationEnabled: prog.personalizedInvitationEnabled !== false,
      photoShape: prog.photoShape || 'heart',
      idBoxX: prog.idBoxX ?? null,
      idBoxY: prog.idBoxY ?? null,
      idBoxWidth: prog.idBoxWidth ?? null,
      idBoxHeight: prog.idBoxHeight ?? null,
      idBoxColor: prog.idBoxColor || '',
      photoLink: prog.photoLink || ''
    });
    setActiveSection('schedule');
    setMobileOpenSections({
      schedule: true,
      pricing: false,
      media: false,
      invitation: false,
      speaker: false,
      pass_seo: false
    });
    setError('');
    setUploadingField(null);
    setIsModalOpen(true);
  };

  const toggleMobileSection = (secId: SectionId) => {
    setMobileOpenSections((prev) => ({
      ...prev,
      [secId]: !prev[secId]
    }));
    setActiveSection(secId);
  };

  const handleExportCheckInPdf = async (prog: Program) => {
    if (!canExportPdf) {
      toast.error('Data export permission is disabled for your account.');
      return;
    }
    try {
      setExportingPdfId(prog.id);
      const printWindow = window.open('', '_blank');
      if (!printWindow) {
        toast.error('Pop-up blocked. Please allow pop-ups for this site to generate the PDF report.');
        return;
      }

      printWindow.document.write('<p style="font-family: sans-serif; padding: 20px;">Preparing Check-In PDF for ' + prog.name + '...</p>');

      const res = await registrationsApi.getSubmissions({
        programId: prog.id,
        status: 'all',
        paymentStatus: 'all',
        limit: 5000
      });

      const list: Submission[] = (res.submissions || []).filter(
        (s: any) => s.status === 'approved' || s.payment?.status === 'captured'
      );

      if (list.length === 0) {
        printWindow.close();
        toast.error('No approved/paid attendees found for this event slot.');
        return;
      }

      const progName = prog.name || 'Seminar Slot';
      const progDate = prog.date || '';
      const progVenue = prog.venue || '';

      const extractNumericToken = (token?: string) => {
        if (!token) return 0;
        const match = token.match(/(\d+)$/);
        return match ? parseInt(match[1], 10) : 0;
      };

      const escapeHtml = (str?: string) => {
        if (!str) return '';
        return String(str)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#039;');
      };

      const regularList = list.filter((s) => !s.inquiryId?.includes('IP'));
      const ipList = list.filter((s) => s.inquiryId?.includes('IP'));

      const bucketByTokenRange = (items: Submission[], bucketSize = 50) => {
        if (!items || items.length === 0) return [];
        const sorted = [...items].sort((a, b) => extractNumericToken(a.inquiryId) - extractNumericToken(b.inquiryId));
        const maxToken = Math.max(...sorted.map((s) => extractNumericToken(s.inquiryId)));

        const buckets: { rangeStart: number; rangeEnd: number; items: Submission[] }[] = [];
        for (let start = 1; start <= maxToken; start += bucketSize) {
          const end = start + bucketSize - 1;
          const inRange = sorted.filter((s) => {
            const n = extractNumericToken(s.inquiryId);
            return n >= start && n <= end;
          });

          if (inRange.length > 0) {
            buckets.push({ rangeStart: start, rangeEnd: end, items: inRange });
          }
        }
        return buckets;
      };

      const regularBuckets = bucketByTokenRange(regularList, 50);
      const ipBuckets = bucketByTokenRange(ipList, 50);
      const totalPages = (regularBuckets.length + ipBuckets.length) || 1;

      let pagesHtml = '';
      let globalPageNum = 1;

      const renderPageSection = (
        buckets: { rangeStart: number; rangeEnd: number; items: Submission[] }[],
        sectionPrefix: string,
        badgeClass: string
      ) => {
        buckets.forEach((bucket) => {
          pagesHtml += `
            <div class="page">
              <div class="header">
                <div class="header-left">
                  <h1>Ek Duje Ke Liye</h1>
                  <p>${escapeHtml(progVenue || progName)}${progDate ? ` &bull; ${escapeHtml(progDate)}` : ''}</p>
                </div>
                <div class="header-right">
                  <span class="badge ${badgeClass}">${sectionPrefix}TOKENS ${bucket.rangeStart} - ${bucket.rangeEnd} (${bucket.items.length})</span>
                  <div class="page-info">Page ${globalPageNum} of ${totalPages}</div>
                </div>
              </div>

              <table>
                <thead>
                  <tr>
                    <th class="col-token" style="text-align: center;">Registration Number</th>
                    <th class="col-husband">Husband Name</th>
                    <th class="col-wife">Wife Name</th>
                    <th class="col-surname">Surname</th>
                    <th class="col-mobile" style="text-align: center;">Mobile Number</th>
                  </tr>
                </thead>
                <tbody>
          `;

          bucket.items.forEach((item) => {
            const husband = escapeHtml(item.husbandName || (item as any).partner1Name || '-');
            const wife = escapeHtml(item.wifeName || (item as any).partner2Name || '-');
            const surname = escapeHtml(item.surname && item.surname !== '.' ? item.surname : '');
            const phone = escapeHtml(item.phoneNumber || '-');
            const token = escapeHtml(item.inquiryId || '-');
            const isIp = token.includes('IP');

            pagesHtml += `
              <tr>
                <td class="col-token ${isIp ? 'token-ip' : 'token-regular'}">${token}</td>
                <td class="col-husband">${husband}</td>
                <td class="col-wife">${wife}</td>
                <td class="col-surname">${surname}</td>
                <td class="col-mobile">${phone}</td>
              </tr>
            `;
          });

          pagesHtml += `
                </tbody>
              </table>
            </div>
          `;
          globalPageNum++;
        });
      };

      if (regularBuckets.length > 0) {
        renderPageSection(regularBuckets, '', 'badge-regular');
      }
      if (ipBuckets.length > 0) {
        renderPageSection(ipBuckets, 'IP ', 'badge-ip');
      }

      printWindow.document.open();
      printWindow.document.write(`
        <!DOCTYPE html>
        <html lang="en">
        <head>
          <meta charset="UTF-8">
          <title>Ek Duje Ke Liye (${progDate || progName})</title>
          <style>
            @page {
              size: A4 portrait;
              margin: 8mm 8mm 8mm 8mm;
            }
            * {
              box-sizing: border-box;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
            body {
              margin: 0;
              padding: 0;
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
              color: #0f172a;
              background: #ffffff;
              font-size: 10px;
            }
            .page {
              width: 100%;
              height: 280mm;
              max-height: 280mm;
              page-break-after: always;
              break-after: page;
              display: flex;
              flex-direction: column;
              justify-content: flex-start;
              overflow: hidden;
            }
            .page:last-child {
              page-break-after: avoid;
              break-after: avoid;
            }
            .header {
              border-bottom: 2px solid #be123c;
              padding-bottom: 4px;
              margin-bottom: 5px;
              display: flex;
              justify-content: space-between;
              align-items: flex-end;
            }
            .header-left h1 {
              margin: 0;
              font-size: 15px;
              font-weight: 900;
              color: #881337;
              letter-spacing: 0.5px;
              text-transform: uppercase;
            }
            .header-left p {
              margin: 2px 0 0 0;
              font-size: 9.5px;
              color: #475569;
              font-weight: 600;
            }
            .header-right {
              text-align: right;
            }
            .badge {
              display: inline-block;
              padding: 2px 8px;
              border-radius: 4px;
              font-size: 9px;
              font-weight: 800;
              text-transform: uppercase;
              letter-spacing: 0.5px;
            }
            .badge-regular {
              background-color: #ffe4e6;
              color: #9f1239;
              border: 1px solid #fecdd3;
            }
            .badge-ip {
              background-color: #fef3c7;
              color: #92400e;
              border: 1px solid #fde68a;
            }
            .page-info {
              font-size: 9px;
              color: #64748b;
              font-weight: 700;
              margin-top: 2px;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              table-layout: fixed;
            }
            th {
              background-color: #f1f5f9;
              color: #0f172a;
              font-weight: 800;
              font-size: 9px;
              text-transform: uppercase;
              letter-spacing: 0.3px;
              padding: 3.5px 6px;
              border: 1px solid #94a3b8;
              text-align: left;
            }
            td {
              padding: 2.6px 6px;
              border: 1px solid #cbd5e1;
              font-size: 9.5px;
              line-height: 1.15;
              white-space: nowrap;
              overflow: hidden;
              text-overflow: ellipsis;
            }
            tr:nth-child(even) {
              background-color: #f8fafc;
            }
            .col-token {
              width: 20%;
              font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
              font-weight: 800;
              text-align: center;
            }
            .token-regular {
              color: #be123c;
            }
            .token-ip {
              color: #b45309;
            }
            .col-husband {
              width: 24%;
              font-weight: 700;
              color: #0f172a;
            }
            .col-wife {
              width: 24%;
              font-weight: 700;
              color: #0f172a;
            }
            .col-surname {
              width: 16%;
              color: #334155;
              font-weight: 600;
            }
            .col-mobile {
              width: 16%;
              font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
              text-align: center;
              font-weight: 700;
              color: #1e293b;
            }
            .print-btn-bar {
              position: fixed;
              top: 12px;
              right: 12px;
              z-index: 9999;
              background: #ffffff;
              padding: 8px 12px;
              border-radius: 10px;
              box-shadow: 0 4px 15px rgba(0,0,0,0.15);
              border: 1px solid #e2e8f0;
            }
            .print-btn {
              background: #be123c;
              color: #ffffff;
              border: none;
              padding: 8px 16px;
              font-weight: 800;
              font-size: 12px;
              border-radius: 6px;
              cursor: pointer;
            }
            @media print {
              .print-btn-bar {
                display: none !important;
              }
            }
          </style>
        </head>
        <body>
          <div class="print-btn-bar">
            <button class="print-btn" onclick="window.print()">Print / Save as PDF (${totalPages} Pages, 50/Page)</button>
          </div>
          ${pagesHtml}
        </body>
        </html>
      `);
      printWindow.document.close();
      void auditApi.trackAction({
        category: 'EXPORT',
        action: 'CHECKIN_LIST_EXPORT_PDF',
        entityType: 'Event',
        entityId: prog.id,
        eventId: prog.id,
        summary: `Exported Gate Check-In PDF roster for ${prog.name} (${list.length} passes)`,
        metadata: { eventName: prog.name, count: list.length }
      });
    } catch (err: any) {
      toast.error('Failed to generate Check-In PDF: ' + (err.message || 'Unknown error'));
    } finally {
      setExportingPdfId(null);
    }
  };

  const handleDuplicate = async (prog: Program) => {
    if (!confirm(`Duplicate "${prog.name}" to create a new event slot?`)) return;
    try {
      setDuplicatingId(prog.id);
      await eventsApi.duplicateEvent(prog.id);
      await refreshPrograms();
      toast.success(`Event "${prog.name}" duplicated successfully.`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to duplicate event.');
    } finally {
      setDuplicatingId(null);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to permanently delete event "${name}"?`)) return;
    try {
      await eventsApi.deleteEvent(id);
      await refreshPrograms();
      toast.success(`Event "${name}" deleted.`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete event.');
    }
  };

  const handleDirectAssetUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    assetType: 'heroImage' | 'posterImage' | 'speakerImage' | 'cardTemplate'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Please select a valid image file (PNG, JPEG, WebP).');
      return;
    }

    try {
      setUploadingField(assetType);
      const res = await eventsApi.uploadEventAsset(editingProgram?.id, file, assetType);
      if (res.success && res.url) {
        if (assetType === 'cardTemplate') {
          const dm = res.detectedMetrics;
          setFormData((prev) => ({
            ...prev,
            cardTemplate: res.url,
            cardTemplateUrl: res.url,
            ...(dm
              ? {
                  heartX: dm.heartX,
                  heartY: dm.heartY,
                  heartWidth: dm.heartWidth,
                  heartHeight: dm.heartHeight,
                  photoShape: dm.photoShape,
                  idBoxX: dm.idBoxX,
                  idBoxY: dm.idBoxY,
                  idBoxWidth: dm.idBoxWidth,
                  idBoxHeight: dm.idBoxHeight,
                  idBoxColor: dm.idBoxX != null ? (prev.idBoxColor || '#7A0C1E') : prev.idBoxColor || ''
                }
              : {})
          }));
          toast.success(
            dm
              ? `Invitation PNG uploaded & ${dm.photoShape} cutout auto-detected!`
              : 'Invitation card PNG uploaded successfully!'
          );
        } else {
          setFormData((prev) => ({ ...prev, [assetType]: res.url }));
          toast.success('Image uploaded successfully!');
        }
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to upload image.');
    } finally {
      setUploadingField(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || (formData.isDateFinal && !formData.date) || !formData.capacity) {
      toast.error('Please fill in required fields: Name, Date, and Capacity.');
      return;
    }

    try {
      setSubmitting(true);
      setError('');

      const approved = editingProgram ? (editingProgram.approvedCount ?? editingProgram.bookingsCount ?? 0) : 0;
      const finalFormData: Record<string, any> = { ...formData };
      if (typeof finalFormData.highlights === 'string') {
        finalFormData.highlights = finalFormData.highlights
          .split('\n')
          .map((line: string) => line.trim())
          .filter(Boolean);
      }
      if (
        editingProgram &&
        !String(finalFormData.cardTemplate || finalFormData.cardTemplateUrl || '').trim()
      ) {
        finalFormData.cardTemplate = '';
        finalFormData.cardTemplateUrl = '';
        finalFormData.clearCardTemplate = true;
      }
      if (finalFormData.capacity && finalFormData.capacity > approved && finalFormData.status === 'housefull') {
        finalFormData.status = (approved / finalFormData.capacity >= 0.85) ? 'few_seats' : 'upcoming';
      } else if (finalFormData.capacity && approved >= finalFormData.capacity && finalFormData.status !== 'completed' && finalFormData.status !== 'archived') {
        finalFormData.status = 'housefull';
      }

      if (editingProgram) {
        await eventsApi.updateEvent(editingProgram.id, finalFormData);
        toast.success(`Event "${finalFormData.name}" updated successfully.`);
      } else {
        await eventsApi.createEvent(finalFormData);
        toast.success(`Event "${finalFormData.name}" created successfully.`);
      }

      // Invalidate local client-side caches so updates reflect immediately
      clearApiClientCache();
      safeSessionStorage.removeItem('edkl_events');
      if (editingProgram?.slug) safeSessionStorage.removeItem(`edkl_event_${editingProgram.slug.toLowerCase()}`);
      if (editingProgram?.id) safeSessionStorage.removeItem(`edkl_event_${editingProgram.id.toLowerCase()}`);
      if (formData.slug) safeSessionStorage.removeItem(`edkl_event_${formData.slug.toLowerCase()}`);

      setIsModalOpen(false);
      resetForm();
      await refreshPrograms();
    } catch (err: any) {
      const msg = err.message || 'Failed to save event.';
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Dynamic Categorization & Search
  const todayStr = new Date().toISOString().split('T')[0];
  const sortedPrograms = [...programs].sort((a, b) => {
    const isATbd = a.date === 'TBD' || a.date === 'TBA' || a.status === 'date_tba' || a.isDateFinal === false || !a.date;
    const aIso = parseDateToISO(a.date);
    const isAComp = a.status === 'completed' || a.status === 'archived' || (aIso < todayStr && !isATbd);
    const rankA = isAComp ? 3 : isATbd ? 2 : 1;

    const isBTbd = b.date === 'TBD' || b.date === 'TBA' || b.status === 'date_tba' || b.isDateFinal === false || !b.date;
    const bIso = parseDateToISO(b.date);
    const isBComp = b.status === 'completed' || b.status === 'archived' || (bIso < todayStr && !isBTbd);
    const rankB = isBComp ? 3 : isBTbd ? 2 : 1;

    if (rankA !== rankB) return rankA - rankB;
    if (rankA === 1) return (aIso || '').localeCompare(bIso || '') || (a.sequenceNumber || 0) - (b.sequenceNumber || 0);
    if (rankA === 2) return (a.sequenceNumber || 0) - (b.sequenceNumber || 0) || (a.name || '').localeCompare(b.name || '');
    return (bIso || '').localeCompare(aIso || '') || (b.sequenceNumber || 0) - (a.sequenceNumber || 0);
  });

  const filteredPrograms = sortedPrograms.filter((p) => {
    const isTbd = p.date === 'TBD' || p.date === 'TBA' || p.status === 'date_tba' || p.isDateFinal === false || !p.date;
    const pIso = parseDateToISO(p.date);
    const isCompleted = p.status === 'completed' || p.status === 'archived' || (pIso < todayStr && !isTbd);
    const isUpcoming = !isCompleted && !isTbd;

    if (categoryFilter === 'upcoming' && !isUpcoming) return false;
    if (categoryFilter === 'tbd' && !isTbd) return false;
    if (categoryFilter === 'completed' && !isCompleted) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = (p.name || '').toLowerCase().includes(q);
      const matchCity = (p.city || '').toLowerCase().includes(q);
      const matchVenue = (p.venue || '').toLowerCase().includes(q);
      const matchDate = (p.date || '').toLowerCase().includes(q) || formatToDDMMYYYY(p.date).includes(q);
      if (!matchName && !matchCity && !matchVenue && !matchDate) return false;
    }

    return true;
  });

  const upcomingCount = programs.filter((p) => {
    const isTbd = p.date === 'TBD' || p.date === 'TBA' || p.status === 'date_tba' || p.isDateFinal === false || !p.date;
    const pIso = parseDateToISO(p.date);
    const isCompleted = p.status === 'completed' || p.status === 'archived' || (pIso < todayStr && !isTbd);
    return !isCompleted && !isTbd;
  }).length;

  const tbdCount = programs.filter(
    (p) => p.date === 'TBD' || p.date === 'TBA' || p.status === 'date_tba' || p.isDateFinal === false || !p.date
  ).length;

  const completedCount = programs.filter(
    (p) => p.status === 'completed' || p.status === 'archived' || (parseDateToISO(p.date) < todayStr && p.date !== 'TBD' && p.date !== 'TBA')
  ).length;

  const goToNextSection = (currentId: SectionId) => {
    const idx = SECTIONS.findIndex((s) => s.id === currentId);
    if (idx < SECTIONS.length - 1) {
      const nextId = SECTIONS[idx + 1].id;
      setActiveSection(nextId);
      setMobileOpenSections((prev) => ({
        ...prev,
        [currentId]: false,
        [nextId]: true
      }));
    }
  };

  const goToPrevSection = (currentId: SectionId) => {
    const idx = SECTIONS.findIndex((s) => s.id === currentId);
    if (idx > 0) {
      const prevId = SECTIONS[idx - 1].id;
      setActiveSection(prevId);
      setMobileOpenSections((prev) => ({
        ...prev,
        [currentId]: false,
        [prevId]: true
      }));
    }
  };

  return {
    programs,
    refreshPrograms,
    loadingPrograms,
    isSuperAdmin,
    canExportPdf,
    activeSection,
    setActiveSection,
    isModalOpen,
    setIsModalOpen,
    editingProgram,
    mobileOpenSections,
    uploadingField,
    formData,
    setFormData,
    error,
    submitting,
    duplicatingId,
    exportingPdfId,
    categoryFilter,
    setCategoryFilter,
    searchQuery,
    setSearchQuery,
    fileInputHeroRef,
    fileInputPosterRef,
    fileInputSpeakerRef,
    fileInputCardRef,
    resetForm,
    handleOpenCreate,
    handleStartEdit,
    toggleMobileSection,
    handleExportCheckInPdf,
    handleDuplicate,
    handleDelete,
    handleDirectAssetUpload,
    handleSubmit,
    filteredPrograms,
    upcomingCount,
    tbdCount,
    completedCount,
    goToNextSection,
    goToPrevSection
  };
}
