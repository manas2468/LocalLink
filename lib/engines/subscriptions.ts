// ============================================================
// Snap Shopp — Platform Merchant Subscription & Security Engine
//
// Security design:
// 1. Platform Razorpay Key ID & Secret come ONLY from server-only
//    env vars (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) — NEVER NEXT_PUBLIC_*.
// 2. These keys are scoped exclusively to Snap Shopp merchant
//    membership billing (/api/subscriptions/*) and are never read by
//    customer storefront checkout or other modules.
// 3. Plan prices, durations, order notes HMAC binding, payment capture
//    verification, and idempotency checks all happen strictly server-side.
// ============================================================

import crypto from 'crypto';
import { getServiceRoleClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { SessionPayload } from '@/lib/services/auth-server';
import { verifyRazorpaySignature } from './payment';

export type SubscriptionPlanId = 'monthly' | 'yearly';

export interface SubscriptionPlanSpec {
  id: SubscriptionPlanId;
  name: string;
  priceInr: number;
  amountPaise: number;
  durationDays: number;
  billingLabel: string;
  badge: string;
  subtitle: string;
  features: string[];
}

export const SUBSCRIPTION_PLANS: Record<SubscriptionPlanId, SubscriptionPlanSpec> = {
  monthly: {
    id: 'monthly',
    name: 'Monthly Membership',
    priceInr: 99,
    amountPaise: 9900,
    durationDays: 30,
    billingLabel: 'per month',
    badge: 'Flexible Monthly',
    subtitle: 'Everything needed to launch and run a live store.',
    features: [
      'Publish & host your live Snap Shopp PWA site',
      'Unlimited products, categories, bookings & QR kit',
      'AI catalog photo scanner & AI custom module builder',
      '0% commission — receive customer payments directly',
    ],
  },
  yearly: {
    id: 'yearly',
    name: 'Yearly Membership',
    priceInr: 799,
    amountPaise: 79900,
    durationDays: 365,
    billingLabel: 'per year',
    badge: 'Best Value • ~₹67/mo',
    subtitle: 'Full 12 months access — save ₹389 compared to monthly.',
    features: [
      'All Monthly features unlocked for 365 days',
      'Equivalent to just ~₹67/month with zero renewals hassle',
      'Priority storefront badge in neighborhood search',
      '0% platform commission for the entire year',
    ],
  },
};

export interface MerchantSubscriptionRecord {
  id: string;
  userId: string;
  email: string | null;
  phone: string | null;
  planId: SubscriptionPlanId;
  planName: string;
  status: 'active' | 'expired' | 'cancelled';
  amountPaise: number;
  currency: 'INR';
  razorpayOrderId: string;
  razorpayPaymentId: string;
  startsAt: string;
  expiresAt: string;
  integrityTag?: string;
}

export interface MerchantSubscriptionStatusView {
  active: boolean;
  planId: SubscriptionPlanId | null;
  planName: string | null;
  status: 'active' | 'expired' | 'none';
  startsAt: string | null;
  expiresAt: string | null;
  daysRemaining: number;
  paymentId?: string | null;
}

interface PendingOrderIntent {
  userId: string;
  planId: SubscriptionPlanId;
  amountPaise: number;
  razorpayOrderId: string;
  integritySig: string;
  createdAt: string;
}

const globalForSubs = globalThis as unknown as {
  __snapShoppSubsByUser?: Record<string, MerchantSubscriptionRecord>;
  __snapShoppPendingSubIntents?: Record<string, PendingOrderIntent>;
  __snapShoppUsedSubPayments?: Record<string, string>;
};

function getSubMemState() {
  if (!globalForSubs.__snapShoppSubsByUser) globalForSubs.__snapShoppSubsByUser = {};
  if (!globalForSubs.__snapShoppPendingSubIntents) globalForSubs.__snapShoppPendingSubIntents = {};
  if (!globalForSubs.__snapShoppUsedSubPayments) globalForSubs.__snapShoppUsedSubPayments = {};
  return {
    subsByUser: globalForSubs.__snapShoppSubsByUser,
    intents: globalForSubs.__snapShoppPendingSubIntents,
    usedPayments: globalForSubs.__snapShoppUsedSubPayments,
  };
}

function getSubscriptionIntegritySecret(): string {
  return (
    process.env.SUBSCRIPTION_INTEGRITY_SECRET?.trim() ||
    process.env.RAZORPAY_KEY_SECRET?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    'snapshopp-sub-integrity-dev-only'
  );
}

export function getPlatformSubscriptionRazorpayCredentials(): {
  keyId: string;
  keySecret: string;
  configured: boolean;
} {
  const keyId = (
    process.env.PLATFORM_SUBSCRIPTION_RAZORPAY_KEY_ID ||
    process.env.RAZORPAY_KEY_ID ||
    ''
  ).trim();
  const keySecret = (
    process.env.PLATFORM_SUBSCRIPTION_RAZORPAY_KEY_SECRET ||
    process.env.RAZORPAY_KEY_SECRET ||
    ''
  ).trim();

  const validFormat = /^rzp_(test|live)_[A-Za-z0-9]+$/.test(keyId) && keySecret.length >= 10;
  return {
    keyId,
    keySecret,
    configured: validFormat,
  };
}

export function signOrderIntegrityNote(params: {
  userId: string;
  planId: SubscriptionPlanId;
  amountPaise: number;
  nonce: string;
}): string {
  const payload = `${params.userId}|${params.planId}|${params.amountPaise}|${params.nonce}|snapshopp_membership`;
  return crypto
    .createHmac('sha256', getSubscriptionIntegritySecret())
    .update(payload)
    .digest('hex');
}

export function verifyOrderIntegrityNote(
  params: {
    userId: string;
    planId: SubscriptionPlanId;
    amountPaise: number;
    nonce: string;
  },
  signature: string
): boolean {
  const expected = signOrderIntegrityNote(params);
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(String(signature || ''), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function signSubscriptionRecordTag(sub: Omit<MerchantSubscriptionRecord, 'integrityTag'>): string {
  const payload = `${sub.userId}|${sub.planId}|${sub.amountPaise}|${sub.razorpayOrderId}|${sub.razorpayPaymentId}|${sub.startsAt}|${sub.expiresAt}`;
  return crypto
    .createHmac('sha256', getSubscriptionIntegritySecret())
    .update(payload)
    .digest('hex');
}

export function verifySubscriptionRecordTag(sub: MerchantSubscriptionRecord): boolean {
  if (!sub.integrityTag) return false;
  const expected = signSubscriptionRecordTag(sub);
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(String(sub.integrityTag), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function computeSubscriptionPeriod(
  planId: SubscriptionPlanId,
  existingExpiresAt?: string | null,
  now = new Date(),
  customDays?: number
): { startsAt: string; expiresAt: string } {
  const spec = SUBSCRIPTION_PLANS[planId];
  const days =
    typeof customDays === 'number' && Number.isFinite(customDays) && customDays >= 1
      ? Math.min(3650, Math.round(customDays))
      : spec.durationDays;
  const existingMs = existingExpiresAt ? new Date(existingExpiresAt).getTime() : 0;
  const anchorMs = existingMs > now.getTime() ? existingMs : now.getTime();
  const startsAt = now.toISOString();
  const expiresAt = new Date(anchorMs + days * 24 * 60 * 60 * 1000).toISOString();
  return { startsAt, expiresAt };
}

export function isSubscriptionCurrentlyActive(
  sub: Pick<MerchantSubscriptionRecord, 'status' | 'expiresAt'> | null | undefined,
  now = new Date()
): boolean {
  if (!sub || sub.status !== 'active') return false;
  const exp = new Date(sub.expiresAt).getTime();
  return Number.isFinite(exp) && exp > now.getTime();
}

function toStatusView(
  sub: MerchantSubscriptionRecord | null,
  now = new Date()
): MerchantSubscriptionStatusView {
  if (!sub) {
    return {
      active: false,
      planId: null,
      planName: null,
      status: 'none',
      startsAt: null,
      expiresAt: null,
      daysRemaining: 0,
    };
  }
  const active = isSubscriptionCurrentlyActive(sub, now);
  const msLeft = Math.max(0, new Date(sub.expiresAt).getTime() - now.getTime());
  return {
    active,
    planId: sub.planId,
    planName: sub.planName || SUBSCRIPTION_PLANS[sub.planId]?.name || sub.planId,
    status: active ? 'active' : 'expired',
    startsAt: sub.startsAt,
    expiresAt: sub.expiresAt,
    daysRemaining: active ? Math.ceil(msLeft / (1000 * 60 * 60 * 24)) : 0,
    paymentId: sub.razorpayPaymentId || null,
  };
}

function useLiveSupabase(): boolean {
  const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE !== 'false';
  return !isDemo && isSupabaseConfigured();
}

async function readUserMeta(userId: string): Promise<{
  appMeta: Record<string, any>;
  sub: MerchantSubscriptionRecord | null;
  usedPayments: Record<string, boolean>;
  pendingIntent: PendingOrderIntent | null;
}> {
  const mem = getSubMemState();
  if (!useLiveSupabase()) {
    const usedPayments: Record<string, boolean> = {};
    for (const [payId, uid] of Object.entries(mem.usedPayments)) {
      if (uid === userId) usedPayments[payId] = true;
    }
    const pendingIntent =
      Object.values(mem.intents).find((i) => i.userId === userId) || null;
    return {
      appMeta: {},
      sub: mem.subsByUser[userId] || null,
      usedPayments,
      pendingIntent,
    };
  }

  try {
    const client = getServiceRoleClient();
    const { data, error } = await client.auth.admin.getUserById(userId);
    if (error || !data?.user) {
      return { appMeta: {}, sub: null, usedPayments: {}, pendingIntent: null };
    }
    const appMeta = (data.user.app_metadata || {}) as Record<string, any>;
    const rawSub = appMeta.snapshopp_subscription as MerchantSubscriptionRecord | undefined;
    const validSub = rawSub && verifySubscriptionRecordTag(rawSub) ? rawSub : null;
    const usedPayments =
      appMeta.snapshopp_used_payments && typeof appMeta.snapshopp_used_payments === 'object'
        ? (appMeta.snapshopp_used_payments as Record<string, boolean>)
        : {};
    const pendingIntent =
      (appMeta.snapshopp_pending_sub_order as PendingOrderIntent | undefined) || null;
    return { appMeta, sub: validSub, usedPayments, pendingIntent };
  } catch {
    return { appMeta: {}, sub: null, usedPayments: {}, pendingIntent: null };
  }
}

async function persistActivatedSubscriptionRecord(
  session: SessionPayload,
  userMeta: Awaited<ReturnType<typeof readUserMeta>>,
  existingExpiresAt: string | null,
  input: {
    planId: SubscriptionPlanId;
    razorpayOrderId: string;
    razorpayPaymentId: string;
    customDays?: number;
  }
): Promise<MerchantSubscriptionStatusView> {
  const plan = SUBSCRIPTION_PLANS[input.planId];
  const { startsAt, expiresAt } = computeSubscriptionPeriod(
    plan.id,
    existingExpiresAt,
    new Date(),
    input.customDays
  );
  const customLabel =
    typeof input.customDays === 'number' && Number.isFinite(input.customDays) && input.customDays >= 1
      ? `${plan.name} (${Math.min(3650, Math.round(input.customDays))}d Gift)`
      : plan.name;

  const baseRecord: Omit<MerchantSubscriptionRecord, 'integrityTag'> = {
    id: crypto.randomUUID(),
    userId: session.userId,
    email: session.email || null,
    phone: session.phone || null,
    planId: plan.id,
    planName: customLabel,
    status: 'active',
    amountPaise: plan.amountPaise,
    currency: 'INR',
    razorpayOrderId: input.razorpayOrderId,
    razorpayPaymentId: input.razorpayPaymentId,
    startsAt,
    expiresAt,
  };
  const signedRecord: MerchantSubscriptionRecord = {
    ...baseRecord,
    integrityTag: signSubscriptionRecordTag(baseRecord),
  };

  if (useLiveSupabase()) {
    const client = getServiceRoleClient();
    const { error: insertErr } = await client.from('merchant_subscriptions').insert({
      user_id: session.userId,
      email: session.email || null,
      phone: session.phone || null,
      plan_id: plan.id,
      status: 'active',
      amount_paise: plan.amountPaise,
      currency: 'INR',
      razorpay_order_id: input.razorpayOrderId,
      razorpay_payment_id: input.razorpayPaymentId,
      starts_at: startsAt,
      expires_at: expiresAt,
    });

    await client
      .from('subscription_payment_intents')
      .update({ status: 'paid' })
      .eq('razorpay_order_id', input.razorpayOrderId)
      .then(() => null, () => null);

    const { error: metaErr } = await client.auth.admin.updateUserById(session.userId, {
      app_metadata: {
        ...userMeta.appMeta,
        snapshopp_subscription: signedRecord,
        snapshopp_used_payments: {
          ...userMeta.usedPayments,
          [input.razorpayPaymentId]: true,
        },
        snapshopp_pending_sub_order: null,
      },
    });

    if (insertErr && metaErr) {
      throw new Error('Payment verified, but failed to persist subscription. Contact support with your payment ID.');
    }
  } else {
    const mem = getSubMemState();
    mem.subsByUser[session.userId] = signedRecord;
    mem.usedPayments[input.razorpayPaymentId] = session.userId;
    delete mem.intents[input.razorpayOrderId];
  }

  return toStatusView(signedRecord);
}

async function syncPendingSubscriptionIfPaid(
  session: SessionPayload,
  userMeta: Awaited<ReturnType<typeof readUserMeta>>
): Promise<MerchantSubscriptionStatusView | null> {
  const pending = userMeta.pendingIntent;
  if (!pending?.razorpayOrderId) return null;
  const creds = getPlatformSubscriptionRazorpayCredentials();
  if (!creds.configured) return null;

  try {
    const authHeader = Buffer.from(`${creds.keyId}:${creds.keySecret}`).toString('base64');
    const [orderRes, paysRes] = await Promise.all([
      fetch(`https://api.razorpay.com/v1/orders/${encodeURIComponent(pending.razorpayOrderId)}`, {
        method: 'GET',
        headers: { Authorization: `Basic ${authHeader}` },
        cache: 'no-store',
      }),
      fetch(`https://api.razorpay.com/v1/orders/${encodeURIComponent(pending.razorpayOrderId)}/payments`, {
        method: 'GET',
        headers: { Authorization: `Basic ${authHeader}` },
        cache: 'no-store',
      }),
    ]);

    if (!orderRes.ok || !paysRes.ok) return null;
    const orderJson = await orderRes.json();
    const paysJson = await paysRes.json();
    const notes = orderJson?.notes || {};
    const plan = SUBSCRIPTION_PLANS[pending.planId];
    if (!plan) return null;

    if (
      notes.scope !== 'snapshopp_membership' ||
      String(notes.snapshopp_user_id || '') !== session.userId ||
      String(notes.plan_id || '') !== plan.id ||
      !verifyOrderIntegrityNote(
        {
          userId: session.userId,
          planId: plan.id,
          amountPaise: plan.amountPaise,
          nonce: String(notes.nonce || ''),
        },
        String(notes.integrity_sig || '')
      )
    ) {
      return null;
    }

    const items = Array.isArray(paysJson?.items) ? paysJson.items : [];
    const candidate = items.find(
      (p: any) =>
        p?.order_id === pending.razorpayOrderId &&
        p?.currency === 'INR' &&
        Number(p?.amount) >= plan.amountPaise &&
        ['captured', 'authorized'].includes(String(p?.status || '').toLowerCase()) &&
        !userMeta.usedPayments[String(p?.id || '')]
    );

    if (!candidate?.id) return null;

    let finalPayStatus = String(candidate.status || '').toLowerCase();
    if (finalPayStatus === 'authorized') {
      const capRes = await fetch(
        `https://api.razorpay.com/v1/payments/${encodeURIComponent(String(candidate.id))}/capture`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authHeader}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ amount: plan.amountPaise, currency: 'INR' }),
        }
      );
      const capJson = await capRes.json().catch(() => null);
      if (capRes.ok && capJson?.status) {
        finalPayStatus = String(capJson.status).toLowerCase();
      }
    }

    if (finalPayStatus !== 'captured') return null;

    const currentExp =
      userMeta.sub && isSubscriptionCurrentlyActive(userMeta.sub) ? userMeta.sub.expiresAt : null;
    return await persistActivatedSubscriptionRecord(session, userMeta, currentExp, {
      planId: plan.id,
      razorpayOrderId: pending.razorpayOrderId,
      razorpayPaymentId: String(candidate.id),
    });
  } catch {
    return null;
  }
}

function mapRowToStatusView(row: any): MerchantSubscriptionStatusView {
  const mapped: MerchantSubscriptionRecord = {
    id: row.id,
    userId: row.user_id,
    email: row.email || null,
    phone: row.phone || null,
    planId: row.plan_id,
    planName: SUBSCRIPTION_PLANS[row.plan_id as SubscriptionPlanId]?.name || row.plan_id,
    status: row.status,
    amountPaise: row.amount_paise,
    currency: 'INR',
    razorpayOrderId: row.razorpay_order_id,
    razorpayPaymentId: row.razorpay_payment_id,
    startsAt: row.starts_at,
    expiresAt: row.expires_at,
  };
  return toStatusView(mapped);
}

export async function getMerchantSubscriptionStatus(
  session: SessionPayload
): Promise<MerchantSubscriptionStatusView> {
  if (useLiveSupabase()) {
    try {
      const client = getServiceRoleClient();
      const { data: row, error } = await client
        .from('merchant_subscriptions')
        .select('*')
        .eq('user_id', session.userId)
        .eq('status', 'active')
        .order('expires_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!error && row) {
        const view = mapRowToStatusView(row);
        if (view.active) return view;
      }

      // Fallback match by verified email or phone (covers pre-signup owner gifts)
      if (session.email) {
        const { data: emailRow } = await client
          .from('merchant_subscriptions')
          .select('*')
          .ilike('email', session.email.trim())
          .eq('status', 'active')
          .order('expires_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (emailRow) {
          const view = mapRowToStatusView(emailRow);
          if (view.active) return view;
        }
      }

      if (session.phone) {
        const cleaned = session.phone.replace(/[^\d+]/g, '');
        const last10 = cleaned.replace(/\D/g, '').slice(-10);
        if (last10) {
          const { data: phoneRows } = await client
            .from('merchant_subscriptions')
            .select('*')
            .eq('status', 'active')
            .ilike('phone', `%${last10}`)
            .order('expires_at', { ascending: false })
            .limit(1);
          if (phoneRows?.[0]) {
            const view = mapRowToStatusView(phoneRows[0]);
            if (view.active) return view;
          }
        }
      }
    } catch {
      // Fall through cleanly to auth.admin app_metadata check
    }
  } else {
    const mem = getSubMemState();
    const direct = toStatusView(mem.subsByUser[session.userId] || null);
    if (direct.active) return direct;
    const targetEmail = session.email?.trim().toLowerCase();
    const targetDigits = session.phone?.replace(/\D/g, '').slice(-10);
    for (const candidate of Object.values(mem.subsByUser)) {
      if (targetEmail && candidate.email?.toLowerCase() === targetEmail) {
        const view = toStatusView(candidate);
        if (view.active) return view;
      }
      if (targetDigits && candidate.phone?.replace(/\D/g, '').endsWith(targetDigits)) {
        const view = toStatusView(candidate);
        if (view.active) return view;
      }
    }
  }

  const meta = await readUserMeta(session.userId);
  const currentView = toStatusView(meta.sub);
  if (!currentView.active && meta.pendingIntent) {
    const recovered = await syncPendingSubscriptionIfPaid(session, meta);
    if (recovered) return recovered;
  }
  return currentView;
}

export async function createMerchantSubscriptionOrder(
  session: SessionPayload,
  planId: SubscriptionPlanId
): Promise<{
  orderId: string;
  amountPaise: number;
  currency: 'INR';
  keyId: string;
  plan: SubscriptionPlanSpec;
}> {
  const plan = SUBSCRIPTION_PLANS[planId];
  if (!plan) {
    throw new Error('Invalid subscription plan selected.');
  }

  const creds = getPlatformSubscriptionRazorpayCredentials();
  if (!creds.configured) {
    throw new Error('Platform payment gateway is not configured on the server.');
  }

  const nonce = crypto.randomBytes(12).toString('hex');
  const integritySig = signOrderIntegrityNote({
    userId: session.userId,
    planId: plan.id,
    amountPaise: plan.amountPaise,
    nonce,
  });

  const authHeader = Buffer.from(`${creds.keyId}:${creds.keySecret}`).toString('base64');
  const receipt = `sub_${session.userId.slice(0, 8)}_${Date.now()}`.slice(0, 40);

  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${authHeader}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: plan.amountPaise,
      currency: 'INR',
      receipt,
      payment_capture: 1,
      notes: {
        scope: 'snapshopp_membership',
        snapshopp_user_id: session.userId,
        plan_id: plan.id,
        nonce,
        integrity_sig: integritySig,
      },
    }),
  });

  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.id) {
    throw new Error('Could not initialize membership payment order. Please try again.');
  }

  const pendingIntent: PendingOrderIntent = {
    userId: session.userId,
    planId: plan.id,
    amountPaise: plan.amountPaise,
    razorpayOrderId: String(data.id),
    integritySig,
    createdAt: new Date().toISOString(),
  };

  if (useLiveSupabase()) {
    const client = getServiceRoleClient();
    await client
      .from('subscription_payment_intents')
      .insert({
        user_id: session.userId,
        plan_id: plan.id,
        amount_paise: plan.amountPaise,
        currency: 'INR',
        razorpay_order_id: pendingIntent.razorpayOrderId,
        integrity_sig: integritySig,
        status: 'created',
      })
      .then(() => null, () => null);

    const existing = await readUserMeta(session.userId);
    await client.auth.admin
      .updateUserById(session.userId, {
        app_metadata: {
          ...existing.appMeta,
          snapshopp_pending_sub_order: pendingIntent,
        },
      })
      .catch(() => null);
  } else {
    const mem = getSubMemState();
    mem.intents[pendingIntent.razorpayOrderId] = pendingIntent;
  }

  return {
    orderId: pendingIntent.razorpayOrderId,
    amountPaise: plan.amountPaise,
    currency: 'INR',
    keyId: creds.keyId,
    plan,
  };
}

