'use client';

import React from 'react';
import { ClerkProvider } from '@clerk/nextjs';

interface SafeClerkProviderProps {
  children: React.ReactNode;
}

export function SafeClerkProvider({ children }: SafeClerkProviderProps) {
  const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;

  if (!publishableKey) {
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
