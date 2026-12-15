import React, { useMemo, useRef, useState } from 'react';
import { WhatsappThreadMessage } from '@/services/admin/whatsappApi';
import { parseLocationFromText } from '../utils/locationParser';
import {
  CheckIcon,
  CheckCheckIcon,
  ClockIcon,
  AlertTriangleIcon,
  LockIcon,
  BellIcon,
  MapPinIcon,
  SmileIcon,
  PhoneIcon,
  MessageSquareIcon,
  InfoIcon,
  ExternalLinkIcon
} from '@/components/Icons';
import { ProtectedWhatsappMedia } from './MessageMedia';
interface MessageBubbleProps {
  message: WhatsappThreadMessage;
  customerName?: string;
  quotedMessage?: WhatsappThreadMessage | null;
  isWindowActive?: boolean;
  highlighted?: boolean;
  onReply?: (message: WhatsappThreadMessage) => void;
  onRetry?: (messageId: string) => void;
  onReact?: (message: WhatsappThreadMessage, emoji: string) => void;
  onOpenLightbox?: (url: string, caption?: string) => void;
  onOpenPdf?: (url: string, title?: string) => void;
  onScrollToMessage?: (targetId: string) => void;
  onInspectMessage?: (message: WhatsappThreadMessage) => void;
  onStartChatWithPhone?: (phone: string, name?: string) => void;
}

const QUICK_REACT_EMOJIS = ['👍', '❤️', '😂', '😮', '🙏', '✅'];

