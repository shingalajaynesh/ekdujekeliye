'use client';

import React from 'react';

interface SafeClerkProviderProps {
  children: React.ReactNode;
}

export function SafeClerkProvider({ children }: SafeClerkProviderProps) {
  return <>{children}</>;
}

