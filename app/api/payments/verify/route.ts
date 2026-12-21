// ============================================================
// LocalLink — API: Verify Payment (/api/payments/verify)
// Looks up THIS order's merchant tenant and verifies HMAC-SHA256
// using THAT merchant's own Razorpay secret (never a single hardcoded key).
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getServiceRoleClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { getDemoDatabase } from '@/lib/services/demo';
import { verifyRazorpaySignature } from '@/lib/engines/payment';
import {
  buildPaymentReceipt,
  getMerchantPaymentCredentials,
  verifyMerchantPaymentWithRazorpayApi,
} from '@/lib/engines/merchant-payments';
import { Order } from '@/types';

const paymentVerifySchema = z.object({
  orderId: z.string(), // public_token or UUID
  razorpayOrderId: z.string().min(4),
  razorpayPaymentId: z.string().min(4),
  razorpaySignature: z.string().min(4),
  mode: z.enum(['razorpay', 'upi_confirm', 'demo']).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = paymentVerifySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: {
            code: 'INVALID_INPUT',
            message: 'Invalid payment parameters',
            fields: parsed.error.flatten().fieldErrors,
          },
        },
        { status: 400 }
      );
    }

    const { orderId, razorpayOrderId, razorpayPaymentId, razorpaySignature, mode } = parsed.data;
    const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE !== 'false';
    const useSupabase = !isDemo && isSupabaseConfigured();

    let order: Order | null = null;
    if (useSupabase) {
      const client = getServiceRoleClient();
      const byToken = await client
        .from('orders')
        .select('*')
        .eq('public_token', orderId)
        .maybeSingle();
      if (byToken.data) {
        order = byToken.data as Order;
      } else if (/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(orderId)) {
        const byId = await client.from('orders').select('*').eq('id', orderId).maybeSingle();
        if (byId.data) order = byId.data as Order;
      }
    }

    const demoDb = getDemoDatabase();
    if (!order && isDemo) {
      for (const tenantOrders of Object.values(demoDb.orders)) {
        const match = tenantOrders.find((o) => o.public_token === orderId || o.id === orderId);
        if (match) {
          order = match;
          break;
        }
      }
    }

    if (!order) {
      return NextResponse.json(
        { error: { code: 'ORDER_NOT_FOUND', message: 'Order not found' } },
        { status: 404 }
      );
    }

    // Load THIS order's merchant payment credentials
    const creds = await getMerchantPaymentCredentials(order.tenant_id);
    const isDemoSandboxToken =
      mode === 'demo' ||
      razorpayOrderId.startsWith('rzp_demo_') ||
      razorpayOrderId.startsWith('rzp_fallback_');
    const isUpiConfirm = mode === 'upi_confirm' || razorpayOrderId.startsWith('upi_order_');

    let providerUsed: string = creds.payoutProvider;
    let pendingPay: any = null;
    if (useSupabase) {
      const client = getServiceRoleClient();
      const { data: exactPay } = await client
        .from('payments')
        .select('*')
        .eq('order_id', order.id)
        .eq('razorpay_order_id', razorpayOrderId)
        .maybeSingle();
      pendingPay = exactPay;

      if (!pendingPay) {
        const { data: latestPay } = await client
          .from('payments')
          .select('*')
          .eq('order_id', order.id)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        pendingPay = latestPay;
      }

      if (pendingPay && (pendingPay.raw_event as any)?.provider) {
        providerUsed = (pendingPay.raw_event as any).provider;
      }
    }

    // Idempotent return if this exact payment was already verified; reject replay with different payment ID
    if (order.payment_status === 'paid') {
      if (pendingPay?.razorpay_payment_id === razorpayPaymentId) {
        const receipt = buildPaymentReceipt({ order, paymentRow: pendingPay, currency: pendingPay.currency || 'INR' });
        return NextResponse.json({
          success: true,
          order,
          provider: providerUsed,
          paymentReceipt: receipt,
        });
      }
      return NextResponse.json(
        { error: { code: 'ALREADY_PAID', message: 'This order has already been paid.' } },
        { status: 409 }
      );
    }

    let inspectionMeta: Record<string, any> = {};

    if (providerUsed === 'merchant_razorpay' || providerUsed === 'razorpay_route') {
      // Strictly disallow demo or self-reported bypasses when merchant has Razorpay active
      if (isDemoSandboxToken || isUpiConfirm) {
        return NextResponse.json(
          {
            error: {
              code: 'INVALID_PAYMENT_PROOF',
              message: 'Valid Razorpay signature verification is required for this store.',
            },
          },
          { status: 400 }
        );
      }

      if (useSupabase && (!pendingPay || pendingPay.razorpay_order_id !== razorpayOrderId)) {
        return NextResponse.json(
          {
            error: {
              code: 'ORDER_MISMATCH',
              message: 'Razorpay order ID does not match this checkout session.',
            },
          },
          { status: 400 }
        );
      }

      const secretToVerify =
        providerUsed === 'razorpay_route'
          ? process.env.RAZORPAY_ROUTE_KEY_SECRET || ''
          : creds.razorpayKeySecret;

      if (!secretToVerify) {
        return NextResponse.json(
          {
            error: {
              code: 'MERCHANT_SECRET_MISSING',
              message: 'Merchant Razorpay secret key is not configured for verification',
            },
          },
          { status: 400 }
        );
      }

      const valid = verifyRazorpaySignature(
        {
          razorpay_order_id: razorpayOrderId,
          razorpay_payment_id: razorpayPaymentId,
          razorpay_signature: razorpaySignature,
        },
        secretToVerify
      );

      if (!valid) {
        return NextResponse.json(
          {
            error: {
              code: 'INVALID_SIGNATURE',
              message: 'Razorpay payment signature verification failed for merchant account',
            },
          },
          { status: 400 }
        );
      }

      if (providerUsed === 'merchant_razorpay' && creds.razorpayKeyId) {
        const inspected = await verifyMerchantPaymentWithRazorpayApi({
          razorpayKeyId: creds.razorpayKeyId,
          razorpayKeySecret: secretToVerify,
          razorpayOrderId,
          razorpayPaymentId,
          expectedAmountMinorUnits: order.deposit_due,
        });
        if (inspected.tampered) {
          return NextResponse.json(
            {
              error: {
                code: 'PAYMENT_MISMATCH',
                message: inspected.reason || 'Razorpay payment details did not match this order.',
              },
            },
            { status: 400 }
          );
        }
        inspectionMeta = {
          method: inspected.method || 'razorpay',
          cardLast4: inspected.cardLast4,
          vpa: inspected.vpa,
          bank: inspected.bank,
          wallet: inspected.wallet,
          verifiedByApi: inspected.verifiedByApi,
        };
      }
    } else if (providerUsed === 'merchant_upi') {
      if (!isUpiConfirm || !creds.upiId) {
        return NextResponse.json(
          {
            error: {
              code: 'UPI_NOT_CONFIGURED',
              message: 'Direct UPI confirmation is unavailable for this store.',
            },
          },
          { status: 400 }
        );
      }
      inspectionMeta = { method: 'upi', vpa: creds.upiId, verified: false };
    } else if (providerUsed === 'demo_sandbox') {
      if (!isDemo) {
        return NextResponse.json(
          {
            error: {
              code: 'SANDBOX_DISABLED',
              message: 'Online payments require the store owner to connect Razorpay or UPI first.',
            },
          },
          { status: 400 }
        );
      }
    } else {
      return NextResponse.json(
        {
          error: {
            code: 'ONLINE_PAYMENT_DISABLED',
            message: 'Online payment is not enabled for this store.',
          },
        },
        { status: 400 }
      );
    }

    const nextPaymentStatus: Order['payment_status'] =
      order.deposit_due >= order.total ? 'paid' : 'partial';
    const nextDepositPaid = order.deposit_due;
    const isVerifiedGateway =
      providerUsed === 'merchant_razorpay' || providerUsed === 'razorpay_route';

    const paymentRowPayload = {
      order_id: order.id,
      razorpay_order_id: razorpayOrderId,
      razorpay_payment_id: razorpayPaymentId,
      amount: nextDepositPaid,
      currency: 'INR',
      status: isVerifiedGateway ? 'captured' : isUpiConfirm ? 'upi_reported' : 'sandbox_captured',
      raw_event: {
        provider: providerUsed,
        mode: isVerifiedGateway ? 'razorpay' : mode || 'razorpay',
        verified: isVerifiedGateway,
        ...inspectionMeta,
      },
      updated_at: new Date().toISOString(),
    };

    if (useSupabase) {
      const client = getServiceRoleClient();
      const { data: updated, error: updErr } = await client
        .from('orders')
        .update({
          deposit_paid: nextDepositPaid,
          payment_status: nextPaymentStatus,
          updated_at: new Date().toISOString(),
        })
        .eq('id', order.id)
        .select('*')
        .single();
      if (updErr) throw updErr;
      order = updated as Order;

      if (pendingPay?.id) {
        await client
          .from('payments')
          .update(paymentRowPayload)
          .eq('id', pendingPay.id)
          .then(() => null, () => null);
      } else {
        await client
          .from('payments')
          .upsert(paymentRowPayload, { onConflict: 'razorpay_payment_id' })
          .then(() => null, () => null);
      }
    } else {
      order.deposit_paid = nextDepositPaid;
      order.payment_status = nextPaymentStatus;
      order.updated_at = new Date().toISOString();
    }

    const paymentReceipt = buildPaymentReceipt({
      order,
      paymentRow: paymentRowPayload,
      currency: 'INR',
    });

    return NextResponse.json({
      success: true,
      order,
      provider: providerUsed,
      paymentReceipt,
    });
  } catch (e: any) {
    return NextResponse.json(
      { error: { code: 'PAYMENT_VERIFICATION_FAILED', message: e?.message || 'Signature verification failed' } },
      { status: 400 }
    );
  }
}
