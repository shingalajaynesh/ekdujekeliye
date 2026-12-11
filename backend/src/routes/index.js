import { Router } from 'express';

// System & Diagnostic Routes
import { systemRouter } from '../modules/system/system.routes.js';

// Domain Module Routers
import { eventRouter } from '../modules/events/event.routes.js';
import { registrationRouter } from '../modules/registrations/registration.routes.js';
import { paymentRouter } from '../modules/payments/payment.routes.js';
import { whatsappRouter } from '../modules/whatsapp/whatsapp.routes.js';
import { financeRouter } from '../modules/finance/finance.routes.js';
import { adminRouter } from '../modules/admin/admin.routes.js';
import { archiveRouter } from '../modules/archive/archive.routes.js';
import { backupRouter } from '../modules/backup/backup.routes.js';
import { mediaRouter } from '../modules/media/media.routes.js';
import { passRouter } from '../modules/passes/pass.routes.js';
import { scannerRouter } from '../modules/scanner/scanner.routes.js';
import { invitationRouter } from '../modules/invitations/invitation.routes.js';
import { feedbackRouter } from '../modules/feedback/feedback.routes.js';
import { vipLinkPublicRouter, vipLinkAdminRouter } from '../modules/vip/vipLink.routes.js';
import { staffRouter } from '../modules/staff/staff.routes.js';
import { authRouter } from '../modules/auth/auth.routes.js';
import { attendeeRouter } from '../modules/attendee/attendee.routes.js';
import { activityRouter } from '../modules/activity/activity.routes.js';
import { influencerRouter } from '../modules/influencer/influencer.routes.js';
import { bioLinkPublicRouter, bioLinkAdminRouter } from '../modules/bio-link/bioLink.routes.js';
import { eventCardPublicRouter, eventCardAdminRouter } from '../modules/event-card/eventCard.routes.js';
import { team100PublicRouter, team100AdminRouter } from '../modules/team100/team100.routes.js';
import { organizerAgreementPublicRouter, organizerAgreementAdminRouter } from '../modules/organizer-agreement/organizerAgreement.routes.js';
import { trackingPublicRouter, trackingAdminRouter } from '../modules/tracking/tracking.routes.js';
import { freeSeatPublicRouter, freeSeatAdminRouter } from '../modules/free-seats/freeSeatLink.routes.js';
import { bookPublicRouter, bookAdminRouter } from '../modules/book/book.routes.js';
import { cityLeadPublicRouter, cityLeadAdminRouter } from '../modules/city-leads/cityLead.routes.js';

// Legacy Routes & Backward-Compatible Aliases
import { legacyRouter } from './legacy.routes.js';

// High-Performance Aggregated Discovery Endpoints (V2)
import { getPublicEvents, getEventBySlug } from '../modules/events/event.controller.js';

export const rootRouter = Router();

// ============================================================================
// 1. System, Diagnostics & Public Config
// ============================================================================
rootRouter.use('/api', systemRouter);

// High-Performance Aggregated Discovery Endpoints
rootRouter.get('/api/public/home', getPublicEvents);
rootRouter.get('/api/public/events/:slug', getEventBySlug);

// ============================================================================
// 2. Domain Module Router Mounts
// ============================================================================

// Programs / Events / Options / Summary
rootRouter.use('/api/programs', eventRouter);
rootRouter.use('/api/events', eventRouter);
rootRouter.use('/api/admin/events', eventRouter);

// VIP Invite Links
rootRouter.use('/api/vip-links', vipLinkPublicRouter);
rootRouter.use('/api/admin/vip-links', vipLinkAdminRouter);

// TEAM 100 Ambassadors & Race Track
rootRouter.use('/api/team100', team100PublicRouter);
rootRouter.use('/api/admin/team100', team100AdminRouter);

// Tracking Referral Links (Super Admin & Public Stats)
rootRouter.use('/api/public/tracking', trackingPublicRouter);
rootRouter.use('/api/admin/tracking-links', trackingAdminRouter);
rootRouter.use('/api/super-admin/tracking-links', trackingAdminRouter);

