'use client';

import React, { useState, useEffect } from 'react';
import { ClerkProvider } from '@clerk/nextjs';

interface SafeClerkProviderProps {
  children: React.ReactNode;
}

export function SafeClerkProvider({ children }: SafeClerkProviderProps) {
  const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  const [isLocalWithLiveKey, setIsLocalWithLiveKey] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && publishableKey?.startsWith('pk_live_')) {
      const host = window.location.hostname;
      if (host === 'localhost' || host === '127.0.0.1') {
        setIsLocalWithLiveKey(true);
      }
    }
  }, [publishableKey]);

  if (!publishableKey || isLocalWithLiveKey) {
    return <>{children}</>;
  }

  return (
    <ClerkProvider
      publishableKey={publishableKey}
      appearance={{
        elements: {
          footer: 'hidden',
          card: 'shadow-xl rounded-2xl border border-stone-200'
        }
      }}
    >
      {children}
    </ClerkProvider>
  );
}
