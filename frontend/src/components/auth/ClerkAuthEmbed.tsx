'use client';

import React, { useEffect } from 'react';
import { SignIn, useUser } from '@clerk/nextjs';
import { authApi } from '@/services/authApi';
import toast from 'react-hot-toast';
import { useRouter } from 'next/navigation';

interface ClerkAuthEmbedProps {
  redirectTarget: string;
}

export function ClerkAuthEmbed({ redirectTarget }: ClerkAuthEmbedProps) {
  const router = useRouter();
  const { isSignedIn, user, isLoaded } = useUser();

  useEffect(() => {
    if (isLoaded && isSignedIn && user) {
      const email = user.primaryEmailAddress?.emailAddress;
      const phone = user.primaryPhoneNumber?.phoneNumber;
      const name = user.fullName || user.firstName || '';

      authApi.clerkLogin({ email, phone, name, clerkId: user.id })
        .then((res) => {
          if (res.success) {
            toast.success(`Welcome back, ${res.user.name || 'Attendee'}!`);
            if (res.role === 'STAFF' && redirectTarget === '/dashboard') {
              router.replace('/0703/karna');
            } else if (res.role === 'SUPER_ADMIN' && redirectTarget === '/dashboard') {
              router.replace('/1177/krishna');
            } else if (res.role === 'EVENT_ADMIN' && redirectTarget === '/dashboard') {
              router.replace('/0703/vidura');
            } else {
              router.replace(redirectTarget);
            }
          } else {
            toast.error(res.error || 'Failed to sync Clerk session.');
          }
        })
        .catch((err) => {
          toast.error(err.message || 'Error syncing Clerk session.');
        });
    }
  }, [isLoaded, isSignedIn, user, redirectTarget, router]);

  return (
    <div className="w-full flex justify-center py-2 animate-fade-in">
      <SignIn
        routing="hash"
        appearance={{
          elements: {
            rootBox: 'w-full max-w-sm mx-auto',
            card: 'bg-transparent shadow-none p-0 border-0',
            headerTitle: 'text-stone-900 font-extrabold text-base',
            headerSubtitle: 'text-stone-600 text-xs',
            footer: 'hidden',
            formButtonPrimary: 'w-full bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-700 hover:to-rose-800 text-white font-bold py-3.5 px-4 rounded-2xl shadow-lg shadow-rose-600/20 text-sm uppercase tracking-wider transition-all cursor-pointer',
            formFieldInput: 'w-full bg-stone-50 border border-stone-300 rounded-2xl py-3 px-4 text-stone-900 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-600 text-sm transition-all',
            socialButtonsBlockButton: 'w-full border border-stone-200 rounded-2xl py-3 hover:bg-stone-50 transition-all font-semibold text-stone-700 text-sm',
            dividerLine: 'bg-stone-200',
            dividerText: 'text-stone-400 text-xs uppercase'
          }
        }}
      />
    </div>
  );
}
