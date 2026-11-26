/**
 * WhatsApp Controller Facade
 * Decoupled into domain-driven submodules per rules/16-code-restructure-manifest.md.
 * Re-exports all controllers for full backward compatibility across the repository.
 */

// 1. Meta Webhook
export {
  handleVerification,
  handleEvents
} from './webhook/whatsapp-webhook.controller.js';

// 2. Templates (Meta Approved & Custom DB)
export {
  getMetaTemplates,
  sendTestMessage,
  getTemplates,
  createTemplate,
  activateTemplate,
  getActiveTemplate
} from './templates/whatsapp-template.controller.js';

// 3. Lifecycle Dashboard & Reporting
export {
  invalidateEventRegsCommCache,
  getWhatsappLogs,
  getRegistrationTimeline,
  getEventCommunicationDashboard,
  getEventRegistrationsCommunication
} from './lifecycle/communication-dashboard.controller.js';

// 4. Lifecycle Admin & Worker Execution
export {
  calculateEventMidnightIST,
  triggerGalleryReady,
  getPostEventStatus,
  triggerPostEventSend,
  runSchedulerWorker,
  resendMessage,
  retryEventFailedMessages
} from './lifecycle/communication-admin.controller.js';

// 5. Broadcasts & Campaigns
export {
  previewBroadcastAudience,
  createEventBroadcast,
  previewSpecificBroadcast,
  sendSpecificBroadcast,
  getBroadcastOverview,
  getBroadcastLogs,
  launchBroadcastCampaign
} from './broadcasts/whatsapp-broadcast.controller.js';

// 6. Two-Way WhatsApp Support Inbox
export {
  getConversations,
  repairConversationStatuses,
  invalidateConversationStatsCache,
  getConversationStats,
  getConversationDetails,
  replyConversation,
  replyMediaConversation,
  replyLocationConversation,
  reactConversationMessage,
  retryConversationMessage,
  proxyWhatsappMedia,
  templateReplyConversation,
  addConversationNote,
  markConversationAsRead,
  markAllConversationsRead,
  assignConversation,
  updateConversationStatus,
  checkOrCreateConversationByPhone,
  syncHistoricalConversations,
  simulateInboundMessage
} from './conversations/whatsapp-conversation.controller.js';

// 7. Deep WhatsApp Analytics & Meta WABA Health
export {
  getWabaHealth,
  getDeepWhatsappAnalytics
} from './analytics/whatsapp-analytics.controller.js';
