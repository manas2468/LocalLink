// ============================================================
// LocalLink — Button Component (components/ui/Button.tsx)
// ============================================================

import React from 'react';
import { cn } from '@/lib/utils/cn';
import { Loader2 } from 'lucide-react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'destructive' | 'emerald';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', isLoading = false, disabled, children, ...props }, ref) => {
    const baseStyles =
      'inline-flex items-center justify-center font-semibold rounded-full transition-all duration-150 active:scale-[0.98] select-none disabled:opacity-50 disabled:pointer-events-none focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2';

    const variants = {
      primary: 'bg-[#C8F53C] border-[1.5px] border-[#0F0F0F] text-[#0F0F0F] hover:bg-[#b8e62c] focus-visible:ring-[#0F0F0F]',
      secondary: 'bg-[#0F0F0F] border-[1.5px] border-[#0F0F0F] text-[#C8F53C] hover:bg-[#232320] focus-visible:ring-[#0F0F0F]',
      outline: 'bg-white border-[1.5px] border-[#0F0F0F] text-[#0F0F0F] hover:bg-[#F5F3EE] focus-visible:ring-[#0F0F0F]',
      destructive: 'bg-[#FFD3C2] border-[1.5px] border-[#0F0F0F] text-[#7A1C1C] hover:bg-[#ffc1aa] focus-visible:ring-[#7A1C1C]',
      emerald: 'bg-[#BFF0D4] border-[1.5px] border-[#0F0F0F] text-[#0F0F0F] hover:bg-[#a6e7c1] focus-visible:ring-[#0F0F0F]',
    };

    const sizes = {
      sm: 'h-9 px-3 text-xs',
      md: 'min-h-[44px] px-4 text-sm',
      lg: 'min-h-[50px] px-6 text-base',
    };

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        {...props}
      >
        {isLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin text-current" />}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
