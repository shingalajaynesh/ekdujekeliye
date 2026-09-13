import { FaqItem, Program } from './types';

export const FAQ_ITEMS: FaqItem[] = [
  {
    question: "કોણ આ સેમિનારમાં ભાગ લઈ શકે છે? (Who can attend?)",
    answer: "આ સેમિનાર તમામ કપલ્સ (Married, Engaged અને Committed Couples) માટે છે. કપલ તરીકે બંને પાર્ટનર્સનું સાથે આવવું ફરજિયાત છે. સિંગલ વ્યક્તિઓ કે બાળકોને પ્રવેશ મળશે નહીં."
  },
  {
    question: "સેમિનારનો સમયગાળો કેટલો રહેશે? (What is the duration?)",
    answer: "સેમિનાર સામાન્ય રીતે ૩ થી ૪ કલાકનો હોય છે જેમાં ઊંડાણપૂર્વકના સત્રો, વ્યવહારુ સંવાદ અને હૃદયસ્પર્શી પ્રવૃત્તિઓ સામેલ છે."
  },
  {
    question: "શું બાળકોને સાથે લાવી શકાય? (Are children allowed?)",
    answer: "ના, બંને પાર્ટનર્સ સંપૂર્ણ ધ્યાન એકબીજા પર અને સેમિનારના વિષય પર કેન્દ્રિત કરી શકે તે માટે બાળકોને લાવવાની સખત મનાઈ છે."
  },
  {
    question: "પાસ બુક કર્યા પછી કેવી રીતે મળશે? (How will I receive the pass?)",
    answer: "ઓનલાઇન પેમેન્ટ સફળ થતાં જ સ્ક્રીન પર ડિજિટલ કપલ પાસ ડાઉનલોડ કરવા મળશે અને તમારા રજીસ્ટર્ડ WhatsApp નંબર પર પણ તરત જ મોકલી દેવામાં આવશે."
  },
  {
    question: "જો પેમેન્ટ કર્યા પછી ન આવી શકીએ તો તારીખ બદલી શકાય કે ટ્રાન્સફર થાય? (Can we change date?)",
    answer: "ના. સેમિનાર ફી 100% નોન-રિફંડેબલ છે અને ઓર્ગેનાઇઝર્સ દ્વારા આગામી કે બીજા કોઈ ઇવેન્ટમાં ટ્રાન્સફર થશે નહીં. જો તમે કોઈ કારણસર ન આવી શકો, તો તમે તમારી જાતે (at your own end) સગાં-સંબંધી કે મિત્ર કપલને તમારો પાસ આપી શકો છો (ઓર્ગેનાઇઝર્સ અન્ય કપલ શોધી આપશે નહીં). ખાસ નોંધ: પર્સનલાઇઝ્ડ ગિફ્ટ અને ફોટો મૂળ રજીસ્ટર્ડ કપલના નામથી જ રહેશે; નવા કપલને તેમના નામની નવી ગિફ્ટ કે ફોટો મળશે નહીં."
  },
  {
    question: "શું સેમિનાર રજીસ્ટ્રેશન ફી રિફંડ મળી શકે? (Is refund possible?)",
    answer: "ના, એકવાર પેમેન્ટ થઈ ગયા પછી કોઈ પણ સંજોગોમાં સેમિનાર ફી રિફંડ મળવાપાત્ર નથી (Strictly 100% Non-Refundable). ભૂલથી પેમેન્ટ થયું હોય કે ન આવી શકો તો પણ રિફંડ મળશે નહીં."
  }
];

export const GALLERY_IMAGES: string[] = [
  "/seminar-optimized/042A3829.webp",
  "/seminar-optimized/042A3854.webp",
  "/seminar-optimized/042A3968.webp",
  "/seminar-optimized/042A4114.webp",
  "/seminar-optimized/042A4417.webp",
  "/seminar-optimized/042A4734.webp",
  "/seminar-optimized/042A8596.webp",
  "/seminar-optimized/042A8803.webp"
];

// Fallback programs for instant render
export const FALLBACK_PROGRAMS: Program[] = [
  {
    id: "prog-default-01",
    sequenceNumber: 1,
    name: "Ek Duje Ke Liye - Couple Seminar",
    slug: "surat-couple-seminar",
    city: "Surat",
    venue: "Auditorium / Seminar Hall",
    mapUrl: "https://share.google/y1jtFAZXuKusYTiUD",
    description: "A life-transforming relationship seminar exclusively for married couples by Manish Vaghasiya.",
    price: 1500,
    status: "few_seats",
    registrationMode: "internal",
    date: "2026-09-07",
    time: "8:30 PM",
    capacity: 625,
    bookingsCount: 0,
    availableSeats: 625,
    isDateFinal: true,
    isInquiryClosed: false,
    isRegistrationOpen: true,
    isPaymentEnabled: true,
    earlyRegistrationMode: false
  },
  {
    id: "prog-default-02",
    sequenceNumber: 2,
    name: "Ek Duje Ke Liye - Couple Seminar",
    slug: "surat-evening-seminar",
    city: "Surat",
    venue: "Auditorium / Seminar Hall",
    mapUrl: "https://share.google/y1jtFAZXuKusYTiUD",
    description: "An inspiring evening of deep love, understanding, and marital joy by Manish Vaghasiya.",
    price: 1500,
    status: "upcoming",
    registrationMode: "internal",
    date: "2026-09-11",
    time: "8:30 PM",
    capacity: 625,
    bookingsCount: 0,
    availableSeats: 625,
    isDateFinal: true,
    isInquiryClosed: false,
    isRegistrationOpen: true,
    isPaymentEnabled: true,
    earlyRegistrationMode: false
  },
  {
    id: "prog-default-03",
    sequenceNumber: 3,
    name: "Ek Duje Ke Liye - Zaverchand Meghani Auditorium",
    slug: "bhavnagar-couple-seminar",
    city: "Bhavnagar",
    venue: "Zaverchand Meghani Auditorium, Sardar Nagar, Bhavnagar",
    mapUrl: "https://share.google/h6kwNxYFEcwNP8oq8",
    description: "An inspiring evening of deep love, understanding, and marital joy by Manish Vaghasiya in Bhavnagar.",
    price: 1500,
    status: "upcoming",
    registrationMode: "internal",
    date: "2026-09-19",
    time: "8:30 PM",
    capacity: 500,
    bookingsCount: 0,
    availableSeats: 500,
    isDateFinal: true,
    isInquiryClosed: false,
    isRegistrationOpen: true,
    isPaymentEnabled: true,
    earlyRegistrationMode: false
  }
];
