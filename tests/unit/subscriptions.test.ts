import { describe, expect, it } from 'vitest';
import {
  buildSubscriptionPlansFromPricing,
  computeSubscriptionPeriod,
  getDynamicSubscriptionPlans,
  getMerchantSubscriptionStatus,
  getPlatformSubscriptionRazorpayCredentials,
  grantManualMerchantSubscription,
  isSubscriptionCurrentlyActive,
  signOrderIntegrityNote,
  signSubscriptionRecordTag,
  SUBSCRIPTION_PLANS,
  updateMembershipPricingConfig,
  verifyOrderIntegrityNote,
  verifySubscriptionRecordTag,
} from '@/lib/engines/subscriptions';

describe('Snap Shopp Merchant Subscriptions & Security', () => {
  it('defines minimal Monthly (₹99) and Yearly (₹799) membership pricing', () => {
    expect(SUBSCRIPTION_PLANS.monthly.priceInr).toBe(99);
    expect(SUBSCRIPTION_PLANS.monthly.amountPaise).toBe(9900);
    expect(SUBSCRIPTION_PLANS.monthly.durationDays).toBe(30);

    expect(SUBSCRIPTION_PLANS.yearly.priceInr).toBe(799);
    expect(SUBSCRIPTION_PLANS.yearly.amountPaise).toBe(79900);
    expect(SUBSCRIPTION_PLANS.yearly.durationDays).toBe(365);
  });

  it('computes 30-day and 365-day periods and extends active expiry dates cleanly', () => {
    const now = new Date('2026-12-21T00:00:00.000Z');
    const monthly = computeSubscriptionPeriod('monthly', null, now);
    expect(new Date(monthly.expiresAt).getTime() - now.getTime()).toBe(30 * 24 * 60 * 60 * 1000);

    const extended = computeSubscriptionPeriod('yearly', monthly.expiresAt, now);
    expect(new Date(extended.expiresAt).getTime() - new Date(monthly.expiresAt).getTime()).toBe(
      365 * 24 * 60 * 60 * 1000
    );

    expect(isSubscriptionCurrentlyActive({ status: 'active', expiresAt: monthly.expiresAt }, now)).toBe(true);
    expect(
      isSubscriptionCurrentlyActive({ status: 'active', expiresAt: '2026-12-20T00:00:00.000Z' }, now)
    ).toBe(false);
    expect(isSubscriptionCurrentlyActive({ status: 'cancelled', expiresAt: monthly.expiresAt }, now)).toBe(false);
  });

  it('binds subscription orders via HMAC and rejects tampered userId, planId, or amount', () => {
    const sig = signOrderIntegrityNote({
      userId: 'user-111',
      planId: 'monthly',
      amountPaise: 9900,
      nonce: 'abc123',
    });

    expect(
      verifyOrderIntegrityNote(
        { userId: 'user-111', planId: 'monthly', amountPaise: 9900, nonce: 'abc123' },
        sig
      )
    ).toBe(true);

    // Tampering user ID, plan upgrade, or amount fails
    expect(
      verifyOrderIntegrityNote(
        { userId: 'attacker-999', planId: 'monthly', amountPaise: 9900, nonce: 'abc123' },
        sig
      )
    ).toBe(false);
    expect(
      verifyOrderIntegrityNote(
        { userId: 'user-111', planId: 'yearly', amountPaise: 9900, nonce: 'abc123' },
        sig
      )
    ).toBe(false);
    expect(
      verifyOrderIntegrityNote(
        { userId: 'user-111', planId: 'monthly', amountPaise: 100, nonce: 'abc123' },
        sig
      )
    ).toBe(false);
  });

  it('rejects forged subscription records without a valid server HMAC tag', () => {
    const base = {
      id: 'sub-1',
      userId: 'user-abc',
      email: 'owner@shop.in',
      phone: null,
      planId: 'yearly' as const,
      planName: 'Yearly Membership',
      status: 'active' as const,
      amountPaise: 79900,
      currency: 'INR' as const,
      razorpayOrderId: 'order_123',
      razorpayPaymentId: 'pay_123',
      startsAt: '2026-12-21T00:00:00.000Z',
      expiresAt: '2027-12-21T00:00:00.000Z',
    };
    const tag = signSubscriptionRecordTag(base);

    expect(verifySubscriptionRecordTag({ ...base, integrityTag: tag })).toBe(true);
    expect(verifySubscriptionRecordTag({ ...base, userId: 'other-user', integrityTag: tag })).toBe(false);
    expect(verifySubscriptionRecordTag({ ...base, expiresAt: '2099-01-01T00:00:00.000Z', integrityTag: tag })).toBe(false);
    expect(verifySubscriptionRecordTag({ ...base })).toBe(false);
  });

  it('ignores NEXT_PUBLIC_RAZORPAY_KEY_ID and only reads server-only RAZORPAY_KEY_ID/SECRET', () => {
    const origKeyId = process.env.RAZORPAY_KEY_ID;
    const origSecret = process.env.RAZORPAY_KEY_SECRET;
    const origPublic = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;

    try {
      delete process.env.RAZORPAY_KEY_ID;
      delete process.env.PLATFORM_SUBSCRIPTION_RAZORPAY_KEY_ID;
      process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID = 'rzp_live_ShouldBeIgnored123';
      process.env.RAZORPAY_KEY_SECRET = 'secret_key_for_test_only';

      const unconfigured = getPlatformSubscriptionRazorpayCredentials();
      expect(unconfigured.configured).toBe(false);
      expect(unconfigured.keyId).toBe('');

      process.env.RAZORPAY_KEY_ID = 'rzp_live_ServerOnlyKey999';
      const configured = getPlatformSubscriptionRazorpayCredentials();
      expect(configured.configured).toBe(true);
      expect(configured.keyId).toBe('rzp_live_ServerOnlyKey999');
    } finally {
      if (origKeyId === undefined) delete process.env.RAZORPAY_KEY_ID;
      else process.env.RAZORPAY_KEY_ID = origKeyId;
      if (origSecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
      else process.env.RAZORPAY_KEY_SECRET = origSecret;
      if (origPublic === undefined) delete process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
      else process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID = origPublic;
    }
  });

  it('grants manual/custom-day memberships and resolves them by userId, email, or phone', async () => {
    const now = new Date('2026-12-22T00:00:00.000Z');
    const custom90 = computeSubscriptionPeriod('monthly', null, now, 90);
    expect(new Date(custom90.expiresAt).getTime() - now.getTime()).toBe(90 * 24 * 60 * 60 * 1000);

    const granted = await grantManualMerchantSubscription({
      userId: 'gifted-merchant-001',
      email: 'friendshop@gmail.com',
      phone: '+919811122233',
      planId: 'monthly',
      customDays: 45,
    });

    expect(granted.active).toBe(true);
    expect(granted.daysRemaining).toBe(45);

    const byEmail = await getMerchantSubscriptionStatus({
      userId: 'different-session-id',
      email: 'FRIENDSHOP@GMAIL.COM',
      role: 'merchant',
      iat: Date.now(),
    });
    expect(byEmail.active).toBe(true);
    expect(byEmail.daysRemaining).toBe(45);

    const byPhone = await getMerchantSubscriptionStatus({
      userId: 'another-session-id',
      phone: '9811122233',
      role: 'merchant',
      iat: Date.now(),
    });
    expect(byPhone.active).toBe(true);
    expect(byPhone.daysRemaining).toBe(45);
  });

  it('allows owner to adjust membership prices dynamically with paise and savings recomputation', async () => {
    const custom = buildSubscriptionPlansFromPricing({
      monthlyPriceInr: 149,
      yearlyPriceInr: 1199,
      monthlyDurationDays: 30,
      yearlyDurationDays: 365,
    });
    expect(custom.monthly.priceInr).toBe(149);
    expect(custom.monthly.amountPaise).toBe(14900);
    expect(custom.yearly.priceInr).toBe(1199);
    expect(custom.yearly.amountPaise).toBe(119900);
    expect(custom.yearly.badge).toContain('~₹100/mo');

    await updateMembershipPricingConfig({
      monthlyPriceInr: 199,
      yearlyPriceInr: 1499,
      monthlyDurationDays: 30,
      yearlyDurationDays: 365,
      updatedBy: 'manaskhadke04@gmail.com',
    });

    const livePlans = await getDynamicSubscriptionPlans(true);
    expect(livePlans.monthly.priceInr).toBe(199);
    expect(livePlans.monthly.amountPaise).toBe(19900);
    expect(livePlans.yearly.priceInr).toBe(1499);
    expect(livePlans.yearly.amountPaise).toBe(149900);

    // Restore default prices cleanly
    await updateMembershipPricingConfig({
      monthlyPriceInr: 99,
      yearlyPriceInr: 799,
      monthlyDurationDays: 30,
      yearlyDurationDays: 365,
    });
  });
});
