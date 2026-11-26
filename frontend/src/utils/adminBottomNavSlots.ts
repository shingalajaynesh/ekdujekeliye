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
  userFeatures
}: {
  role: string | null | undefined;
  isSuperAdmin?: boolean;
  userFeatures?: Record<string, any> | null;
}): BottomNavSlotDef[] {
  const scannerDisabled = userFeatures?.scanner === false;
  const hasInbox = userFeatures?.whatsapp_inbox === true;
  const hasWhatsapp = userFeatures?.whatsapp === true;
  const hasFinance = userFeatures?.finance === true;
  const hasVip = userFeatures?.vip_passes === true;

  if (isSuperAdmin) {
    return [
      { id: 'dashboard', label: 'Overview' },
      { id: 'registrations', label: 'Registrations' },
      { id: 'scanner', label: 'Scanner' },
      { id: 'finance', label: 'Finance' },
      { id: 'menu', label: 'Menu', isMenuTrigger: true }
    ];
  }

  if (role === 'staff') {
    if (!scannerDisabled) {
      const staffTabs: BottomNavSlotDef[] = [
        { id: 'registrations', label: 'Registrations' },
        { id: 'scanner', label: 'Scanner' }
      ];
      if (hasVip) {
        staffTabs.push({ id: 'vip_passes', label: 'VIP Desk' });
      }
      if (hasInbox) {
        staffTabs.push({ id: 'whatsapp_inbox', label: 'WA Chat' });
      } else if (hasWhatsapp) {
        staffTabs.push({ id: 'whatsapp', label: 'WhatsApp' });
      }
      staffTabs.push({ id: 'dashboard', label: 'Overview' });
      staffTabs.push({ id: 'menu', label: 'Menu', isMenuTrigger: true });
      return staffTabs;
    }

    // Karna with Scanner disabled -> place WhatsApp Chat prominently in center
    const centerTab: BottomNavSlotDef = hasInbox
      ? { id: 'whatsapp_inbox', label: 'Chat', isCenterAction: true }
      : hasWhatsapp
      ? { id: 'whatsapp', label: 'Chat', isCenterAction: true }
      : { id: 'dashboard', label: 'Overview', isCenterAction: false };

    const leftSecond: BottomNavSlotDef = hasVip
      ? { id: 'vip_passes', label: 'VIP Desk' }
      : centerTab.id !== 'dashboard'
      ? { id: 'dashboard', label: 'Overview' }
      : { id: 'registrations', label: 'Registrations' };

    const usedIds = new Set<string>(['registrations', leftSecond.id, centerTab.id]);
    const rightCandidates: BottomNavSlotDef[] = [
      ...(hasWhatsapp ? [{ id: 'whatsapp' as AdminSection, label: 'WA Status' }] : []),
      ...(hasVip ? [{ id: 'vip_passes' as AdminSection, label: 'VIP Desk' }] : []),
      ...(hasFinance ? [{ id: 'finance' as AdminSection, label: 'Finance' }] : []),
      ...(userFeatures?.activities === true ? [{ id: 'activities' as AdminSection, label: 'Activities' }] : []),
      ...(userFeatures?.feedback === true ? [{ id: 'feedback' as AdminSection, label: 'Feedback' }] : []),
      { id: 'dashboard' as AdminSection, label: 'Overview' }
    ];
    const rightSlot = rightCandidates.find((c) => !usedIds.has(c.id)) || null;

    return [
      { id: 'registrations', label: 'Registrations' },
      ...(leftSecond.id !== 'registrations' ? [leftSecond] : []),
      centerTab,
      ...(rightSlot ? [rightSlot] : []),
      { id: 'menu', label: 'Menu', isMenuTrigger: true }
    ];
  }

  // Vidura / Event Admin
  if (scannerDisabled) {
    const centerTab: BottomNavSlotDef = hasInbox
      ? { id: 'whatsapp_inbox', label: 'Chat', isCenterAction: true }
      : hasWhatsapp
      ? { id: 'whatsapp', label: 'Chat', isCenterAction: true }
      : { id: 'programs', label: 'Slots' };

    const fourthTab: BottomNavSlotDef = hasFinance
      ? { id: 'finance', label: 'Finance' }
      : hasVip
      ? { id: 'vip_passes', label: 'VIP Passes' }
      : hasWhatsapp && centerTab.id !== 'whatsapp'
      ? { id: 'whatsapp', label: 'WA Status' }
      : centerTab.id !== 'programs'
      ? { id: 'programs', label: 'Slots' }
      : { id: 'registrations', label: 'Registrations' };

    return [
      { id: 'dashboard', label: 'Overview' },
      { id: 'registrations', label: 'Registrations' },
      centerTab,
      fourthTab,
      { id: 'menu', label: 'Menu', isMenuTrigger: true }
    ];
  }

  return [
    { id: 'dashboard', label: 'Overview' },
    { id: 'registrations', label: 'Registrations' },
    { id: 'scanner', label: 'Scanner' },
    hasFinance
      ? { id: 'finance', label: 'Finance' }
      : hasVip
      ? { id: 'vip_passes', label: 'VIP Passes' }
      : hasWhatsapp
      ? { id: 'whatsapp', label: 'WhatsApp' }
      : { id: 'programs', label: 'Slots' },
    { id: 'menu', label: 'Menu', isMenuTrigger: true }
  ];
}
