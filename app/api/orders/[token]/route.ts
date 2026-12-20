// ============================================================
// LocalLink — API: Public Order Lookup by Unguessable Token
// GET /api/orders/[token]
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { getServiceRoleClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { getDemoDatabase } from '@/lib/services/demo';
import { buildPaymentReceipt } from '@/lib/engines/merchant-payments';
import { Order, Tenant } from '@/types';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  { params }: { params: { token: string } }
) {
  try {
    const token = decodeURIComponent(params.token || '').trim();
    if (!token || token.length < 4) {
      return NextResponse.json({ error: 'Invalid order token' }, { status: 400 });
    }

    const demoDb = getDemoDatabase();
    const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE !== 'false';

    let order: Order | null = null;
    let tenant: Tenant | null = null;
    let paymentRow: any = null;

    if (!isDemo && isSupabaseConfigured()) {
      try {
        const client = getServiceRoleClient();
        const byToken = await client
          .from('orders')
          .select('*')
          .eq('public_token', token)
          .maybeSingle();

        const ordRow =
          byToken.data ||
          (/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(token)
            ? (await client.from('orders').select('*').eq('id', token).maybeSingle()).data
            : null);

        if (ordRow) {
          const [itemsQ, tenantQ, payQ] = await Promise.all([
            client.from('order_items').select('*').eq('order_id', ordRow.id),
            client.from('tenants').select('*').eq('id', ordRow.tenant_id).maybeSingle(),
            client
              .from('payments')
              .select('razorpay_order_id,razorpay_payment_id,amount,currency,status,raw_event,created_at,updated_at')
              .eq('order_id', ordRow.id)
              .order('updated_at', { ascending: false })
              .limit(1)
              .maybeSingle(),
          ]);
          order = { ...(ordRow as Order), items: (itemsQ.data || []) as any };
          tenant = (tenantQ.data as Tenant) || null;
          paymentRow = payQ.data || null;
        }
      } catch {
        // Ignore DB transient error
      }
    }

    if (!order && isDemo) {
      for (const [tid, list] of Object.entries(demoDb.orders)) {
        const found = list.find((o) => o.public_token === token || o.id === token);
        if (found) {
          order = found;
          tenant = demoDb.tenants.find((t) => t.id === tid) || null;
          break;
        }
      }
    }

    if (!order) {
      return NextResponse.json({ error: 'Order or ticket not found' }, { status: 404 });
    }

    const paymentReceipt = buildPaymentReceipt({
      order,
      paymentRow,
      currency: tenant?.currency || 'INR',
    });

    return NextResponse.json({
      success: true,
      order,
      tenant,
      paymentReceipt,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to look up order' },
      { status: 500 }
    );
  }
}
