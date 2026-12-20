// ============================================================
// LocalLink — Payment Engine (lib/engines/payment.ts)
// Manages Razorpay order generation, HMAC verification,
// payment modes, and refund policy calculations.
// ============================================================

import crypto from 'crypto';

export type PaymentMode =
  | 'online_full'
  | 'online_deposit'
  | 'pay_at_venue'
  | 'request_only'
  | 'merchant_upi'
  | 'wallet_credit';

export interface PaymentVerificationInput {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

/**
 * Verify Razorpay HMAC-SHA256 signature
 */
export function verifyRazorpaySignature(
  input: PaymentVerificationInput,
  webhookOrKeySecret: string
): boolean {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = input;
  const body = `${razorpay_order_id}|${razorpay_payment_id}`;

  const expectedSignature = crypto
    .createHmac('sha256', webhookOrKeySecret)
    .update(body)
    .digest('hex');

  const expectedBuf = Buffer.from(expectedSignature, 'utf8');
  const sigBuf = Buffer.from(String(razorpay_signature || ''), 'utf8');
  if (expectedBuf.length !== sigBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, sigBuf);
}

/**
 * Generate Merchant UPI Deep Link (e.g. for tiny businesses with no gateway)
 */
export function generateUPIDeepLink(params: {
  vpa: string; // e.g. "aurastudio@okhdfcbank"
  merchantName: string;
  amountMinorUnits: number;
  orderId: string;
}): string {
  const amountRupees = (params.amountMinorUnits / 100).toFixed(2);
  const encodedName = encodeURIComponent(params.merchantName);
  const note = encodeURIComponent(`Order #${params.orderId.slice(-6)}`);
  return `upi://pay?pa=${params.vpa}&pn=${encodedName}&am=${amountRupees}&cu=INR&tn=${note}`;
}

export interface CancellationPolicy {
  freeCancellationHoursBefore: number; // e.g. 24
  lateCancellationRefundPercent: number; // e.g. 50
}

/**
 * Calculates refund amount in minor units given cancellation timing
 */
export function calculateRefundAmount(
  depositPaidMinorUnits: number,
  bookingStartTime: Date,
  cancellationTime = new Date(),
  policy: CancellationPolicy = { freeCancellationHoursBefore: 24, lateCancellationRefundPercent: 50 }
): { refundAmount: number; deductionAmount: number; reason: string } {
  const hoursUntilBooking = (bookingStartTime.getTime() - cancellationTime.getTime()) / (1000 * 60 * 60);

  if (hoursUntilBooking >= policy.freeCancellationHoursBefore) {
    return {
      refundAmount: depositPaidMinorUnits,
      deductionAmount: 0,
      reason: `Full refund (cancelled >${policy.freeCancellationHoursBefore}h before session)`,
    };
  }

  const refund = Math.round((depositPaidMinorUnits * policy.lateCancellationRefundPercent) / 100);
  return {
    refundAmount: refund,
    deductionAmount: depositPaidMinorUnits - refund,
    reason: `Partial refund (${policy.lateCancellationRefundPercent}% returned for cancellation within ${policy.freeCancellationHoursBefore}h)`,
  };
}
