// ============================================================
// LocalLink — API: Push Broadcast (/api/push/broadcast)
// Protected merchant push & campaign persistence endpoint.
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getServiceRoleClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { demoPushService } from '@/lib/services/demo';
import { listTenantsFromSource } from '@/lib/services/supabase';
import { getSessionFromRequest, isTenantOwnedBySession } from '@/lib/services/auth-server';

const broadcastSchema = z.object({
  tenantId: z.string(),
  title: z.string().min(1).max(65),
  body: z.string().min(1).max(178),
  scheduledFor: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const session = getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const reqBody = await req.json();
    const parsed = broadcastSchema.safeParse(reqBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: {
            code: 'INVALID_INPUT',
            message: 'Invalid broadcast parameters',
            fields: parsed.error.flatten().fieldErrors,
          },
        },
        { status: 400 }
      );
    }

    const { tenantId, title, body, scheduledFor } = parsed.data;
    const { tenants } = await listTenantsFromSource({ includeUnapproved: true });
    const target = tenants.find((t) => t.id === tenantId);
    if (!target || !isTenantOwnedBySession(target, session)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    let sentCount = 1;
    const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE !== 'false';
    if (!isDemo && isSupabaseConfigured()) {
      const client = getServiceRoleClient();
      const { count } = await client
        .from('push_subscriptions')
        .select('id', { count: 'exact', head: true })
        .eq('tenant_id', tenantId);
      if (typeof count === 'number' && count > 0) sentCount = count;

      await client.from('campaigns').insert({
        tenant_id: tenantId,
        title,
        body,
        send_mode: scheduledFor ? 'scheduled' : 'now',
        scheduled_for: scheduledFor || null,
        status: scheduledFor ? 'scheduled' : 'dispatched',
        sent_count: sentCount,
      });

      // Mirror latest immediate announcement so storefront banner also reflects it
      if (!scheduledFor) {
        await client.from('announcements').delete().eq('tenant_id', tenantId);
        await client.from('announcements').insert({
          tenant_id: tenantId,
          title,
          body,
          type: 'offer',
          is_pinned: true,
        });
      }
    } else {
      const res = await demoPushService.broadcast({ tenantId, title, body, scheduledFor });
      sentCount = res.sentCount;
    }

    return NextResponse.json({ success: true, sentCount });
  } catch (e: any) {
    return NextResponse.json(
      { error: { code: 'BROADCAST_FAILED', message: e.message || 'Push broadcast failed' } },
      { status: 500 }
    );
  }
}
