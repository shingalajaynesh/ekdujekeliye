import type { AdminSection } from '../types';

export interface BottomNavSlotDef {
  id: AdminSection | 'menu';
  label: string;
  isMenuTrigger?: boolean;
  isCenterAction?: boolean;
}

/**
 * Compute responsive mobile bottom navigation tabs based on role & feature flags.
 * When Gate Scanner is disabled for Vidura (admin) or Karna (staff), swaps the
 * middle slot to a dedicated WhatsApp Chat shortcut (whatsapp_inbox or whatsapp).
 */
export function computeBottomNavSlots({
  role,
  isSuperAdmin = false,
  userFeatures,
  isFeatureEnabled
}: {
  role: string | null | undefined;
  isSuperAdmin?: boolean;
  userFeatures?: Record<string, any> | null;
  isFeatureEnabled?: (key: string) => boolean;
}): BottomNavSlotDef[] {
  const can = (key: string): boolean => {
    if (isSuperAdmin) return true;
    if (isFeatureEnabled) return isFeatureEnabled(key);
    if (userFeatures && typeof userFeatures[key] === 'boolean') return userFeatures[key];
    return false;
  };

  const scannerDisabled = !can('scanner');
  const hasInbox = can('whatsapp_inbox');
  const hasWhatsapp = can('whatsapp');
  const hasFinance = can('finance');
  const hasVip = can('vip_passes');
  const hasRegistrations = can('registrations');
  const hasDashboard = can('dashboard');
  const hasPrograms = can('programs');

  let rawSlots: BottomNavSlotDef[];

  if (isSuperAdmin) {
    rawSlots = [
      { id: 'dashboard', label: 'Overview' },
      { id: 'registrations', label: 'Registrations' },
      { id: 'scanner', label: 'Scanner' },
      { id: 'finance', label: 'Finance' },
      { id: 'menu', label: 'Menu', isMenuTrigger: true }
    ];
  } else if (role === 'staff') {
    if (!scannerDisabled) {
      const staffTabs: BottomNavSlotDef[] = [];
      if (hasRegistrations) staffTabs.push({ id: 'registrations', label: 'Registrations' });
      staffTabs.push({ id: 'scanner', label: 'Scanner' });
      if (hasVip) staffTabs.push({ id: 'vip_passes', label: 'VIP Desk' });
      if (hasInbox) {
        staffTabs.push({ id: 'whatsapp_inbox', label: 'WA Chat' });
      } else if (hasWhatsapp) {
        staffTabs.push({ id: 'whatsapp', label: 'WhatsApp' });
      }
      if (hasDashboard) staffTabs.push({ id: 'dashboard', label: 'Overview' });
      staffTabs.push({ id: 'menu', label: 'Menu', isMenuTrigger: true });
      rawSlots = staffTabs;
    } else {
      const centerTab: BottomNavSlotDef | null = hasInbox
        ? { id: 'whatsapp_inbox', label: 'Inbox', isCenterAction: true }
        : hasWhatsapp
        ? { id: 'whatsapp', label: 'WA Status', isCenterAction: true }
        : hasDashboard
        ? { id: 'dashboard', label: 'Overview', isCenterAction: false }
        : null;

      const leftSecond: BottomNavSlotDef | null = hasVip
        ? { id: 'vip_passes', label: 'VIP Desk' }
        : centerTab && centerTab.id !== 'dashboard' && hasDashboard
        ? { id: 'dashboard', label: 'Overview' }
        : null;

      const usedIds = new Set<string>([
        ...(hasRegistrations ? ['registrations'] : []),
        ...(leftSecond ? [leftSecond.id] : []),
        ...(centerTab ? [centerTab.id] : [])
      ]);
      // Keep WhatsApp Status and Support Inbox strictly mutually exclusive in mobile bottom nav
      // so two WhatsApp/chat icons never appear side-by-side on narrow screens.
      const rightCandidates: BottomNavSlotDef[] = [
        ...(hasVip ? [{ id: 'vip_passes' as AdminSection, label: 'VIP Desk' }] : []),
        ...(hasFinance ? [{ id: 'finance' as AdminSection, label: 'Finance' }] : []),
        ...(can('activities') ? [{ id: 'activities' as AdminSection, label: 'Activities' }] : []),
        ...(can('feedback') ? [{ id: 'feedback' as AdminSection, label: 'Feedback' }] : []),
        ...(hasDashboard ? [{ id: 'dashboard' as AdminSection, label: 'Overview' }] : []),
        ...(can('book_orders') ? [{ id: 'book_orders' as AdminSection, label: 'Book Orders' }] : []),
        ...(hasPrograms ? [{ id: 'programs' as AdminSection, label: 'Slots' }] : [])
      ];
      const rightSlot = rightCandidates.find((c) => !usedIds.has(c.id)) || null;

      rawSlots = [
        ...(hasRegistrations ? [{ id: 'registrations' as AdminSection, label: 'Registrations' }] : []),
        ...(leftSecond && leftSecond.id !== 'registrations' ? [leftSecond] : []),
        ...(centerTab ? [centerTab] : []),
        ...(rightSlot ? [rightSlot] : []),
        { id: 'menu', label: 'Menu', isMenuTrigger: true }
      ];
    }
  } else if (scannerDisabled) {
    const centerTab: BottomNavSlotDef | null = hasInbox
      ? { id: 'whatsapp_inbox', label: 'Inbox', isCenterAction: true }
      : hasWhatsapp
      ? { id: 'whatsapp', label: 'WA Status', isCenterAction: true }
      : hasPrograms
      ? { id: 'programs', label: 'Slots' }
      : null;

    // Never place a second WhatsApp Status button next to the centered Inbox/WhatsApp button.
    const fourthCandidates: BottomNavSlotDef[] = [
      ...(hasFinance ? [{ id: 'finance' as AdminSection, label: 'Finance' }] : []),
      ...(hasVip ? [{ id: 'vip_passes' as AdminSection, label: 'VIP Passes' }] : []),
      ...(hasPrograms ? [{ id: 'programs' as AdminSection, label: 'Slots' }] : []),
      ...(can('book_orders') ? [{ id: 'book_orders' as AdminSection, label: 'Book Orders' }] : []),
      ...(can('activities') ? [{ id: 'activities' as AdminSection, label: 'Activities' }] : []),
      ...(can('feedback') ? [{ id: 'feedback' as AdminSection, label: 'Feedback' }] : [])
    ];
    const usedIds = new Set<string>([
      ...(hasDashboard ? ['dashboard'] : []),
      ...(hasRegistrations ? ['registrations'] : []),
      ...(centerTab ? [centerTab.id] : [])
    ]);
    const fourthTab = fourthCandidates.find((c) => !usedIds.has(c.id)) || null;

    rawSlots = [
      ...(hasDashboard ? [{ id: 'dashboard' as AdminSection, label: 'Overview' }] : []),
      ...(hasRegistrations ? [{ id: 'registrations' as AdminSection, label: 'Registrations' }] : []),
      ...(centerTab ? [centerTab] : []),
      ...(fourthTab ? [fourthTab] : []),
      { id: 'menu', label: 'Menu', isMenuTrigger: true }
    ];
  } else {
    const rightCandidates: BottomNavSlotDef[] = [
      ...(hasFinance ? [{ id: 'finance' as AdminSection, label: 'Finance' }] : []),
      ...(hasVip ? [{ id: 'vip_passes' as AdminSection, label: 'VIP Passes' }] : []),
      ...(hasInbox ? [{ id: 'whatsapp_inbox' as AdminSection, label: 'Inbox' }] : []),
      ...(!hasInbox && hasWhatsapp ? [{ id: 'whatsapp' as AdminSection, label: 'WA Status' }] : []),
      ...(hasPrograms ? [{ id: 'programs' as AdminSection, label: 'Slots' }] : [])
    ];

    rawSlots = [
      ...(hasDashboard ? [{ id: 'dashboard' as AdminSection, label: 'Overview' }] : []),
      ...(hasRegistrations ? [{ id: 'registrations' as AdminSection, label: 'Registrations' }] : []),
      { id: 'scanner', label: 'Scanner' },
      ...(rightCandidates[0] ? [rightCandidates[0]] : []),
      { id: 'menu', label: 'Menu', isMenuTrigger: true }
    ];
  }

  const seen = new Set<string>();
  return rawSlots.filter((slot) => {
    if (!(slot.isMenuTrigger || slot.id === 'menu' || can(slot.id))) return false;
    if (seen.has(slot.id)) return false;
    seen.add(slot.id);
    return true;
  });
}
