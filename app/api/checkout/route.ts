// ============================================================
// LocalLink — API: Checkout (/api/checkout)
// Per-Merchant Gateway Routing: Creates order & routes payment
// directly to THAT merchant's own Razorpay, Route, or UPI account.
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getServiceRoleClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { getDemoDatabase } from '@/lib/services/demo';
import { supabaseTenantService } from '@/lib/services/supabase';
import { buildOrderSnapshots } from '@/lib/engines/order';
import {
  createGatewayOrderForTenant,
  getMerchantPaymentCredentials,
} from '@/lib/engines/merchant-payments';
import { resolveModuleConfig } from '@/lib/modules/defaults';
import { CartLineItem, Order } from '@/types';

const checkoutSchema = z.object({
  slug: z.string().min(2),
  customerName: z.string().min(2, 'Name is required'),
  customerPhone: z.string().min(10, 'Valid 10-digit phone number is required'),
  items: z
    .array(
      z.object({
        id: z.string(),
        type: z.enum(['booking', 'product', 'addon', 'class', 'rental', 'pass']),
        reference_id: z.string(),
        name: z.string(),
        unit_price: z.number().int().min(0),
        quantity: z.number().int().min(1),
        details: z.any().optional(),
      })
    )
    .min(1, 'Cart cannot be empty'),
  tableLabel: z.string().optional(),
  note: z.string().optional(),
  paymentMode: z.enum(['upi_card', 'venue', 'wallet']).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = checkoutSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: {
            code: 'INVALID_INPUT',
            message: 'Invalid checkout payload',
            fields: parsed.error.flatten().fieldErrors,
          },
        },
        { status: 400 }
      );
    }

    const tenant = await supabaseTenantService.getTenantBySlug(parsed.data.slug);
    if (!tenant) {
      return NextResponse.json(
        { error: { code: 'TENANT_NOT_FOUND', message: 'Tenant does not exist' } },
        { status: 404 }
      );
    }

    if (!tenant.is_live) {
      return NextResponse.json(
        { error: { code: 'STORE_PAUSED', message: 'This store is temporarily not accepting orders' } },
        { status: 409 }
      );
    }

    const modules = await supabaseTenantService.getTenantModules(tenant.id);
    const hasPayments = modules.some((m) => m.module_id === 'payments' && m.enabled);
    const hasTax = modules.some((m) => m.module_id === 'invoicing_tax' && m.enabled);
    const payCfg = resolveModuleConfig(modules, 'payments', tenant);
    const taxCfg = resolveModuleConfig(modules, 'invoicing_tax', tenant);

    const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE !== 'false';
    const useSupabase = !isDemo && isSupabaseConfigured();

    // Server-side authoritative pricing check in live database mode to prevent tampered client prices
    let verifiedCartItems: CartLineItem[] = parsed.data.items;
    if (useSupabase) {
      const client = getServiceRoleClient();
      const [dbProdQ, dbResQ, dbAddonQ] = await Promise.all([
        client.from('products').select('id,name,price').eq('tenant_id', tenant.id),
        client.from('resources').select('id,name,rate').eq('tenant_id', tenant.id),
        client.from('addons').select('id,name,price').eq('tenant_id', tenant.id),
      ]);
      const prodMap = new Map((dbProdQ.data || []).map((p: any) => [p.id, p]));
      const resMap = new Map((dbResQ.data || []).map((r: any) => [r.id, r]));
      const addonMap = new Map((dbAddonQ.data || []).map((a: any) => [a.id, a]));

      verifiedCartItems = parsed.data.items.map((item) => {
        if (item.type === 'product' && prodMap.has(item.reference_id)) {
          const p = prodMap.get(item.reference_id);
          return { ...item, name: p.name || item.name, unit_price: Math.max(0, Number(p.price || 0)) };
        }
        if (item.type === 'booking' && resMap.has(item.reference_id)) {
          const r = resMap.get(item.reference_id);
          const hrs = Math.max(1, Number(item.details?.duration_hours || 1));
          const verifiedAddons = Array.isArray(item.details?.addons)
            ? item.details.addons.map((ad: any) => {
                const dbAd = addonMap.get(ad.id);
                return dbAd ? { id: dbAd.id, name: dbAd.name, price: Math.max(0, Number(dbAd.price || 0)) } : ad;
              })
            : item.details?.addons;
          return {
            ...item,
            unit_price: Math.max(0, Number(r.rate || 0)) * hrs,
            details: item.details ? { ...item.details, addons: verifiedAddons } : item.details,
          };
        }
        return item;
      });
    }

    const payCreds = await getMerchantPaymentCredentials(tenant.id);
    const hasLiveOnlineGateway =
      (payCreds.payoutProvider === 'merchant_razorpay' && Boolean(payCreds.razorpayKeyId && payCreds.hasRazorpaySecret)) ||
      (payCreds.payoutProvider === 'razorpay_route' && Boolean(payCreds.razorpayAccountId)) ||
      (payCreds.payoutProvider === 'merchant_upi' && Boolean(payCreds.upiId));

    const requestedVenue = parsed.data.paymentMode === 'venue';
    const allowOnlineForStore = isDemo ? payCreds.payoutProvider !== 'pay_at_venue' : hasLiveOnlineGateway;
    const depositPercent = !hasPayments || !allowOnlineForStore
      ? 0
      : requestedVenue || payCfg.mode === 'pay_at_venue' || payCfg.deposit_required === false
      ? 0
      : payCfg.mode === 'full_online'
      ? 100
      : Number(payCfg.deposit_percent ?? 50);

    const taxConfig =
      hasTax || tenant.tax_settings
        ? {
            ratePercent: Number(taxCfg.rate_percent ?? tenant.tax_settings?.rate_percent ?? 5),
            inclusive: Boolean(taxCfg.inclusive ?? tenant.tax_settings?.inclusive ?? true),
            taxName: String(taxCfg.tax_name || tenant.tax_settings?.tax_name || 'GST'),
          }
        : undefined;

    const { order: snapshot, items } = buildOrderSnapshots({
      tenantId: tenant.id,
      customerName: parsed.data.customerName,
      customerPhone: parsed.data.customerPhone,
      cartItems: verifiedCartItems,
      tableLabel: parsed.data.tableLabel,
      note: parsed.data.note,
      depositPercent,
      taxConfig,
    });

    const shouldCollectOnline =
      hasPayments &&
      allowOnlineForStore &&
      !requestedVenue &&
      payCfg.mode !== 'pay_at_venue' &&
      snapshot.deposit_due > 0;

    // Initialize gateway BEFORE writing final order if merchant Razorpay is required so failed keys don't create orphan orders
    const gateway = shouldCollectOnline
      ? await createGatewayOrderForTenant({
          tenantId: tenant.id,
          tenantName: tenant.name,
          amountMinorUnits: snapshot.deposit_due,
          currency: tenant.currency || 'INR',
          receipt: snapshot.public_token,
          notes: {
            customer_phone: parsed.data.customerPhone,
            store_slug: tenant.slug,
          },
        })
      : null;

    if (shouldCollectOnline && gateway?.provider === 'merchant_razorpay' && !gateway.razorpayOrderId) {
      return NextResponse.json(
        {
          error: {
            code: 'RAZORPAY_GATEWAY_ERROR',
            message:
              gateway.gatewayError ||
              'Could not initialize store Razorpay checkout. Please ask the merchant to verify their Razorpay keys or choose Pay at Venue.',
          },
        },
        { status: 400 }
      );
    }

    const demoDb = getDemoDatabase();
    let createdOrder: Order = {
      id: `ord-${Date.now()}`,
      ...snapshot,
      items: items as any,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    if (useSupabase) {
      const client = getServiceRoleClient();
      const { data: insertedOrder, error } = await client
        .from('orders')
        .insert({
          tenant_id: snapshot.tenant_id,
          customer_name: snapshot.customer_name,
          customer_phone: snapshot.customer_phone,
          status: snapshot.status,
          subtotal: snapshot.subtotal,
          deposit_due: snapshot.deposit_due,
          deposit_paid: snapshot.deposit_paid,
          total: snapshot.total,
          payment_status: snapshot.payment_status,
          table_label: snapshot.table_label,
          note: snapshot.note,
          public_token: snapshot.public_token,
        })
        .select('*')
        .single();

      if (error) throw error;

      if (items.length > 0) {
        await client.from('order_items').insert(
          items.map((it) => ({
            order_id: insertedOrder.id,
            item_type: it.item_type,
            name_snapshot: it.name_snapshot,
            unit_price_snapshot: it.unit_price_snapshot,
            quantity: it.quantity,
          }))
        );
      }

      createdOrder = { ...(insertedOrder as Order), items: items as any };
    } else {
      if (!demoDb.orders[tenant.id]) demoDb.orders[tenant.id] = [];
      demoDb.orders[tenant.id].unshift(createdOrder);
    }

    if (!shouldCollectOnline || !gateway) {
      return NextResponse.json({
        success: true,
        order: createdOrder,
        payoutProvider: 'pay_at_venue',
        razorpayKeyId: null,
        razorpayOrderId: null,
        upiUri: null,
        upiId: null,
      });
    }

    if (useSupabase && gateway.razorpayOrderId) {
      const client = getServiceRoleClient();
      await client
        .from('payments')
        .insert({
          order_id: createdOrder.id,
          razorpay_order_id: gateway.razorpayOrderId,
          amount: createdOrder.deposit_due,
          currency: tenant.currency || 'INR',
          status: 'pending',
          raw_event: {
            provider: gateway.provider,
            razorpay_key_id: gateway.razorpayKeyId,
            upi_id: gateway.upiId,
            expected_amount: createdOrder.deposit_due,
          },
        })
        .then(() => null, () => null);
    }

    return NextResponse.json({
      success: true,
      order: createdOrder,
      payoutProvider: gateway.provider,
      razorpayKeyId: gateway.razorpayKeyId,
      razorpayOrderId: gateway.razorpayOrderId,
      upiUri: gateway.upiUri,
      upiId: gateway.upiId,
      upiPayeeName: gateway.upiPayeeName,
      gatewayError: gateway.gatewayError,
    });
  } catch (e: any) {
    return NextResponse.json(
      { error: { code: 'SERVER_ERROR', message: e?.message || 'Internal server error' } },
      { status: 500 }
    );
  }
}
