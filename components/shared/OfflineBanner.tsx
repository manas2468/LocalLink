'use client';

// ============================================================
// LocalLink — Offline Banner (components/shared/OfflineBanner.tsx)
// ============================================================

import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export function OfflineBanner() {
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    if (typeof window !== 'undefined') {
      setIsOffline(!window.navigator.onLine);
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
    }

    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      }
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div className="w-full bg-[#0F0F0F] text-[#C8F53C] text-xs font-semibold px-3 py-2 flex items-center justify-center gap-2 select-none">
      <WifiOff className="w-3.5 h-3.5" />
      <span>You are offline. Browsing cached Snap Shopp catalog.</span>
    </div>
  );
}
