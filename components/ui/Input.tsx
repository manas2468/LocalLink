// ============================================================
// LocalLink — Input Component (components/ui/Input.tsx)
// ============================================================

import React from 'react';
import { cn } from '@/lib/utils/cn';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = 'text', label, error, helperText, id, ...props }, ref) => {
    const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

    return (
      <div className="w-full flex flex-col gap-1.5">
        {label && (
          <label htmlFor={inputId} className="text-xs font-semibold text-slate-700">
            {label}
          </label>
        )}
        <input
          ref={ref}
          type={type}
          id={inputId}
          className={cn(
            'min-h-[48px] w-full rounded-2xl border-[1.5px] border-[#0F0F0F] bg-white px-4 py-2.5 text-sm font-medium text-[#0F0F0F] placeholder:text-[#8A877D] outline-none transition-all duration-150',
            'focus:ring-2 focus:ring-[#C8F53C]',
            'disabled:bg-[#EDE9DE] disabled:text-[#8A877D] disabled:cursor-not-allowed',
            error && 'border-red-600 focus:ring-red-300',
            className
          )}
          {...props}
        />
        {error && <span className="text-xs font-medium text-red-600">{error}</span>}
        {helperText && !error && <span className="text-xs text-slate-500">{helperText}</span>}
      </div>
    );
  }
);

Input.displayName = 'Input';
