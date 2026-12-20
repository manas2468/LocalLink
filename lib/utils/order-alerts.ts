'use client';

// ============================================================
// LocalLink — Customer Order Status Tracking & Notifications
// Tracks active customer order tokens in localStorage and triggers
// in-app toast + soft chime + OS/PWA Notification on status updates.
// ============================================================

import { OrderStatus } from '@/types';
import { toast } from '@/stores/toastStore';

const STORAGE_KEY = 'locallink_tracked_orders';
export const TRACKED_ORDERS_EVENT = 'locallink:tracked-orders-changed';
export const ORDER_ALERT_EVENT = 'locallink:order-status-alert';

export interface TrackedOrderEntry {
  token: string;
  slug: string;
  storeName: string;
  lastStatus: OrderStatus;
  updatedAt: string;
}

export interface OrderAlertEventDetail {
  token: string;
  slug: string;
  storeName: string;
  status: OrderStatus;
  title: string;
  message: string;
}

const TERMINAL_STATUSES = new Set<OrderStatus>(['completed', 'declined', 'cancelled']);

export function getTrackedOrders(): TrackedOrderEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveTrackedOrders(entries: TrackedOrderEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(0, 12)));
    window.dispatchEvent(new CustomEvent(TRACKED_ORDERS_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

export function trackCustomerOrder(entry: {
  token: string;
  slug: string;
  storeName: string;
  status: OrderStatus;
}): void {
  if (!entry.token) return;
  const list = getTrackedOrders();
  const idx = list.findIndex((item) => item.token === entry.token);
  const nextItem: TrackedOrderEntry = {
    token: entry.token,
    slug: entry.slug,
    storeName: entry.storeName,
    lastStatus: entry.status,
    updatedAt: new Date().toISOString(),
  };
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...nextItem };
  } else {
    list.unshift(nextItem);
  }
  saveTrackedOrders(list);
}

/**
 * Updates stored status and returns true only if the status actually changed
 * (prevents duplicate alerts across global listener + order tracker page).
 */
export function claimTrackedStatusTransition(
  token: string,
  nextStatus: OrderStatus,
  meta?: { slug: string; storeName: string }
): boolean {
  if (!token) return false;
  const list = getTrackedOrders();
  const idx = list.findIndex((item) => item.token === token);
  if (idx < 0) {
    if (meta) {
      trackCustomerOrder({
        token,
        slug: meta.slug,
        storeName: meta.storeName,
        status: nextStatus,
      });
    }
    return false;
  }

  if (list[idx].lastStatus === nextStatus) {
    return false;
  }

  list[idx] = {
    ...list[idx],
    lastStatus: nextStatus,
    slug: meta?.slug || list[idx].slug,
    storeName: meta?.storeName || list[idx].storeName,
    updatedAt: new Date().toISOString(),
  };
  saveTrackedOrders(list);
  return true;
}

export function isTerminalOrderStatus(status: OrderStatus): boolean {
  return TERMINAL_STATUSES.has(status);
}

export async function requestCustomerAlertPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission !== 'default') {
    return Notification.permission;
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

function playNotificationChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = [587.33, 880]; // D5 -> A5 gentle chime
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.12);
      gain.gain.setValueAtTime(0.08, now + i * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.12);
      osc.stop(now + i * 0.12 + 0.26);
    });
  } catch {
    // Ignore autoplay restrictions before user gesture
  }
}

export function formatOrderNotificationCopy(
  storeName: string,
  status: OrderStatus,
  token: string
): { title: string; message: string; isError: boolean } {
  switch (status) {
    case 'accepted':
      return {
        title: `Order Accepted by ${storeName}!`,
        message: `Your order (${token}) has been accepted and is being processed.`,
        isError: false,
      };
    case 'preparing':
      return {
        title: `${storeName} is preparing your order`,
        message: `Order (${token}) is currently being prepared.`,
        isError: false,
      };
    case 'ready':
      return {
        title: `Ready for Pickup / Check-in!`,
        message: `${storeName} marked your order (${token}) ready now.`,
        isError: false,
      };
    case 'completed':
      return {
        title: `Order Completed`,
        message: `Thank you! Your order (${token}) at ${storeName} is completed.`,
        isError: false,
      };
    case 'declined':
    case 'cancelled':
      return {
        title: `Order ${status === 'declined' ? 'Declined' : 'Cancelled'}`,
        message: `${storeName} marked order (${token}) as ${status}. Contact the store for details.`,
        isError: true,
      };
    default:
      return {
        title: `Order Update from ${storeName}`,
        message: `Order (${token}) status changed to ${status}.`,
        isError: false,
      };
  }
}

export async function dispatchCustomerOrderNotification(params: {
  storeName: string;
  token: string;
  slug: string;
  status: OrderStatus;
}): Promise<void> {
  const { title, message, isError } = formatOrderNotificationCopy(
    params.storeName,
    params.status,
    params.token
  );

  // 1. High-visibility in-app toast
  if (isError) {
    toast.error(message, title);
  } else {
    toast.success(message, title);
  }

  // 2. Subtle sound cue
  playNotificationChime();

  // 3. Emit custom DOM event so active order views can highlight the update banner
  if (typeof window !== 'undefined') {
    const detail: OrderAlertEventDetail = {
      token: params.token,
      slug: params.slug,
      storeName: params.storeName,
      status: params.status,
      title,
      message,
    };
    window.dispatchEvent(new CustomEvent(ORDER_ALERT_EVENT, { detail }));
  }

  // 4. OS / Browser / PWA Notification (if granted)
  if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
    const targetUrl = `/store/${params.slug}/order-status/${params.token}`;
    try {
      if ('serviceWorker' in navigator) {
        const reg = await Promise.race([
          navigator.serviceWorker.ready,
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 800)),
        ]);
        if (reg && 'showNotification' in reg) {
          await reg.showNotification(title, {
            body: message,
            icon: '/icons/icon-192.png',
            badge: '/icons/icon-72.png',
            tag: `order-${params.token}`,
            data: { url: targetUrl },
          });
          return;
        }
      }
      const n = new Notification(title, {
        body: message,
        icon: '/icons/icon-192.png',
        tag: `order-${params.token}`,
      });
      n.onclick = () => {
        window.focus();
        window.location.href = targetUrl;
      };
    } catch {
      // Ignore notification display errors on restricted browsers
    }
  }
}
