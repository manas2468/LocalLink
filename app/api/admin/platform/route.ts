// ============================================================
// Snap Shopp — API: Website Super Admin Dashboard & Management
// Protected exclusively by verifySuperAdminRequest(req).
// Provides full site metrics, store management, membership
// oversight, orders feed, and store deletion.
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getServiceRoleClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { getDemoDatabase } from '@/lib/services/demo';
import { listTenantsFromSource, updateTenantApprovalInSource } from '@/lib/services/supabase';
import { verifySuperAdminRequest } from '@/lib/services/admin-auth';
import { ensureSupabaseProfile, normalizePhone } from '@/lib/services/auth-server';
import {
  getDynamicSubscriptionPlans,
  getMembershipPricingConfig,
  getPlatformSubscriptionRazorpayCredentials,
  grantManualMerchantSubscription,
  readSubscriptionStatusFromAppMeta,
  revokeMerchantSubscription,
  SUBSCRIPTION_PLANS,
  updateMembershipPricingConfig,
} from '@/lib/engines/subscriptions';
import { Order, Product, Resource, Tenant } from '@/types';

export const dynamic = 'force-dynamic';

const patchSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('toggle_live'),
    tenantId: z.string().min(1),
    isLive: z.boolean(),
  }),
  z.object({
    action: z.literal('set_approval'),
    tenantId: z.string().min(1),
    approvalStatus: z.enum(['pending', 'approved', 'rejected']),
    rejectionReason: z.string().optional(),
  }),
  z.object({
    action: z.literal('grant_membership'),
    userId: z.string().min(1),
    email: z.string().nullable().optional(),
    phone: z.string().nullable().optional(),
    planId: z.enum(['monthly', 'yearly']),
    customDays: z.number().int().min(1).max(3650).optional(),
  }),
  z.object({
    action: z.literal('grant_membership_by_target'),
    targetType: z.enum(['person', 'store']),
    contact: z.string().optional(),
    tenantId: z.string().optional(),
    planId: z.enum(['monthly', 'yearly']).default('monthly'),
    customDays: z.number().int().min(1).max(3650).optional(),
    activateStore: z.boolean().optional(),
  }),
  z.object({
    action: z.literal('revoke_membership'),
    userId: z.string().min(1),
  }),
  z.object({
    action: z.literal('update_membership_pricing'),
    monthlyPriceInr: z.number().int().min(1).max(50000),
    yearlyPriceInr: z.number().int().min(1).max(500000),
    monthlyDurationDays: z.number().int().min(1).max(365).optional(),
    yearlyDurationDays: z.number().int().min(1).max(3650).optional(),
  }),
]);

function formatPayoutLabel(provider: string | undefined): string {
  switch (provider) {
    case 'merchant_razorpay':
      return 'Razorpay Direct';
    case 'razorpay_route':
      return 'Razorpay Route';
    case 'merchant_upi':
      return 'Direct UPI';
    case 'pay_at_venue':
    case 'demo_sandbox':
    default:
      return 'Pay at Store';
  }
}

