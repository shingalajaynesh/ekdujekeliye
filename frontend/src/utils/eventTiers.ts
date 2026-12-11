import { Program, Submission } from '@/types';

export interface DynamicTierOption {
  value: string;
  label: string;
  badge?: string;
}

export interface NormalizedEventZone {
  id: string;
  name: string;
  price: number;
  gate?: string;
  badge?: string;
  capacity?: number;
  bookedCouples?: number;
}

export function getEventZonesList(event?: Partial<Program> | null): NormalizedEventZone[] {
  if (!event) return [];
  const rawZones = [
    ...(Array.isArray((event as any).seatingZones) ? (event as any).seatingZones : []),
    ...(Array.isArray(event.zones) ? event.zones : [])
  ];
  const seen = new Set<string>();
  const result: NormalizedEventZone[] = [];
  for (const z of rawZones) {
    if (!z || !z.id || seen.has(z.id)) continue;
    seen.add(z.id);
    result.push({
      id: z.id,
      name: z.name || z.id,
      price: Number(z.price || 0),
      gate: z.gate || '',
      badge: z.badge || '',
      capacity: Number(z.capacity || 0),
      bookedCouples: Number(z.bookedCouples || 0)
    });
  }
  return result;
}

export function buildDynamicTierOptions(
  selectedEvent?: Partial<Program> | null,
  submissions: Array<Partial<Submission>> = []
): DynamicTierOption[] {
  const options: DynamicTierOption[] = [
    { value: 'all', label: 'All Tiers / Zones', badge: 'ALL' }
  ];

  const eventZones = getEventZonesList(selectedEvent);
  if (eventZones.length > 0) {
    eventZones.forEach((z) => {
      options.push({
        value: z.id || z.name,
        label: z.name,
        badge: z.badge || (z.price ? `₹${z.price.toLocaleString('en-IN')}` : undefined)
      });
    });
  } else {
    options.push({ value: 'General', label: 'General / Standard', badge: 'STD' });
  }

  submissions.forEach((s) => {
    const candidateName = s.zoneName?.trim();
    const candidateId = s.zoneId?.trim();
    if (!candidateName) return;
    const alreadyExists = options.some(
      (o) =>
        o.value.toLowerCase() === candidateName.toLowerCase() ||
        (candidateId && o.value.toLowerCase() === candidateId.toLowerCase()) ||
        o.label.toLowerCase() === candidateName.toLowerCase()
    );
    if (!alreadyExists) {
      options.push({
        value: candidateId || candidateName,
        label: candidateName,
        badge: s.zonePrice ? `₹${Number(s.zonePrice).toLocaleString('en-IN')}` : undefined
      });
    }
  });

  return options;
}
