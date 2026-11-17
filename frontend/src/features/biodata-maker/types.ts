export type BiodataThemeId = 'royal-maroon' | 'classic-rose' | 'ivory-gold';

export type BiodataLanguage = 'en' | 'gu';

export interface BiodataData {
  // Auspicious Header
  headingTitle: string;
  subHeading: string;
  photoUrl?: string;

  // Personal Information
  fullName: string;
  gender: 'Male' | 'Female';
  birthDate: string;
  birthTime: string;
  birthPlace: string;
  height: string;
  weight?: string;
  complexion: string;
  bloodGroup: string;
  rashi: string;
  nakshatra: string;
  gotra: string;

  // Education & Career
  education: string;
  occupation: string;
  annualIncome: string;
  currentCity: string;

  // Family Information
  fatherName: string;
  fatherOccupation: string;
  motherName: string;
  motherOccupation: string;
  familyType: 'Joint' | 'Nuclear';
  nativePlace: string; // Vatan / Gam
  mosalPlace: string;  // Maternal / Mosal

  // Siblings
  brothersDetails: string;
  sistersDetails: string;

  // Contact Information
  contactPerson: string;
  contactNumber: string;
  alternateNumber: string;
  email: string;
  residentialAddress: string;

  // Expectations
  expectations?: string;
}

export const SAMPLE_BIODATA_EN: BiodataData = {
  headingTitle: '|| Shree Ganeshay Namah ||',
  subHeading: 'Marriage Bio-Data',
  fullName: 'Jaynesh V. Patel',
  gender: 'Male',
  birthDate: '18 October 1998',
  birthTime: '06:45 AM',
  birthPlace: 'Surat, Gujarat',
  height: "5' 10\"",
  weight: '72 kg',
  complexion: 'Fair',
  bloodGroup: 'B+',
  rashi: 'Tula (Libra)',
  nakshatra: 'Chitra',
  gotra: 'Kashyap',
  education: 'B.Tech in Computer Engineering',
  occupation: 'Senior Software Engineer at Tech Corp',
  annualIncome: '₹18,00,000 PA',
  currentCity: 'Surat / Ahmedabad',
  fatherName: 'Vipulbhai M. Patel',
  fatherOccupation: 'Diamond Merchant / Business',
  motherName: 'Geetaben V. Patel',
  motherOccupation: 'Homemaker',
  familyType: 'Joint',
  nativePlace: 'Amreli, Saurashtra',
  mosalPlace: 'Bhavnagar (Gopaldas K. Sheth)',
  brothersDetails: '1 Younger Brother (Studying MBA)',
  sistersDetails: '1 Elder Sister (Married, settled in Pune)',
  contactPerson: 'Vipulbhai Patel (Father)',
  contactNumber: '+91 98985 32835',
  alternateNumber: '+91 88666 32835',
  email: 'patel.family.surat@example.com',
  residentialAddress: 'B-402, Royal Residency, Adajan, Surat, Gujarat - 395009',
  expectations: 'Looking for a cultured, well-educated, and family-oriented partner with shared moral values.'
};

export const SAMPLE_BIODATA_GU: BiodataData = {
  headingTitle: '|| શ્રી ગણેશાય નમઃ ||',
  subHeading: 'લગ્ન બાયો-ડેટા',
  fullName: 'જયનેશ વિપુલભાઈ પટેલ',
  gender: 'Male',
  birthDate: '૧૮ ઓક્ટોબર ૧૯૯૮',
  birthTime: 'સવારે ૦૬:૪૫ વાગ્યે',
  birthPlace: 'સુરત, ગુજરાત',
  height: "૫' ૧૦\"",
  weight: '૭૨ કિગ્રા',
  complexion: 'ગૌરવર્ણ',
  bloodGroup: 'B+',
  rashi: 'તુલા',
  nakshatra: 'ચિત્રા',
  gotra: 'કશ્યપ',
  education: 'બી.ટેક (કમ્પ્યુટર એન્જિનિયરિંગ)',
  occupation: 'સિનિયર સોફ્ટવેર એન્જિનિયર',
  annualIncome: '₹૧૮,૦૦,૦૦૦ વાર્ષિક',
  currentCity: 'સુરત / અમદાવાદ',
  fatherName: 'વિપુલભાઈ મનજીભાઈ પટેલ',
  fatherOccupation: 'વેપાર (હીરા ઉદ્યોગ)',
  motherName: 'ગીતાબેન વિપુલભાઈ પટેલ',
  motherOccupation: 'ગૃહણી',
  familyType: 'Joint',
  nativePlace: 'અમરેલી, સૌરાષ્ટ્ર',
  mosalPlace: 'ભાવનગર (ગોપાલદાસ કે. શેઠ)',
  brothersDetails: '૧ નાનો ભાઈ (MBA અભ્યાસરત)',
  sistersDetails: '૧ મોટી બહેન (પરિણીત, પુણે)',
  contactPerson: 'વિપુલભાઈ પટેલ (પિતાશ્રી)',
  contactNumber: '+91 98985 32835',
  alternateNumber: '+91 88666 32835',
  email: 'patel.family.surat@example.com',
  residentialAddress: 'બી-૪૦૨, રોયલ રેસિડેન્સી, અડાજણ, સુરત, ગુજરાત - ૩૯૫૦૦૯',
  expectations: 'સંસ્કારી, સુશિક્ષિત અને કુટુંબપ્રેમી જીવનસાથીની અપેક્ષા.'
};
