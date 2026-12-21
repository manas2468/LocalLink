// ============================================================
// Snap Shopp — API: Create Subscription Checkout Order
// POST /api/subscriptions/checkout
// Strict server-side plan pricing & authenticated merchant binding.
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSessionFromRequest } from '@/lib/services/auth-server';
import { createMerchantSubscriptionOrder } from '@/lib/engines/subscriptions';

const checkoutSchema = z.object({
  planId: z.enum(['monthly', 'yearly']),
});

export async function POST(req: NextRequest) {
  try {
    const session = getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json(
        { error: 'Please sign in first to activate a merchant membership.' },
        { status: 401 }
      );
    }

    const body = await req.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid subscription plan requested.' },
        { status: 400 }
      );
    }

    const order = await createMerchantSubscriptionOrder(session, parsed.data.planId);
    return NextResponse.json({
      success: true,
      orderId: order.orderId,
      amountPaise: order.amountPaise,
      currency: order.currency,
      keyId: order.keyId,
      plan: order.plan,
      prefill: {
        email: session.email || undefined,
        contact: session.phone || undefined,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Unable to start membership payment' },
      { status: 400 }
    );
  }
}
