import React from 'react';
import { AuthProvider } from '@/features/auth/AuthContext';
import { PortalShell } from '@/components/PortalShell';

export default function ProtectedPortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <PortalShell>{children}</PortalShell>
    </AuthProvider>
  );
}
