import { useState, useCallback } from 'react';
import { whatsappApi } from '../../../../services/admin/whatsappApi';
import {
  BroadcastAudience,
  BroadcastPreviewResult,
  PostEventStatusResult,
  SpecificBroadcastMode,
  SpecificBroadcastPreviewResult
} from '../types';
import toast from 'react-hot-toast';

interface UseWhatsAppBroadcastsOptions {
  selectedEventId: string;
  onRefresh?: () => void;
}

export const useWhatsAppBroadcasts = ({ selectedEventId, onRefresh }: UseWhatsAppBroadcastsOptions) => {
  // 1. Broadcast Modal State
  const [showBroadcastModal, setShowBroadcastModal] = useState(false);
  const [broadcastAudience, setBroadcastAudience] = useState<BroadcastAudience>('ALL_CONFIRMED');
  const [broadcastTemplateKey, setBroadcastTemplateKey] = useState('edkl_event_update_v1');
  const [broadcastCustomMsg, setBroadcastCustomMsg] = useState('');
  const [broadcastPreview, setBroadcastPreview] = useState<BroadcastPreviewResult | null>(null);
  const [previewingBroadcast, setPreviewingBroadcast] = useState(false);
  const [sendingBroadcast, setSendingBroadcast] = useState(false);

  // 2. Post-Event Communication Modal State
  const [showPostEventModal, setShowPostEventModal] = useState(false);
  const [postEventStatus, setPostEventStatus] = useState<PostEventStatusResult | null>(null);
  const [loadingPostEventStatus, setLoadingPostEventStatus] = useState(false);
  const [sendingPostEvent, setSendingPostEvent] = useState(false);
  const [postEventGalleryUrl, setPostEventGalleryUrl] = useState('https://www.ekdujekeliye.in/gallery');

  // 3. Specific Bulk Numbers Modal State
  const [showSpecificBroadcastModal, setShowSpecificBroadcastModal] = useState(false);
  const [rawSpecificNumbers, setRawSpecificNumbers] = useState('');
  const [specificBroadcastMode, setSpecificBroadcastMode] = useState<SpecificBroadcastMode>('TEMPLATE');
  const [specificBroadcastTemplate, setSpecificBroadcastTemplate] = useState('edkl_event_update_v1');
  const [specificBroadcastMessage, setSpecificBroadcastMessage] = useState('');
  const [specificPreviewData, setSpecificPreviewData] = useState<SpecificBroadcastPreviewResult | null>(null);
  const [loadingSpecificPreview, setLoadingSpecificPreview] = useState(false);
  const [sendingSpecificBroadcast, setSendingSpecificBroadcast] = useState(false);

  // Preview Broadcast Audience
  const handlePreviewBroadcast = useCallback(
    async (audienceOverride?: BroadcastAudience) => {
      if (!selectedEventId) return;
      try {
        setPreviewingBroadcast(true);
        const res = await whatsappApi.previewBroadcast(selectedEventId, audienceOverride || broadcastAudience);
        setBroadcastPreview(res);
      } catch (err) {
        console.error('Failed to preview broadcast audience:', err);
      } finally {
        setPreviewingBroadcast(false);
      }
    },
    [selectedEventId, broadcastAudience]
  );

  // Launch Broadcast
  const handleSendBroadcast = useCallback(async () => {
    if (!selectedEventId || !broadcastTemplateKey) return;
    if (!confirm(`Confirm launching broadcast to ${broadcastPreview?.finalRecipientCount || 0} recipients?`)) return;
    try {
      setSendingBroadcast(true);
      const res = await whatsappApi.sendBroadcast({
        eventId: selectedEventId,
        audience: broadcastAudience,
        templateKey: broadcastTemplateKey,
        customMessage: broadcastCustomMsg
      });
      toast.success(`Broadcast queued (${res.queuedCount} messages scheduled).`);
      setShowBroadcastModal(false);
      if (onRefresh) onRefresh();
    } catch (err: any) {
      toast.error(`Broadcast failed: ${err.message || 'Error'}`);
    } finally {
      setSendingBroadcast(false);
    }
  }, [selectedEventId, broadcastTemplateKey, broadcastPreview, broadcastAudience, broadcastCustomMsg, onRefresh]);

  // Open Post-Event Communication Modal & Check Midnight Readiness
  const handleOpenPostEventModal = useCallback(async () => {
    if (!selectedEventId || selectedEventId === 'all') {
      toast.error('Please select a specific event slot first.');
      return;
    }
    setShowPostEventModal(true);
    setLoadingPostEventStatus(true);
    try {
      const res = await whatsappApi.getPostEventStatus(selectedEventId);
      setPostEventStatus(res);
      if (res.defaultGalleryUrl) setPostEventGalleryUrl(res.defaultGalleryUrl);
    } catch (err: any) {
      toast.error(err.message || 'Failed to fetch post-event readiness status');
    } finally {
      setLoadingPostEventStatus(false);
    }
  }, [selectedEventId]);

  // Dispatch Combined Post-Event Memories + Feedback
  const handleSendPostEvent = useCallback(async () => {
    if (!selectedEventId) return;
    if (!confirm('Confirm dispatching combined memories + feedback WhatsApp to all PRESENT attendees?')) return;
    setSendingPostEvent(true);
    try {
      const res = await whatsappApi.triggerPostEventSend(selectedEventId, {
        galleryUrl: postEventGalleryUrl,
        forceSend: false
      });
      toast.success(res.message || 'Post-event communications queued successfully.');
      setShowPostEventModal(false);
      if (onRefresh) onRefresh();
    } catch (err: any) {
      toast.error(err.message || 'Failed to dispatch post-event communications');
    } finally {
      setSendingPostEvent(false);
    }
  }, [selectedEventId, postEventGalleryUrl, onRefresh]);

  // Preview Specific Numbers Bulk Audience
  const handlePreviewSpecific = useCallback(async () => {
    if (!selectedEventId || selectedEventId === 'all') {
      toast.error('Please select an event slot first.');
      return;
    }
    if (!rawSpecificNumbers.trim()) {
      toast.error('Please enter at least one phone number.');
      return;
    }
    setLoadingSpecificPreview(true);
    try {
      const res = await whatsappApi.previewSpecificBroadcast({
        eventId: selectedEventId,
        rawNumbers: rawSpecificNumbers,
        messageMode: specificBroadcastMode,
        templateKey: specificBroadcastTemplate
      });
      setSpecificPreviewData(res);
    } catch (err: any) {
      toast.error(err.message || 'Failed to preview audience');
    } finally {
      setLoadingSpecificPreview(false);
    }
  }, [selectedEventId, rawSpecificNumbers, specificBroadcastMode, specificBroadcastTemplate]);

  // Dispatch Specific Bulk Broadcast
  const handleSendSpecific = useCallback(async () => {
    if (!selectedEventId) return;
    if (!specificPreviewData || specificPreviewData.eligibleCount === 0) {
      toast.error('No eligible recipients to send to.');
      return;
    }
    if (!confirm(`Confirm sending to ${specificPreviewData.eligibleCount} recipients?`)) return;
    setSendingSpecificBroadcast(true);
    try {
      const res = await whatsappApi.sendSpecificBroadcast({
        eventId: selectedEventId,
        rawNumbers: rawSpecificNumbers,
        messageMode: specificBroadcastMode,
        templateKey: specificBroadcastTemplate,
        customMessage: specificBroadcastMessage
      });
      toast.success(res.message || 'Broadcast queued successfully.');
      setShowSpecificBroadcastModal(false);
      setRawSpecificNumbers('');
      setSpecificPreviewData(null);
      if (onRefresh) onRefresh();
    } catch (err: any) {
      toast.error(err.message || 'Failed to dispatch broadcast');
    } finally {
      setSendingSpecificBroadcast(false);
    }
  }, [
    selectedEventId,
    specificPreviewData,
    rawSpecificNumbers,
    specificBroadcastMode,
    specificBroadcastTemplate,
    specificBroadcastMessage,
    onRefresh
  ]);

  return {
    // Broadcast Modal
    showBroadcastModal,
    setShowBroadcastModal,
    broadcastAudience,
    setBroadcastAudience,
    broadcastTemplateKey,
    setBroadcastTemplateKey,
    broadcastCustomMsg,
    setBroadcastCustomMsg,
    broadcastPreview,
    previewingBroadcast,
    handlePreviewBroadcast,
    sendingBroadcast,
    handleSendBroadcast,

    // Post-Event Modal
    showPostEventModal,
    setShowPostEventModal,
    postEventStatus,
    loadingPostEventStatus,
    sendingPostEvent,
    postEventGalleryUrl,
    setPostEventGalleryUrl,
    handleOpenPostEventModal,
    handleSendPostEvent,

    // Specific Numbers Modal
    showSpecificBroadcastModal,
    setShowSpecificBroadcastModal,
    rawSpecificNumbers,
    setRawSpecificNumbers,
    specificBroadcastMode,
    setSpecificBroadcastMode,
    specificBroadcastTemplate,
    setSpecificBroadcastTemplate,
    specificBroadcastMessage,
    setSpecificBroadcastMessage,
    specificPreviewData,
    setSpecificPreviewData,
    loadingSpecificPreview,
    sendingSpecificBroadcast,
    handlePreviewSpecific,
    handleSendSpecific
  };
};
