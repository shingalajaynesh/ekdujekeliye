import { Router } from 'express';
import multer from 'multer';
import {
  handleVerification,
  handleEvents
} from './webhook/whatsapp-webhook.controller.js';
import {
  getMetaTemplates,
  sendTestMessage,
  getTemplates,
  createTemplate,
  activateTemplate
} from './templates/whatsapp-template.controller.js';
import {
  getWhatsappLogs,
  getRegistrationTimeline,
  getEventCommunicationDashboard,
  getEventRegistrationsCommunication
} from './lifecycle/communication-dashboard.controller.js';
import {
  triggerGalleryReady,
  getPostEventStatus,
  triggerPostEventSend,
  runSchedulerWorker,
  resendMessage,
  retryEventFailedMessages
} from './lifecycle/communication-admin.controller.js';
import {
  previewBroadcastAudience,
  createEventBroadcast,
  previewSpecificBroadcast,
  sendSpecificBroadcast,
  getBroadcastOverview,
  getBroadcastLogs,
  launchBroadcastCampaign
} from './broadcasts/whatsapp-broadcast.controller.js';
import {
  getConversations,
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
import {
  getWabaHealth,
  getDeepWhatsappAnalytics
} from './analytics/whatsapp-analytics.controller.js';
import { requireAuth, requireSuperAuth, requireCronAuth, requireFeature, requireEventScope, requireAllEventsAccess } from '../../middleware/auth.js';

const inboxMediaUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 }
});

export const whatsappRouter = Router();

// Meta Webhook (GET subscription verify, POST inbound events)
whatsappRouter.get('/webhook', handleVerification);
whatsappRouter.post('/webhook', handleEvents);

// Deep Analytics & Live Meta WABA Health
whatsappRouter.get('/analytics/waba-health', requireFeature('whatsapp'), getWabaHealth);
whatsappRouter.get('/analytics/deep', requireFeature('whatsapp'), requireEventScope, getDeepWhatsappAnalytics);

// Two-Way WhatsApp Support Inbox (Requires whatsapp_inbox toggle ON for this number)
whatsappRouter.get('/conversations/stats', requireFeature('whatsapp_inbox'), getConversationStats);
whatsappRouter.get('/conversations', requireFeature('whatsapp_inbox'), getConversations);
whatsappRouter.post('/conversations/mark-all-read', requireFeature('whatsapp_inbox'), markAllConversationsRead);
whatsappRouter.post('/conversations/check-phone', requireFeature('whatsapp_inbox'), checkOrCreateConversationByPhone);
whatsappRouter.post('/conversations/sync', requireFeature('whatsapp_inbox'), syncHistoricalConversations);
whatsappRouter.post('/simulate-inbound', requireFeature('whatsapp_inbox'), simulateInboundMessage);
whatsappRouter.get('/media/:mediaId', requireFeature('whatsapp_inbox'), proxyWhatsappMedia);
whatsappRouter.get('/conversations/:conversationId', requireFeature('whatsapp_inbox'), getConversationDetails);
whatsappRouter.post('/conversations/:conversationId/reply', requireFeature('whatsapp_inbox'), replyConversation);
whatsappRouter.post('/conversations/:conversationId/media', requireFeature('whatsapp_inbox'), inboxMediaUpload.single('file'), replyMediaConversation);
whatsappRouter.post('/conversations/:conversationId/location', requireFeature('whatsapp_inbox'), replyLocationConversation);
whatsappRouter.post('/conversations/:conversationId/react', requireFeature('whatsapp_inbox'), reactConversationMessage);
whatsappRouter.post('/conversations/:conversationId/messages/:messageId/retry', requireFeature('whatsapp_inbox'), retryConversationMessage);
whatsappRouter.post('/conversations/:conversationId/template-reply', requireFeature('whatsapp_inbox'), templateReplyConversation);
whatsappRouter.post('/conversations/:conversationId/notes', requireFeature('whatsapp_inbox'), addConversationNote);
whatsappRouter.post('/conversations/:conversationId/read', requireFeature('whatsapp_inbox'), markConversationAsRead);
whatsappRouter.patch('/conversations/:conversationId/assign', requireFeature('whatsapp_inbox'), assignConversation);
whatsappRouter.patch('/conversations/:conversationId/status', requireFeature('whatsapp_inbox'), updateConversationStatus);

// Meta Approved Templates & Live Test Tool
whatsappRouter.get('/meta-templates', requireFeature('whatsapp'), getMetaTemplates);
whatsappRouter.post('/send-test', requireFeature('whatsapp'), requireFeature('send_pass'), sendTestMessage);
whatsappRouter.get('/logs', requireFeature('whatsapp'), requireEventScope, getWhatsappLogs);

// Communication Timeline, Dashboard & Manual Operations
whatsappRouter.get('/timeline/:inquiryId', requireAuth, getRegistrationTimeline);
whatsappRouter.get('/dashboard/events/:eventId', requireFeature('whatsapp'), requireEventScope, getEventCommunicationDashboard);
whatsappRouter.get('/dashboard/events/:eventId/registrations', requireFeature('whatsapp'), requireEventScope, getEventRegistrationsCommunication);
whatsappRouter.post('/broadcasts/preview', requireFeature('whatsapp_broadcast'), requireEventScope, previewBroadcastAudience);
whatsappRouter.post('/broadcasts', requireFeature('whatsapp_broadcast'), requireEventScope, createEventBroadcast);
whatsappRouter.post('/broadcasts/specific-preview', requireFeature('whatsapp_broadcast'), previewSpecificBroadcast);
whatsappRouter.post('/broadcasts/specific-send', requireFeature('whatsapp_broadcast'), sendSpecificBroadcast);
whatsappRouter.get('/events/:eventId/post-event-status', requireFeature('whatsapp'), requireEventScope, getPostEventStatus);
whatsappRouter.post('/events/:eventId/post-event-send', requireFeature('whatsapp'), requireEventScope, requireFeature('send_pass'), triggerPostEventSend);
whatsappRouter.post('/events/:eventId/gallery-ready', requireFeature('whatsapp'), requireEventScope, requireFeature('send_pass'), triggerGalleryReady);
whatsappRouter.post('/resend', requireFeature('whatsapp'), requireFeature('send_pass'), resendMessage);
whatsappRouter.post('/events/:eventId/retry-failed', requireFeature('whatsapp'), requireEventScope, requireFeature('send_pass'), retryEventFailedMessages);
whatsappRouter.post('/retry-failed', requireFeature('whatsapp'), requireEventScope, requireFeature('send_pass'), retryEventFailedMessages);
whatsappRouter.post('/run-worker', requireCronAuth, runSchedulerWorker);
whatsappRouter.post('/run-worker-admin', requireSuperAuth, runSchedulerWorker);

// Template Management (Custom DB Templates)
whatsappRouter.get('/templates', requireFeature('whatsapp'), getTemplates);
whatsappRouter.post('/templates', requireFeature('whatsapp'), createTemplate);
whatsappRouter.post('/templates/:id/use', requireFeature('whatsapp'), activateTemplate);

// WhatsApp Marketing Broadcast & Campaign Management (Requires whatsapp_broadcast toggle ON)
whatsappRouter.get('/campaigns/overview', requireFeature('whatsapp_broadcast'), requireAllEventsAccess, getBroadcastOverview);
whatsappRouter.get('/campaigns/logs', requireFeature('whatsapp_broadcast'), requireAllEventsAccess, getBroadcastLogs);
whatsappRouter.post('/campaigns/launch', requireFeature('whatsapp_broadcast'), requireAllEventsAccess, launchBroadcastCampaign);