export async function GET(req: NextRequest) {
  const auth = verifySuperAdminRequest(req);
  if (!auth.authorized) {
    return NextResponse.json(
      { error: 'Super Admin authentication required.' },
      { status: 401 }
    );
  }

  const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE !== 'false';
  const useSupabase = !isDemo && isSupabaseConfigured();
  const demoDb = getDemoDatabase();

  const [{ tenants, source }, pricingConfig, dynamicPlans] = await Promise.all([
    listTenantsFromSource({ includeUnapproved: true }),
    getMembershipPricingConfig(true),
    getDynamicSubscriptionPlans(true),
  ]);

  let allProducts: Product[] = [];
  let allResources: Resource[] = [];
  let allOrders: Order[] = [];
  let allModules: { tenant_id: string; module_id: string; enabled: boolean; config: Record<string, any> }[] = [];
  let authUsers: {
    id: string;
    email?: string;
    phone?: string;
    created_at?: string;
    app_metadata?: Record<string, any>;
  }[] = [];
  const subTableByUser: Record<string, { plan_id: string; status: string; amount_paise: number; expires_at: string; starts_at: string; razorpay_payment_id: string }> = {};

  if (useSupabase) {
    const client = getServiceRoleClient();
    const [prodQ, resQ, ordQ, modQ, usersQ, subTblQ] = await Promise.all([
      client.from('products').select('id,tenant_id,name,price,category,stock_status'),
      client.from('resources').select('id,tenant_id,name,rate,status'),
      client
        .from('orders')
        .select('id,tenant_id,customer_name,customer_phone,status,total,deposit_paid,payment_status,public_token,created_at')
        .order('created_at', { ascending: false }),
      client.from('tenant_modules').select('tenant_id,module_id,enabled,config').eq('module_id', 'payments'),
      client.auth.admin.listUsers({ page: 1, perPage: 500 }),
      client
        .from('merchant_subscriptions')
        .select('user_id,plan_id,status,amount_paise,starts_at,expires_at,razorpay_payment_id')
        .eq('status', 'active')
        .order('expires_at', { ascending: false }),
    ]);

    allProducts = (prodQ.data || []) as Product[];
    allResources = (resQ.data || []) as Resource[];
    allOrders = (ordQ.data || []) as Order[];
    allModules = (modQ.data || []) as any[];
    authUsers = (usersQ.data?.users || []) as any[];

    if (!subTblQ.error && Array.isArray(subTblQ.data)) {
      for (const row of subTblQ.data as any[]) {
        if (!subTableByUser[row.user_id]) subTableByUser[row.user_id] = row;
      }
    }
  } else {
    allProducts = Object.values(demoDb.products).flat();
    allResources = Object.values(demoDb.resources).flat();
    allOrders = Object.values(demoDb.orders).flat();
    allModules = Object.values(demoDb.tenantModules)
      .flat()
      .filter((m) => m.module_id === 'payments');
  }

  // Index metrics per tenant
  const prodCountByTenant: Record<string, number> = {};
  for (const p of allProducts) {
    prodCountByTenant[p.tenant_id] = (prodCountByTenant[p.tenant_id] || 0) + 1;
  }

  const resCountByTenant: Record<string, number> = {};
  for (const r of allResources) {
    resCountByTenant[r.tenant_id] = (resCountByTenant[r.tenant_id] || 0) + 1;
  }

  const ordersCountByTenant: Record<string, number> = {};
  const paidOrdersByTenant: Record<string, number> = {};
  const gmvByTenant: Record<string, number> = {};
  for (const o of allOrders) {
    ordersCountByTenant[o.tenant_id] = (ordersCountByTenant[o.tenant_id] || 0) + 1;
    if (o.payment_status === 'paid' || o.payment_status === 'partial') {
      paidOrdersByTenant[o.tenant_id] = (paidOrdersByTenant[o.tenant_id] || 0) + 1;
      gmvByTenant[o.tenant_id] = (gmvByTenant[o.tenant_id] || 0) + Number(o.total || 0);
    }
  }

  const payoutByTenant: Record<string, string> = {};
  for (const m of allModules) {
    const cfg = m.config || {};
    payoutByTenant[m.tenant_id] = String(cfg.payout_provider || 'demo_sandbox');
  }

  // Build merchants summary + subscription index
  const tenantsByOwnerId: Record<string, Tenant[]> = {};
  const tenantsByEmail: Record<string, Tenant[]> = {};
  const tenantsByPhone: Record<string, Tenant[]> = {};
  for (const t of tenants) {
    if (t.owner_id) {
      tenantsByOwnerId[t.owner_id] = tenantsByOwnerId[t.owner_id] || [];
      tenantsByOwnerId[t.owner_id].push(t);
    }
    if (t.email) {
      const em = t.email.toLowerCase();
      tenantsByEmail[em] = tenantsByEmail[em] || [];
      tenantsByEmail[em].push(t);
    }
    if (t.phone) {
      const digits = t.phone.replace(/\D/g, '').slice(-10);
      if (digits) {
        tenantsByPhone[digits] = tenantsByPhone[digits] || [];
        tenantsByPhone[digits].push(t);
      }
    }
  }

  const merchants = authUsers.map((u) => {
    const metaSub = readSubscriptionStatusFromAppMeta(u.app_metadata);
    const tblSub = subTableByUser[u.id];
    const subActive =
      metaSub.active ||
      Boolean(tblSub && tblSub.status === 'active' && new Date(tblSub.expires_at).getTime() > Date.now());
    const planId = metaSub.active ? metaSub.planId : (tblSub?.plan_id as any) || metaSub.planId;
    const planName =
      metaSub.active
        ? metaSub.planName
        : tblSub
        ? SUBSCRIPTION_PLANS[tblSub.plan_id as 'monthly' | 'yearly']?.name || tblSub.plan_id
        : metaSub.planName;
    const expiresAt = metaSub.active ? metaSub.expiresAt : tblSub?.expires_at || metaSub.expiresAt;
    const paymentId = metaSub.active ? metaSub.paymentId : tblSub?.razorpay_payment_id || metaSub.paymentId;
    const daysRemaining = subActive && expiresAt
      ? Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
      : 0;

    const owned = new Map<string, Tenant>();
    for (const t of tenantsByOwnerId[u.id] || []) owned.set(t.id, t);
    if (u.email) {
      for (const t of tenantsByEmail[u.email.toLowerCase()] || []) owned.set(t.id, t);
    }
    if (u.phone) {
      const digits = u.phone.replace(/\D/g, '').slice(-10);
      for (const t of tenantsByPhone[digits] || []) owned.set(t.id, t);
    }
    const ownedList = Array.from(owned.values());

    const amountInr =
      metaSub.active && typeof metaSub.amountInr === 'number'
        ? metaSub.amountInr
        : tblSub?.amount_paise
        ? Math.round(Number(tblSub.amount_paise) / 100)
        : planId
        ? dynamicPlans[planId as 'monthly' | 'yearly']?.priceInr ||
          SUBSCRIPTION_PLANS[planId as 'monthly' | 'yearly']?.priceInr ||
          0
        : 0;

    return {
      userId: u.id,
      email: u.email || null,
      phone: u.phone || null,
      createdAt: u.created_at || null,
      storesCount: ownedList.length,
      stores: ownedList.map((s) => ({ id: s.id, name: s.name, slug: s.slug })),
      subscription: {
        active: subActive,
        planId: planId || null,
        planName: planName || null,
        expiresAt: expiresAt || null,
        daysRemaining,
        paymentId: paymentId || null,
        amountInr,
      },
    };
  });

  const subByUserId = new Map(merchants.map((m) => [m.userId, m.subscription]));
  const paidPaymentByUserId = new Map<string, boolean>();
  for (const u of authUsers) {
    const usedMap = u.app_metadata?.snapshopp_used_payments;
    if (usedMap && typeof usedMap === 'object') {
      const hasRealRzp = Object.keys(usedMap).some(
        (id) => id.startsWith('pay_') && !id.startsWith('pay_demo_')
      );
      if (hasRealRzp) paidPaymentByUserId.set(u.id, true);
    }
  }
  const subByEmail = new Map(
    merchants.filter((m) => m.email).map((m) => [m.email!.toLowerCase(), m.subscription])
  );
  const subByPhone = new Map(
    merchants
      .filter((m) => m.phone)
      .map((m) => [m.phone!.replace(/\D/g, '').slice(-10), m.subscription])
  );

  const stores = tenants.map((t) => {
    const phoneKey = t.phone ? t.phone.replace(/\D/g, '').slice(-10) : '';
    const ownerSub =
      (t.owner_id ? subByUserId.get(t.owner_id) : undefined) ||
      (t.email ? subByEmail.get(t.email.toLowerCase()) : undefined) ||
      (phoneKey ? subByPhone.get(phoneKey) : undefined);

    return {
      id: t.id,
      name: t.name,
      slug: t.slug,
      category: t.category,
      city: t.city,
      address: t.address,
      phone: t.phone,
      email: t.email,
      ownerId: t.owner_id || null,
      coverUrl: t.cover_url || null,
      isLive: t.is_live,
      isPublished: t.is_published,
      approvalStatus: t.approval_status ?? (t.is_published ? 'approved' : 'pending'),
      createdAt: t.created_at,
      productsCount: prodCountByTenant[t.id] || 0,
      resourcesCount: resCountByTenant[t.id] || 0,
      ordersCount: ordersCountByTenant[t.id] || 0,
      paidOrdersCount: paidOrdersByTenant[t.id] || 0,
      gmvPaise: gmvByTenant[t.id] || 0,
      payoutProvider: formatPayoutLabel(payoutByTenant[t.id]),
      ownerSubscription: ownerSub || { active: false, planName: null, expiresAt: null, daysRemaining: 0 },
    };
  });

  const tenantMap = new Map(tenants.map((t) => [t.id, t]));
  const recentOrders = allOrders.slice(0, 40).map((o) => {
    const t = tenantMap.get(o.tenant_id);
    return {
      id: o.id,
      publicToken: o.public_token,
      storeName: t?.name || 'Store',
      storeSlug: t?.slug || '',
      customerName: o.customer_name,
      customerPhone: o.customer_phone,
      total: o.total,
      depositPaid: o.deposit_paid,
      status: o.status,
      paymentStatus: o.payment_status,
      createdAt: o.created_at,
    };
  });

  const activeSubs = merchants.filter((m) => m.subscription.active);
  const monthlySubscribers = activeSubs.filter((m) => m.subscription.planId === 'monthly').length;
  const yearlySubscribers = activeSubs.filter((m) => m.subscription.planId === 'yearly').length;
  const paidRazorpaySubsRevenueInr = merchants.reduce((sum, m) => {
    const payId = m.subscription.paymentId || '';
    const hasPaidRzpHistory = Boolean(paidPaymentByUserId.get(m.userId));
    if (payId.startsWith('admin_comp_')) {
      // Preserve real Razorpay subscription cash revenue even if an owner later extends with a gift
      if (hasPaidRzpHistory) return sum + SUBSCRIPTION_PLANS.monthly.priceInr;
      return sum;
    }
    if (m.subscription.active) {
      return sum + Number(m.subscription.amountInr || 0);
    }
    if (hasPaidRzpHistory) {
      return sum + SUBSCRIPTION_PLANS.monthly.priceInr;
    }
    return sum;
  }, 0);

  const summary = {
    totalStores: stores.length,
    liveStores: stores.filter((s) => s.isLive && s.isPublished).length,
    pausedStores: stores.filter((s) => !s.isLive).length,
    approvedStores: stores.filter((s) => s.approvalStatus === 'approved').length,
    pendingStores: stores.filter((s) => s.approvalStatus === 'pending').length,
    rejectedStores: stores.filter((s) => s.approvalStatus === 'rejected').length,
    totalProducts: allProducts.length,
    totalResources: allResources.length,
    totalOrders: allOrders.length,
    paidOrders: allOrders.filter((o) => o.payment_status === 'paid' || o.payment_status === 'partial').length,
    pendingOrders: allOrders.filter((o) => o.status === 'pending').length,
    totalOrderGmvPaise: Object.values(gmvByTenant).reduce((a, b) => a + b, 0),
    totalUsers: merchants.length,
    activeSubscriptions: activeSubs.length,
    monthlySubscribers,
    yearlySubscribers,
    subscriptionRevenueInr: paidRazorpaySubsRevenueInr,
  };

  const rzpSubCreds = getPlatformSubscriptionRazorpayCredentials();

  return NextResponse.json({
    source,
    adminEmail: auth.adminEmail,
    pricingConfig,
    summary,
    stores,
    merchants,
    recentOrders,
    system: {
      supabaseConnected: useSupabase,
      razorpaySubscriptionsLive: rzpSubCreds.configured && rzpSubCreds.keyId.startsWith('rzp_live_'),
      razorpaySubscriptionsConfigured: rzpSubCreds.configured,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      storageProvider:
        process.env.B2_KEY_ID && process.env.B2_APPLICATION_KEY
          ? 'Backblaze B2'
          : process.env.R2_ACCESS_KEY_ID
          ? 'Cloudflare R2'
          : 'Not Configured',
      googleOAuthConfigured: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    },
  });
}

