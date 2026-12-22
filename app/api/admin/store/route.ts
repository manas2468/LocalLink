// ============================================================
// LocalLink — API: Merchant Admin Live Store Management (Protected)
// Requires authenticated merchant session cookie.
// Only returns and modifies stores owned by the logged-in phone or email.
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { getServiceRoleClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { getDemoDatabase } from '@/lib/services/demo';
import { listTenantsFromSource, supabaseTenantService } from '@/lib/services/supabase';
import {
  getSessionFromRequest,
  isTenantOwnedBySession,
  SessionPayload,
} from '@/lib/services/auth-server';
import { isSuperAdminEmail, verifySuperAdminRequest } from '@/lib/services/admin-auth';
import { MODULE_REGISTRY } from '@/lib/modules/registry';
import {
  getMerchantPaymentCredentials,
  sanitizePublicModuleConfig,
  saveMerchantPaymentCredentials,
  validateMerchantRazorpayKeys,
} from '@/lib/engines/merchant-payments';
import { getMerchantSubscriptionStatus } from '@/lib/engines/subscriptions';
import { Tenant } from '@/types';

export const dynamic = 'force-dynamic';

async function findOwnedTenant(
  tenantId: string,
  session: SessionPayload | null,
  isPlatformOwner = false
): Promise<Tenant | null> {
  const { tenants } = await listTenantsFromSource({ includeUnapproved: true });
  const target = tenants.find((t) => t.id === tenantId);
  if (!target) return null;
  if (isPlatformOwner) return target;
  if (!session || !isTenantOwnedBySession(target, session)) return null;
  return target;
}

async function verifyTenantOwnership(
  tenantId: string,
  session: SessionPayload | null,
  isPlatformOwner = false
): Promise<boolean> {
  return Boolean(await findOwnedTenant(tenantId, session, isPlatformOwner));
}

export async function GET(req: NextRequest) {
  try {
    const superAuth = verifySuperAdminRequest(req);
    const session = getSessionFromRequest(req);
    if (!session && !superAuth.authorized) {
      return NextResponse.json(
        { error: 'Authentication required. Please sign in with Phone or Google.' },
        { status: 401 }
      );
    }

    const isPlatformOwner = Boolean(
      (session?.email && isSuperAdminEmail(session.email)) || superAuth.authorized
    );
    const { searchParams } = new URL(req.url);
    const requestedSlug = searchParams.get('slug');

    const { tenants, source } = await listTenantsFromSource({ includeUnapproved: true });
    const ownedTenants = isPlatformOwner
      ? tenants
      : tenants.filter((t) => (session ? isTenantOwnedBySession(t, session) : false));

    const effectiveSession: SessionPayload = session || {
      userId: 'platform-owner',
      email: superAuth.adminEmail || 'manaskhadke04@gmail.com',
      role: 'merchant',
      iat: Date.now(),
    };

    if (ownedTenants.length === 0) {
      const subscription = await getMerchantSubscriptionStatus(effectiveSession);
      return NextResponse.json({
        authenticated: true,
        isPlatformOwner,
        user: {
          userId: effectiveSession.userId,
          email: effectiveSession.email || null,
          phone: effectiveSession.phone || null,
        },
        subscription,
        source,
        tenants: [],
        tenant: null,
        modules: [],
        resources: [],
        products: [],
        orders: [],
        announcement: '',
      });
    }

    const activeTenant =
      (requestedSlug &&
        ownedTenants.find((t) => t.slug.toLowerCase() === requestedSlug.toLowerCase())) ||
      ownedTenants[0];

    const demoDb = getDemoDatabase();
    const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE !== 'false';
    const useLiveDb = !isDemo && isSupabaseConfigured();
    const modules = await supabaseTenantService.getTenantModules(activeTenant.id);
    let resources = useLiveDb ? [] : demoDb.resources[activeTenant.id] || [];
    let products = useLiveDb ? [] : demoDb.products[activeTenant.id] || [];
    let addons = useLiveDb ? [] : demoDb.addons[activeTenant.id] || [];
    let reviews = useLiveDb ? [] : demoDb.reviews[activeTenant.id] || [];
    let loyaltyProgram = useLiveDb ? null : demoDb.loyaltyPrograms[activeTenant.id] || null;
    let orders = useLiveDb ? [] : demoDb.orders[activeTenant.id] || [];
    let announcement = '';

    if (useLiveDb) {
      try {
        const client = getServiceRoleClient();
        const [resQ, prodQ, addonQ, revQ, loyQ, ordQ, annQ] = await Promise.all([
          client.from('resources').select('*').eq('tenant_id', activeTenant.id).order('sort_order'),
          client.from('products').select('*').eq('tenant_id', activeTenant.id).order('sort_order'),
          client.from('addons').select('*').eq('tenant_id', activeTenant.id),
          client.from('reviews').select('*').eq('tenant_id', activeTenant.id).order('created_at', { ascending: false }),
          client.from('loyalty_programs').select('*').eq('tenant_id', activeTenant.id).maybeSingle(),
          client.from('orders').select('*').eq('tenant_id', activeTenant.id).order('created_at', { ascending: false }),
          client
            .from('announcements')
            .select('id,title')
            .eq('tenant_id', activeTenant.id)
            .order('created_at', { ascending: false })
            .limit(1),
        ]);
        if (resQ.data) resources = resQ.data as any;
        if (prodQ.data) products = prodQ.data as any;
        if (addonQ.data) addons = addonQ.data as any;
        if (revQ.data) reviews = revQ.data as any;
        if (loyQ.data) loyaltyProgram = loyQ.data as any;
        if (ordQ.data) orders = ordQ.data as any;
        if (annQ.data && annQ.data[0]?.title) announcement = annQ.data[0].title;
      } catch {
        // Keep demo fallback
      }
    }

    const payCreds = await getMerchantPaymentCredentials(activeTenant.id);
    const safeModules = modules.map((m) =>
      m.module_id === 'payments'
        ? {
            ...m,
            config: {
              ...sanitizePublicModuleConfig(m.module_id, m.config),
              has_razorpay_secret: payCreds.hasRazorpaySecret,
              secret_preview: payCreds.secretPreview,
              payout_provider: payCreds.payoutProvider,
              razorpay_key_id: payCreds.razorpayKeyId,
              razorpay_account_id: payCreds.razorpayAccountId,
              upi_id: payCreds.upiId,
              upi_payee_name: payCreds.upiPayeeName,
            },
          }
        : m
    );

    const catalogMod = safeModules.find((m) => m.module_id === 'catalog');
    const configuredCats = Array.isArray(catalogMod?.config?.categories)
      ? (catalogMod.config.categories as string[])
      : [];
    const productCats = products.map((p) => p.category).filter(Boolean);
    const categories = Array.from(new Set([...configuredCats, ...productCats]));

    const subscription = await getMerchantSubscriptionStatus(effectiveSession);

    return NextResponse.json({
      authenticated: true,
      isPlatformOwner,
      user: {
        userId: effectiveSession.userId,
        email: effectiveSession.email || null,
        phone: effectiveSession.phone || null,
      },
      subscription,
      source,
      tenants: ownedTenants.map((t) => ({ id: t.id, name: t.name, slug: t.slug, is_live: t.is_live })),
      tenant: activeTenant,
      modules: safeModules,
      paymentAccount: {
        payoutProvider: payCreds.payoutProvider,
        razorpayKeyId: payCreds.razorpayKeyId,
        hasRazorpaySecret: payCreds.hasRazorpaySecret,
        secretPreview: payCreds.secretPreview,
        razorpayAccountId: payCreds.razorpayAccountId,
        upiId: payCreds.upiId,
        upiPayeeName: payCreds.upiPayeeName,
      },
      categories,
      resources,
      products,
      addons,
      reviews,
      loyaltyProgram,
      orders,
      announcement,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to load admin store' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const superAuth = verifySuperAdminRequest(req);
    const session = getSessionFromRequest(req);
    if (!session && !superAuth.authorized) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const isPlatformOwner = Boolean(
      (session?.email && isSuperAdminEmail(session.email)) || superAuth.authorized
    );
    const body = await req.json();
    const { action, tenantId } = body;
    if (!action || !tenantId) {
      return NextResponse.json({ error: 'action and tenantId are required' }, { status: 400 });
    }

    const ownedTenant = await findOwnedTenant(tenantId, session, isPlatformOwner);
    if (!ownedTenant) {
      return NextResponse.json(
        { error: 'Forbidden: you do not own this business' },
        { status: 403 }
      );
    }

    const effectiveSession: SessionPayload = session || {
      userId: 'platform-owner',
      email: superAuth.adminEmail || 'manaskhadke04@gmail.com',
      role: 'merchant',
      iat: Date.now(),
    };

    const demoDb = getDemoDatabase();
    const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE !== 'false';
    const useSupabase = !isDemo && isSupabaseConfigured();
    const client = useSupabase ? getServiceRoleClient() : null;

    if (action === 'update_tenant') {
      const patch: Record<string, any> = {};
      if (typeof body.name === 'string') patch.name = body.name.trim();
      if (typeof body.category === 'string') patch.category = body.category.trim();
      if (typeof body.address === 'string') patch.address = body.address.trim();
      if (typeof body.city === 'string') patch.city = body.city.trim();
      if (typeof body.lat === 'number' && Number.isFinite(body.lat)) patch.lat = body.lat;
      if (typeof body.lng === 'number' && Number.isFinite(body.lng)) patch.lng = body.lng;
      if (typeof body.phone === 'string') patch.phone = body.phone.trim();
      if (typeof body.brand_color === 'string') patch.brand_color = body.brand_color.trim();
      if (typeof body.cover_url === 'string') patch.cover_url = body.cover_url.trim() || null;
      if (typeof body.logo_url === 'string') patch.logo_url = body.logo_url.trim() || null;
      if (typeof body.is_live === 'boolean') {
        if (body.is_live === true && !ownedTenant.is_live && !isPlatformOwner) {
          const sub = await getMerchantSubscriptionStatus(effectiveSession);
          if (!sub.active) {
            return NextResponse.json(
              {
                error: 'An active Snap Shopp Monthly or Yearly membership is required to make your store live.',
                code: 'SUBSCRIPTION_REQUIRED',
              },
              { status: 402 }
            );
          }
        }
        patch.is_live = body.is_live;
      }
      patch.updated_at = new Date().toISOString();

      if (client) {
        const { error } = await client.from('tenants').update(patch).eq('id', tenantId);
        if (error) throw error;

        if (typeof body.announcement === 'string' && body.announcement.trim()) {
          const text = body.announcement.trim();
          await client.from('announcements').delete().eq('tenant_id', tenantId);
          await client.from('announcements').insert({
            tenant_id: tenantId,
            title: text,
            body: text,
            type: 'offer',
            is_pinned: true,
          });
        }
      }

      const idx = demoDb.tenants.findIndex((t) => t.id === tenantId);
      if (idx >= 0) {
        demoDb.tenants[idx] = { ...demoDb.tenants[idx], ...patch };
      }

      return NextResponse.json({ success: true });
    }

    if (action === 'toggle_module') {
      const { moduleId, enabled } = body;
      if (!moduleId) return NextResponse.json({ error: 'moduleId required' }, { status: 400 });

      if (client) {
        const { data: existingRow } = await client
          .from('tenant_modules')
          .select('id, config')
          .eq('tenant_id', tenantId)
          .eq('module_id', moduleId)
          .maybeSingle();

        if (existingRow) {
          const { error: updErr } = await client
            .from('tenant_modules')
            .update({ enabled: Boolean(enabled), updated_at: new Date().toISOString() })
            .eq('id', existingRow.id);
          if (updErr) throw updErr;
        } else {
          const { error: insErr } = await client
            .from('tenant_modules')
            .insert({
              tenant_id: tenantId,
              module_id: moduleId,
              enabled: Boolean(enabled),
              config: MODULE_REGISTRY[moduleId]?.defaultConfig || {},
            });
          if (insErr) throw insErr;
        }
      }

      const list = demoDb.tenantModules[tenantId] || [];
      const existing = list.find((m) => m.module_id === moduleId);
      if (existing) {
        existing.enabled = Boolean(enabled);
      } else {
        list.push({
          id: `tm-${tenantId}-${moduleId}`,
          tenant_id: tenantId,
          module_id: moduleId,
          enabled: Boolean(enabled),
          config: MODULE_REGISTRY[moduleId]?.defaultConfig || {},
          sort_order: list.length + 1,
        });
        demoDb.tenantModules[tenantId] = list;
      }

      return NextResponse.json({ success: true });
    }

    if (action === 'toggle_resource_status') {
      const { resourceId, status } = body;
      if (client) {
        await client.from('resources').update({ status }).eq('id', resourceId).eq('tenant_id', tenantId);
      }
      const list = demoDb.resources[tenantId] || [];
      const item = list.find((r) => r.id === resourceId);
      if (item) item.status = status;
      return NextResponse.json({ success: true });
    }

    if (action === 'save_categories') {
      const nextCategories: string[] = Array.isArray(body.categories)
        ? Array.from(new Set(body.categories.map((c: unknown) => String(c).trim()).filter(Boolean)))
        : [];
      const fallbackCat = nextCategories[0] || 'General';

      if (client) {
        const { data: existingCatMod } = await client
          .from('tenant_modules')
          .select('config')
          .eq('tenant_id', tenantId)
          .eq('module_id', 'catalog')
          .maybeSingle();

        const nextConfig = {
          ...(existingCatMod?.config || MODULE_REGISTRY.catalog?.defaultConfig || {}),
          categories: nextCategories,
        };
        await client.from('tenant_modules').upsert(
          {
            tenant_id: tenantId,
            module_id: 'catalog',
            enabled: true,
            config: nextConfig,
          },
          { onConflict: 'tenant_id,module_id' }
        );

        // Reassign orphaned product categories if removed
        if (typeof body.removedCategory === 'string' && body.removedCategory.trim()) {
          await client
            .from('products')
            .update({ category: fallbackCat })
            .eq('tenant_id', tenantId)
            .eq('category', body.removedCategory.trim());
        }
      }

      const modList = demoDb.tenantModules[tenantId] || [];
      const catMod = modList.find((m) => m.module_id === 'catalog');
      if (catMod) {
        catMod.config = { ...catMod.config, categories: nextCategories };
      } else {
        modList.push({
          id: `tm-${tenantId}-catalog`,
          tenant_id: tenantId,
          module_id: 'catalog',
          enabled: true,
          config: { show_prices: true, categories: nextCategories },
          sort_order: modList.length + 1,
        });
        demoDb.tenantModules[tenantId] = modList;
      }

      if (typeof body.removedCategory === 'string' && body.removedCategory.trim()) {
        demoDb.products[tenantId] = (demoDb.products[tenantId] || []).map((p) =>
          p.category === body.removedCategory.trim() ? { ...p, category: fallbackCat } : p
        );
      }

      return NextResponse.json({ success: true, categories: nextCategories });
    }

    if (action === 'update_product') {
      const { productId, name, priceInr, category, description, image_url } = body;
      if (!productId) return NextResponse.json({ error: 'productId required' }, { status: 400 });
      const minorPrice = Math.max(0, Math.round(Number(priceInr || 0) * 100));
      const cleanCat = String(category || 'General').trim() || 'General';
      const patch: Record<string, any> = {
        name: String(name || '').trim(),
        price: minorPrice,
        category: cleanCat,
        description: String(description || '').trim(),
      };
      if (typeof image_url === 'string') {
        patch.image_url = image_url.trim() || null;
      }

      if (client) {
        const { error } = await client
          .from('products')
          .update(patch)
          .eq('id', productId)
          .eq('tenant_id', tenantId);
        if (error) throw error;
      }

      const list = demoDb.products[tenantId] || [];
      const item = list.find((p) => p.id === productId);
      if (item) Object.assign(item, patch);

      return NextResponse.json({ success: true });
    }

    if (action === 'toggle_product_stock') {
      const { productId, stock_status } = body;
      if (client) {
        await client.from('products').update({ stock_status }).eq('id', productId).eq('tenant_id', tenantId);
      }
      const list = demoDb.products[tenantId] || [];
      const item = list.find((p) => p.id === productId);
      if (item) item.stock_status = stock_status;
      return NextResponse.json({ success: true });
    }

    if (action === 'update_order_status') {
      const { orderId, status } = body;
      const ALLOWED_STATUSES = new Set([
        'pending',
        'accepted',
        'preparing',
        'ready',
        'completed',
        'declined',
        'cancelled',
      ]);
      if (!orderId || !ALLOWED_STATUSES.has(status)) {
        return NextResponse.json({ error: 'Valid orderId and status are required' }, { status: 400 });
      }

      let updatedOrder: any = null;
      if (client) {
        const { data: ordRow, error: ordErr } = await client
          .from('orders')
          .update({ status, updated_at: new Date().toISOString() })
          .eq('id', orderId)
          .eq('tenant_id', tenantId)
          .select('*')
          .maybeSingle();
        if (ordErr) throw ordErr;
        if (!ordRow) {
          return NextResponse.json({ error: 'Order not found for this business' }, { status: 404 });
        }
        updatedOrder = ordRow;
      }

      const list = demoDb.orders[tenantId] || [];
      const memOrder = list.find((o) => o.id === orderId);
      if (memOrder) {
        memOrder.status = status;
        memOrder.updated_at = new Date().toISOString();
        if (!updatedOrder) updatedOrder = memOrder;
      }

      if (!updatedOrder) {
        return NextResponse.json({ error: 'Order not found' }, { status: 404 });
      }

      const { tenants } = await listTenantsFromSource({ includeUnapproved: true });
      const targetTenant = tenants.find((t) => t.id === tenantId);
      const storeName = targetTenant?.name || 'Snap Shopp Store';
      const storeSlug = targetTenant?.slug || '';

      const statusMessages: Record<string, string> = {
        accepted: `has been ACCEPTED by ${storeName}!`,
        preparing: `is being prepared by ${storeName}.`,
        ready: `is READY for pickup / check-in at ${storeName}!`,
        completed: `has been marked COMPLETED by ${storeName}. Thank you!`,
        declined: `was declined by ${storeName}. Please contact the store for details.`,
        cancelled: `was cancelled by ${storeName}.`,
        pending: `is back in pending review at ${storeName}.`,
      };
      const alertText = `Hi ${updatedOrder.customer_name || 'Customer'}, your order (${updatedOrder.public_token}) ${statusMessages[status] || `is now ${status}`}`;

      // Optional SMS notification when Twilio credentials are configured
      let smsSent = false;
      const twilioSid = process.env.TWILIO_ACCOUNT_SID?.trim();
      const twilioToken = process.env.TWILIO_AUTH_TOKEN?.trim();
      const twilioFrom = process.env.TWILIO_PHONE_NUMBER?.trim();
      const rawPhone = String(updatedOrder.customer_phone || '').replace(/[^\d+]/g, '');
      const e164Phone = rawPhone.startsWith('+')
        ? rawPhone
        : rawPhone.length === 10
        ? `+91${rawPhone}`
        : rawPhone
        ? `+${rawPhone}`
        : '';

      if (twilioSid && twilioToken && twilioFrom && e164Phone.length >= 10) {
        try {
          const form = new URLSearchParams({
            To: e164Phone,
            From: twilioFrom,
            Body: alertText,
          });
          const smsRes = await fetch(
            `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`,
            {
              method: 'POST',
              headers: {
                Authorization: `Basic ${Buffer.from(`${twilioSid}:${twilioToken}`).toString('base64')}`,
                'Content-Type': 'application/x-www-form-urlencoded',
              },
              body: form.toString(),
            }
          );
          smsSent = smsRes.ok;
        } catch {
          smsSent = false;
        }
      }

      if (client) {
        try {
          await client.from('audit_log').insert({
            tenant_id: tenantId,
            actor_id: effectiveSession.userId,
            action: `order_${status}`,
            entity: 'order',
            entity_id: String(orderId),
            meta: {
              public_token: updatedOrder.public_token,
              customer_name: updatedOrder.customer_name,
              customer_phone: updatedOrder.customer_phone,
              sms_sent: smsSent,
            },
          });
        } catch {
          // Non-critical audit logging
        }
      }

      const waDigits = e164Phone.replace(/\D/g, '');
      const whatsappUrl =
        waDigits.length >= 10
          ? `https://wa.me/${waDigits}?text=${encodeURIComponent(alertText)}`
          : null;

      return NextResponse.json({
        success: true,
        order: updatedOrder,
        notification: {
          title: `${storeName}: Order ${status}`,
          message: alertText,
          smsSent,
          whatsappUrl,
          trackerPath: storeSlug ? `/store/${storeSlug}/order-status/${updatedOrder.public_token}` : null,
        },
      });
    }

    if (action === 'delete_custom_module') {
      const { moduleId } = body;
      if (!moduleId || typeof moduleId !== 'string' || !moduleId.startsWith('custom_')) {
        return NextResponse.json({ error: 'Only custom_* modules can be deleted' }, { status: 400 });
      }
      if (client) {
        const { error: delErr } = await client
          .from('tenant_modules')
          .delete()
          .eq('tenant_id', tenantId)
          .eq('module_id', moduleId);
        if (delErr) throw delErr;
      }
      const list = demoDb.tenantModules[tenantId] || [];
      demoDb.tenantModules[tenantId] = list.filter((m) => m.module_id !== moduleId);
      return NextResponse.json({ success: true });
    }

    if (action === 'save_module_config') {
      const { moduleId, config } = body;
      if (!moduleId || !config || typeof config !== 'object') {
        return NextResponse.json({ error: 'moduleId and config object required' }, { status: 400 });
      }

      let configToStore = sanitizePublicModuleConfig(moduleId, config);
      let paymentMeta: Record<string, any> | undefined;

      if (moduleId === 'payments') {
        try {
          const savedPay = await saveMerchantPaymentCredentials(tenantId, {
            payoutProvider: config.payout_provider,
            mode: config.mode,
            depositRequired: config.deposit_required,
            depositPercent:
              config.deposit_percent !== undefined ? Number(config.deposit_percent) : undefined,
            razorpayKeyId: config.razorpay_key_id,
            razorpayKeySecret: config.razorpay_key_secret,
            clearRazorpaySecret: Boolean(config.clear_razorpay_secret),
            razorpayAccountId: config.razorpay_account_id,
            upiId: config.upi_id,
            upiPayeeName: config.upi_payee_name,
          });
          configToStore = savedPay.publicConfig;
          paymentMeta = {
            has_razorpay_secret: savedPay.hasRazorpaySecret,
            secret_preview: savedPay.secretPreview,
          };
        } catch (payErr: any) {
          return NextResponse.json(
            { error: payErr?.message || 'Invalid Razorpay or payment configuration' },
            { status: 400 }
          );
        }
      }

      if (client) {
        const { data: existingMod } = await client
          .from('tenant_modules')
          .select('id, enabled, config')
          .eq('tenant_id', tenantId)
          .eq('module_id', moduleId)
          .maybeSingle();

        const mergedConfig = sanitizePublicModuleConfig(moduleId, {
          ...(existingMod?.config || MODULE_REGISTRY[moduleId]?.defaultConfig || {}),
          ...configToStore,
        });

        const { error: modUpsertErr } = await client.from('tenant_modules').upsert(
          {
            tenant_id: tenantId,
            module_id: moduleId,
            enabled: existingMod ? existingMod.enabled : true,
            config: mergedConfig,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'tenant_id,module_id' }
        );
        if (modUpsertErr) throw modUpsertErr;

        // Side-sync dedicated database tables for modules backed by top-level tables
        if (moduleId === 'invoicing_tax') {
          const nextTax = {
            tax_id: typeof mergedConfig.tax_id === 'string' ? mergedConfig.tax_id.trim() || null : null,
            tax_name: String(mergedConfig.tax_name || 'GST').trim(),
            rate_percent: Math.max(0, Number(mergedConfig.rate_percent ?? 5)),
            inclusive: Boolean(mergedConfig.inclusive ?? true),
          };
          await client.from('tenants').update({ tax_settings: nextTax }).eq('id', tenantId);
        }

        if (moduleId === 'contact_chat' && typeof mergedConfig.whatsapp_number === 'string') {
          await client
            .from('tenants')
            .update({ whatsapp_number: mergedConfig.whatsapp_number.trim() })
            .eq('id', tenantId);
        }

        if (moduleId === 'loyalty') {
          const reqCount = Math.max(1, Number(mergedConfig.required_count ?? 5));
          const ruleText = String(mergedConfig.rule_text || 'Complete 5 Visits & Unlock 1 Free Reward').trim();
          const rewardText = String(mergedConfig.reward_text || '1 Free Reward').trim();
          const { data: existingLoy } = await client
            .from('loyalty_programs')
            .select('id')
            .eq('tenant_id', tenantId)
            .maybeSingle();
          if (existingLoy?.id) {
            await client
              .from('loyalty_programs')
              .update({ required_count: reqCount, rule_text: ruleText, reward_text: rewardText })
              .eq('id', existingLoy.id);
          } else {
            await client.from('loyalty_programs').insert({
              tenant_id: tenantId,
              required_count: reqCount,
              rule_text: ruleText,
              reward_text: rewardText,
            });
          }
        }

        if (moduleId === 'announcements' && typeof mergedConfig.banner_text === 'string') {
          const banner = mergedConfig.banner_text.trim();
          await client.from('announcements').delete().eq('tenant_id', tenantId);
          if (banner) {
            await client.from('announcements').insert({
              tenant_id: tenantId,
              title: banner,
              body: banner,
              type: 'offer',
              is_pinned: true,
            });
          }
        }
      }

      const list = demoDb.tenantModules[tenantId] || [];
      const existing = list.find((m) => m.module_id === moduleId);
      const nextMerged = sanitizePublicModuleConfig(moduleId, {
        ...(existing?.config || MODULE_REGISTRY[moduleId]?.defaultConfig || {}),
        ...configToStore,
      });
      if (existing) {
        existing.config = nextMerged;
      } else {
        list.push({
          id: `tm-${tenantId}-${moduleId}`,
          tenant_id: tenantId,
          module_id: moduleId,
          enabled: true,
          config: nextMerged,
          sort_order: list.length + 1,
        });
        demoDb.tenantModules[tenantId] = list;
      }

      if (moduleId === 'loyalty') {
        demoDb.loyaltyPrograms[tenantId] = {
          id: demoDb.loyaltyPrograms[tenantId]?.id || `loy-${tenantId}`,
          tenant_id: tenantId,
          required_count: Math.max(1, Number(nextMerged.required_count ?? 5)),
          rule_text: String(nextMerged.rule_text || 'Complete 5 Visits & Unlock 1 Free Reward'),
          reward_text: String(nextMerged.reward_text || '1 Free Reward'),
        };
      }

      return NextResponse.json({
        success: true,
        config: paymentMeta ? { ...nextMerged, ...paymentMeta } : nextMerged,
      });
    }

    if (action === 'update_resource') {
      const { resourceId, name, priceInr, rate_unit, description, capacity } = body;
      if (!resourceId) return NextResponse.json({ error: 'resourceId required' }, { status: 400 });
      const minorRate = Math.max(0, Math.round(Number(priceInr || 0) * 100));
      const allowedUnits = ['hour', 'day', 'week', 'session', 'fixed'];
      const cleanUnit = allowedUnits.includes(rate_unit) ? rate_unit : 'hour';
      const patch = {
        name: String(name || '').trim(),
        rate: minorRate,
        rate_unit: cleanUnit as any,
        description: String(description || '').trim(),
        capacity: Math.max(1, Number(capacity || 1)),
      };
      if (client) {
        const { error } = await client
          .from('resources')
          .update(patch)
          .eq('id', resourceId)
          .eq('tenant_id', tenantId);
        if (error) throw error;
      }
      const list = demoDb.resources[tenantId] || [];
      const item = list.find((r) => r.id === resourceId);
      if (item) Object.assign(item, patch);
      return NextResponse.json({ success: true });
    }

    if (action === 'update_addon') {
      const { addonId, name, priceInr, applies_to, description } = body;
      if (!addonId) return NextResponse.json({ error: 'addonId required' }, { status: 400 });
      const minorPrice = Math.max(0, Math.round(Number(priceInr || 0) * 100));
      const cleanApplies = ['space', 'product', 'all'].includes(applies_to) ? applies_to : 'all';
      const patch = {
        name: String(name || '').trim(),
        price: minorPrice,
        applies_to: cleanApplies as any,
        description: String(description || '').trim(),
      };
      if (client) {
        const { error } = await client
          .from('addons')
          .update(patch)
          .eq('id', addonId)
          .eq('tenant_id', tenantId);
        if (error) throw error;
      }
      const list = demoDb.addons[tenantId] || [];
      const item = list.find((a) => a.id === addonId);
      if (item) Object.assign(item, patch);
      return NextResponse.json({ success: true });
    }

    if (action === 'update_product_stock') {
      const { productId, stock_count, stock_status } = body;
      if (!productId) return NextResponse.json({ error: 'productId required' }, { status: 400 });
      const patch: Record<string, any> = {
        track_inventory: true,
      };
      if (typeof stock_count === 'number') patch.stock_count = Math.max(0, Math.round(stock_count));
      if (stock_status === 'in_stock' || stock_status === 'out_of_stock') patch.stock_status = stock_status;
      if (client) {
        await client.from('products').update(patch).eq('id', productId).eq('tenant_id', tenantId);
      }
      const list = demoDb.products[tenantId] || [];
      const item = list.find((p) => p.id === productId);
      if (item) Object.assign(item, patch);
      return NextResponse.json({ success: true });
    }

    if (action === 'test_razorpay_keys') {
      const creds = await getMerchantPaymentCredentials(tenantId);
      const keyId = String(body.razorpayKeyId || creds.razorpayKeyId || '').trim();
      const incomingSecret = String(body.razorpayKeySecret || '').trim();
      const secretToTest = incomingSecret || creds.razorpayKeySecret;
      const result = await validateMerchantRazorpayKeys(keyId, secretToTest);
      return NextResponse.json(result, { status: result.valid ? 200 : 400 });
    }

    if (action === 'mark_order_paid') {
      const { orderId } = body;
      if (!orderId) return NextResponse.json({ error: 'orderId required' }, { status: 400 });

      let updatedOrder: any = null;
      if (client) {
        const { data: ordRow, error: fetchErr } = await client
          .from('orders')
          .select('*')
          .eq('id', orderId)
          .eq('tenant_id', tenantId)
          .maybeSingle();
        if (fetchErr) throw fetchErr;
        if (!ordRow) return NextResponse.json({ error: 'Order not found' }, { status: 404 });

        const paidTotal = Math.max(0, Number(ordRow.total || 0));
        const { data: upd, error: updErr } = await client
          .from('orders')
          .update({
            payment_status: 'paid',
            deposit_paid: paidTotal,
            updated_at: new Date().toISOString(),
          })
          .eq('id', orderId)
          .eq('tenant_id', tenantId)
          .select('*')
          .single();
        if (updErr) throw updErr;
        updatedOrder = upd;

        await client
          .from('payments')
          .insert({
            order_id: orderId,
            razorpay_order_id: `manual_${orderId}`,
            razorpay_payment_id: `paid_${Date.now()}`,
            amount: paidTotal,
            currency: 'INR',
            status: 'captured',
            raw_event: { provider: 'merchant_confirmed', method: 'counter', verified: true },
          })
          .then(() => null, () => null);
      } else {
        const memOrder = (demoDb.orders[tenantId] || []).find((o) => o.id === orderId);
        if (!memOrder) return NextResponse.json({ error: 'Order not found' }, { status: 404 });
        memOrder.payment_status = 'paid';
        memOrder.deposit_paid = memOrder.total;
        memOrder.updated_at = new Date().toISOString();
        updatedOrder = memOrder;
      }

      return NextResponse.json({ success: true, order: updatedOrder });
    }

    if (action === 'reply_review') {
      const { reviewId, merchant_reply } = body;
      if (!reviewId) return NextResponse.json({ error: 'reviewId required' }, { status: 400 });
      const replyText = String(merchant_reply || '').trim();
      if (client) {
        await client
          .from('reviews')
          .update({ merchant_reply: replyText })
          .eq('id', reviewId)
          .eq('tenant_id', tenantId);
      }
      const list = demoDb.reviews[tenantId] || [];
      const rev = list.find((r) => r.id === reviewId);
      if (rev) rev.merchant_reply = replyText;
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Update failed' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const superAuth = verifySuperAdminRequest(req);
    const session = getSessionFromRequest(req);
    if (!session && !superAuth.authorized) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const isPlatformOwner = Boolean(
      (session?.email && isSuperAdminEmail(session.email)) || superAuth.authorized
    );
    const body = await req.json();
    const { kind, tenantId, name, priceInr, description, category } = body;
    if (!tenantId || (kind !== 'batch_catalog' && !name)) {
      return NextResponse.json({ error: 'tenantId and item details are required' }, { status: 400 });
    }

    const owns = await verifyTenantOwnership(tenantId, session, isPlatformOwner);
    if (!owns) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const minorPrice = Math.max(0, Math.round(Number(priceInr || 0) * 100));
    const demoDb = getDemoDatabase();
    const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE !== 'false';
    const useSupabase = !isDemo && isSupabaseConfigured();
    const client = useSupabase ? getServiceRoleClient() : null;

    if (kind === 'resource') {
      let created: any = null;
      if (client) {
        const { data, error } = await client
          .from('resources')
          .insert({
            tenant_id: tenantId,
            type: 'space',
            name: name.trim(),
            description: description?.trim() || 'Bookable service or space',
            rate: minorPrice,
            rate_unit: 'hour',
            buffer_minutes: 15,
            capacity: 1,
            status: 'active',
          })
          .select('*')
          .single();
        if (error) throw error;
        created = data;
      } else {
        created = {
          id: `res-${Date.now()}`,
          tenant_id: tenantId,
          type: 'space',
          name: name.trim(),
          description: description?.trim() || 'Bookable service or space',
          rate: minorPrice,
          rate_unit: 'hour',
          buffer_minutes: 15,
          capacity: 1,
          status: 'active',
          attributes: {},
          sort_order: 99,
        };
      }
      if (!demoDb.resources[tenantId]) demoDb.resources[tenantId] = [];
      demoDb.resources[tenantId].push(created);
      return NextResponse.json({ success: true, item: created });
    }

    if (kind === 'product') {
      const cleanCategory = category?.trim() || 'General';
      const cleanImageUrl = typeof body.image_url === 'string' && body.image_url.trim() ? body.image_url.trim() : null;
      let created: any = null;
      if (client) {
        const { data, error } = await client
          .from('products')
          .insert({
            tenant_id: tenantId,
            name: name.trim(),
            description: description?.trim() || 'Available directly on storefront',
            price: minorPrice,
            image_url: cleanImageUrl,
            category: cleanCategory,
            stock_status: 'in_stock',
            track_inventory: false,
            stock_count: 50,
          })
          .select('*')
          .single();
        if (error) throw error;
        created = data;

        const { data: existingCatMod } = await client
          .from('tenant_modules')
          .select('config')
          .eq('tenant_id', tenantId)
          .eq('module_id', 'catalog')
          .maybeSingle();
        const prevCats: string[] = Array.isArray(existingCatMod?.config?.categories)
          ? existingCatMod.config.categories
          : [];
        if (!prevCats.includes(cleanCategory)) {
          await client.from('tenant_modules').upsert(
            {
              tenant_id: tenantId,
              module_id: 'catalog',
              enabled: true,
              config: { ...(existingCatMod?.config || {}), categories: [...prevCats, cleanCategory] },
            },
            { onConflict: 'tenant_id,module_id' }
          );
        }
      } else {
        created = {
          id: `prod-${Date.now()}`,
          tenant_id: tenantId,
          name: name.trim(),
          description: description?.trim() || 'Available directly on storefront',
          price: minorPrice,
          image_url: cleanImageUrl,
          category: cleanCategory,
          stock_status: 'in_stock',
          track_inventory: false,
          stock_count: 50,
          sort_order: 99,
        };
      }
      if (!demoDb.products[tenantId]) demoDb.products[tenantId] = [];
      demoDb.products[tenantId].push(created);
      return NextResponse.json({ success: true, item: created });
    }

    if (kind === 'batch_catalog') {
      const mode: 'append' | 'replace' = body.mode === 'replace' ? 'replace' : 'append';
      const rawItems = Array.isArray(body.items) ? body.items : [];
      const rawCats = Array.isArray(body.categories) ? body.categories : [];

      const sanitizedItems = rawItems
        .filter((it: any) => it && typeof it.name === 'string' && it.name.trim())
        .map((it: any, idx: number) => ({
          tenant_id: tenantId,
          name: String(it.name).trim(),
          description: typeof it.description === 'string' ? it.description.trim() : '',
          price: Math.max(0, Math.round(Number(it.priceInr || 0) * 100)),
          category: typeof it.category === 'string' && it.category.trim() ? it.category.trim() : 'Menu',
          stock_status: 'in_stock' as const,
          track_inventory: false,
          stock_count: 50,
          sort_order: idx + 1,
        }));

      if (sanitizedItems.length === 0) {
        return NextResponse.json({ error: 'No valid items to import' }, { status: 400 });
      }

      const incomingCats = Array.from(
        new Set([
          ...rawCats.map((c: unknown) => String(c).trim()).filter(Boolean),
          ...sanitizedItems.map((it: any) => it.category),
        ])
      );

      let insertedItems: any[] = [];
      let finalCats = incomingCats;

      if (client) {
        if (mode === 'replace') {
          await client.from('products').delete().eq('tenant_id', tenantId);
        }
        const { data: inserted, error: insErr } = await client
          .from('products')
          .insert(sanitizedItems)
          .select('*');
        if (insErr) throw insErr;
        insertedItems = inserted || [];

        const { data: existingCatMod } = await client
          .from('tenant_modules')
          .select('config')
          .eq('tenant_id', tenantId)
          .eq('module_id', 'catalog')
          .maybeSingle();

        const prevCats: string[] =
          mode === 'append' && Array.isArray(existingCatMod?.config?.categories)
            ? existingCatMod.config.categories
            : [];
        finalCats = Array.from(new Set([...prevCats, ...incomingCats]));

        await client.from('tenant_modules').upsert(
          {
            tenant_id: tenantId,
            module_id: 'catalog',
            enabled: true,
            config: { ...(existingCatMod?.config || {}), categories: finalCats },
          },
          { onConflict: 'tenant_id,module_id' }
        );
      } else {
        insertedItems = sanitizedItems.map((it: any, idx: number) => ({
          ...it,
          id: `prod-${Date.now()}-${idx}`,
        }));
      }

      if (mode === 'replace') {
        demoDb.products[tenantId] = insertedItems;
      } else {
        demoDb.products[tenantId] = [...(demoDb.products[tenantId] || []), ...insertedItems];
      }

      return NextResponse.json({
        success: true,
        categories: finalCats,
        items: insertedItems,
      });
    }

    if (kind === 'addon') {
      const cleanApplies = ['space', 'product', 'all'].includes(body.applies_to) ? body.applies_to : 'all';
      let created: any = null;
      if (client) {
        const { data, error } = await client
          .from('addons')
          .insert({
            tenant_id: tenantId,
            name: name.trim(),
            price: minorPrice,
            applies_to: cleanApplies,
            description: description?.trim() || 'Optional extra',
          })
          .select('*')
          .single();
        if (error) throw error;
        created = data;
      } else {
        created = {
          id: `addon-${Date.now()}`,
          tenant_id: tenantId,
          name: name.trim(),
          price: minorPrice,
          applies_to: cleanApplies,
          description: description?.trim() || 'Optional extra',
        };
      }
      if (!demoDb.addons[tenantId]) demoDb.addons[tenantId] = [];
      demoDb.addons[tenantId].push(created);
      return NextResponse.json({ success: true, item: created });
    }

    return NextResponse.json({ error: 'Invalid kind' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to add item' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const superAuth = verifySuperAdminRequest(req);
    const session = getSessionFromRequest(req);
    if (!session && !superAuth.authorized) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const isPlatformOwner = Boolean(
      (session?.email && isSuperAdminEmail(session.email)) || superAuth.authorized
    );
    const { searchParams } = new URL(req.url);
    const kind = searchParams.get('kind');
    const id = searchParams.get('id');
    const tenantId = searchParams.get('tenantId');
    if (!kind || !id || !tenantId) {
      return NextResponse.json({ error: 'kind, id, and tenantId required' }, { status: 400 });
    }

    const owns = await verifyTenantOwnership(tenantId, session, isPlatformOwner);
    if (!owns) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const demoDb = getDemoDatabase();
    const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE !== 'false';
    const client = !isDemo && isSupabaseConfigured() ? getServiceRoleClient() : null;

    if (kind === 'tenant') {
      if (client) {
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
      return NextResponse.json({ success: true, deletedTenantId: tenantId });
    } else if (kind === 'resource') {
      if (client) await client.from('resources').delete().eq('id', id).eq('tenant_id', tenantId);
      demoDb.resources[tenantId] = (demoDb.resources[tenantId] || []).filter((r) => r.id !== id);
    } else if (kind === 'product') {
      if (client) await client.from('products').delete().eq('id', id).eq('tenant_id', tenantId);
      demoDb.products[tenantId] = (demoDb.products[tenantId] || []).filter((p) => p.id !== id);
    } else if (kind === 'addon') {
      if (client) await client.from('addons').delete().eq('id', id).eq('tenant_id', tenantId);
      demoDb.addons[tenantId] = (demoDb.addons[tenantId] || []).filter((a) => a.id !== id);
    } else if (kind === 'review') {
      if (client) await client.from('reviews').delete().eq('id', id).eq('tenant_id', tenantId);
      demoDb.reviews[tenantId] = (demoDb.reviews[tenantId] || []).filter((r) => r.id !== id);
    }
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Delete failed' }, { status: 500 });
  }
}