export async function verifyAndActivateMerchantSubscription(
  session: SessionPayload,
  input: {
    planId: SubscriptionPlanId;
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }
): Promise<MerchantSubscriptionStatusView> {
  const plan = SUBSCRIPTION_PLANS[input.planId];
  if (!plan) {
    throw new Error('Invalid subscription plan.');
  }

  const creds = getPlatformSubscriptionRazorpayCredentials();
  if (!creds.configured) {
    throw new Error('Platform payment verification is unavailable.');
  }

  // 1. Strict cryptographic HMAC-SHA256 signature verification against server secret
  const sigValid = verifyRazorpaySignature(
    {
      razorpay_order_id: input.razorpayOrderId,
      razorpay_payment_id: input.razorpayPaymentId,
      razorpay_signature: input.razorpaySignature,
    },
    creds.keySecret
  );
  if (!sigValid) {
    throw new Error('Payment signature verification failed.');
  }

  const userMeta = await readUserMeta(session.userId);

  // 2. Replay protection: forbid reusing an already-redeemed Razorpay payment ID
  if (userMeta.usedPayments[input.razorpayPaymentId]) {
    throw new Error('This payment ID has already been redeemed.');
  }

  if (useLiveSupabase()) {
    const client = getServiceRoleClient();
    const { data: existingPay } = await client
      .from('merchant_subscriptions')
      .select('id')
      .eq('razorpay_payment_id', input.razorpayPaymentId)
      .maybeSingle()
      .then((r) => r, () => ({ data: null }));
    if (existingPay) {
      throw new Error('This payment has already activated a membership.');
    }
  } else {
    const mem = getSubMemState();
    if (mem.usedPayments[input.razorpayPaymentId]) {
      throw new Error('This payment ID has already been redeemed.');
    }
  }

  // 3. Direct server-to-server verification against Razorpay API (Order + Payment)
  const authHeader = Buffer.from(`${creds.keyId}:${creds.keySecret}`).toString('base64');
  const [orderRes, payRes] = await Promise.all([
    fetch(`https://api.razorpay.com/v1/orders/${encodeURIComponent(input.razorpayOrderId)}`, {
      method: 'GET',
      headers: { Authorization: `Basic ${authHeader}` },
      cache: 'no-store',
    }),
    fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(input.razorpayPaymentId)}`, {
      method: 'GET',
      headers: { Authorization: `Basic ${authHeader}` },
      cache: 'no-store',
    }),
  ]);

  if (!orderRes.ok || !payRes.ok) {
    throw new Error('Could not verify transaction with payment gateway.');
  }

  const orderJson = await orderRes.json();
  const payJson = await payRes.json();
  const notes = orderJson?.notes || {};

  // Verify Order integrity HMAC, owner binding, plan, and exact server-set price
  if (
    notes.scope !== 'snapshopp_membership' ||
    String(notes.snapshopp_user_id || '') !== session.userId ||
    String(notes.plan_id || '') !== plan.id ||
    !verifyOrderIntegrityNote(
      {
        userId: session.userId,
        planId: plan.id,
        amountPaise: plan.amountPaise,
        nonce: String(notes.nonce || ''),
      },
      String(notes.integrity_sig || '')
    )
  ) {
    throw new Error('Subscription order ownership or plan integrity check failed.');
  }

  if (Number(orderJson.amount) !== plan.amountPaise || orderJson.currency !== 'INR') {
    throw new Error('Order amount mismatch detected.');
  }

  if (
    payJson.order_id !== input.razorpayOrderId ||
    payJson.currency !== 'INR' ||
    Number(payJson.amount) < plan.amountPaise
  ) {
    throw new Error('Payment amount or order binding mismatch.');
  }

  // Capture authorized payment server-side if not auto-captured yet
  let finalPayStatus = String(payJson.status || '').toLowerCase();
  if (finalPayStatus === 'authorized') {
    const capRes = await fetch(
      `https://api.razorpay.com/v1/payments/${encodeURIComponent(input.razorpayPaymentId)}/capture`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ amount: plan.amountPaise, currency: 'INR' }),
      }
    );
    const capJson = await capRes.json().catch(() => null);
    if (capRes.ok && capJson?.status) {
      finalPayStatus = String(capJson.status).toLowerCase();
    }
  }

  if (finalPayStatus !== 'captured') {
    throw new Error(`Payment not captured (status: ${finalPayStatus || 'unknown'}).`);
  }

  // 4. Activate subscription cleanly
  const currentExp =
    userMeta.sub && isSubscriptionCurrentlyActive(userMeta.sub) ? userMeta.sub.expiresAt : null;
  return persistActivatedSubscriptionRecord(session, userMeta, currentExp, {
    planId: plan.id,
    razorpayOrderId: input.razorpayOrderId,
    razorpayPaymentId: input.razorpayPaymentId,
  });
}