export const MessageBubble: React.FC<MessageBubbleProps> = React.memo(({
  message,
  customerName,
  quotedMessage,
  isWindowActive = false,
  highlighted = false,
  onReply,
  onRetry,
  onReact,
  onOpenLightbox,
  onOpenPdf,
  onScrollToMessage,
  onInspectMessage,
  onStartChatWithPhone
}) => {
  const [showReactPicker, setShowReactPicker] = useState(false);
  const [swipeDx, setSwipeDx] = useState(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const isInbound = message.direction === 'INBOUND';
  const isAutomation =
    message.executionSource !== 'ADMIN_REPLY' &&
    message.executionSource !== 'INBOUND_WEBHOOK' &&
    message.executionSource !== 'MANUAL_ADMIN' &&
    Boolean(message.templateName);
  const isManualTemplate =
    message.executionSource === 'MANUAL_ADMIN' && Boolean(message.templateName);
  const isInternalNote = message.isInternalNote;

  const groupedReactions = useMemo(() => {
    const map = new Map<string, { emoji: string; count: number; byBusiness: boolean }>();
    for (const r of message.reactions || []) {
      if (!r.emoji) continue;
      const prev = map.get(r.emoji) || { emoji: r.emoji, count: 0, byBusiness: false };
      prev.count += 1;
      if (r.fromPhone === 'business') prev.byBusiness = true;
      map.set(r.emoji, prev);
    }
    return Array.from(map.values());
  }, [message.reactions]);

  const formatMessageTime = (iso?: string) => {
    if (!iso) return '';
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
  };

  // Mobile Swipe-Right-to-Reply handler (ignores vertical scroll and range inputs)
  const handleTouchStart = (e: React.TouchEvent) => {
    if (!onReply || isInternalNote || e.touches.length !== 1) return;
    const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
    if (tag === 'input' || tag === 'button' || tag === 'a') return;
    touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!touchStartRef.current || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - touchStartRef.current.x;
    const dy = Math.abs(e.touches[0].clientY - touchStartRef.current.y);
    if (dy > 24 && Math.abs(dx) < 28) {
      touchStartRef.current = null;
      setSwipeDx(0);
      return;
    }
    if (dx > 8 && Math.abs(dy) < 28) {
      setSwipeDx(Math.min(54, dx * 0.55));
    }
  };

  const handleTouchEnd = () => {
    if (swipeDx >= 36 && onReply && !isInternalNote) {
      onReply(message);
    }
    touchStartRef.current = null;
    setSwipeDx(0);
  };

  const renderDeliveryStatus = () => {
    if (message.status === 'SENDING') {
      return (
        <span title="Sending to Meta...">
          <ClockIcon className="w-3 h-3 text-rose-200 animate-spin" />
        </span>
      );
    }
    if (message.status === 'READ') {
      return (
        <span className="flex items-center text-sky-300 font-bold" title="Read by customer (Blue Ticks)">
          <CheckCheckIcon className="w-3.5 h-3.5" />
        </span>
      );
    }
    if (message.status === 'DELIVERED') {
      return (
        <span className="flex items-center text-stone-200" title="Delivered to phone">
          <CheckCheckIcon className="w-3.5 h-3.5" />
        </span>
      );
    }
    if (message.status === 'FAILED') {
      return (
        <span className="flex items-center text-red-300" title={message.providerErrorMessage || 'Failed to deliver'}>
          <AlertTriangleIcon className="w-3.5 h-3.5" />
        </span>
      );
    }
    return (
      <span className="flex items-center text-stone-200" title="Sent by Meta">
        <CheckIcon className="w-3.5 h-3.5" />
      </span>
    );
  };

  const renderQuotedSnippet = (outbound: boolean) => {
    if (!quotedMessage && !message.replyToMessageId) return null;
    const targetScrollId = quotedMessage?._id || message.replyToMessageId;
    return (
      <button
        type="button"
        onClick={() => targetScrollId && onScrollToMessage?.(targetScrollId)}
        className={`w-full text-left mb-1.5 px-2.5 py-1.5 rounded-lg border-l-4 text-[11px] cursor-pointer transition-opacity hover:opacity-90 ${
          outbound
            ? 'bg-black/20 border-rose-300 text-rose-100'
            : 'bg-stone-100 border-[#881337] text-stone-700'
        }`}
      >
        <span className="font-extrabold text-[10px] block opacity-85">
          {quotedMessage ? (quotedMessage.direction === 'INBOUND' ? (customerName || 'Attendee') : (quotedMessage.sentByAdminName || 'Staff')) : 'Replied message'}
        </span>
        <p className="truncate text-[10px] opacity-90">
          {quotedMessage?.content || 'Original WhatsApp message'}
        </p>
      </button>
    );
  };

  const renderMediaAttachment = (outbound: boolean) => {
    if (message.contentType === 'location') {
      const coords =
        message.locationData &&
        Number.isFinite(message.locationData.latitude) &&
        Number.isFinite(message.locationData.longitude)
          ? message.locationData
          : (() => {
              const p = parseLocationFromText(message.mediaUrl || message.content || '');
              return p ? { latitude: p.latitude, longitude: p.longitude, name: '', address: '' } : null;
            })();
      const mapsHref =
        message.mediaUrl ||
        (coords ? `https://maps.google.com/?q=${coords.latitude},${coords.longitude}` : null);

      return (
        <div
          className={`my-1 p-2.5 rounded-xl border space-y-1.5 min-w-[200px] ${
            outbound ? 'bg-white/12 border-rose-200/30 text-white' : 'bg-emerald-50/70 border-emerald-200 text-stone-800'
          }`}
        >
          <div className="flex items-start gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0 mt-0.5">
              <MapPinIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-extrabold truncate">
                {coords?.name || 'Shared Location'}
              </p>
              {coords?.address && (
                <p className={`text-[10px] line-clamp-2 ${outbound ? 'text-rose-100/85' : 'text-stone-600'}`}>
                  {coords.address}
                </p>
              )}
              {coords && (
                <span className={`text-[9px] font-mono block mt-0.5 ${outbound ? 'text-rose-200/75' : 'text-emerald-700'}`}>
                  {coords.latitude.toFixed(5)}, {coords.longitude.toFixed(5)}
                </span>
              )}
            </div>
          </div>
          {mapsHref && (
            <a
              href={mapsHref}
              target="_blank"
              rel="noreferrer"
              className={`w-full py-1.5 px-2.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 ${
                outbound ? 'bg-white text-[#881337]' : 'bg-emerald-700 text-white hover:bg-emerald-800'
              }`}
            >
              <ExternalLinkIcon className="w-3 h-3" />
              <span>Open in Google Maps</span>
            </a>
          )}
        </div>
      );
    }

    if (message.contentType === 'contacts' && Array.isArray(message.contactsData) && message.contactsData.length > 0) {
      return (
        <div className="my-1 space-y-1.5 min-w-[200px]">
          {message.contactsData.map((c, cIdx) => {
            const primaryPhone = c.phones?.[0]?.waId || c.phones?.[0]?.phone || '';
            return (
              <div
                key={cIdx}
                className={`p-2.5 rounded-xl border space-y-1.5 ${
                  outbound ? 'bg-white/12 border-rose-200/30 text-white' : 'bg-stone-50 border-stone-200 text-stone-900'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-extrabold truncate">{c.name || 'Shared Contact'}</p>
                  {c.org && <p className="text-[10px] opacity-75 truncate">{c.org}</p>}
                  {primaryPhone && (
                    <p className="text-[11px] font-mono opacity-90">{c.phones?.[0]?.phone || primaryPhone}</p>
                  )}
                </div>
                {primaryPhone && (
                  <div className="flex items-center gap-1.5">
                    {onStartChatWithPhone && (
                      <button
                        type="button"
                        onClick={() => onStartChatWithPhone(primaryPhone, c.name)}
                        className="flex-1 py-1 px-2 rounded-lg bg-[#881337] text-white text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <MessageSquareIcon className="w-3 h-3" />
                        <span>Chat</span>
                      </button>
                    )}
                    <a
                      href={`tel:${primaryPhone}`}
                      className="flex-1 py-1 px-2 rounded-lg bg-white border border-stone-200 text-stone-800 text-[10px] font-bold flex items-center justify-center gap-1"
                    >
                      <PhoneIcon className="w-3 h-3" />
                      <span>Call</span>
                    </a>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      );
    }

    if (message.mediaUrl && ['image', 'video', 'audio', 'document'].includes(message.contentType)) {
      return (
        <div className="my-1">
          <ProtectedWhatsappMedia
            mediaUrl={message.mediaUrl}
            contentType={message.contentType}
            mimeType={message.mediaMimeType}
            filename={message.mediaFilename}
            fileSize={message.mediaSize}
            caption={message.mediaCaption || message.content}
            isOutbound={outbound}
            onOpenLightbox={onOpenLightbox}
            onOpenPdf={onOpenPdf}
          />
        </div>
      );
    }
    return null;
  };

  const renderReactionsBar = (outbound: boolean) => {
    if (groupedReactions.length === 0) return null;
    return (
      <div className={`flex flex-wrap gap-1 mt-1 ${outbound ? 'justify-end' : 'justify-start'}`}>
        {groupedReactions.map(r => (
          <button
            key={r.emoji}
            type="button"
            onClick={() => isWindowActive && onReact?.(message, r.emoji)}
            className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold border shadow-2xs flex items-center gap-0.5 ${
              r.byBusiness
                ? 'bg-rose-50 border-rose-300 text-[#881337]'
                : 'bg-white border-stone-200 text-stone-700'
            } ${isWindowActive ? 'cursor-pointer hover:scale-105 transition-transform' : ''}`}
          >
            <span>{r.emoji}</span>
            {r.count > 1 && <span className="text-[9px]">{r.count}</span>}
          </button>
        ))}
      </div>
    );
  };

  const renderActionButtons = (outbound: boolean) => {
    const canReact = !isInternalNote && Boolean(message.providerMessageId) && isWindowActive && Boolean(onReact);
    return (
      <div className={`relative flex items-center gap-1 shrink-0 ${outbound ? 'flex-row-reverse' : 'flex-row'}`}>
        {onReply && (
          <button
            type="button"
            onClick={() => onReply(message)}
            className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity p-1.5 rounded-full bg-white/90 hover:bg-white border border-stone-200 text-stone-500 hover:text-[#881337] cursor-pointer flex-shrink-0"
            title="Quote & Reply"
            aria-label="Reply to this message"
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 17 4 12 9 7" />
              <path d="M20 18v-2a4 4 0 0 0-4-4H4" />
            </svg>
          </button>
        )}

        {canReact && (
          <button
            type="button"
            onClick={() => setShowReactPicker(p => !p)}
            className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity p-1.5 rounded-full bg-white/90 hover:bg-white border border-stone-200 text-stone-500 hover:text-[#881337] cursor-pointer flex-shrink-0"
            title="React with emoji"
            aria-label="React to message"
          >
            <SmileIcon className="w-3.5 h-3.5" />
          </button>
        )}

        {showReactPicker && canReact && (
          <div
            className={`absolute bottom-9 z-30 bg-white border border-stone-200 rounded-full px-1.5 py-1 shadow-lg flex items-center gap-1 ${
              outbound ? 'right-0' : 'left-0'
            }`}
          >
            {QUICK_REACT_EMOJIS.map(em => (
              <button
                key={em}
                type="button"
                onClick={() => {
                  setShowReactPicker(false);
                  onReact?.(message, em);
                }}
                className="w-7 h-7 rounded-full hover:bg-stone-100 flex items-center justify-center text-sm cursor-pointer"
              >
                {em}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  const hasMediaAttachment = Boolean(
    message.mediaUrl && ['image', 'video', 'audio', 'document', 'location'].includes(message.contentType)
  );
  const trimmedContent = (message.content || '').trim();
  const isMediaPlaceholderText =
    hasMediaAttachment && /^\[(IMAGE|AUDIO|VIDEO|DOCUMENT|STICKER)(?::[^\]]+)?\]$/i.test(trimmedContent);

  const highlightRingClass = highlighted ? 'ring-2 ring-amber-400 bg-amber-100/40 rounded-2xl transition-all' : '';

  // 1. Internal Staff Note
  if (isInternalNote) {
    return (
      <div
        id={`wa-msg-${message._id}`}
        style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 76px' }}
        className="flex justify-center my-2 select-none w-full"
      >
        <div className="max-w-md w-full bg-amber-50/95 border border-amber-200 rounded-2xl p-3 text-xs shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-[10px] font-extrabold text-amber-900 uppercase gap-2">
            <span className="flex items-center gap-1">
              <LockIcon className="w-3 h-3 text-amber-700" />
              <span>Internal Staff Note &bull; {message.sentByAdminName || 'Staff'}</span>
            </span>
            <span className="text-amber-700 font-mono">
              {formatMessageTime(message.createdAt)}
            </span>
          </div>
          <p className="text-amber-950 font-medium whitespace-pre-wrap break-words leading-relaxed">
            {message.content}
          </p>
        </div>
      </div>
    );
  }

  // 2. Lifecycle Automation / Template Card
  if (isAutomation) {
    return (
      <div
        id={`wa-msg-${message._id}`}
        data-provider-id={message.providerMessageId || ''}
        style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 120px' }}
        className={`flex justify-center my-2 select-none w-full ${highlightRingClass}`}
      >
        <div className="max-w-md w-full bg-white border border-stone-200 rounded-2xl p-3.5 shadow-2xs space-y-2 text-xs">
          <div className="flex items-center justify-between pb-1.5 border-b border-stone-100 gap-1.5 min-w-0">
            <div className="flex items-center gap-1.5 text-[10px] font-extrabold text-[#881337] uppercase tracking-wider truncate min-w-0">
              <BellIcon className="w-3.5 h-3.5 text-[#881337] shrink-0" />
              <span className="truncate">
                {message.messageType === 'payment_confirmation'
                  ? 'Confirmed Pass Delivery'
                  : message.messageType === 'invitation'
                  ? 'Personalized Invitation'
                  : message.messageType === 'reminder'
                  ? 'Pass Reminder'
                  : message.messageType === 'marketing_broadcast'
                  ? 'Broadcast Invitation'
                  : 'WhatsApp Notification'}
              </span>
            </div>
            <span className="text-[10px] font-mono text-stone-500 font-bold truncate shrink-0 max-w-[110px] sm:max-w-[150px]">
              {message.templateName}
            </span>
          </div>

          <p className="text-stone-800 text-[11px] font-medium whitespace-pre-wrap break-words leading-relaxed">
            {message.content || `Template dispatched: ${message.templateName}`}
          </p>

          {renderReactionsBar(false)}

          <div className="flex items-center justify-between pt-1 border-t border-stone-100 text-[10px] text-stone-500 font-mono">
            <span>{formatMessageTime(message.sentAt || message.createdAt)}</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onInspectMessage?.(message)}
                className={`font-semibold uppercase text-[9px] flex items-center gap-1 cursor-pointer hover:underline ${
                  message.status === 'READ'
                    ? 'text-sky-600'
                    : message.status === 'DELIVERED'
                    ? 'text-emerald-600'
                    : message.status === 'FAILED'
                    ? 'text-rose-600'
                    : 'text-stone-600'
                }`}
                title="View Meta delivery details"
              >
                <span>{message.status}</span>
                <InfoIcon className="w-3 h-3 opacity-70" />
              </button>
              {message.status === 'FAILED' && onRetry && (
                <button
                  type="button"
                  onClick={() => onRetry(message._id)}
                  className="px-1.5 py-0.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded font-bold text-[9px] cursor-pointer"
                >
                  Retry
                </button>
              )}
            </div>
          </div>
          {message.status === 'FAILED' && message.providerErrorMessage && (
            <p className="text-[10px] text-rose-700 bg-rose-50 px-2 py-1 rounded-lg font-medium">
              {message.providerErrorMessage}
            </p>
          )}
        </div>
      </div>
    );
  }

  // 3. Inbound Attendee Message (Left Aligned Crisp White Bubble)
  if (isInbound) {
    return (
      <div
        id={`wa-msg-${message._id}`}
        data-provider-id={message.providerMessageId || ''}
        style={{
          contentVisibility: 'auto',
          containIntrinsicSize: 'auto 84px',
          transform: swipeDx > 0 ? `translateX(${swipeDx}px)` : undefined
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className={`group flex items-end gap-1.5 max-w-[90%] sm:max-w-[75%] my-1.5 mr-auto min-w-0 transition-transform duration-100 ${highlightRingClass}`}
      >
        <div className="min-w-0 max-w-full">
          <div className="bg-white p-3 sm:p-3.5 rounded-2xl rounded-tl-xs shadow-2xs border border-stone-200/90 space-y-1 min-w-0 max-w-full">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-black text-[#881337] block">
                {customerName || 'Attendee'}
              </span>
            </div>
            {renderQuotedSnippet(false)}
            {renderMediaAttachment(false)}
            {message.content && message.contentType !== 'location' && message.contentType !== 'contacts' && !isMediaPlaceholderText && (
              <p className="text-[13px] text-stone-900 whitespace-pre-wrap break-words [overflow-wrap:anywhere] leading-relaxed font-medium">
                {message.content}
              </p>
            )}
            <span className="text-[9px] text-stone-400 block text-right font-mono mt-0.5">
              {formatMessageTime(message.receivedAt || message.createdAt)}
            </span>
          </div>
          {renderReactionsBar(false)}
        </div>
        {renderActionButtons(false)}
      </div>
    );
  }

  // 4. Outbound Operator Reply or Manual Template (Right Aligned Deep Maroon Bubble)
  return (
    <div
      id={`wa-msg-${message._id}`}
      data-provider-id={message.providerMessageId || ''}
      style={{
        contentVisibility: 'auto',
        containIntrinsicSize: 'auto 88px',
        transform: swipeDx > 0 ? `translateX(${swipeDx}px)` : undefined
      }}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className={`group flex items-end justify-end gap-1.5 max-w-[90%] sm:max-w-[75%] my-1.5 ml-auto min-w-0 transition-transform duration-100 ${highlightRingClass}`}
    >
      {renderActionButtons(true)}
      <div className="min-w-0 max-w-full">
        <div className="bg-[#881337] text-white p-3 sm:p-3.5 rounded-2xl rounded-tr-xs shadow-xs space-y-1 min-w-0 max-w-full">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-extrabold text-rose-200 block truncate">
              {message.sentByAdminName || 'Staff Support'}
            </span>
            {isManualTemplate && (
              <span className="text-[9px] font-mono bg-white/15 px-1.5 py-0.2 rounded text-rose-100">
                Template
              </span>
            )}
          </div>
          {renderQuotedSnippet(true)}
          {renderMediaAttachment(true)}
          {message.content && message.contentType !== 'location' && !isMediaPlaceholderText && (
            <p className="text-[13px] whitespace-pre-wrap break-words [overflow-wrap:anywhere] leading-relaxed text-white font-medium">
              {message.content}
            </p>
          )}
          {message.status === 'FAILED' && (
            <div className="mt-1 pt-1 border-t border-rose-300/30 flex items-center justify-between gap-2 text-[10px] text-rose-100">
              <span className="truncate">{message.providerErrorMessage || 'Delivery failed'}</span>
              {onRetry && !message._id.startsWith('temp-') && (
                <button
                  type="button"
                  onClick={() => onRetry(message._id)}
                  className="px-2 py-0.5 rounded bg-white text-[#881337] font-bold text-[10px] shrink-0 cursor-pointer"
                >
                  Retry
                </button>
              )}
            </div>
          )}
          <button
            type="button"
            onClick={() => onInspectMessage?.(message)}
            className="w-full flex items-center justify-end gap-1 text-[9px] text-rose-200/80 hover:text-white font-mono mt-0.5 cursor-pointer"
            title="Inspect Meta delivery timeline"
          >
            <span>{formatMessageTime(message.sentAt || message.createdAt)}</span>
            <span className="ml-1">{renderDeliveryStatus()}</span>
          </button>
        </div>
        {renderReactionsBar(true)}
      </div>
    </div>
  );
});
MessageBubble.displayName = 'MessageBubble';
