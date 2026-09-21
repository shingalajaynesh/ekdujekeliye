/**
 * Standardized Date Formatting Utilities for Ek Duje Ke Liye Frontend
 * Formats all dates to DD-MM-YYYY or DD Month YYYY across passes, event cards, tickets, tables, and admin.
 */

/**
 * Formats any date string (ISO YYYY-MM-DD, timestamp, or DD-MM-YYYY) into DD-MM-YYYY
 * @param dateInput - Date string or Date object
 * @param separator - Default '-' (e.g. 25-10-2026) or '/' (e.g. 25/10/2026)
 * @returns string in DD-MM-YYYY format
 */
export function formatToDDMMYYYY(dateInput?: string | Date | null, separator: '-' | '/' = '-'): string {
  if (!dateInput) return '';
  const str = String(dateInput).trim();
  if (str.toUpperCase() === 'TBD' || str.toUpperCase() === 'TBA') {
    return 'તારીખ ટૂંક સમયમાં (TBD)';
  }

  // Already DD-MM-YYYY or DD/MM/YYYY
  const dmyMatch = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmyMatch) {
    const day = dmyMatch[1].padStart(2, '0');
    const month = dmyMatch[2].padStart(2, '0');
    const year = dmyMatch[3];
    return `${day}${separator}${month}${separator}${year}`;
  }

  // ISO YYYY-MM-DD
  const ymdMatch = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (ymdMatch) {
    const year = ymdMatch[1];
    const month = ymdMatch[2].padStart(2, '0');
    const day = ymdMatch[3].padStart(2, '0');
    return `${day}${separator}${month}${separator}${year}`;
  }

  // DD Month YYYY (e.g. 25 Oct 2026, 25 October 2026)
  const monthNameMatch = str.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (monthNameMatch) {
    const day = monthNameMatch[1].padStart(2, '0');
    const mStr = monthNameMatch[2].toLowerCase();
    const year = monthNameMatch[3];
    const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    const mIdx = months.findIndex(m => mStr.startsWith(m));
    if (mIdx !== -1) {
      const month = String(mIdx + 1).padStart(2, '0');
      return `${day}${separator}${month}${separator}${year}`;
    }
  }

  try {
    const d = new Date(dateInput);
    if (!isNaN(d.getTime())) {
      const utcMs = d.getTime() + (d.getTimezoneOffset() * 60 * 1000);
      const istDate = new Date(utcMs + (5.5 * 60 * 60 * 1000));
      const day = String(istDate.getDate()).padStart(2, '0');
      const month = String(istDate.getMonth() + 1).padStart(2, '0');
      const year = istDate.getFullYear();
      return `${day}${separator}${month}${separator}${year}`;
    }
  } catch (_) {}

  return str;
}

/**
 * Format date as DD MMM YYYY (e.g. 25 Oct 2026) or DD Month YYYY (e.g. 25 October 2026)
 * @param dateInput - Raw date string or Date object
 * @param shortMonth - true for '25 Oct 2026', false for '25 October 2026'
 * @returns string Formatted date
 */
export function formatDDMonthYYYY(dateInput?: string | Date | null, shortMonth: boolean = true): string {
  if (!dateInput) return '';
  const str = String(dateInput).trim();
  if (str.toUpperCase() === 'TBD' || str.toUpperCase() === 'TBA') {
    return 'તારીખ ટૂંક સમયમાં (TBD)';
  }

  const dmy = formatToDDMMYYYY(dateInput, '-');
  if (dmy.includes('TBD') || !dmy.includes('-')) return dmy;

  const parts = dmy.split('-');
  if (parts.length === 3) {
    const [day, month, year] = parts;
    const shortMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const fullMonths = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const mIdx = parseInt(month, 10) - 1;
    const mName = shortMonth ? (shortMonths[mIdx] || month) : (fullMonths[mIdx] || month);
    return `${day} ${mName} ${year}`;
  }
  return dmy;
}

/**
 * Normalizes any DD-MM-YYYY, DD/MM/YYYY, DD Month YYYY, or ISO input to standard ISO YYYY-MM-DD
 * Ensures MongoDB string queries, date inputs, and chronological sorting always remain 100% stable.
 * @param dateInput - Date string or Date object
 * @returns string YYYY-MM-DD or original string if non-standard
 */
export function parseDateToISO(dateInput?: string | Date | null): string {
  if (!dateInput) return '';
  const str = String(dateInput).trim();
  if (str.toUpperCase() === 'TBD' || str.toUpperCase() === 'TBA') {
    return str.toUpperCase();
  }

  // DD-MM-YYYY or DD/MM/YYYY -> YYYY-MM-DD
  const dmyMatch = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmyMatch) {
    const day = dmyMatch[1].padStart(2, '0');
    const month = dmyMatch[2].padStart(2, '0');
    const year = dmyMatch[3];
    return `${year}-${month}-${day}`;
  }

  // Already YYYY-MM-DD
  const ymdMatch = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (ymdMatch) {
    const year = ymdMatch[1];
    const month = ymdMatch[2].padStart(2, '0');
    const day = ymdMatch[3].padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  // DD Month YYYY (e.g. 25 Oct 2026, 25 October 2026)
  const monthNameMatch = str.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (monthNameMatch) {
    const day = monthNameMatch[1].padStart(2, '0');
    const mStr = monthNameMatch[2].toLowerCase();
    const year = monthNameMatch[3];
    const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    const mIdx = months.findIndex(m => mStr.startsWith(m));
    if (mIdx !== -1) {
      const month = String(mIdx + 1).padStart(2, '0');
      return `${year}-${month}-${day}`;
    }
  }

  try {
    const d = new Date(dateInput);
    if (!isNaN(d.getTime())) {
      const utcMs = d.getTime() + (d.getTimezoneOffset() * 60 * 1000);
      const istDate = new Date(utcMs + (5.5 * 60 * 60 * 1000));
      const year = istDate.getFullYear();
      const month = String(istDate.getMonth() + 1).padStart(2, '0');
      const day = String(istDate.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    }
  } catch (_) {}

  return str;
}

/**
 * Format Indian date with DD-MM-YYYY and readable month
 * Example: 25-10-2026 (25 October 2026)
 */
export function formatIndianDate(dateStr?: string | null): string {
  if (!dateStr || dateStr.toLowerCase() === 'tbd') return 'તારીખ ટૂંક સમયમાં (TBD)';
  const dmy = formatToDDMMYYYY(dateStr, '-');
  if (dmy.includes('TBD')) return dmy;

  const parts = dmy.split('-');
  if (parts.length === 3) {
    const [day, month, year] = parts;
    const months = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];
    const monthName = months[parseInt(month, 10) - 1] || month;
    return `${day}-${month}-${year} (${day} ${monthName} ${year})`;
  }
  return dateStr;
}

/**
 * Alias matching backend utility for Gujarati display format
 */
export const formatIndianDateDisplay = formatIndianDate;

