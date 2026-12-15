export const CANONICAL_5_TIERS = [
  { tierId: 'zone-heartbeat', tierName: 'Heartbeat', tierPrice: 999, prefix: '9', defaultActive: true, gate: 'Gate C / Gate D' },
  { tierId: 'zone-warm-hug', tierName: 'Warm Hug', tierPrice: 1499, prefix: '14', defaultActive: false, gate: 'Gate C / Gate D' },
  { tierId: 'zone-pure-love', tierName: 'Pure Love', tierPrice: 2999, prefix: '29', defaultActive: false, gate: 'Gate C1 - C2' },
  { tierId: 'zone-beloved', tierName: 'Beloved', tierPrice: 3499, prefix: '34', defaultActive: false, gate: 'Gate C1 - C2' },
  { tierId: 'zone-forever-love', tierName: 'Forever Love', tierPrice: 4999, prefix: '49', defaultActive: false, gate: 'Gate C1 - C2' }
];

export const formatSubmissionTime = (dateStr?: string): string => {
  if (!dateStr) return 'N/A';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return 'N/A';
    return d.toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  } catch {
    return 'N/A';
  }
};

export const getDirectWhatsAppUrl = (phone?: string): string => {
  const digits = String(phone || '').replace(/\D/g, '').slice(-10);
  if (!digits) return '#';
  return `https://wa.me/91${digits}`;
};
