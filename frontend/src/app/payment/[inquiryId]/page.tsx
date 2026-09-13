'use client';

import { DirectPaymentPage } from '@/features/payment-direct/DirectPaymentPage';
import { formatIndianDate } from '@/utils/dateFormat';

export { formatIndianDate };

export default function PaymentRetryRoutePage() {
  return <DirectPaymentPage />;
}
