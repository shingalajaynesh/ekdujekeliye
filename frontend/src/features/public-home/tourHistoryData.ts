export interface CompletedTourSeminar {
  id: string;
  city: string;
  dateDisplay: string;
  venueName: string;
  organizerNote?: string;
  statusText: string;
}

export const GUJARAT_TOUR_SEMINARS: CompletedTourSeminar[] = [
  { id: 'tour-01', city: 'Surat', dateDisplay: '27 June 2026', venueName: 'Surat City Hall', statusText: 'Housefull • Verified' },
  { id: 'tour-02', city: 'Surat', dateDisplay: '10 July 2026', venueName: 'Surat Executive Auditorium', statusText: 'Housefull • Verified' },
  { id: 'tour-03', city: 'Surat', dateDisplay: '24 July 2026', venueName: 'Surat Grand Hall', statusText: 'Housefull • Verified' },
  { id: 'tour-04', city: 'Surat', dateDisplay: '04 Aug 2026', venueName: 'Surat Central Hall', statusText: 'Housefull • Verified' },
  { id: 'tour-05', city: 'Surat', dateDisplay: '07 Aug 2026', venueName: 'Surat Central Hall', statusText: 'Housefull • Verified' },
  { id: 'tour-06', city: 'Surat', dateDisplay: '09 Aug 2026', venueName: 'Surat Central Hall', statusText: 'Housefull • Verified' },
  { id: 'tour-07', city: 'Surat', dateDisplay: '16 Aug 2026', venueName: 'Surat Central Hall', statusText: 'Housefull • Verified' },
  { id: 'tour-08', city: 'Rajkot', dateDisplay: '18 Aug 2026', venueName: 'Rajkot Auditorium', statusText: 'Housefull • Verified' },
  { id: 'tour-09', city: 'Ahmedabad', dateDisplay: '20 Aug 2026', venueName: 'Ahmedabad Convention Hall', statusText: 'Housefull • Verified' },
  { id: 'tour-10', city: 'Surat', dateDisplay: '21 Aug 2026', venueName: 'Surat Central Hall', statusText: 'Housefull • Verified' },
  { id: 'tour-11', city: 'Surat', dateDisplay: '27 Aug 2026', venueName: 'Surat Central Hall', statusText: 'Housefull • Verified' },
  { id: 'tour-12', city: 'Rajkot', dateDisplay: '29 Aug 2026', venueName: 'Rajkot Convention Hall', statusText: 'Housefull • Verified' },
  { id: 'tour-13', city: 'Ahmedabad', dateDisplay: '30 Aug 2026', venueName: 'Ahmedabad City Center', statusText: 'Housefull • Verified' },
  { id: 'tour-14', city: 'Surat', dateDisplay: '07 Sep 2026', venueName: 'Surat Special Couple Session', statusText: 'Housefull • Verified' },
  { id: 'tour-15', city: 'Rajkot', dateDisplay: '09 Sep 2026', venueName: 'Rajkot Auditorium Session', organizerNote: 'With Royal Net & Emporia Events', statusText: 'Housefull • Verified' },
  { id: 'tour-16', city: 'Jamnagar', dateDisplay: '10 Sep 2026', venueName: 'Jamnagar Convention Auditorium', organizerNote: 'With Royal Net & Emporia Events', statusText: 'Housefull • Verified' },
  { id: 'tour-17', city: 'Surat', dateDisplay: '11 Sep 2026', venueName: 'Smruti Bhavan Auditorium, Surat', statusText: 'Housefull • Verified' },
  { id: 'tour-18', city: 'Vadodara', dateDisplay: '13 Sep 2026', venueName: 'Vadodara Auditorium Session', organizerNote: 'With Brothers Event', statusText: 'Housefull • Verified' },
  { id: 'tour-19', city: 'Bhavnagar', dateDisplay: '19 Sep 2026', venueName: 'Zaverchand Meghani Auditorium', statusText: 'Housefull • Verified' },
  { id: 'tour-20', city: 'Rajkot', dateDisplay: '21 & 22 Sep 2026', venueName: 'Rajkot Premier Hall', organizerNote: 'With JK Studio', statusText: 'Housefull • Verified' },
  { id: 'tour-21', city: 'Ahmedabad', dateDisplay: '25 Sep 2026', venueName: 'Ahmedabad Grand Auditorium', organizerNote: 'With Brother Event', statusText: 'Housefull • Verified' },
  { id: 'tour-22', city: 'Vadodara', dateDisplay: '27 Sep 2026', venueName: 'Vadodara Executive Session', statusText: 'Housefull • Verified' },
  { id: 'tour-23', city: 'Surat', dateDisplay: '29 Sep 2026', venueName: 'Surat Pre-Finale Couple Assembly', statusText: 'Housefull • Verified' },
  { id: 'tour-24', city: 'Surat', dateDisplay: '25 Oct 2026', venueName: 'Pandit Dindayal Upadhyay Indoor Stadium, Surat', organizerNote: 'Historic Couple Grand Finale', statusText: 'Housefull • Celebrated' }
];

export const TOUR_CITIES_SUMMARY = [
  { city: 'Surat', count: 12 },
  { city: 'Rajkot', count: 4 },
  { city: 'Ahmedabad', count: 3 },
  { city: 'Vadodara', count: 2 },
  { city: 'Jamnagar', count: 1 },
  { city: 'Bhavnagar', count: 1 }
];
