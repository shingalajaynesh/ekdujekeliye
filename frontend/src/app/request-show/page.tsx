import type { Metadata } from 'next';
import { RequestShowPage } from '@/features/city-leads/RequestShowPage';
import { API_BASE_URL } from '@/config';
import { PublicCityLeadOptions } from '@/types/cityLeads';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata: Metadata = {
  title: 'Request Show in Your City | Ek Duje Ke Liye by Mr. Manish Vaghasiya',
  description:
    'તમારા શહેર અને રાજ્યમાં આગામી એક દૂજે કે લિયે (Ek Duje Ke Liye) કપલ સેમિનાર માટે તમારું નામ પ્રાયોરિટી લિસ્ટમાં નોંધાવો.',
  openGraph: {
    title: 'Request Show in Your City | Ek Duje Ke Liye',
    description:
      'Register your City & State for priority WhatsApp alerts when Ek Duje Ke Liye opens an upcoming couple seminar near you.',
    type: 'website',
    locale: 'gu_IN'
  }
};

async function getInitialOptions(): Promise<PublicCityLeadOptions | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/city-leads/options`, {
      cache: 'no-store'
    });
    if (!res.ok) return null;
    const json = await res.json();
    if (!json?.states) return null;
    return {
      states: json.states,
      citiesByState: json.citiesByState,
      activeEventsByCity: json.activeEventsByCity || {}
    };
  } catch {
    return null;
  }
}

export default async function RequestShowRoutePage() {
  const initialOptions = await getInitialOptions();
  return <RequestShowPage initialOptions={initialOptions} />;
}
