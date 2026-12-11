/**
 * Canonical Indian States, Union Territories, major cities, and location/phone
 * normalization helpers shared across City & State Lead capture and reporting.
 */

export const INDIAN_STATES = [
  'Gujarat',
  'Maharashtra',
  'Rajasthan',
  'Madhya Pradesh',
  'Delhi',
  'Karnataka',
  'Telangana',
  'Tamil Nadu',
  'West Bengal',
  'Uttar Pradesh',
  'Punjab',
  'Haryana',
  'Goa',
  'Andhra Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Himachal Pradesh',
  'Jammu & Kashmir',
  'Jharkhand',
  'Kerala',
  'Odisha',
  'Puducherry',
  'Uttarakhand',
  'Other / International'
];

export const CITIES_BY_STATE = {
  Gujarat: [
    'Surat',
    'Ahmedabad',
    'Vadodara',
    'Rajkot',
    'Gandhinagar',
    'Bhavnagar',
    'Jamnagar',
    'Junagadh',
    'Anand',
    'Nadiad',
    'Mehsana',
    'Vapi',
    'Valsad',
    'Navsari',
    'Bharuch',
    'Ankleshwar',
    'Morbi',
    'Gandhidham',
    'Bhuj',
    'Porbandar',
    'Amreli',
    'Palanpur',
    'Patan',
    'Himmatnagar',
    'Surendranagar',
    'Veraval',
    'Botad',
    'Godhra',
    'Dahod',
    'Bardoli'
  ],
  Maharashtra: [
    'Mumbai',
    'Navi Mumbai',
    'Thane',
    'Pune',
    'Nashik',
    'Nagpur',
    'Aurangabad',
    'Solapur',
    'Kolhapur',
    'Sangli',
    'Jalgaon',
    'Kalyan-Dombivli'
  ],
  Rajasthan: [
    'Jaipur',
    'Udaipur',
    'Jodhpur',
    'Kota',
    'Ajmer',
    'Bikaner',
    'Bhilwara',
    'Mount Abu',
    'Banswara',
    'Dungarpur',
    'Sirohi',
    'Alwar'
  ],
  'Madhya Pradesh': [
    'Indore',
    'Bhopal',
    'Ujjain',
    'Jabalpur',
    'Gwalior',
    'Ratlam',
    'Dewas',
    'Neemuch'
  ],
  Delhi: ['New Delhi', 'South Delhi', 'West Delhi', 'North Delhi', 'East Delhi'],
  Karnataka: ['Bengaluru', 'Mysuru', 'Hubballi', 'Mangaluru', 'Belagavi'],
  Telangana: ['Hyderabad', 'Warangal', 'Nizamabad', 'Secunderabad'],
  'Tamil Nadu': ['Chennai', 'Coimbatore', 'Madurai', 'Tiruchirappalli', 'Salem'],
  'West Bengal': ['Kolkata', 'Siliguri', 'Howrah', 'Durgapur'],
  'Uttar Pradesh': ['Lucknow', 'Noida', 'Ghaziabad', 'Kanpur', 'Varanasi', 'Agra', 'Prayagraj'],
  Punjab: ['Ludhiana', 'Amritsar', 'Jalandhar', 'Patiala', 'Bathinda', 'Mohali'],
  Haryana: ['Gurugram', 'Faridabad', 'Panipat', 'Karnal', 'Ambala'],
  Goa: ['Panaji', 'Margao', 'Mapusa', 'Vasco da Gama'],
  'Andhra Pradesh': ['Visakhapatnam', 'Vijayawada', 'Guntur', 'Tirupati'],
  Assam: ['Guwahati', 'Silchar', 'Dibrugarh'],
  Bihar: ['Patna', 'Gaya', 'Muzaffarpur'],
  Chandigarh: ['Chandigarh'],
  Chhattisgarh: ['Raipur', 'Bhilai', 'Bilaspur'],
  'Himachal Pradesh': ['Shimla', 'Dharamshala', 'Solan'],
  'Jammu & Kashmir': ['Jammu', 'Srinagar'],
  Jharkhand: ['Ranchi', 'Jamshedpur', 'Dhanbad'],
  Kerala: ['Kochi', 'Thiruvananthapuram', 'Kozhikode'],
  Odisha: ['Bhubaneswar', 'Cuttack', 'Rourkela'],
  Puducherry: ['Puducherry'],
  Uttarakhand: ['Dehradun', 'Haridwar', 'Haldwani'],
  'Other / International': []
};

