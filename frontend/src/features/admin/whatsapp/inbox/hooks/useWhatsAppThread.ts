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
  onThreadUpdated?: () => void,
  isActive = true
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
  const prevConvSignatureRef = useRef<string>('');
  const threadReqSeqRef = useRef(0);

  const fetchThread = useCallback(async (isQuiet = false) => {
    if (!conversationId) {
      setActiveConv(null);
      setMessages([]);
      setNotes([]);
      return;
    }

    const seq = ++threadReqSeqRef.current;
    if (!isQuiet) setLoading(true);

    try {
      const data = await whatsappApi.getConversationDetails(conversationId);
      if (seq !== threadReqSeqRef.current) return;

      const conv = data.conversation || null;
      const convSig = conv
        ? `${conv._id}:${conv.status}:${conv.isWindowOpen}:${Math.floor((conv.windowRemainingSeconds || 0) / 60)}:${conv.unreadCount}:${conv.lastMessageAt}:${conv.inquiryId || ''}:${(data.notes || []).length}`
        : '';

      if (!isQuiet || convSig !== prevConvSignatureRef.current) {
        prevConvSignatureRef.current = convSig;
        setActiveConv(conv);
        setNotes(data.notes || []);
      }

      const incomingMsgs = data.messages || [];
      const newSignature = incomingMsgs
        .map(m => `${m._id}:${m.status}:${m.mediaUrl || ''}:${m.mediaId || ''}:${m.content || ''}:${m.replyToMessageId || ''}:${m.providerErrorMessage || ''}`)
        .join('|');

      if (!isQuiet || newSignature !== prevMsgSignatureRef.current) {
        prevMsgSignatureRef.current = newSignature;
        setMessages(incomingMsgs);
      }
    } catch (err: any) {
      if (!isQuiet && seq === threadReqSeqRef.current) {
        console.error('Error loading thread:', err);
        toast.error('Failed to load messages.');
      }
    } finally {
      if (!isQuiet && seq === threadReqSeqRef.current) setLoading(false);
    }
  }, [conversationId]);

  // Load immediately when selected conversation changes or section becomes active
  useEffect(() => {
    if (!isActive) return;
    prevMsgSignatureRef.current = '';
    prevConvSignatureRef.current = '';
    fetchThread(false);
  }, [isActive, fetchThread]);

  // Visibility & section-aware quiet polling while a thread is open
  useEffect(() => {
    if (!conversationId || !isActive) return;
    const timer = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        fetchThread(true);
      }
    }, 4000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') fetchThread(true);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [conversationId, isActive, fetchThread]);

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

  // Media Attachment Reply with instant optimistic bubble + draft preservation on error
  const sendMedia = useCallback(async (file: File, caption?: string, replyToMessageId?: string) => {
    if (!conversationId || !file) return;
    const toastId = 'wa-media-send';
    const tempId = `temp-media-${Date.now()}`;
    const lowerName = (file.name || '').toLowerCase();
    const isImgFile = file.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i.test(lowerName);
    const isVidFile = file.type.startsWith('video/') || /\.(mp4|mov|3gp)$/i.test(lowerName);
    const isAudFile = file.type.startsWith('audio/') || /\.(mp3|m4a|aac|ogg|amr)$/i.test(lowerName);
    const localPreviewUrl = isImgFile || isVidFile || isAudFile
      ? URL.createObjectURL(file)
      : undefined;
    const guessedType = isImgFile
      ? 'image'
      : isVidFile
      ? 'video'
      : isAudFile
      ? 'audio'
      : 'document';

    const optimisticMsg: WhatsappThreadMessage = {
      _id: tempId,
      direction: 'OUTBOUND',
      content: caption?.trim() || `[${guessedType.toUpperCase()}]`,
      contentType: guessedType,
      mediaUrl: localPreviewUrl,
      mediaMimeType: file.type,
      mediaCaption: caption?.trim() || file.name,
      replyToMessageId: replyToMessageId || null,
      status: 'SENDING',
      createdAt: new Date().toISOString(),
      sentAt: new Date().toISOString(),
      executionSource: 'ADMIN_REPLY',
      sentByAdminName: 'You'
    };

    setMessages(prev => [...prev, optimisticMsg]);
    setSendingMedia(true);
    toast.loading('Sending attachment...', { id: toastId });
    try {
      const res = await whatsappApi.replyMediaConversation(conversationId, file, caption, replyToMessageId);
      const record = res.messageRecord || res.message;
      if (res.success) {
        toast.success('Attachment sent!', { id: toastId });
        if (record) {
          setMessages(prev =>
            prev.map(m => (m._id === tempId ? { ...record, status: res.status || 'SENT' } : m))
          );
        }
        await fetchThread(true);
        if (onThreadUpdated) onThreadUpdated();
      } else {
        const errText = res.error || record?.lastErrorMessage || 'Failed to send media attachment.';
        setMessages(prev => prev.filter(m => m._id !== tempId));
        throw new Error(errText);
      }
    } catch (err: any) {
      setMessages(prev => prev.filter(m => m._id !== tempId));
      toast.error(err.message || 'Error sending media attachment.', { id: toastId });
      throw err;
    } finally {
      if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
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
