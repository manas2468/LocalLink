// ============================================================
// Snap Shopp — API: Verify Subscription Payment & Activate
// POST /api/subscriptions/verify
// Verifies HMAC-SHA256 signature, Razorpay server API order+payment,
// owner integrity signature, and replay protection.
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSessionFromRequest } from '@/lib/services/auth-server';
import { verifyAndActivateMerchantSubscription } from '@/lib/engines/subscriptions';

const verifySchema = z.object({
  planId: z.enum(['monthly', 'yearly']),
  razorpayOrderId: z.string().min(6),
  razorpayPaymentId: z.string().min(6),
  razorpaySignature: z.string().min(16),
});

export async function POST(req: NextRequest) {
  try {
    const session = getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json(
        { error: 'Authentication required to verify membership payment.' },
        { status: 401 }
      );
    }

    const body = await req.json();
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid payment verification payload.' },
        { status: 400 }
      );
    }

    const subscription = await verifyAndActivateMerchantSubscription(session, parsed.data);
    return NextResponse.json({
      success: true,
      subscription,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Membership payment verification failed.' },
      { status: 400 }
    );
  }
}
