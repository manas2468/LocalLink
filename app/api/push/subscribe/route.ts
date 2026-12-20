// ============================================================
// LocalLink — API: Push Subscriptions (/api/push/subscribe)
// Stores customer FCM / web alert tokens per tenant storefront.
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getServiceRoleClient, isSupabaseConfigured } from '@/lib/supabase/client';

export const dynamic = 'force-dynamic';

const subscribeSchema = z.object({
  tenantId: z.string().min(4),
  token: z.string().min(6),
  deviceLabel: z.string().max(160).optional(),
});

const globalPushMem = globalThis as unknown as {
  __locallinkPushSubs?: Record<string, Set<string>>;
};
function getMemSubs(tenantId: string): Set<string> {
  if (!globalPushMem.__locallinkPushSubs) globalPushMem.__locallinkPushSubs = {};
  if (!globalPushMem.__locallinkPushSubs[tenantId]) globalPushMem.__locallinkPushSubs[tenantId] = new Set();
  return globalPushMem.__locallinkPushSubs[tenantId];
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const tenantId = searchParams.get('tenantId') || '';

  const firebaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim() &&
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() &&
      process.env.NEXT_PUBLIC_FIREBASE_APP_ID?.trim()
  );
  const vapidConfigured = Boolean(process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY?.trim());

  let subscriberCount = tenantId ? getMemSubs(tenantId).size : 0;
  const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE !== 'false';
  if (tenantId && !isDemo && isSupabaseConfigured()) {
    try {
      const client = getServiceRoleClient();
      const { count } = await client
        .from('push_subscriptions')
        .select('id', { count: 'exact', head: true })
        .eq('tenant_id', tenantId);
      if (typeof count === 'number') subscriberCount = count;
    } catch {
      // Keep memory count fallback
    }
  }

  return NextResponse.json({
    subscriberCount,
    firebaseConfigured,
    vapidConfigured,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = subscribeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'tenantId and token are required' }, { status: 400 });
    }

    const { tenantId, token, deviceLabel } = parsed.data;
    getMemSubs(tenantId).add(token);

    let subscriberCount = getMemSubs(tenantId).size;
    const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE !== 'false';
    if (!isDemo && isSupabaseConfigured()) {
      try {
        const client = getServiceRoleClient();
        await client.from('push_subscriptions').upsert(
          {
            tenant_id: tenantId,
            fcm_token: token,
            device_label: deviceLabel || 'Web Browser',
            last_seen_at: new Date().toISOString(),
          },
          { onConflict: 'fcm_token' }
        );
        const { count } = await client
          .from('push_subscriptions')
          .select('id', { count: 'exact', head: true })
          .eq('tenant_id', tenantId);
        if (typeof count === 'number') subscriberCount = count;
      } catch {
        // Fallback count
      }
    }

    return NextResponse.json({ success: true, subscriberCount });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Subscription failed' }, { status: 500 });
  }
}
