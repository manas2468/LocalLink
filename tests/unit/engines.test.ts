// ============================================================
// LocalLink — Unit Tests for Engines & Resolver (tests/unit/engines.test.ts)
// ============================================================

import { describe, it, expect } from 'vitest';
import { calculatePricing } from '@/lib/engines/pricing';
import { generateDaySlots } from '@/lib/engines/availability';
import { resolveModules, checkDisablingBlockers } from '@/lib/modules/resolve';
import { createTerminologyHelper } from '@/lib/i18n/terminology';

describe('Pricing Engine', () => {
  it('correctly calculates base item subtotal in minor units without float errors', () => {
    const result = calculatePricing({
      items: [
        { name: 'Suite A', unitPrice: 4500, quantity: 1 },
        { name: 'Espresso', unitPrice: 450, quantity: 2 },
      ],
    });

    expect(result.itemsSubtotal).toBe(5400); // 4500 + 900
    expect(result.grossSubtotal).toBe(5400);
    expect(result.total).toBe(5400);
    expect(result.depositDue).toBe(5400);
  });

  it('accurately computes 50% deposit and venue balance', () => {
    // 7450 = 4500 (Suite A) + 2500 (Addon) + 450 (Espresso)
    const result = calculatePricing({
      items: [
        {
          name: 'Suite A',
          unitPrice: 4500,
          quantity: 1,
          addons: [{ name: 'Sound Engineer', price: 2500 }],
        },
        { name: 'Espresso', unitPrice: 450, quantity: 1 },
      ],
      depositPercent: 50,
    });

    expect(result.grossSubtotal).toBe(7450);
    expect(result.total).toBe(7450);
    expect(result.depositDue).toBe(3725); // 7450 * 0.50
    expect(result.balancePayableVenue).toBe(3725);
  });

  it('correctly applies percentage and flat coupon discounts', () => {
    const percentRes = calculatePricing({
      items: [{ name: 'Pass', unitPrice: 10000, quantity: 1 }],
      coupon: { code: 'SAVE10', type: 'percent', value: 10 },
    });
    expect(percentRes.discountAmount).toBe(1000);
    expect(percentRes.total).toBe(9000);

    const flatRes = calculatePricing({
      items: [{ name: 'Pass', unitPrice: 10000, quantity: 1 }],
      coupon: { code: 'FLAT500', type: 'flat', value: 500 },
    });
    expect(flatRes.discountAmount).toBe(500);
    expect(flatRes.total).toBe(9500);
  });

  it('deducts prepaid wallet credit from remaining due', () => {
    const result = calculatePricing({
      items: [{ name: 'Product', unitPrice: 5000, quantity: 1 }],
      depositPercent: 50, // depositDue = 2500
      walletCreditAvailable: 1500,
    });

    expect(result.depositDue).toBe(2500);
    expect(result.walletApplied).toBe(1500);
    expect(result.finalOnlinePayable).toBe(1000); // 2500 - 1500
  });
});

describe('Availability Engine', () => {
  it('generates correct slot intervals from opening hours', () => {
    const slots = generateDaySlots({
      dateStr: '2026-11-15', // Future date
      openingHours: [{ open: '09:00', close: '12:00' }],
      slotDurationMinutes: 60,
      bufferMinutes: 15,
      now: new Date('2026-11-10T10:00:00Z'),
    });

    // 09:00, 09:30, 10:00, 10:30, 11:00
    expect(slots.length).toBeGreaterThan(0);
    expect(slots[0].time).toBe('09:00');
    expect(slots[0].displayTime).toBe('9:00 AM');
    expect(slots[0].available).toBe(true);
  });

  it('marks slots as unavailable when already booked', () => {
    const slots = generateDaySlots({
      dateStr: '2026-11-15',
      openingHours: [{ open: '09:00', close: '12:00' }],
      slotDurationMinutes: 60,
      bufferMinutes: 15,
      existingBookings: [
        {
          startsAt: '2026-11-15T09:00:00Z',
          endsAt: '2026-11-15T10:00:00Z',
          quantity: 1,
        },
      ],
      now: new Date('2026-11-10T10:00:00Z'),
    });

    const bookedSlot = slots.find((s) => s.time === '09:00');
    expect(bookedSlot?.available).toBe(false);
    expect(bookedSlot?.reason).toContain('booked');
  });
});

describe('Module Dependency Resolver', () => {
  it('detects missing hard dependency (ordering requires catalog)', () => {
    const res = resolveModules(['ordering']);
    expect(res.ok).toBe(false);
    expect(res.suggestedAdditions).toContain('catalog');
  });

  it('passes when dependencies are fulfilled', () => {
    const res = resolveModules(['catalog', 'ordering', 'payments']);
    expect(res.ok).toBe(true);
  });

  it('identifies blockers when attempting to disable a required module', () => {
    const check = checkDisablingBlockers('catalog', ['catalog', 'ordering', 'delivery']);
    expect(check.canDisable).toBe(false);
    expect(check.blockers.some((b) => b.moduleId === 'ordering')).toBe(true);
  });
});

describe('Dynamic Terminology Engine', () => {
  it('translates domain keys to tenant-specific terms', () => {
    const tClinic = createTerminologyHelper({
      customer: 'Patient',
      booking: 'Appointment',
      staff: 'Doctor',
    });

    expect(tClinic('customer')).toBe('Patient');
    expect(tClinic('booking')).toBe('Appointment');
    expect(tClinic('staff')).toBe('Doctor');
    expect(tClinic('unknown_key', 'Fallback')).toBe('Fallback');
  });
});
