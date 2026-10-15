'use client';

import Image from "next/image";
import Link from "next/link";
import { ClerkAuthEmbed } from "@/components/auth/ClerkAuthEmbed";

export default function SignInPage() {
  return (
    <div className="min-h-screen bg-[#FAF9F6] text-slate-900 flex flex-col justify-between items-center p-4 sm:p-6 relative overflow-hidden font-sans select-none">
      <div className="absolute top-[-10%] left-1/2 -translate-x-1/2 w-[600px] h-[350px] bg-gradient-to-b from-rose-200/40 via-amber-100/30 to-transparent rounded-full blur-3xl pointer-events-none" />
      <header className="w-full max-w-md pt-4 flex items-center justify-between z-10">
        <Link href="/" className="flex items-center gap-2.5">
          <Image src="/logo.png" alt="Ek Duje Ke Liye Logo" width={36} height={36} className="h-8 w-auto object-contain" />
          <span className="font-extrabold text-slate-900 text-sm tracking-tight">
            Ek Duje Ke Liye
          </span>
        </Link>
        <Link href="/login" className="text-xs font-bold text-rose-700 hover:text-rose-800 transition-colors">
          WhatsApp OTP →
        </Link>
      </header>

      <main className="max-w-md w-full my-auto z-10 py-6 flex justify-center">
        <ClerkAuthEmbed redirectTarget="/dashboard" />
      </main>

      <footer className="w-full max-w-md pb-4 text-center text-[11px] text-stone-400 font-medium z-10">
        &copy; {new Date().getFullYear()} Ek Duje Ke Liye &middot; Secure Identity
      </footer>
    </div>
  );
}
