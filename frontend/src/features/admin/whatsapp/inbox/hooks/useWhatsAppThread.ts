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
  const [hasMoreMessages, setHasMoreMessages] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);
  const [sendingMedia, setSendingMedia] = useState(false);
  const [sendingTemplate, setSendingTemplate] = useState(false);
  const [addingNote, setAddingNote] = useState(false);

  const syncCursorRef = useRef<string | null>(null);
  const threadReqSeqRef = useRef(0);
  const lastBusyAtRef = useRef<number>(0);

  const markUserBusy = useCallback(() => {
    lastBusyAtRef.current = Date.now();
  }, []);

  const mergeThreadMessages = useCallback(
    (prev: WhatsappThreadMessage[], updates: WhatsappThreadMessage[]) => {
      if (!updates || updates.length === 0) return prev;
      const byId = new Map<string, WhatsappThreadMessage>();
      for (const m of prev) byId.set(String(m._id), m);
      for (const m of updates) byId.set(String(m._id), m);
      return Array.from(byId.values()).sort(
        (a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime()
      );
    },
    []
  );

  const fetchThread = useCallback(async (isQuiet = false, forceFull = false) => {
    if (!conversationId) {
      setActiveConv(null);
      setMessages([]);
      setNotes([]);
      setHasMoreMessages(false);
      syncCursorRef.current = null;
      return;
    }

    const useDelta = isQuiet && !forceFull && Boolean(syncCursorRef.current);
    const seq = ++threadReqSeqRef.current;
    if (!isQuiet) setLoading(true);

    try {
      const data = await whatsappApi.getConversationDetails(
        conversationId,
        useDelta ? { since: syncCursorRef.current! } : { limit: 60 }
      );
      if (seq !== threadReqSeqRef.current) return;

      if (data.syncCursor) {
        syncCursorRef.current = data.syncCursor;
      } else {
        syncCursorRef.current = new Date().toISOString();
      }

      const conv = data.conversation || null;

      if (useDelta) {
        if (conv) {
          setActiveConv(prev => {
            if (!prev || prev._id !== conv._id) return conv;
            const unchanged =
              prev.status === conv.status &&
              prev.unreadCount === conv.unreadCount &&
              prev.customerServiceWindowExpiresAt === conv.customerServiceWindowExpiresAt &&
              prev.lastInboundAt === conv.lastInboundAt &&
              prev.lastTemplateMessage?.status === conv.lastTemplateMessage?.status &&
              prev.lastTemplateMessage?.createdAt === conv.lastTemplateMessage?.createdAt;
            if (unchanged) return prev;
            return {
              ...prev,
              status: conv.status,
              unreadCount: conv.unreadCount,
              customerServiceWindowExpiresAt: conv.customerServiceWindowExpiresAt,
              isWindowOpen: conv.isWindowOpen,
              lastInboundAt: conv.lastInboundAt,
              lastOutboundAt: conv.lastOutboundAt,
              lastTemplateMessage: conv.lastTemplateMessage
            };
          });
        }
        const deltaMsgs = data.messages || [];
        if (deltaMsgs.length > 0) {
          setMessages(prev => mergeThreadMessages(prev, deltaMsgs));
        }
      } else {
        setActiveConv(conv);
        setNotes(data.notes || []);
        setHasMoreMessages(Boolean(data.hasMoreMessages));
        setMessages(data.messages || []);
      }
    } catch (err: any) {
      if (!isQuiet && seq === threadReqSeqRef.current) {
        console.error('Error loading thread:', err);
        toast.error('Failed to load messages.');
      }
    } finally {
      if (!isQuiet && seq === threadReqSeqRef.current) setLoading(false);
    }
  }, [conversationId, mergeThreadMessages]);

  const loadOlderMessages = useCallback(async () => {
    if (!conversationId || !hasMoreMessages || loadingOlder) return;
    const oldest = messages.find((m) => !m.isInternalNote && !String(m._id).startsWith('temp-'));
    if (!oldest?.createdAt) {
      setHasMoreMessages(false);
      return;
    }

    setLoadingOlder(true);
    try {
      const data = await whatsappApi.getConversationDetails(conversationId, {
        before: oldest.createdAt,
        limit: 50
      });
      setHasMoreMessages(Boolean(data.hasMoreMessages));
      if (data.messages?.length) {
        setMessages(prev => mergeThreadMessages(prev, data.messages));
      }
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load earlier messages.');
    } finally {
      setLoadingOlder(false);
    }
  }, [conversationId, hasMoreMessages, loadingOlder, messages, mergeThreadMessages]);

  // Load immediately when selected conversation changes or section becomes active
  useEffect(() => {
    if (!isActive) return;
    syncCursorRef.current = null;
    setHasMoreMessages(false);
    fetchThread(false, true);
  }, [isActive, fetchThread]);

  // Visibility, activity & idle-aware quiet delta polling while a thread is open
  useEffect(() => {
    if (!conversationId || !isActive) return;
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      if (Date.now() - lastBusyAtRef.current < 2200) return;
      fetchThread(true);
    }, 4500);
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

  // Send GPS Location Pin
  const sendLocation = useCallback(async (payload: {
    latitude: number;
    longitude: number;
    name?: string;
    address?: string;
    replyToMessageId?: string;
  }) => {
    if (!conversationId) return;
    const tempId = `temp-loc-${Date.now()}`;
    const mapsUrl = `https://maps.google.com/?q=${payload.latitude},${payload.longitude}`;
    const optimisticMsg: WhatsappThreadMessage = {
      _id: tempId,
      direction: 'OUTBOUND',
      content: payload.name || payload.address
        ? `📍 ${[payload.name, payload.address].filter(Boolean).join(', ')}`
        : `📍 Location (${payload.latitude.toFixed(5)}, ${payload.longitude.toFixed(5)})`,
      contentType: 'location',
      mediaUrl: mapsUrl,
      locationData: {
        latitude: payload.latitude,
        longitude: payload.longitude,
        name: payload.name || '',
        address: payload.address || ''
      },
      replyToMessageId: payload.replyToMessageId || null,
      status: 'SENDING',
      createdAt: new Date().toISOString(),
      sentAt: new Date().toISOString(),
      executionSource: 'ADMIN_REPLY',
      sentByAdminName: 'You'
    };

    setMessages(prev => [...prev, optimisticMsg]);
    setSendingReply(true);
    try {
      const res = await whatsappApi.sendLocation(conversationId, payload);
      if (res.success && res.message) {
        setMessages(prev => prev.map(m => (m._id === tempId ? res.message! : m)));
        toast.success('Location pin sent!');
        fetchThread(true);
        if (onThreadUpdated) onThreadUpdated();
      } else {
        throw new Error(res.error || 'Failed to send location.');
      }
    } catch (err: any) {
      setMessages(prev => prev.map(m => (m._id === tempId ? { ...m, status: 'FAILED', providerErrorMessage: err.message } : m)));
      toast.error(err.message || 'Failed to send location.');
      throw err;
    } finally {
      setSendingReply(false);
    }
  }, [conversationId, fetchThread, onThreadUpdated]);

  // Toggle Emoji Reaction on a Message
  const reactToMessage = useCallback(async (targetMsg: WhatsappThreadMessage, emoji: string) => {
    if (!conversationId || !targetMsg?.providerMessageId) {
      toast.error('Cannot react to unsynced or note messages.');
      return;
    }

    const previousReactions = targetMsg.reactions || [];
    const existingMine = previousReactions.find(r => r.fromPhone === 'business');
    const nextEmoji = existingMine?.emoji === emoji ? '' : emoji;

    const optimisticReactions = nextEmoji
      ? [
          ...previousReactions.filter(r => r.fromPhone !== 'business'),
          { emoji: nextEmoji, fromPhone: 'business', adminName: 'You', reactedAt: new Date().toISOString() }
        ]
      : previousReactions.filter(r => r.fromPhone !== 'business');

    setMessages(prev =>
      prev.map(m => (m._id === targetMsg._id ? { ...m, reactions: optimisticReactions } : m))
    );

    try {
      const res = await whatsappApi.reactToMessage(conversationId, targetMsg._id, nextEmoji);
      if (res.success && Array.isArray(res.reactions)) {
        setMessages(prev =>
          prev.map(m => (m._id === targetMsg._id ? { ...m, reactions: res.reactions } : m))
        );
      }
    } catch (err: any) {
      setMessages(prev =>
        prev.map(m => (m._id === targetMsg._id ? { ...m, reactions: previousReactions } : m))
      );
      toast.error(err.message || 'Reaction failed (24h window may be closed).');
    }
  }, [conversationId]);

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
    hasMoreMessages,
    loadingOlder,
    loadOlderMessages,
    sendingReply,
    sendingMedia,
    sendingTemplate,
    addingNote,
    sendReply,
    sendMedia,
    sendLocation,
    reactToMessage,
    retryMessage,
    sendTemplate,
    addNote,
    toggleStatus,
    markUserBusy,
    refreshThread: () => fetchThread(false, true)
  };
}
