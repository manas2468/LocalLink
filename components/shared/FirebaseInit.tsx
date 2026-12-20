'use client';

import { useEffect } from 'react';
import { initFirebaseAnalytics } from '@/lib/firebase/client';

export function FirebaseInit() {
  useEffect(() => {
    initFirebaseAnalytics();
  }, []);

  return null;
}
