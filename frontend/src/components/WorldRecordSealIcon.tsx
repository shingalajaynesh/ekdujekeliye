import React from 'react';

interface WorldRecordSealIconProps {
  className?: string;
  size?: number;
}

export function WorldRecordSealIcon({
  className = 'w-6 h-6',
  size = 24
}: WorldRecordSealIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="goldSealGrad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F59E0B" />
          <stop offset="0.5" stopColor="#D97706" />
          <stop offset="1" stopColor="#B45309" />
        </linearGradient>
        <linearGradient id="starGrad" x1="12" y1="6" x2="12" y2="15" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FEF3C7" />
          <stop offset="1" stopColor="#FDE68A" />
        </linearGradient>
      </defs>

      {/* Outer Royal Ribbon / Seal Body */}
      <circle cx="12" cy="11" r="9" fill="url(#goldSealGrad)" stroke="#B45309" strokeWidth="1" />
      <circle cx="12" cy="11" r="7.5" stroke="#FDE68A" strokeWidth="0.8" strokeDasharray="1.5 1.5" />

      {/* Central Star of Excellence */}
      <path
        d="M12 6.5L13.3 9.4L16.5 9.7L14.1 11.8L14.8 14.9L12 13.3L9.2 14.9L9.9 11.8L7.5 9.7L10.7 9.4L12 6.5Z"
        fill="url(#starGrad)"
        stroke="#92400E"
        strokeWidth="0.5"
      />

      {/* Bottom Ribbon Tails */}
      <path
        d="M8.5 18L10 16L12 18.5L14 16L15.5 18L14 21.5L12 20L10 21.5L8.5 18Z"
        fill="url(#goldSealGrad)"
        stroke="#92400E"
        strokeWidth="0.5"
      />
    </svg>
  );
}