export async function PATCH(req: NextRequest) {
  const auth = verifySuperAdminRequest(req);
  if (!auth.authorized) {
    return NextResponse.json({ error: 'Super Admin authentication required.' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid admin operation payload' }, { status: 400 });
    }

    const data = parsed.data;
    const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE !== 'false';
    const useSupabase = !isDemo && isSupabaseConfigured();
    const demoDb = getDemoDatabase();

    if (data.action === 'toggle_live') {
      if (useSupabase) {
        const client = getServiceRoleClient();
        const { error } = await client
          .from('tenants')
          .update({ is_live: data.isLive, updated_at: new Date().toISOString() })
          .eq('id', data.tenantId);
        if (error) throw error;
      }
      const idx = demoDb.tenants.findIndex((t) => t.id === data.tenantId);
      if (idx >= 0) demoDb.tenants[idx].is_live = data.isLive;
      return NextResponse.json({ success: true });
    }

    if (data.action === 'set_approval') {
      const result = await updateTenantApprovalInSource({
        id: data.tenantId,
        approvalStatus: data.approvalStatus,
        rejectionReason: data.rejectionReason,
      });
      if (!result.tenant) {
        return NextResponse.json({ error: result.error || 'Store not found' }, { status: 404 });
      }
      return NextResponse.json({ success: true });
    }

    if (data.action === 'grant_membership') {
      const sub = await grantManualMerchantSubscription({
        userId: data.userId,
        email: data.email || null,
        phone: data.phone || null,
        planId: data.planId,
        customDays: data.customDays,
      });
      return NextResponse.json({ success: true, subscription: sub });
    }

    if (data.action === 'grant_membership_by_target') {
      if (data.targetType === 'store') {
        if (!data.tenantId) {
          return NextResponse.json({ error: 'Please select a store.' }, { status: 400 });
        }
        const { tenants } = await listTenantsFromSource({ includeUnapproved: true });
        const target = tenants.find((t) => t.id === data.tenantId);
        if (!target) {
          return NextResponse.json({ error: 'Store not found.' }, { status: 404 });
        }

        const profile = await ensureSupabaseProfile({
          existingUserId: target.owner_id || undefined,
          email: target.email || undefined,
          phone: target.phone || undefined,
          displayName: target.name,
        });

        const sub = await grantManualMerchantSubscription({
          userId: profile.userId,
          email: target.email || null,
          phone: target.phone || null,
          planId: data.planId,
          customDays: data.customDays,
        });

        const shouldActivate = data.activateStore !== false;
        if (useSupabase) {
          const client = getServiceRoleClient();
          const updateFields: Record<string, any> = { updated_at: new Date().toISOString() };
          if (!target.owner_id) updateFields.owner_id = profile.userId;
          if (shouldActivate) {
            updateFields.is_live = true;
            updateFields.is_published = true;
            updateFields.approval_status = 'approved';
          }
          await client.from('tenants').update(updateFields).eq('id', target.id);
        }

        const idx = demoDb.tenants.findIndex((t) => t.id === target.id);
        if (idx >= 0) {
          if (!demoDb.tenants[idx].owner_id) demoDb.tenants[idx].owner_id = profile.userId;
          if (shouldActivate) {
            demoDb.tenants[idx].is_live = true;
            demoDb.tenants[idx].is_published = true;
            demoDb.tenants[idx].approval_status = 'approved';
          }
        }

        return NextResponse.json({
          success: true,
          grantedTo: target.email || target.phone || target.name,
          storeName: target.name,
          subscription: sub,
        });
      }

      // targetType === 'person'
      const rawContact = (data.contact || '').trim();
      if (!rawContact) {
        return NextResponse.json(
          { error: 'Please enter an email address or 10-digit phone number.' },
          { status: 400 }
        );
      }

      let emailToGrant: string | undefined;
      let phoneToGrant: string | undefined;
      if (rawContact.includes('@')) {
        const emailCheck = z.string().email().safeParse(rawContact.toLowerCase());
        if (!emailCheck.success) {
          return NextResponse.json({ error: 'Invalid email address.' }, { status: 400 });
        }
        emailToGrant = emailCheck.data;
      } else {
        const digits = rawContact.replace(/\D/g, '');
        if (digits.length < 10) {
          return NextResponse.json(
            { error: 'Please enter a valid 10-digit phone number or email address.' },
            { status: 400 }
          );
        }
        phoneToGrant = digits.length === 10 ? `+91${digits}` : normalizePhone(rawContact);
      }

      const profile = await ensureSupabaseProfile({
        email: emailToGrant,
        phone: phoneToGrant,
      });

      const sub = await grantManualMerchantSubscription({
        userId: profile.userId,
        email: emailToGrant || null,
        phone: phoneToGrant || null,
        planId: data.planId,
        customDays: data.customDays,
      });

      return NextResponse.json({
        success: true,
        grantedTo: emailToGrant || phoneToGrant,
        subscription: sub,
      });
    }

    if (data.action === 'revoke_membership') {
      await revokeMerchantSubscription(data.userId);
      return NextResponse.json({ success: true });
    }

    if (data.action === 'update_membership_pricing') {
      const updatedPricing = await updateMembershipPricingConfig({
        monthlyPriceInr: data.monthlyPriceInr,
        yearlyPriceInr: data.yearlyPriceInr,
        monthlyDurationDays: data.monthlyDurationDays,
        yearlyDurationDays: data.yearlyDurationDays,
        updatedBy: auth.adminEmail,
      });
      const updatedPlans = await getDynamicSubscriptionPlans(true);
      return NextResponse.json({
        success: true,
        pricingConfig: updatedPricing,
        plans: [updatedPlans.monthly, updatedPlans.yearly],
      });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Admin update failed' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = verifySuperAdminRequest(req);
  if (!auth.authorized) {
    return NextResponse.json({ error: 'Super Admin authentication required.' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const tenantId = searchParams.get('tenantId');
    if (!tenantId) {
      return NextResponse.json({ error: 'tenantId required' }, { status: 400 });
    }

    const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE !== 'false';
    const useSupabase = !isDemo && isSupabaseConfigured();
    const demoDb = getDemoDatabase();

    if (useSupabase) {
      const client = getServiceRoleClient();
      const { error } = await client.from('tenants').delete().eq('id', tenantId);
      if (error) throw error;
    }

    demoDb.tenants = demoDb.tenants.filter((t) => t.id !== tenantId);
    delete demoDb.tenantModules[tenantId];
    delete demoDb.resources[tenantId];
    delete demoDb.products[tenantId];
    delete demoDb.addons[tenantId];
    delete demoDb.orders[tenantId];
    delete demoDb.reviews[tenantId];
    delete demoDb.collections[tenantId];
    delete demoDb.loyaltyPrograms[tenantId];
    delete demoDb.queueTokens[tenantId];

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to delete store' }, { status: 500 });
  }
}
