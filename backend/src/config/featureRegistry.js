/**
 * Authoritative Plug-and-Play Feature & Action Switchboard Registry.
 * Single source of truth used by auth middleware, staff user management,
 * global production feature flags, and frontend sidebar/route guards.
 */

export const FEATURE_CATALOG = [
  // --- Check-in & Operations ---
  {
    key: 'dashboard',
    label: 'Event Overview',
    gujaratiLabel: 'ઇવેન્ટ ઓવરવ્યૂ',
    category: 'Operations',
    kind: 'module',
    icon: 'LayoutDashboardIcon',
    description: 'View live metrics, attendance counters, and operational dashboard.',
    defaultByRole: { STAFF: true, EVENT_ADMIN: true, SUPER_ADMIN: true },
    legacyUndefinedDefault: { STAFF: true, EVENT_ADMIN: true, SUPER_ADMIN: true },
    sensitive: false
  },
  {
    key: 'scanner',
    label: 'Gate Scanner',
    gujaratiLabel: 'ગેટ સ્કેનર',
    category: 'Check-in & Gate',
    kind: 'module',
    icon: 'CameraIcon',
    description: 'Scan QR passes, mark gate entry, and run live check-in desk.',
    defaultByRole: { STAFF: true, EVENT_ADMIN: true, SUPER_ADMIN: true },
    legacyUndefinedDefault: { STAFF: true, EVENT_ADMIN: true, SUPER_ADMIN: true },
    sensitive: false
  },
  {
    key: 'registrations',
    label: 'Registration Desk',
    gujaratiLabel: 'રજીસ્ટ્રેશન ડેસ્ક',
    category: 'Check-in & Gate',
    kind: 'module',
    icon: 'UsersIcon',
    description: 'Search, inspect, and manage registered couples for assigned events.',
    defaultByRole: { STAFF: true, EVENT_ADMIN: true, SUPER_ADMIN: true },
    legacyUndefinedDefault: { STAFF: true, EVENT_ADMIN: true, SUPER_ADMIN: true },
    sensitive: false
  },
  {
    key: 'vip_passes',
    label: 'VIP Passes & Entry',
    gujaratiLabel: 'VIP પાસ અને એન્ટ્રી',
    category: 'Check-in & Gate',
    kind: 'module',
    icon: 'CrownIcon',
    description: 'Issue VIP guest passes, manage VIP links, and track VIP check-ins.',
    defaultByRole: { STAFF: false, EVENT_ADMIN: true, SUPER_ADMIN: true },
    legacyUndefinedDefault: { STAFF: false, EVENT_ADMIN: false, SUPER_ADMIN: true },
    sensitive: false
  },
  {
    key: 'free_seats',
    label: 'Free Seats Links',
    gujaratiLabel: 'ફ્રી સીટ્સ લિંક્સ',
    category: 'Check-in & Gate',
    kind: 'module',
    icon: 'SparklesIcon',
    description: 'Create, edit, toggle, delete, and track complimentary guest and influencer free-seat links.',
    defaultByRole: { STAFF: false, EVENT_ADMIN: true, SUPER_ADMIN: true },
    legacyUndefinedDefault: { STAFF: false, EVENT_ADMIN: false, SUPER_ADMIN: true },
    sensitive: false
  },
  {
    key: 'vvip_guests',
    label: 'Special VVIP (50)',
    gujaratiLabel: 'સ્પેશિયલ VVIP ગેસ્ટ',
    category: 'Check-in & Gate',
    kind: 'module',
    icon: 'AwardIcon',
    description: 'Manage Special VVIP (50) guest links and complimentary seating.',
    defaultByRole: { STAFF: false, EVENT_ADMIN: false, SUPER_ADMIN: true },
    legacyUndefinedDefault: { STAFF: false, EVENT_ADMIN: false, SUPER_ADMIN: true },
    sensitive: true
  },

  // --- Events, Books & Commerce ---
  {
    key: 'programs',
    label: 'Event Slots',
    gujaratiLabel: 'ઇવેન્ટ સ્લોટ્સ',
    category: 'Events & Commerce',
    kind: 'module',
    icon: 'TicketIcon',
    description: 'Create and edit seminar event slots, pricing, capacity, and visibility.',
    defaultByRole: { STAFF: false, EVENT_ADMIN: true, SUPER_ADMIN: true },
    legacyUndefinedDefault: { STAFF: false, EVENT_ADMIN: true, SUPER_ADMIN: true },
    sensitive: true
  },
  {
    key: 'book_orders',
    label: 'Book Orders',
    gujaratiLabel: 'પુસ્તક ઓર્ડર્સ',
    category: 'Events & Commerce',
    kind: 'module',
    icon: 'BookOpenIcon',
    description: 'View book orders, print shipping slips, dispatch Nandan Courier Limited, and send WhatsApp.',
    defaultByRole: { STAFF: false, EVENT_ADMIN: true, SUPER_ADMIN: true },
    legacyUndefinedDefault: { STAFF: false, EVENT_ADMIN: true, SUPER_ADMIN: true },
    sensitive: false
  },
  {
    key: 'team100',
    label: 'TEAM 100 Race',
    gujaratiLabel: 'ટીમ 100 સ્કોરબોર્ડ',
    category: 'Events & Commerce',
    kind: 'module',
    icon: 'TrophyIcon',
    description: 'Manage TEAM 100 ambassadors, referral links, and leaderboard.',
    defaultByRole: { STAFF: false, EVENT_ADMIN: true, SUPER_ADMIN: true },
    legacyUndefinedDefault: { STAFF: false, EVENT_ADMIN: true, SUPER_ADMIN: true },
    sensitive: false
  },
  {
    key: 'tracking_links',
    label: 'Tracking Links',
    gujaratiLabel: 'ટ્રેકિંગ લિંક્સ',
    category: 'Events & Commerce',
    kind: 'module',
    icon: 'LinkIcon',
    description: 'Create and monitor referral tracking links and conversion metrics.',
    defaultByRole: { STAFF: false, EVENT_ADMIN: false, SUPER_ADMIN: true },
    legacyUndefinedDefault: { STAFF: false, EVENT_ADMIN: false, SUPER_ADMIN: true },
    sensitive: false
  },
  {
    key: 'promo_codes',
    label: 'Promo Codes & Coupons',
    gujaratiLabel: 'પ્રોમો કોડ મેનેજમેન્ટ',
    category: 'Events & Commerce',
    kind: 'module',
    icon: 'TagIcon',
    description: 'Create, toggle, and manage coupon discount codes.',
    defaultByRole: { STAFF: false, EVENT_ADMIN: false, SUPER_ADMIN: true },
    legacyUndefinedDefault: { STAFF: false, EVENT_ADMIN: false, SUPER_ADMIN: true },
    sensitive: true
  },
  {
    key: 'city_leads',
    label: 'City & State Leads',
    gujaratiLabel: 'શહેર અને રાજ્ય લીડ્સ',
    category: 'Events & Commerce',
    kind: 'module',
    icon: 'MapPinIcon',
    description: 'View and export state-wise and city-wise upcoming show lead inquiries.',
    defaultByRole: { STAFF: false, EVENT_ADMIN: true, SUPER_ADMIN: true },
    legacyUndefinedDefault: { STAFF: false, EVENT_ADMIN: true, SUPER_ADMIN: true },
    sensitive: false
  },

  // --- Communications ---
  {
    key: 'whatsapp',
    label: 'WhatsApp Center',
    gujaratiLabel: 'વોટ્સએપ સેન્ટર',
    category: 'Communications',
    kind: 'module',
    icon: 'MessageCircleIcon',
    description: 'Inspect automated WhatsApp lifecycle schedules, resend passes, and retry failed jobs.',
    defaultByRole: { STAFF: false, EVENT_ADMIN: true, SUPER_ADMIN: true },
    legacyUndefinedDefault: { STAFF: false, EVENT_ADMIN: false, SUPER_ADMIN: true },
    sensitive: false
  },
  {
    key: 'whatsapp_inbox',
    label: 'Support Inbox',
    gujaratiLabel: 'સપોર્ટ ઇનબોક્સ',
    category: 'Communications',
    kind: 'module',
    icon: 'MessageSquareIcon',
    description: 'Read and reply to incoming customer WhatsApp conversations.',
    defaultByRole: { STAFF: false, EVENT_ADMIN: true, SUPER_ADMIN: true },
    legacyUndefinedDefault: { STAFF: false, EVENT_ADMIN: false, SUPER_ADMIN: true },
    sensitive: false
  },
  {
    key: 'whatsapp_broadcast',
    label: 'Broadcast Campaigns',
    gujaratiLabel: 'બ્રોડકાસ્ટ કેમ્પેઈન',
    category: 'Communications',
    kind: 'module',
    icon: 'SendIcon',
    description: 'Preview audiences and launch bulk WhatsApp broadcast campaigns.',
    defaultByRole: { STAFF: false, EVENT_ADMIN: false, SUPER_ADMIN: true },
    legacyUndefinedDefault: { STAFF: false, EVENT_ADMIN: false, SUPER_ADMIN: true },
    sensitive: true
  },

  // --- Experience, Content & Links ---
  {
    key: 'feedback',
    label: 'Couples Feedback',
    gujaratiLabel: 'પ્રતિભાવ ડેશબોર્ડ',
    category: 'Experience & Content',
    kind: 'module',
    icon: 'StarIcon',
    description: 'Review post-event couple ratings, testimonials, and feedback exports.',
    defaultByRole: { STAFF: false, EVENT_ADMIN: true, SUPER_ADMIN: true },
    legacyUndefinedDefault: { STAFF: false, EVENT_ADMIN: false, SUPER_ADMIN: true },
    sensitive: false
  },
  {
    key: 'activities',
    label: 'Couple Activities',
    gujaratiLabel: 'પ્રવૃત્તિઓ',
    category: 'Experience & Content',
    kind: 'module',
    icon: 'ActivityIcon',
    description: 'Manage couple engagement activities, polls, and portal prompts.',
    defaultByRole: { STAFF: false, EVENT_ADMIN: false, SUPER_ADMIN: true },
    legacyUndefinedDefault: { STAFF: false, EVENT_ADMIN: false, SUPER_ADMIN: true },
    sensitive: false
  },
  {
    key: 'event_cards',
    label: 'Event Cards (Frames)',
    gujaratiLabel: 'ઇવેન્ટ કાર્ડ્સ',
    category: 'Experience & Content',
    kind: 'module',
    icon: 'ImageIcon',
    description: 'Manage invitation card templates, custom frames, and card analytics.',
    defaultByRole: { STAFF: false, EVENT_ADMIN: true, SUPER_ADMIN: true },
    legacyUndefinedDefault: { STAFF: false, EVENT_ADMIN: true, SUPER_ADMIN: true },
    sensitive: false
  },
  {
    key: 'bio_links',
    label: 'Bio Links (Linktree)',
    gujaratiLabel: 'બાયો લિંક્સ',
    category: 'Experience & Content',
    kind: 'module',
    icon: 'LinkIcon',
    description: 'Edit dynamic public bio-links landing pages.',
    defaultByRole: { STAFF: false, EVENT_ADMIN: false, SUPER_ADMIN: true },
    legacyUndefinedDefault: { STAFF: false, EVENT_ADMIN: false, SUPER_ADMIN: true },
    sensitive: false
  },
  {
    key: 'organizer_agreements',
    label: 'Organizer Agreements',
    gujaratiLabel: 'આયોજક કરાર',
    category: 'Experience & Content',
    kind: 'module',
    icon: 'FileTextIcon',
    description: 'Create and track organizer agreements and policy acceptances.',
    defaultByRole: { STAFF: false, EVENT_ADMIN: false, SUPER_ADMIN: true },
    legacyUndefinedDefault: { STAFF: false, EVENT_ADMIN: false, SUPER_ADMIN: true },
    sensitive: true
  },
  {
    key: 'influencers',
    label: 'Influencer Videos',
    gujaratiLabel: 'ઇન્ફ્લુએન્સર વિડીયો',
    category: 'Experience & Content',
    kind: 'module',
    icon: 'VideoIcon',
    description: 'Manage influencer invitation videos and campaign tracking.',
    defaultByRole: { STAFF: false, EVENT_ADMIN: false, SUPER_ADMIN: true },
    legacyUndefinedDefault: { STAFF: false, EVENT_ADMIN: false, SUPER_ADMIN: true },
    sensitive: false
  },

  // --- Finance & Administration ---
  {
    key: 'finance',
    label: 'Finance & Revenue',
    gujaratiLabel: 'ફાઇનાન્સ અને આવક',
    category: 'Finance & System',
    kind: 'module',
    icon: 'DollarSignIcon',
    description: 'Access payment revenue summaries, ledger overview, and financial audit PDF.',
    defaultByRole: { STAFF: false, EVENT_ADMIN: false, SUPER_ADMIN: true },
    legacyUndefinedDefault: { STAFF: false, EVENT_ADMIN: false, SUPER_ADMIN: true },
    sensitive: true
  },
  {
    key: 'settings',
    label: 'System Settings',
    gujaratiLabel: 'સિસ્ટમ સેટિંગ્સ',
    category: 'Finance & System',
    kind: 'module',
    icon: 'SettingsIcon',
    description: 'Edit UPI configuration, support contact info, and global portal defaults.',
    defaultByRole: { STAFF: false, EVENT_ADMIN: false, SUPER_ADMIN: true },
    legacyUndefinedDefault: { STAFF: false, EVENT_ADMIN: false, SUPER_ADMIN: true },
    sensitive: true
  },
  {
    key: 'storage',
    label: 'Storage & Archive',
    gujaratiLabel: 'સ્ટોરેજ અને આર્કાઇવ',
    category: 'Finance & System',
    kind: 'module',
    icon: 'ArchiveIcon',
    description: 'Inspect R2/Drive media archive vault and migration queues.',
    defaultByRole: { STAFF: false, EVENT_ADMIN: false, SUPER_ADMIN: true },
    legacyUndefinedDefault: { STAFF: false, EVENT_ADMIN: false, SUPER_ADMIN: true },
    sensitive: true
  },

  // --- Granular Micro-Action Permissions (Plug-in / Plug-out Capabilities) ---
  {
    key: 'export_data',
    label: 'Export Data (CSV / PDF / ZIP)',
    gujaratiLabel: 'ડેટા એક્સપોર્ટ (CSV/PDF/ZIP)',
    category: 'Granular Actions',
    kind: 'action',
    icon: 'FileTextIcon',
    description: 'Allow downloading CSV/PDF/ZIP exports, frame review exports, and rosters.',
    defaultByRole: { STAFF: false, EVENT_ADMIN: true, SUPER_ADMIN: true },
    legacyUndefinedDefault: { STAFF: false, EVENT_ADMIN: true, SUPER_ADMIN: true },
    sensitive: true
  },
  {
    key: 'send_pass',
    label: 'Send / Resend Pass & WhatsApp',
    gujaratiLabel: 'પાસ અને વોટ્સએપ મોકલવું',
    category: 'Granular Actions',
    kind: 'action',
    icon: 'SendIcon',
    description: 'Allow manually sending or resending passes, invitations, and WhatsApp alerts.',
    defaultByRole: { STAFF: true, EVENT_ADMIN: true, SUPER_ADMIN: true },
    legacyUndefinedDefault: { STAFF: true, EVENT_ADMIN: true, SUPER_ADMIN: true },
    sensitive: false
  },
  {
    key: 'registrations_edit',
    label: 'Add & Edit Registrations',
    gujaratiLabel: 'રજીસ્ટ્રેશન ઉમેરો / ફેરફાર',
    category: 'Granular Actions',
    kind: 'action',
    icon: 'UsersIcon',
    description: 'Allow creating manual registrations and editing couple details or photos.',
    defaultByRole: { STAFF: false, EVENT_ADMIN: true, SUPER_ADMIN: true },
    legacyUndefinedDefault: { STAFF: false, EVENT_ADMIN: true, SUPER_ADMIN: true },
    sensitive: false
  },
  {
    key: 'registrations_approve',
    label: 'Approve / Reject / Upgrade',
    gujaratiLabel: 'મંજૂર / રદ / અપગ્રેડ',
    category: 'Granular Actions',
    kind: 'action',
    icon: 'CheckCircleIcon',
    description: 'Allow approving UTR payments, rejecting registrations, and upgrading seat tiers.',
    defaultByRole: { STAFF: false, EVENT_ADMIN: true, SUPER_ADMIN: true },
    legacyUndefinedDefault: { STAFF: false, EVENT_ADMIN: true, SUPER_ADMIN: true },
    sensitive: true
  },
  {
    key: 'registrations_transfer',
    label: 'Transfer Between Events',
    gujaratiLabel: 'ઇવેન્ટ ટ્રાન્સફર',
    category: 'Granular Actions',
    kind: 'action',
    icon: 'RefreshCwIcon',
    description: 'Allow transferring couples from one seminar batch to another.',
    defaultByRole: { STAFF: false, EVENT_ADMIN: true, SUPER_ADMIN: true },
    legacyUndefinedDefault: { STAFF: false, EVENT_ADMIN: true, SUPER_ADMIN: true },
    sensitive: true
  },
  {
    key: 'registrations_delete',
    label: 'Trash & Restore Records',
    gujaratiLabel: 'ડિલીટ અને રિસ્ટોર',
    category: 'Granular Actions',
    kind: 'action',
    icon: 'ShieldCheckIcon',
    description: 'Allow soft-deleting registrations into trash and restoring them.',
    defaultByRole: { STAFF: false, EVENT_ADMIN: false, SUPER_ADMIN: true },
    legacyUndefinedDefault: { STAFF: false, EVENT_ADMIN: false, SUPER_ADMIN: true },
    sensitive: true
  },
  {
    key: 'scanner_reset',
    label: 'Scanner Reset & Offline Sync',
    gujaratiLabel: 'સ્કેનર રિસેટ અને ઓફલાઇન',
    category: 'Granular Actions',
    kind: 'action',
    icon: 'RefreshCwIcon',
    description: 'Allow preparing offline scanner packages and resetting scan records.',
    defaultByRole: { STAFF: false, EVENT_ADMIN: true, SUPER_ADMIN: true },
    legacyUndefinedDefault: { STAFF: false, EVENT_ADMIN: true, SUPER_ADMIN: true },
    sensitive: true
  },
  {
    key: 'book_fulfill',
    label: 'Book Fulfill & Razorpay Sync',
    gujaratiLabel: 'બુક ડિસ્પેચ અને સિંક',
    category: 'Granular Actions',
    kind: 'action',
    icon: 'BookOpenIcon',
    description: 'Allow marking book orders shipped/printed and running Razorpay reconciliation.',
    defaultByRole: { STAFF: false, EVENT_ADMIN: true, SUPER_ADMIN: true },
    legacyUndefinedDefault: { STAFF: false, EVENT_ADMIN: true, SUPER_ADMIN: true },
    sensitive: false
  }
];