// Free Seats & Complimentary Links (Influencer 2999, Guest 2999, Guest Custom Tier)
rootRouter.use('/api/free-seats', freeSeatPublicRouter);
rootRouter.use('/api/admin/free-seats', freeSeatAdminRouter);
rootRouter.use('/api/super-admin/free-seats', freeSeatAdminRouter);

// Registrations & Inquiries
rootRouter.use('/api/submissions', registrationRouter);
rootRouter.use('/api/registrations', registrationRouter);

// Payments & Ledger
rootRouter.use('/api/payments', paymentRouter);
rootRouter.use('/api/payment', paymentRouter);

// Passes, Invitations & Attendee Feedback
rootRouter.use('/api/passes', passRouter);
rootRouter.use('/api/invitations', invitationRouter);
rootRouter.use('/api/feedback', feedbackRouter);

// Authentication & Attendee Self-Service Portal
rootRouter.use('/api/auth', authRouter);
rootRouter.use('/api/attendee', attendeeRouter);
rootRouter.use('/api/activities', activityRouter);

// WhatsApp Webhook & Lifecycle Communications
rootRouter.use('/api/whatsapp', whatsappRouter);

// Event Scanner & Door Staff
rootRouter.use('/api/admin/scanner', scannerRouter);
rootRouter.use('/api/scanner', scannerRouter);
rootRouter.use('/api/staff', staffRouter);

// Core Admin Dashboard & System Operations
rootRouter.use('/api/admin', adminRouter);
rootRouter.use('/api/super-admin/system', adminRouter);

// Financial Ledger & Revenue Analytics (Strictly Super Admin)
rootRouter.use('/api/super-admin/finance', financeRouter);
rootRouter.use('/api/finance', financeRouter);

// Media Uploads, Private Serving & Signed Token Access
rootRouter.use('/api/super-admin/media', mediaRouter);
rootRouter.use('/api/admin/media', mediaRouter);
rootRouter.use('/api/media', mediaRouter);

// Cloud Archive & Lifecycle Management
rootRouter.use('/api/internal/archive', archiveRouter);
rootRouter.use('/api/super-admin/archive', archiveRouter);
rootRouter.use('/api/admin/archive', archiveRouter);
rootRouter.use('/api/archive', archiveRouter);

// Database Backups & Historical Sync
rootRouter.use('/api/internal/backups', backupRouter);
rootRouter.use('/api/super-admin/backups', backupRouter);

// Influencer Invitation Videos Management (Strictly Super Admin)
rootRouter.use('/api/super-admin/influencers', influencerRouter);
rootRouter.use('/api/admin/influencers', influencerRouter);

// Dynamic Bio Links / Link-in-Bio System (Public & Super Admin)
rootRouter.use('/api/bio-links', bioLinkPublicRouter);
rootRouter.use('/api/admin/bio-links', bioLinkAdminRouter);
rootRouter.use('/api/super-admin/bio-links', bioLinkAdminRouter);

// Dynamic Event Cards / Frame Customization System (Public & Super Admin)
rootRouter.use('/api/event-cards', eventCardPublicRouter);
rootRouter.use('/api/admin/event-cards', eventCardAdminRouter);
rootRouter.use('/api/super-admin/event-cards', eventCardAdminRouter);

// Organizer Event Booking Policy & Agreements (Public & Super Admin)
rootRouter.use('/api/organizer-agreements', organizerAgreementPublicRouter);
rootRouter.use('/api/admin/organizer-agreements', organizerAgreementAdminRouter);
rootRouter.use('/api/super-admin/organizer-agreements', organizerAgreementAdminRouter);

// ============================================================================
// 3. Backward Compatibility & Legacy Aliases
// ============================================================================
// Book Selling & Fulfillment System (Public, Admin & Super Admin)
rootRouter.use('/api/book', bookPublicRouter);
rootRouter.use('/api/admin/book-orders', bookAdminRouter);
rootRouter.use('/api/super-admin/book-orders', bookAdminRouter);

// City & State Upcoming Show Leads (Public, Admin & Super Admin)
rootRouter.use('/api/city-leads', cityLeadPublicRouter);
rootRouter.use('/api/admin/city-leads', cityLeadAdminRouter);
rootRouter.use('/api/super-admin/city-leads', cityLeadAdminRouter);

rootRouter.use(legacyRouter);
