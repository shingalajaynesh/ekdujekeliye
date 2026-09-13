/**
 * WhatsApp Meta Webhook Controller
 * Handles GET verification and POST incoming events from Meta Cloud API
 */
import { verifyWebhook, handleWebhookEvent } from '../../../integrations/whatsapp/whatsapp.service.js';

export const handleVerification = verifyWebhook;
export const handleEvents = handleWebhookEvent;
