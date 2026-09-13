/**
 * WhatsApp Conversation Service
 * Manages thread state, self-healing status repairs, and cache management for the 2-way inbox.
 */
import mongoose from 'mongoose';
import { WhatsappConversation } from '../../../models/WhatsappConversation.js';
import { WhatsappMessage } from '../../../models/WhatsappMessage.js';
import { Registration } from '../../../models/Registration.js';
import { normalizePhoneNumber, hashPhoneNumber, maskPhoneNumber } from '../../../integrations/whatsapp/whatsapp.service.js';

let conversationStatsCache = { data: null, etag: '', expiry: 0 };
let hasRanInitialStatusRepair = false;

export function invalidateConversationStatsCache() {
  conversationStatsCache = { data: null, etag: '', expiry: 0 };
}

export function getCachedStats() {
  return conversationStatsCache;
}

export function setCachedStats(data, etag, expiry) {
  conversationStatsCache = { data, etag, expiry };
}

export function getHasRanInitialStatusRepair() {
  return hasRanInitialStatusRepair;
}

export function setHasRanInitialStatusRepair(value) {
  hasRanInitialStatusRepair = value;
}

/**
 * Self-healing repair: Ensure pure automated outbound dispatches without any customer reply,
 * unread count, or staff notes are marked CLOSED so they do not falsely inflate open support tickets.
 */
export async function repairConversationStatuses() {
  try {
    const res = await WhatsappConversation.updateMany(
      {
        lastInboundAt: null,
        unreadCount: { $lte: 0 },
        $or: [
          { notes: { $exists: false } },
          { notes: { $size: 0 } }
        ],
        status: 'OPEN'
      },
      { $set: { status: 'CLOSED' } }
    );
    if (res.modifiedCount > 0) {
      console.log(`[WhatsApp Inbox] Repaired ${res.modifiedCount} automated outbound conversations to 'CLOSED'.`);
      invalidateConversationStatsCache();
    }
  } catch (err) {
    console.warn('[WhatsApp Inbox] Status repair warning:', err.message);
  }
}