const STATE_LOOKUP = new Map(INDIAN_STATES.map((s) => [s.toLowerCase(), s]));

/**
 * Known city aliases mapped to canonical display spellings.
 */
const CITY_ALIASES = new Map([
  ['ahemdabad', 'Ahmedabad'],
  ['ahmadabad', 'Ahmedabad'],
  ['amdavad', 'Ahmedabad'],
  ['ahm', 'Ahmedabad'],
  ['baroda', 'Vadodara'],
  ['broda', 'Vadodara'],
  ['bangalore', 'Bengaluru'],
  ['bombay', 'Mumbai'],
  ['calcutta', 'Kolkata'],
  ['madras', 'Chennai'],
  ['gurgaon', 'Gurugram'],
  ['trivandrum', 'Thiruvananthapuram']
]);

function toTitleCase(input) {
  return String(input || '')
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((word) => {
      if (!word) return '';
      if (/^[A-Z]{2,}$/.test(word) && word.length <= 3) return word;
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}

export function cleanIndianPhone(raw) {
  let digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  } else if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  } else if (digits.length > 10) {
    digits = digits.slice(-10);
  }
  return digits;
}

export function isValidIndianPhone(digits) {
  return /^[6-9]\d{9}$/.test(String(digits || ''));
}

export function normalizeStateValue(rawState) {
  const cleaned = String(rawState || '').trim().replace(/\s+/g, ' ');
  if (!cleaned) return '';
  if (cleaned.toLowerCase() === 'other') return 'Other / International';
  return STATE_LOOKUP.get(cleaned.toLowerCase()) || toTitleCase(cleaned);
}

export function resolveCanonicalLocation(rawState, rawCity, rawCustomCity = '') {
  const state = normalizeStateValue(rawState);
  if (!state || state.length > 80) {
    const err = new Error('કૃપા કરીને માન્ય રાજ્ય (State) પસંદ કરો.');
    err.statusCode = 400;
    throw err;
  }

  let candidateCity = String(rawCity || '').trim();
  if (!candidateCity || candidateCity.toLowerCase() === 'other' || candidateCity.toLowerCase() === '__other__') {
    candidateCity = String(rawCustomCity || '').trim();
  }

  candidateCity = candidateCity.replace(/\s+/g, ' ').trim();
  if (!candidateCity || candidateCity.length < 2 || candidateCity.length > 80) {
    const err = new Error('કૃપા કરીને માન્ય શહેરનું નામ (City Name) દાખલ કરો.');
    err.statusCode = 400;
    throw err;
  }

  const lowerCandidate = candidateCity.toLowerCase();
  const stateCities = CITIES_BY_STATE[state] || [];
  const stateCityMatch = stateCities.find((c) => c.toLowerCase() === lowerCandidate);
  const aliasMatch = CITY_ALIASES.get(lowerCandidate);
  const city = stateCityMatch || aliasMatch || toTitleCase(candidateCity);

  return {
    state,
    stateNormalized: state.toLowerCase(),
    city,
    cityNormalized: city.toLowerCase()
  };
}

export function normalizeFilterToken(value) {
  const cleaned = String(value || '').trim().replace(/\s+/g, ' ').toLowerCase();
  if (!cleaned || cleaned === 'all') return '';
  return CITY_ALIASES.get(cleaned)?.toLowerCase() || cleaned;
}
