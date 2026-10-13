'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import { OrganizerAgreementPage } from '@/features/organizer-agreement/OrganizerAgreementPage';

export default function OrganizerAgreementRoutePage() {
  const params = useParams();
  const token = typeof params?.token === 'string'
    ? params.token
    : Array.isArray(params?.token)
    ? params.token[0]
    : '';

  return <OrganizerAgreementPage code={token} />;
}
