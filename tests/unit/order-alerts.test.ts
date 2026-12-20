import { beforeEach, describe, expect, it } from 'vitest';
import {
  claimTrackedStatusTransition,
  formatOrderNotificationCopy,
  getTrackedOrders,
  isTerminalOrderStatus,
  trackCustomerOrder,
} from '@/lib/utils/order-alerts';

describe('Customer Order Status Notifications', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('tracks orders and fires transition claim only once per status change', () => {
    trackCustomerOrder({
      token: 'ord_test_101',
      slug: 'manasvi-da-butique',
      storeName: 'Manasvi da butique',
      status: 'pending',
    });

    expect(getTrackedOrders()).toHaveLength(1);
    expect(claimTrackedStatusTransition('ord_test_101', 'pending')).toBe(false);

    // Merchant accepts order
    expect(
      claimTrackedStatusTransition('ord_test_101', 'accepted', {
        slug: 'manasvi-da-butique',
        storeName: 'Manasvi da butique',
      })
    ).toBe(true);

    // Duplicate poll or parallel listener sees same status -> must not re-fire
    expect(claimTrackedStatusTransition('ord_test_101', 'accepted')).toBe(false);

    // Merchant marks ready
    expect(claimTrackedStatusTransition('ord_test_101', 'ready')).toBe(true);
    expect(isTerminalOrderStatus('ready')).toBe(false);
    expect(isTerminalOrderStatus('completed')).toBe(true);
    expect(isTerminalOrderStatus('declined')).toBe(true);
  });

  it('formats customer-friendly status notifications for accepted, ready, and declined orders', () => {
    const accepted = formatOrderNotificationCopy('Aura Cafe', 'accepted', 'ord_11');
    expect(accepted.isError).toBe(false);
    expect(accepted.title).toContain('Order Accepted');

    const ready = formatOrderNotificationCopy('Aura Cafe', 'ready', 'ord_11');
    expect(ready.isError).toBe(false);
    expect(ready.title).toContain('Ready');

    const declined = formatOrderNotificationCopy('Aura Cafe', 'declined', 'ord_11');
    expect(declined.isError).toBe(true);
    expect(declined.title).toContain('Declined');
  });
});