export const FEATURE_KEYS = FEATURE_CATALOG.map((f) => f.key);
export const FEATURE_BY_KEY = Object.fromEntries(FEATURE_CATALOG.map((f) => [f.key, f]));

export const LOGIN_METHOD_CATALOG = [
  { key: 'whatsappOtp', label: 'WhatsApp OTP', description: '6-digit code sent via Meta WhatsApp' },
  { key: 'emailOtp', label: 'Email OTP', description: '6-digit code sent to authorized email' },
  { key: 'googleOAuth', label: 'Google Sign-In', description: '1-click Google OAuth verification' },
  { key: 'emailPassword', label: 'Email & Password', description: 'Clerk-backed email password login' },
  { key: 'quickPin', label: 'Quick PIN Unlock', description: 'Fast 4-6 digit device PIN unlock' },
  { key: 'passkey', label: 'Biometrics / Passkey', description: 'Face ID / Fingerprint device unlock' }
];

export const DEFAULT_LOGIN_METHODS = {
  whatsappOtp: true,
  emailOtp: true,
  googleOAuth: true,
  emailPassword: true,
  quickPin: true,
  passkey: true
};

/**
 * Build default feature toggle map for a given role, optionally merged with
 * dynamic role templates configured by Super Admin in Setting.
 */
