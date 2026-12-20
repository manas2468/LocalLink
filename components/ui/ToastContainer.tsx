'use client';

// ============================================================
// LocalLink — Toast Container (components/ui/ToastContainer.tsx)
// ============================================================

import React from 'react';
import { useToastStore } from '@/stores/toastStore';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export function ToastContainer() {
  const { toasts, removeToast } = useToastStore();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2 w-[90%] max-w-sm pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto flex items-center justify-between gap-3 p-3.5 bg-[#0F0F0F] border-[1.5px] border-[#0F0F0F] text-[#F5F3EE] rounded-2xl shadow-lg transition-all"
        >
          <div className="flex items-center gap-2.5">
            {t.type === 'success' && <CheckCircle2 className="w-5 h-5 text-[#C8F53C] flex-shrink-0" />}
            {t.type === 'error' && <AlertCircle className="w-5 h-5 text-[#FFD3C2] flex-shrink-0" />}
            {t.type === 'info' && <Info className="w-5 h-5 text-[#D9D2FF] flex-shrink-0" />}
            <div>
              {t.title && <div className="text-xs font-bold text-[#C8F53C]">{t.title}</div>}
              <div className="text-xs font-medium text-[#F5F3EE]">{t.message}</div>
            </div>
          </div>
          <button
            onClick={() => removeToast(t.id)}
            className="text-[#CFCDC6] hover:text-white p-1 rounded-md"
            aria-label="Close notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
