// ============================================================
// LocalLink — Badge Component (components/ui/Badge.tsx)
// ============================================================

import React from 'react';
import { cn } from '@/lib/utils/cn';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'emerald' | 'orange' | 'indigo' | 'slate' | 'red';
  hasDot?: boolean;
}

export function Badge({
  className,
  variant = 'slate',
  hasDot = false,
  children,
  ...props
}: BadgeProps) {
  const variants = {
    emerald: 'bg-[#C8F53C] text-[#0F0F0F] border-[#0F0F0F]',
    orange: 'bg-[#FFD3C2] text-[#0F0F0F] border-[#0F0F0F]',
    indigo: 'bg-[#D9D2FF] text-[#0F0F0F] border-[#0F0F0F]',
    slate: 'bg-white text-[#0F0F0F] border-[#0F0F0F]',
    red: 'bg-[#FFD3C2] text-[#7A1C1C] border-[#0F0F0F]',
  };

  const dots = {
    emerald: 'bg-[#0F0F0F]',
    orange: 'bg-[#0F0F0F]',
    indigo: 'bg-[#0F0F0F]',
    slate: 'bg-[#0F0F0F]',
    red: 'bg-[#7A1C1C]',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border-[1.5px] select-none',
        variants[variant],
        className
      )}
      {...props}
    >
      {hasDot && <span className={cn('w-1.5 h-1.5 rounded-full', dots[variant])} />}
      {children}
    </span>
  );
}