export function buildDefaultFeaturesForRole(role = 'STAFF', roleTemplates = null) {
  const normalizedRole = ['STAFF', 'EVENT_ADMIN', 'SUPER_ADMIN'].includes(role) ? role : 'STAFF';
  const result = {};
  const customTemplate = roleTemplates && typeof roleTemplates === 'object' ? roleTemplates[normalizedRole] : null;

  for (const item of FEATURE_CATALOG) {
    if (normalizedRole === 'SUPER_ADMIN') {
      result[item.key] = true;
    } else if (customTemplate && typeof customTemplate[item.key] === 'boolean') {
      result[item.key] = customTemplate[item.key];
    } else {
      result[item.key] = Boolean(item.defaultByRole[normalizedRole]);
    }
  }
  return result;
}

/**
 * Normalize an incoming feature toggles payload against the authoritative registry
 * (plus any dynamic keys present in globalFeatureFlags).
 */
export function sanitizeFeaturesMap(rawFeatures = {}, extraAllowedKeys = []) {
  const allowed = new Set([...FEATURE_KEYS, ...extraAllowedKeys]);
  const sanitized = {};
  if (!rawFeatures || typeof rawFeatures !== 'object') return sanitized;
  for (const [k, v] of Object.entries(rawFeatures)) {
    if (allowed.has(k) && v !== undefined && v !== null) {
      sanitized[k] = Boolean(v);
    }
  }
  return sanitized;
}

