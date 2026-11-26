import { useState, useEffect, useCallback, useRef } from 'react';
import {
  whatsappApi,
  WhatsappConversationItem,
  WhatsappThreadMessage,
  ConversationNote
} from '@/services/admin/whatsappApi';
import toast from 'react-hot-toast';

export function useWhatsAppThread(
  conversationId: string | null,
  onThreadUpdated?: () => void
) {
  const [activeConv, setActiveConv] = useState<WhatsappConversationItem | null>(null);
  const [messages, setMessages] = useState<WhatsappThreadMessage[]>([]);
  const [notes, setNotes] = useState<ConversationNote[]>([]);
  const [loading, setLoading] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);
  const [sendingMedia, setSendingMedia] = useState(false);
  const [sendingTemplate, setSendingTemplate] = useState(false);
  const [addingNote, setAddingNote] = useState(false);

  // Track previous message IDs & states to avoid unnecessary re-renders while catching receipt/media/note changes
  const prevMsgSignatureRef = useRef<string>('');

  const fetchThread = useCallback(async (isQuiet = false) => {
    if (!conversationId) {
      setActiveConv(null);
      setMessages([]);
      setNotes([]);
      return;
    }

    if (!isQuiet) setLoading(true);

    try {
      const data = await whatsappApi.getConversationDetails(conversationId);
      setActiveConv(data.conversation || null);
      setNotes(data.notes || []);

      const incomingMsgs = data.messages || [];
      const newSignature = incomingMsgs
        .map(m => `${m._id}:${m.status}:${m.mediaUrl || ''}:${m.providerErrorMessage || ''}`)
        .join('|');

      if (!isQuiet || newSignature !== prevMsgSignatureRef.current) {
        prevMsgSignatureRef.current = newSignature;
        setMessages(incomingMsgs);
      }
    } catch (err: any) {
      if (!isQuiet) {
        console.error('Error loading thread:', err);
        toast.error('Failed to load messages.');
      }
    } finally {
      if (!isQuiet) setLoading(false);
    }
  }, [conversationId]);

  // Load immediately when selected conversation changes
  useEffect(() => {
    prevMsgSignatureRef.current = '';
    fetchThread(false);
  }, [fetchThread]);

  // Visibility-aware quiet polling while a thread is open (every 3 seconds for live WhatsApp feel)
  useEffect(() => {
    if (!conversationId) return;
    const timer = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        fetchThread(true);
      }
    }, 3000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') fetchThread(true);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [conversationId, fetchThread]);

  // Optimistic Reply (with optional quote-reply context)
  const sendReply = useCallback(async (text: string, replyToMessageId?: string) => {
    if (!conversationId || !text.trim()) return;

    const trimmed = text.trim();
    const tempId = `temp-${Date.now()}`;
    const optimisticMsg: WhatsappThreadMessage = {
      _id: tempId,
      direction: 'OUTBOUND',
      content: trimmed,
      contentType: 'text',
      replyToMessageId: replyToMessageId || null,
      status: 'SENDING',
      createdAt: new Date().toISOString(),
      sentAt: new Date().toISOString(),
      executionSource: 'ADMIN_REPLY',
      sentByAdminName: 'You'
    };

    setMessages(prev => [...prev, optimisticMsg]);
    setSendingReply(true);

    try {
      const res = await whatsappApi.replyConversation(conversationId, trimmed, replyToMessageId);
      const record = res.messageRecord || res.message;

      if (res.success) {
        setMessages(prev =>
          prev.map(m => (m._id === tempId ? { ...(record || optimisticMsg), status: res.status || 'SENT' } : m))
        );
        fetchThread(true);
        if (onThreadUpdated) onThreadUpdated();
      } else {
        const errText = res.error || record?.lastErrorMessage || 'Failed to dispatch reply.';
        setMessages(prev =>
          prev.map(m =>
            m._id === tempId
              ? { ...(record || m), status: 'FAILED', providerErrorMessage: errText, providerErrorCode: res.code }
              : m
          )
        );
        toast.error(errText);
      }
    } catch (err: any) {
      setMessages(prev =>
        prev.map(m => (m._id === tempId ? { ...m, status: 'FAILED', providerErrorMessage: err.message } : m))
      );
      toast.error(err.message || 'Error sending message.');
    } finally {
      setSendingReply(false);
    }
  }, [conversationId, fetchThread, onThreadUpdated]);

  // Media Attachment Reply
  const sendMedia = useCallback(async (file: File, caption?: string, replyToMessageId?: string) => {
    if (!conversationId || !file) return;
    const toastId = 'wa-media-send';
    setSendingMedia(true);
    toast.loading('Uploading & sending attachment...', { id: toastId });
    try {
      const res = await whatsappApi.replyMediaConversation(conversationId, file, caption, replyToMessageId);
      if (res.success) {
        toast.success('Attachment sent!', { id: toastId });
        await fetchThread(true);
        if (onThreadUpdated) onThreadUpdated();
      } else {
        throw new Error(res.error || 'Failed to send media attachment.');
      }
    } catch (err: any) {
      toast.error(err.message || 'Error sending media attachment.', { id: toastId });
    } finally {
      setSendingMedia(false);
    }
  }, [conversationId, fetchThread, onThreadUpdated]);

  // Retry Failed Message
  const retryMessage = useCallback(async (messageId: string) => {
    if (!conversationId || !messageId) return;
    const toastId = `wa-retry-${messageId}`;
    toast.loading('Retrying message...', { id: toastId });
    try {
      const res = await whatsappApi.retryConversationMessage(conversationId, messageId);
      if (res.success) {
        toast.success('Message resent successfully!', { id: toastId });
        await fetchThread(true);
        if (onThreadUpdated) onThreadUpdated();
      } else {
        throw new Error(res.error || res.message || 'Retry failed.');
      }
    } catch (err: any) {
      toast.error(err.message || 'Error retrying message.', { id: toastId });
    }
  }, [conversationId, fetchThread, onThreadUpdated]);

  // Send Approved Meta Template
  const sendTemplate = useCallback(async (
    templateKey: string,
    parameters?: Record<string, string>
  ) => {
    if (!conversationId) return;

    setSendingTemplate(true);
    try {
      const res = await whatsappApi.templateReplyConversation(conversationId, templateKey, parameters);
      if (res.success) {
        toast.success('Template message dispatched successfully!');
        await fetchThread(true);
        if (onThreadUpdated) onThreadUpdated();
      } else {
        throw new Error(res.error || res.message || 'Failed to dispatch template.');
      }
    } catch (err: any) {
      toast.error(err.message || 'Error sending template.');
      throw err;
    } finally {
      setSendingTemplate(false);
    }
  }, [conversationId, fetchThread, onThreadUpdated]);

  // Add Internal Note
  const addNote = useCallback(async (text: string) => {
    if (!conversationId || !text.trim()) return;

    setAddingNote(true);
    try {
      const res = await whatsappApi.addConversationNote(conversationId, text.trim());
      if (res.success) {
        toast.success('Internal note recorded.');
        await fetchThread(true);
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to save note.');
    } finally {
      setAddingNote(false);
    }
  }, [conversationId, fetchThread]);

  // Toggle Status (Open / Closed)
  const toggleStatus = useCallback(async () => {
    if (!conversationId || !activeConv) return;
    const nextStatus = activeConv.status === 'OPEN' ? 'CLOSED' : 'OPEN';

    try {
      const res = await whatsappApi.updateConversationStatus(conversationId, nextStatus);
      if (res.success) {
        setActiveConv(prev => (prev ? { ...prev, status: nextStatus } : null));
        toast.success(`Conversation marked as ${nextStatus}.`);
        if (onThreadUpdated) onThreadUpdated();
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to update conversation status.');
    }
  }, [conversationId, activeConv, onThreadUpdated]);

  return {
    activeConv,
    messages,
    notes,
    loading,
    sendingReply,
    sendingMedia,
    sendingTemplate,
    addingNote,
    sendReply,
    sendMedia,
    retryMessage,
    sendTemplate,
    addNote,
    toggleStatus,
    refreshThread: () => fetchThread(false)
  };
}
