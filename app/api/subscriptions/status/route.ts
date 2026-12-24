// ============================================================
// Snap Shopp — API: Subscription Plans & Current Merchant Status
// GET /api/subscriptions/status
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/services/auth-server';
import {
  getDynamicSubscriptionPlans,
  getMerchantSubscriptionStatus,
  getPlatformSubscriptionRazorpayCredentials,
} from '@/lib/engines/subscriptions';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  const creds = getPlatformSubscriptionRazorpayCredentials();

  const dynamicPlans = await getDynamicSubscriptionPlans(true);
  const plans = [dynamicPlans.monthly, dynamicPlans.yearly];

  if (!session) {
    return NextResponse.json(
      {
        authenticated: false,
        user: null,
        plans,
        gatewayReady: creds.configured,
        subscription: {
          active: false,
          planId: null,
          planName: null,
          status: 'none',
          startsAt: null,
          expiresAt: null,
          daysRemaining: 0,
        },
      },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  }

  const subscription = await getMerchantSubscriptionStatus(session);

  return NextResponse.json(
    {
      authenticated: true,
      user: {
        userId: session.userId,
        email: session.email || null,
        phone: session.phone || null,
      },
      plans,
      gatewayReady: creds.configured,
      subscription,
    },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } }
  );
}
