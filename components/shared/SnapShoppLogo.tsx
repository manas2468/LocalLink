'use client';

import React from 'react';
import { cn } from '@/lib/utils/cn';

interface SnapShoppLogoProps {
  size?: 'sm' | 'md' | 'lg';
  dark?: boolean;
  className?: string;
}

export function SnapShoppLogo({ size = 'md', dark = false, className }: SnapShoppLogoProps) {
  const textCls =
    size === 'lg'
      ? 'text-2xl sm:text-3xl'
      : size === 'sm'
      ? 'text-lg sm:text-xl'
      : 'text-xl sm:text-2xl';

  const dotCls =
    size === 'lg'
      ? 'w-2.5 h-2.5 mt-2'
      : size === 'sm'
      ? 'w-2 h-2 mt-1.5'
      : 'w-2.5 h-2.5 mt-1.5';

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 font-display font-bold tracking-[-0.04em] leading-none select-none',
        dark ? 'text-[#F5F3EE]' : 'text-[#0F0F0F]',
        textCls,
        className
      )}
    >
      <span>Snap Shopp</span>
      <span
        aria-hidden="true"
        className={cn(
          'rounded-full bg-[#C8F53C] shrink-0',
          dark ? 'border border-[#0F0F0F]' : 'border-2 border-[#0F0F0F]',
          dotCls
        )}
      />
    </span>
  );
}
