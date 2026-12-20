import crypto from 'crypto';
import { describe, expect, it } from 'vitest';
import {
  buildPaymentReceipt,
  createGatewayOrderForTenant,
  decryptPaymentSecret,
  encryptPaymentSecret,
  getMerchantPaymentCredentials,
  sanitizePublicModuleConfig,
  saveMerchantPaymentCredentials,
  validateMerchantRazorpayKeys,
} from '@/lib/engines/merchant-payments';
import { verifyRazorpaySignature } from '@/lib/engines/payment';

describe('Multi-Merchant Payment Isolation & Security', () => {
  it('encrypts and decrypts secrets cleanly without exposing plaintext', () => {
    const secret = 'rzp_secret_merchant_alpha_987654';
    const enc = encryptPaymentSecret(secret);
    expect(enc.startsWith('v1:')).toBe(true);
    expect(enc).not.toContain(secret);
    expect(decryptPaymentSecret(enc)).toBe(secret);
  });

  it('strips secrets from public module configs', () => {
    const clean = sanitizePublicModuleConfig('payments', {
      payout_provider: 'merchant_razorpay',
      razorpay_key_id: 'rzp_live_storeA',
      razorpay_key_secret: 'super_secret_do_not_expose',
      secretPreview: '••••pose',
      deposit_percent: 50,
    });

    expect(clean.razorpay_key_id).toBe('rzp_live_storeA');
    expect(clean.deposit_percent).toBe(50);
    expect(clean.razorpay_key_secret).toBeUndefined();
    expect(clean.secretPreview).toBeUndefined();
  });

  it('isolates payout credentials across Merchant A and Merchant B in demo mode', async () => {
    const origMode = process.env.NEXT_PUBLIC_DEMO_MODE;
    process.env.NEXT_PUBLIC_DEMO_MODE = 'true';

    try {
      const storeA = `tenant-pay-a-${Date.now()}`;
      const storeB = `tenant-pay-b-${Date.now()}`;

      await saveMerchantPaymentCredentials(storeA, {
        payoutProvider: 'merchant_razorpay',
        razorpayKeyId: 'rzp_test_StoreAKey123',
        razorpayKeySecret: 'secret_StoreA_only',
        depositPercent: 40,
      });

      await saveMerchantPaymentCredentials(storeB, {
        payoutProvider: 'merchant_upi',
        upiId: 'storeb@okicici',
        upiPayeeName: 'Store B Bakery',
        depositPercent: 100,
      });

      const credsA = await getMerchantPaymentCredentials(storeA);
      const credsB = await getMerchantPaymentCredentials(storeB);

      expect(credsA.razorpayKeySecret).toBe('secret_StoreA_only');
      expect(credsB.razorpayKeySecret).toBe('');
      expect(credsB.upiId).toBe('storeb@okicici');

      const gwB = await createGatewayOrderForTenant({
        tenantId: storeB,
        tenantName: 'Store B Bakery',
        amountMinorUnits: 50000,
        currency: 'INR',
        receipt: 'ord_test_b',
      });
      expect(gwB.provider).toBe('merchant_upi');
      expect(gwB.upiUri).toContain('pa=storeb@okicici');
      expect(gwB.upiUri).toContain('am=500.00');
    } finally {
      process.env.NEXT_PUBLIC_DEMO_MODE = origMode;
    }
  });

  it('verifies Razorpay HMAC signature strictly against owning merchant secret', () => {
    const orderId = 'order_12345';
    const paymentId = 'pay_67890';
    const secretA = 'merchant_a_secret_key';
    const secretB = 'merchant_b_secret_key';

    const validSigA = crypto
      .createHmac('sha256', secretA)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    expect(
      verifyRazorpaySignature(
        { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: validSigA },
        secretA
      )
    ).toBe(true);

    // Must reject verification against Merchant B's secret or malformed length
    expect(
      verifyRazorpaySignature(
        { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: validSigA },
        secretB
      )
    ).toBe(false);

    expect(
      verifyRazorpaySignature(
        { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: 'short' },
        secretA
      )
    ).toBe(false);
  });

  it('validates Razorpay key format and preserves encrypted secrets across updates', async () => {
    const badPrefix = await validateMerchantRazorpayKeys('pk_live_not_razorpay', '1234567890abcd');
    expect(badPrefix.valid).toBe(false);

    const shortSecret = await validateMerchantRazorpayKeys('rzp_test_ValidPrefix123', 'short');
    expect(shortSecret.valid).toBe(false);

    const origMode = process.env.NEXT_PUBLIC_DEMO_MODE;
    process.env.NEXT_PUBLIC_DEMO_MODE = 'true';
    try {
      const tid = `tenant-secret-keep-${Date.now()}`;
      await expect(
        saveMerchantPaymentCredentials(tid, {
          payoutProvider: 'merchant_razorpay',
          razorpayKeyId: 'invalid_key',
          razorpayKeySecret: 'secret_abc123456',
        })
      ).rejects.toThrow();

      await saveMerchantPaymentCredentials(tid, {
        payoutProvider: 'merchant_razorpay',
        razorpayKeyId: 'rzp_test_KeepSecret123',
        razorpayKeySecret: 'secret_KeepThisIntact_99',
        depositPercent: 50,
      });

      // Subsequent save without secret must retain saved encrypted secret
      const updated = await saveMerchantPaymentCredentials(tid, {
        payoutProvider: 'merchant_razorpay',
        razorpayKeyId: 'rzp_test_KeepSecret123',
        depositPercent: 100,
        mode: 'full_online',
      });
      expect(updated.hasRazorpaySecret).toBe(true);
      const creds = await getMerchantPaymentCredentials(tid);
      expect(creds.razorpayKeySecret).toBe('secret_KeepThisIntact_99');

      // Clearing secret blocks silent demo fallback on merchant_razorpay
      await expect(
        saveMerchantPaymentCredentials(tid, {
          payoutProvider: 'merchant_razorpay',
          razorpayKeyId: 'rzp_test_KeepSecret123',
          clearRazorpaySecret: true,
        })
      ).rejects.toThrow();
    } finally {
      process.env.NEXT_PUBLIC_DEMO_MODE = origMode;
    }
  });

  it('builds paid receipt for verified payments and returns null when unpaid', () => {
    const unpaid = buildPaymentReceipt({
      order: {
        id: 'ord-1',
        public_token: 'ord_abcd1234ef56',
        total: 50000,
        deposit_paid: 0,
        payment_status: 'unpaid',
      },
      currency: 'INR',
    });
    expect(unpaid).toBeNull();

    const paid = buildPaymentReceipt({
      order: {
        id: 'ord-2',
        public_token: 'ord_6adf874e99a1',
        total: 45000,
        deposit_paid: 45000,
        payment_status: 'paid',
      },
      paymentRow: {
        razorpay_order_id: 'order_RzpLive123',
        razorpay_payment_id: 'pay_RzpLive999',
        amount: 45000,
        currency: 'INR',
        status: 'captured',
        raw_event: { provider: 'merchant_razorpay', method: 'upi', vpa: 'buyer@okaxis', verified: true },
        updated_at: '2026-12-20T14:00:00.000Z',
      },
      currency: 'INR',
    });

    expect(paid).not.toBeNull();
    expect(paid?.receiptNumber).toBe('RCP-874E99A1');
    expect(paid?.paymentId).toBe('pay_RzpLive999');
    expect(paid?.verified).toBe(true);
    expect(paid?.amountPaid).toBe(45000);
    expect(paid?.balanceDue).toBe(0);
    expect(paid?.vpa).toBe('buyer@okaxis');
  });
});
