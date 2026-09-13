import { TakeawayOption, ConnectionOption } from './types';

export const TAKEAWAY_OPTIONS: TakeawayOption[] = [
  { id: 'communication', label: 'Emotional Communication', guj: 'વાતચીત અને સાંભળવાની કળા' },
  { id: 'conflict_resolution', label: 'Resolving Conflicts with Love', guj: 'પ્રેમપૂર્વક મતભેદ ઉકેલવા' },
  { id: 'quality_time', label: 'Quality Time in Daily Life', guj: 'દોડધામમાં સાથે ગુણવત્તાપૂર્ણ સમય' },
  { id: 'appreciation', label: 'Mutual Respect & Appreciation', guj: 'એકબીજાની કદર અને સાચો આદર' },
  { id: 'family_harmony', label: 'Family & In-Laws Harmony', guj: 'પરિવાર અને સંબંધોમાં સંતુલન' },
  { id: 'friendship', label: 'Lifelong Romance & Friendship', guj: 'જીવનભરની પાકી મિત્રતા અને સ્નેહ' }
];

export const CONNECTION_OPTIONS: ConnectionOption[] = [
  {
    id: 'MUCH_CLOSER',
    title: 'Much Closer & Connected',
    guj: 'ખૂબ નજીક અને મજબૂત સમજણ',
    description: 'We feel a deeper bond, renewed affection, and mutual understanding.'
  },
  {
    id: 'REFRESHED',
    title: 'Positively Refreshed & Inspired',
    guj: 'નવો ઉત્સાહ અને પ્રેરણા',
    description: 'Brought positive energy and fresh perspectives to our marriage.'
  },
  {
    id: 'HELPFUL',
    title: 'Helpful & Practical',
    guj: 'ઉપયોગી અને વ્યવહારુ માર્ગદર્શન',
    description: 'Gave us practical tools and clarity for everyday relationship situations.'
  },
  {
    id: 'GOOD',
    title: 'Good Experience',
    guj: 'સારો અનુભવ',
    description: 'A pleasant, informative evening spent together as a couple.'
  }
];

export const STAR_LABELS: Record<number, { eng: string; guj: string }> = {
  1: { eng: 'Disappointing', guj: 'નબળો અનુભવ' },
  2: { eng: 'Below Expectations', guj: 'અપેક્ષાથી ઓછો' },
  3: { eng: 'Good & Informative', guj: 'સંતોષકારક' },
  4: { eng: 'Very Good & Meaningful', guj: 'ખૂબ સારો અને ઉપયોગી' },
  5: { eng: 'Outstanding & Memorable', guj: 'શ્રેષ્ઠ અને જીવનભર યાદગાર' }
};
