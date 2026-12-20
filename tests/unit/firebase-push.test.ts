import { afterEach, describe, expect, it } from 'vitest';
import { getFirebaseWebConfig, isFirebaseWebConfigured } from '@/lib/firebase/client';

const ORIG = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
};

afterEach(() => {
  process.env.NEXT_PUBLIC_FIREBASE_API_KEY = ORIG.apiKey;
  process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = ORIG.projectId;
  process.env.NEXT_PUBLIC_FIREBASE_APP_ID = ORIG.appId;
  process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID = ORIG.measurementId;
});

describe('Firebase Web Config & Initialization', () => {
  it('detects missing vs configured Firebase web keys safely', () => {
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY = '';
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = '';
    process.env.NEXT_PUBLIC_FIREBASE_APP_ID = '';
    expect(isFirebaseWebConfigured()).toBe(false);

    process.env.NEXT_PUBLIC_FIREBASE_API_KEY = 'AIzaSyTestKey';
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = 'local-business-a21a7';
    process.env.NEXT_PUBLIC_FIREBASE_APP_ID = '1:312222090477:web:cc1da1dc941160b57778e4';
    process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID = 'G-THZJTFB5Z0';

    const cfg = getFirebaseWebConfig();
    expect(isFirebaseWebConfigured()).toBe(true);
    expect(cfg.projectId).toBe('local-business-a21a7');
    expect(cfg.measurementId).toBe('G-THZJTFB5Z0');
  });
});
