// ============================================================
// LocalLink — Dynamic Terminology Engine (lib/i18n/terminology.ts)
// Maps user-facing domain terms dynamically per business type.
// ============================================================

import { TenantTerminology } from '@/types';

export const DEFAULT_TERMINOLOGY: TenantTerminology = {
  customer: 'Customer',
  booking: 'Booking',
  bookings: 'Bookings',
  resource: 'Space',
  service: 'Service',
  staff: 'Staff',
  order: 'Order',
  item: 'Item',
  menu: 'Menu',
  class: 'Class',
  member: 'Member',
  enquiry: 'Enquiry',
  appointment: 'Appointment',
  checkout_button: 'Pay & Confirm',
  book_cta: 'Book Now',
  order_cta: 'Add to Order',
  session: 'Session',
};

/**
 * Creates a translation helper function bound to a tenant's terminology map
 */
export function createTerminologyHelper(custom?: Partial<TenantTerminology>) {
  const merged: Record<string, string> = {
    ...DEFAULT_TERMINOLOGY,
    ...(custom || {}),
  } as Record<string, string>;

  return function t(key: string, fallback?: string): string {
    if (key in merged && typeof merged[key] === 'string') {
      return merged[key];
    }
    return fallback || key;
  };
}