/**
 * Check whether an account's access timing window is currently active.
 */
export function evaluateAccessWindow(userDoc, now = new Date()) {
  if (!userDoc) {
    return { allowed: false, reason: 'USER_NOT_FOUND', message: 'User account not found.' };
  }
  if (userDoc.status !== 'ACTIVE') {
    return { allowed: false, reason: 'USER_SUSPENDED', message: 'Your account has been suspended by Super Administrator.' };
  }
  if (userDoc.role === 'SUPER_ADMIN') {
    return { allowed: true, reason: 'SUPER_ADMIN', remainingMs: null };
  }
  if (userDoc.accessMode !== 'TEMPORARY') {
    return { allowed: true, reason: 'PERMANENT', remainingMs: null };
  }

  const nowMs = now.getTime();
  if (userDoc.accessStartsAt) {
    const startMs = new Date(userDoc.accessStartsAt).getTime();
    if (Number.isFinite(startMs) && nowMs < startMs) {
      return {
        allowed: false,
        reason: 'ACCESS_NOT_YET_ACTIVE',
        startsAt: new Date(startMs).toISOString(),
        message: `Access is scheduled to start at ${new Intl.DateTimeFormat('en-IN', {
          timeZone: 'Asia/Kolkata',
          dateStyle: 'medium',
          timeStyle: 'short'
        }).format(new Date(startMs))} IST.`
      };
    }
  }

  if (userDoc.accessExpiresAt) {
    const expMs = new Date(userDoc.accessExpiresAt).getTime();
    if (Number.isFinite(expMs) && nowMs > expMs) {
      return {
        allowed: false,
        reason: 'ACCESS_EXPIRED',
        expiredAt: new Date(expMs).toISOString(),
        message: 'Your temporary access window has expired. Please contact Super Administrator.'
      };
    }
    return {
      allowed: true,
      reason: 'TEMPORARY_ACTIVE',
      remainingMs: Number.isFinite(expMs) ? Math.max(0, expMs - nowMs) : null
    };
  }

  return { allowed: true, reason: 'TEMPORARY_OPEN', remainingMs: null };
}

