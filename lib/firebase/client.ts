'use client';

// ============================================================
// LocalLink — Firebase Web Client (Analytics & Cloud Messaging)
// ============================================================

import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import { getAnalytics, isSupported as isAnalyticsSupported } from 'firebase/analytics';
import { getMessaging, getToken, isSupported as isMessagingSupported } from 'firebase/messaging';

export function getFirebaseWebConfig() {
  return {
    apiKey: (process.env.NEXT_PUBLIC_FIREBASE_API_KEY || '').trim(),
    authDomain: (process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || '').trim() || undefined,
    projectId: (process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || '').trim(),
    storageBucket: (process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || '').trim() || undefined,
    messagingSenderId: (process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '').trim(),
    appId: (process.env.NEXT_PUBLIC_FIREBASE_APP_ID || '').trim(),
    measurementId: (process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || '').trim() || undefined,
  };
}

export function isFirebaseWebConfigured(): boolean {
  const cfg = getFirebaseWebConfig();
  return Boolean(cfg.apiKey && cfg.projectId && cfg.appId);
}

export function getFirebaseClientApp(): FirebaseApp | null {
  if (typeof window === 'undefined' || !isFirebaseWebConfigured()) return null;
  if (getApps().length > 0) return getApps()[0];
  return initializeApp(getFirebaseWebConfig());
}

export async function initFirebaseAnalytics(): Promise<void> {
  try {
    const app = getFirebaseClientApp();
    if (!app) return;
    const supported = await isAnalyticsSupported();
    if (!supported) return;
    getAnalytics(app);
  } catch {
    // Ignore in environments blocking third-party cookies / analytics
  }
}

export async function subscribeToStorePushAlerts(tenantId: string): Promise<{
  subscribed: boolean;
  mode: 'fcm' | 'web_fallback';
  reason?: string;
}> {
  if (typeof window === 'undefined') {
    return { subscribed: false, mode: 'web_fallback', reason: 'Server environment' };
  }

  let token = `web-sub-${tenantId.slice(0, 8)}-${Math.random().toString(36).slice(2, 10)}`;
  let mode: 'fcm' | 'web_fallback' = 'web_fallback';

  try {
    if ('Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission();
    }

    const vapidKey = (process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY || '').trim();
    const app = getFirebaseClientApp();
    if (
      app &&
      vapidKey &&
      'Notification' in window &&
      Notification.permission === 'granted' &&
      (await isMessagingSupported())
    ) {
      let swReg: ServiceWorkerRegistration | undefined;
      if ('serviceWorker' in navigator) {
        swReg = await navigator.serviceWorker
          .register('/firebase-messaging-sw.js')
          .catch(() => undefined);
      }
      const messaging = getMessaging(app);
      const fcmToken = await getToken(messaging, {
        vapidKey,
        serviceWorkerRegistration: swReg,
      }).catch(() => '');
      if (fcmToken) {
        token = fcmToken;
        mode = 'fcm';
      }
    }
  } catch {
    // Fall back gracefully to server-registered browser alert token
  }

  try {
    const res = await fetch('/api/push/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenantId,
        token,
        deviceLabel: navigator.userAgent.slice(0, 80),
      }),
    });
    return { subscribed: res.ok, mode };
  } catch {
    return { subscribed: false, mode };
  }
}