export function readSubscriptionStatusFromAppMeta(
  appMeta: Record<string, any> | undefined | null
): MerchantSubscriptionStatusView {
  const rawSub = appMeta?.snapshopp_subscription as MerchantSubscriptionRecord | undefined;
  const validSub = rawSub && verifySubscriptionRecordTag(rawSub) ? rawSub : null;
  return toStatusView(validSub);
}

export async function grantManualMerchantSubscription(params: {
  userId: string;
  email?: string | null;
  phone?: string | null;
  planId: SubscriptionPlanId;
  customDays?: number;
}): Promise<MerchantSubscriptionStatusView> {
  const plan = SUBSCRIPTION_PLANS[params.planId];
  if (!plan) throw new Error('Invalid subscription plan.');

  const sessionLike: SessionPayload = {
    userId: params.userId,
    email: params.email || undefined,
    phone: params.phone || undefined,
    role: 'merchant',
    iat: Date.now(),
  };

  const userMeta = await readUserMeta(params.userId);
  const currentExp =
    userMeta.sub && isSubscriptionCurrentlyActive(userMeta.sub) ? userMeta.sub.expiresAt : null;

  const grantSuffix = crypto.randomBytes(6).toString('hex');
  return persistActivatedSubscriptionRecord(sessionLike, userMeta, currentExp, {
    planId: plan.id,
    razorpayOrderId: `admin_grant_${grantSuffix}`,
    razorpayPaymentId: `admin_comp_${Date.now()}_${grantSuffix}`,
    customDays: params.customDays,
  });
}

export async function revokeMerchantSubscription(userId: string): Promise<void> {
  if (useLiveSupabase()) {
    const client = getServiceRoleClient();
    await client
      .from('merchant_subscriptions')
      .update({ status: 'cancelled', updated_at: new Date().toISOString() })
      .eq('user_id', userId)
      .then(() => null, () => null);

    const existing = await readUserMeta(userId);
    await client.auth.admin
      .updateUserById(userId, {
        app_metadata: {
          ...existing.appMeta,
          snapshopp_subscription: null,
        },
      })
      .catch(() => null);
  } else {
    const mem = getSubMemState();
    delete mem.subsByUser[userId];
  }
}
