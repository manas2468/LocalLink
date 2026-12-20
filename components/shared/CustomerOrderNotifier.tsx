'use client';

// ============================================================
// LocalLink — Global Customer Order Notification Watcher
// Polls active orders placed by this browser and fires instant
// toast + browser notification whenever merchant accepts or marks ready.
// ============================================================

import { useEffect } from 'react';
import {
  TRACKED_ORDERS_EVENT,
  claimTrackedStatusTransition,
  dispatchCustomerOrderNotification,
  getTrackedOrders,
  isTerminalOrderStatus,
} from '@/lib/utils/order-alerts';
import { OrderStatus } from '@/types';

export function CustomerOrderNotifier() {
  useEffect(() => {
    let active = true;

    async function pollTrackedOrders() {
      if (!active || typeof document === 'undefined') return;
      const entries = getTrackedOrders().filter((e) => !isTerminalOrderStatus(e.lastStatus));
      if (entries.length === 0) return;

      await Promise.all(
        entries.slice(0, 5).map(async (entry) => {
          try {
            const res = await fetch(`/api/orders/${encodeURIComponent(entry.token)}`, {
              cache: 'no-store',
            });
            if (!res.ok) return;
            const data = await res.json();
            const liveStatus = data?.order?.status as OrderStatus | undefined;
            if (!liveStatus) return;

            const storeName = data?.tenant?.name || entry.storeName;
            const slug = data?.tenant?.slug || entry.slug;
            const changed = claimTrackedStatusTransition(entry.token, liveStatus, {
              slug,
              storeName,
            });
            if (changed) {
              await dispatchCustomerOrderNotification({
                storeName,
                token: entry.token,
                slug,
                status: liveStatus,
              });
            }
          } catch {
            // Ignore transient poll errors
          }
        })
      );
    }

    const interval = setInterval(pollTrackedOrders, 4000);
    const onTrackedChange = () => {
      void pollTrackedOrders();
    };
    window.addEventListener(TRACKED_ORDERS_EVENT, onTrackedChange);

    return () => {
      active = false;
      clearInterval(interval);
      window.removeEventListener(TRACKED_ORDERS_EVENT, onTrackedChange);
    };
  }, []);

  return null;
}