/**
 * Authoritatively compute effective boolean feature flags for a user in real-time,
 * combining:
 * 1. Global production switches (globalFeatureFlags)
 * 2. Temporary per-feature grants (featureExpiries)
 * 3. Per-user stored switchboard toggles (user.features)
 * 4. Backward-compatible defaults for newly added feature keys
 */
export function resolveEffectiveFeatures({
  role = 'STAFF',
  userFeatures = null,
  featureExpiries = null,
  globalFeatureFlags = null,
  roleTemplates = null,
  now = new Date()
} = {}) {
  const effective = {};
  const activeTempFeatures = {};
  const isSuper = role === 'SUPER_ADMIN';
  const nowMs = now.getTime();
  const normalizedRole = ['STAFF', 'EVENT_ADMIN', 'SUPER_ADMIN'].includes(role) ? role : 'STAFF';

  const allKeys = new Set([
    ...FEATURE_KEYS,
    ...Object.keys(globalFeatureFlags || {}),
    ...Object.keys(userFeatures || {})
  ]);

  for (const key of allKeys) {
    if (isSuper) {
      effective[key] = true;
      continue;
    }

    // 1. Global production kill-switch overrides non-superadmin users
    if (globalFeatureFlags && globalFeatureFlags[key] === false) {
      effective[key] = false;
      continue;
    }

    // 2. Check temporary per-feature grant timer (if active and in the future)
    const rawExp = featureExpiries && featureExpiries[key];
    if (rawExp) {
      const expMs = new Date(rawExp).getTime();
      if (Number.isFinite(expMs) && expMs > nowMs) {
        effective[key] = true;
        activeTempFeatures[key] = new Date(expMs).toISOString();
        continue;
      }
      // Expired temporary grant automatically revokes access unless converted to permanent (clearExpiry)
      effective[key] = false;
      continue;
    }

    // 3. Explicit per-user switchboard value
    if (userFeatures && typeof userFeatures[key] === 'boolean') {
      effective[key] = userFeatures[key];
      continue;
    }

    // 4. Role template override in DB or legacy-compatible default
    const customTemplate = roleTemplates && typeof roleTemplates === 'object' ? roleTemplates[normalizedRole] : null;
    if (customTemplate && typeof customTemplate[key] === 'boolean') {
      effective[key] = customTemplate[key];
      continue;
    }

    const catalogEntry = FEATURE_BY_KEY[key];
    if (catalogEntry) {
      effective[key] = Boolean(catalogEntry.legacyUndefinedDefault?.[normalizedRole]);
    } else {
      effective[key] = false;
    }
  }

  return { effectiveFeatures: effective, activeTempFeatures };
}
