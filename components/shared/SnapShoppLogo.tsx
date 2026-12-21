'use client';

import React from 'react';
import { cn } from '@/lib/utils/cn';

interface SnapShoppLogoProps {
  size?: 'sm' | 'md' | 'lg';
  dark?: boolean;
  showTagline?: boolean;
  className?: string;
}

export function SnapShoppLogo({
  size = 'md',
  dark = false,
  showTagline = false,
  className,
}: SnapShoppLogoProps) {
  const iconCls =
    size === 'lg'
      ? 'w-11 h-11 sm:w-12 sm:h-12'
      : size === 'sm'
      ? 'w-7 h-7 sm:w-8 sm:h-8'
      : 'w-9 h-9 sm:w-10 sm:h-10';

  const textCls =
    size === 'lg'
      ? 'text-2xl sm:text-3xl'
      : size === 'sm'
      ? 'text-base sm:text-xl'
      : 'text-xl sm:text-2xl';

  return (
    <span className={cn('inline-flex flex-col select-none', className)}>
      <span
        className={cn(
          'inline-flex items-center gap-2 font-display font-bold tracking-[-0.04em] leading-none',
          dark ? 'text-[#F5F3EE]' : 'text-[#0F0F0F]',
          textCls
        )}
      >
        <span
          className={cn(
            'rounded-full overflow-hidden shrink-0 border-[1.5px] bg-[#FFD447]',
            dark ? 'border-[#C8F53C]' : 'border-[#0F0F0F]',
            iconCls
          )}
        >
          <img
            src="/images/snap-shopp-logo.jpg"
            alt="Snap Shopp"
            className="w-full h-full object-cover scale-[1.15]"
          />
        </span>
        <span className="whitespace-nowrap">Snap Shopp</span>
      </span>
      {showTagline && (
        <span
          className={cn(
            'text-[11px] font-semibold mt-1',
            dark ? 'text-[#CFCDC6]' : 'text-[#5E5C56]'
          )}
        >
          Get a ready to use live site in just 67 seconds.
        </span>
      )}
    </span>
  );
}
