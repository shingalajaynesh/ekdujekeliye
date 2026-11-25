export function getIndianFinancialYear(dateStr) {
  let year;
  let month;
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ''))) {
    const parts = String(dateStr).split('-').map(Number);
    year = parts[0];
    month = parts[1];
  } else {
    const now = new Date();
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit'
    }).format(now).split('-').map(Number);
    year = parts[0];
    month = parts[1];
  }

  const startYear = month >= 4 ? year : year - 1;
  const endShort = String((startYear + 1) % 100).padStart(2, '0');
  return `${startYear}-${endShort}`; // e.g., 2026-27
}

export function getShortFyCode(fy) {
  const [startStr, endShort] = String(fy || '2026-27').split('-');
  return `${String(startStr).slice(-2)}-${endShort}`; // e.g., 26-27
}

export function round2(num) {
  return Math.round((Number(num || 0) + Number.EPSILON) * 100) / 100;
}

export function numberToWordsINR(num) {
  const a = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
    'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'
  ];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function twoDigits(n) {
    if (n < 20) return a[n];
    const d = n % 10;
    return b[Math.floor(n / 10)] + (d ? ' ' + a[d] : '');
  }

  const integerPart = Math.floor(Math.max(0, Number(num || 0)));
  const paisaPart = Math.round((Math.max(0, Number(num || 0)) - integerPart) * 100);
  if (integerPart === 0 && paisaPart === 0) return 'Zero Rupees Only';

  let str = '';
  const crore = Math.floor(integerPart / 10000000);
  const lakh = Math.floor((integerPart % 10000000) / 100000);
  const thousand = Math.floor((integerPart % 100000) / 1000);
  const hundred = Math.floor((integerPart % 1000) / 100);
  const rest = integerPart % 100;

  if (crore) str += twoDigits(crore) + ' Crore ';
  if (lakh) str += twoDigits(lakh) + ' Lakh ';
  if (thousand) str += twoDigits(thousand) + ' Thousand ';
  if (hundred) str += twoDigits(hundred) + ' Hundred ';
  if (rest) str += (str ? 'and ' : '') + twoDigits(rest) + ' ';

  let out = 'Rupees ' + str.trim();
  if (paisaPart > 0) {
    out += ' and ' + twoDigits(paisaPart) + ' Paise';
  }
  return out + ' Only';
}

export function computeInvoiceTotals({
  lineItems = [],
  discountAmount = 0,
  invoiceType = 'NON_GST',
  gstMode = 'EXCLUSIVE',
  gstRatePercent = 18,
  issuerStateCode = '24',
  buyerStateCode = '24',
  advanceAdjusted = 0
}) {
  const normalizedItems = (lineItems || []).map(item => {
    const qty = Math.max(0, Number(item.qty ?? 1));
    const rate = Math.max(0, Number(item.rate ?? 0));
    const amount = round2(qty * rate);
    return {
      description: String(item.description || 'Seminar / Program').trim(),
      qty,
      unitLabel: String(item.unitLabel || 'Program').trim(),
      rate,
      amount
    };
  });

  const subtotal = round2(normalizedItems.reduce((s, i) => s + i.amount, 0));
  const discount = round2(Math.min(subtotal, Math.max(0, Number(discountAmount || 0))));
  const netBase = round2(Math.max(0, subtotal - discount));

  if (invoiceType !== 'GST') {
    const grandTotal = netBase;
    const adv = round2(Math.min(grandTotal, Math.max(0, Number(advanceAdjusted || 0))));
    const balanceDue = round2(Math.max(0, grandTotal - adv));
    return {
      lineItems: normalizedItems,
      subtotal,
      discountAmount: discount,
      taxableAmount: netBase,
      cgstAmount: 0,
      sgstAmount: 0,
      igstAmount: 0,
      totalTax: 0,
      grandTotal,
      advanceAdjusted: adv,
      balanceDue,
      taxType: 'NONE',
      effectiveGstMode: 'NONE',
      effectiveRatePercent: 0
    };
  }

  const rate = Math.max(0, Number(gstRatePercent ?? 18));
  const isIntraState = String(issuerStateCode || '24').trim() === String(buyerStateCode || '24').trim();
  const taxType = isIntraState ? 'CGST_SGST' : 'IGST';

  let taxableAmount = 0;
  let totalTax = 0;
  let grandTotal = 0;

  if (gstMode === 'INCLUSIVE') {
    grandTotal = netBase;
    taxableAmount = round2(grandTotal / (1 + rate / 100));
    totalTax = round2(grandTotal - taxableAmount);
  } else {
    taxableAmount = netBase;
    totalTax = round2((taxableAmount * rate) / 100);
    grandTotal = round2(taxableAmount + totalTax);
  }

  let cgstAmount = 0;
  let sgstAmount = 0;
  let igstAmount = 0;

  if (isIntraState) {
    cgstAmount = round2(totalTax / 2);
    sgstAmount = round2(totalTax - cgstAmount);
  } else {
    igstAmount = totalTax;
  }

  const adv = round2(Math.min(grandTotal, Math.max(0, Number(advanceAdjusted || 0))));
  const balanceDue = round2(Math.max(0, grandTotal - adv));

  return {
    lineItems: normalizedItems,
    subtotal,
    discountAmount: discount,
    taxableAmount,
    cgstAmount,
    sgstAmount,
    igstAmount,
    totalTax,
    grandTotal,
    advanceAdjusted: adv,
    balanceDue,
    taxType,
    effectiveGstMode: gstMode === 'INCLUSIVE' ? 'INCLUSIVE' : 'EXCLUSIVE',
    effectiveRatePercent: rate
  };
}
