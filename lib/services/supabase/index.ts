// ============================================================
// LocalLink — Live Supabase Service Implementations
// Uses Supabase PostgreSQL when reachable, with graceful fallback
// to the in-memory store if the project is offline or unmigrated.
// ============================================================

import { getServiceRoleClient, isSupabaseConfigured, supabase } from '@/lib/supabase/client';
import {
  demoBookingService,
  demoOrderService,
  demoTenantService,
  getDemoDatabase,
} from '@/lib/services/demo';
import { MODULE_REGISTRY } from '@/lib/modules/registry';
import { sanitizePublicModuleConfig } from '@/lib/engines/merchant-payments';
import { generateDaySlots } from '@/lib/engines/availability';
import { buildOrderSnapshots } from '@/lib/engines/order';
import {
  AuthService,
  BookingService,
  OrderService,
  TenantService,
} from '../types';
import { CartLineItem, Order, Product, Resource, Tenant, TenantModule } from '@/types';

function getClient() {
  return typeof window === 'undefined' ? getServiceRoleClient() : supabase;
}

export const supabaseAuthService: AuthService = {
  async sendOTP(phone: string) {
    const res = await fetch('/api/auth/otp/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      return {
        success: false,
        resendSeconds: 0,
        error: data?.error?.message || 'Failed to send verification code',
      };
    }
    return {
      success: true,
      resendSeconds: data.resendSeconds || 30,
      previewCode: data.previewCode,
      mode: data.mode,
      smsSentToPhone: Boolean(data.smsSentToPhone),
      smsError: data.smsError,
    };
  },

  async verifyOTP(phone: string, code: string) {
    const res = await fetch('/api/auth/otp/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, code }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      return {
        success: false,
        error: data?.error?.message || 'Invalid verification code',
      };
    }
    return {
      success: true,
      userId: data.userId,
    };
  },

  async signInWithGoogle(nextPath?: string) {
    if (typeof window === 'undefined' || !isSupabaseConfigured()) {
      return { success: false, providerDisabled: true, error: 'Supabase not configured' };
    }

    try {
      const check = await fetch('/api/auth/session');
      const status = check.ok ? await check.json() : null;
      const targetNext = nextPath && nextPath.startsWith('/') ? nextPath : '/onboarding/identity';

      if (status?.providers?.directGoogleConfigured) {
        window.location.href = `/api/auth/google?next=${encodeURIComponent(targetNext)}`;
        return { success: true, redirected: true };
      }

      if (!status?.providers?.googleEnabled) {
        return {
          success: false,
          providerDisabled: true,
          error: 'Google OAuth redirect needs GOOGLE_CLIENT_ID/SECRET in .env or Google enabled in Supabase.',
        };
      }

      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(targetNext)}`,
        },
      });
      if (error) {
        return {
          success: false,
          providerDisabled: error.message.toLowerCase().includes('not enabled'),
          error: error.message,
        };
      }
      return { success: true, redirected: true };
    } catch (e: any) {
      return { success: false, error: e?.message || 'Google sign-in failed' };
    }
  },
};

export const supabaseTenantService: TenantService = {
  async getTenantBySlug(slug: string): Promise<Tenant | null> {
    if (!isSupabaseConfigured()) return demoTenantService.getTenantBySlug(slug);
    try {
      const { data, error } = await getClient()
        .from('tenants')
        .select('*')
        .ilike('slug', slug)
        .maybeSingle();

      if (error) throw error;
      if (data) return data as Tenant;
      if (process.env.NEXT_PUBLIC_DEMO_MODE === 'false') return null;
      return demoTenantService.getTenantBySlug(slug);
    } catch {
      if (process.env.NEXT_PUBLIC_DEMO_MODE === 'false') return null;
      return demoTenantService.getTenantBySlug(slug);
    }
  },

  async isSlugAvailable(slug: string): Promise<boolean> {
    const reserved = ['www', 'app', 'admin', 'api', 'auth', 'store', 'demo', 'login', 'signup'];
    if (reserved.includes(slug.toLowerCase())) return false;
    if (!isSupabaseConfigured()) return demoTenantService.isSlugAvailable(slug);
    try {
      const { data, error } = await getClient()
        .from('tenants')
        .select('id')
        .ilike('slug', slug)
        .maybeSingle();
      if (error) throw error;
      return !data;
    } catch {
      if (process.env.NEXT_PUBLIC_DEMO_MODE === 'false') return false;
      return demoTenantService.isSlugAvailable(slug);
    }
  },

  async createTenant(data: Partial<Tenant>): Promise<Tenant> {
    if (!isSupabaseConfigured()) return demoTenantService.createTenant(data);
    try {
      const payload = {
        name: data.name || 'New Business',
        slug: data.slug || `biz-${Date.now()}`,
        preset_id: data.preset_id || null,
        category: data.category || 'Retail',
        address: data.address || 'Local Street',
        city: data.city || 'Local',
        country: data.country || 'IN',
        lat: data.lat ?? 19.076,
        lng: data.lng ?? 72.8777,
        phone: data.phone || '',
        whatsapp_number: data.whatsapp_number || null,
        email: data.email || '',
        timezone: data.timezone || 'Asia/Kolkata',
        currency: data.currency || 'INR',
        brand_color: data.brand_color || '#4F46E5',
        is_live: data.is_live ?? true,
        is_published: data.is_published ?? false,
        approval_status: data.approval_status ?? 'pending',
        price_starting: data.price_starting ?? 'Enquire for rates',
        min_price_inr: data.min_price_inr ?? 500,
        highlights: data.highlights ?? ['Verified Local Business', 'Direct Booking'],
      };

      const { data: created, error } = await getClient()
        .from('tenants')
        .insert(payload)
        .select('*')
        .single();

      if (error) throw error;
      return created as Tenant;
    } catch (err) {
      if (process.env.NEXT_PUBLIC_DEMO_MODE === 'false') throw err;
      return demoTenantService.createTenant(data);
    }
  },

  async updateTenant(id: string, data: Partial<Tenant>): Promise<Tenant> {
    if (!isSupabaseConfigured()) return demoTenantService.updateTenant(id, data);
    try {
      const { data: updated, error } = await getClient()
        .from('tenants')
        .update({ ...data, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select('*')
        .single();

      if (error) throw error;
      return updated as Tenant;
    } catch (err) {
      if (process.env.NEXT_PUBLIC_DEMO_MODE === 'false') throw err;
      return demoTenantService.updateTenant(id, data);
    }
  },

  async getTenantModules(tenantId: string): Promise<TenantModule[]> {
    if (!isSupabaseConfigured()) return demoTenantService.getTenantModules(tenantId);
    try {
      const { data, error } = await getClient()
        .from('tenant_modules')
        .select('*')
        .eq('tenant_id', tenantId)
        .order('sort_order', { ascending: true });

      if (error) throw error;
      if (data && data.length > 0) {
        return (data as TenantModule[]).map((m) => ({
          ...m,
          config: sanitizePublicModuleConfig(m.module_id, m.config),
        }));
      }
      if (process.env.NEXT_PUBLIC_DEMO_MODE === 'false') return [];
      return demoTenantService.getTenantModules(tenantId);
    } catch {
      if (process.env.NEXT_PUBLIC_DEMO_MODE === 'false') return [];
      return demoTenantService.getTenantModules(tenantId);
    }
  },

  async setTenantModules(tenantId: string, moduleIds: string[]): Promise<void> {
    if (!isSupabaseConfigured()) return demoTenantService.setTenantModules(tenantId, moduleIds);
    try {
      const client = getClient();
      // Resolve slug to UUID if caller passed slug
      let resolvedId = tenantId;
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(tenantId)) {
        const { data: t } = await client.from('tenants').select('id').ilike('slug', tenantId).maybeSingle();
        if (t?.id) resolvedId = t.id;
      }

      const rows = moduleIds.map((mid, idx) => ({
        tenant_id: resolvedId,
        module_id: mid,
        enabled: true,
        config: MODULE_REGISTRY[mid]?.defaultConfig || {},
        sort_order: idx + 1,
      }));

      const { error } = await client
        .from('tenant_modules')
        .upsert(rows, { onConflict: 'tenant_id,module_id' });
      if (error) throw error;
    } catch (err) {
      if (process.env.NEXT_PUBLIC_DEMO_MODE === 'false') throw err;
      return demoTenantService.setTenantModules(tenantId, moduleIds);
    }
  },

  async updateModuleConfig(tenantId: string, moduleId: string, config: Record<string, any>): Promise<void> {
    if (!isSupabaseConfigured()) return demoTenantService.updateModuleConfig(tenantId, moduleId, config);
    try {
      const { error } = await getClient()
        .from('tenant_modules')
        .update({ config })
        .eq('tenant_id', tenantId)
        .eq('module_id', moduleId);
      if (error) throw error;
    } catch (err) {
      if (process.env.NEXT_PUBLIC_DEMO_MODE === 'false') throw err;
      return demoTenantService.updateModuleConfig(tenantId, moduleId, config);
    }
  },
};

export const supabaseBookingService: BookingService = {
  async getResources(tenantId: string): Promise<Resource[]> {
    if (!isSupabaseConfigured()) return demoBookingService.getResources(tenantId);
    try {
      const { data, error } = await getClient()
        .from('resources')
        .select('*')
        .eq('tenant_id', tenantId)
        .order('sort_order', { ascending: true });

      if (error) throw error;
      if (data && data.length > 0) return data as Resource[];
      if (process.env.NEXT_PUBLIC_DEMO_MODE === 'false') return [];
      return demoBookingService.getResources(tenantId);
    } catch {
      if (process.env.NEXT_PUBLIC_DEMO_MODE === 'false') return [];
      return demoBookingService.getResources(tenantId);
    }
  },

  async getAvailableSlots(params) {
    if (!isSupabaseConfigured()) return demoBookingService.getAvailableSlots(params);
    try {
      const client = getClient();
      const { data: tenantData, error: tErr } = await client
        .from('tenants')
        .select('opening_hours')
        .eq('id', params.tenantId)
        .maybeSingle();
      if (tErr || !tenantData) throw tErr || new Error('Tenant not found');

      const { data: resData } = await client
        .from('resources')
        .select('*')
        .eq('tenant_id', params.tenantId);

      const resource =
        resData?.find((r: Resource) => r.id === params.resourceId) || resData?.[0];

      const dayStart = `${params.date}T00:00:00.000Z`;
      const dayEnd = `${params.date}T23:59:59.999Z`;
      const { data: existingRes } = await client
        .from('reservations')
        .select('starts_at, ends_at, resource_id')
        .eq('tenant_id', params.tenantId)
        .gte('starts_at', dayStart)
        .lte('starts_at', dayEnd)
        .neq('status', 'cancelled');

      const dayOfWeek = new Date(params.date)
        .toLocaleDateString('en-US', { weekday: 'short' })
        .toLowerCase();
      const openingHours =
        tenantData.opening_hours?.[dayOfWeek] || [{ open: '09:00', close: '21:00' }];

      const resourceBookings = (existingRes || [])
        .filter((r: any) => !params.resourceId || r.resource_id === params.resourceId)
        .map((r: any) => ({ startsAt: r.starts_at, endsAt: r.ends_at, quantity: 1 }));

      return generateDaySlots({
        dateStr: params.date,
        openingHours,
        slotDurationMinutes: (params.durationHours || 1) * 60,
        bufferMinutes: resource?.buffer_minutes || 15,
        existingBookings: resourceBookings,
        resourceCapacity: resource?.capacity || 1,
      });
    } catch {
      if (process.env.NEXT_PUBLIC_DEMO_MODE === 'false') return [];
      return demoBookingService.getAvailableSlots(params);
    }
  },
};

export const supabaseOrderService: OrderService = {
  async getProducts(tenantId: string): Promise<Product[]> {
    if (!isSupabaseConfigured()) return demoOrderService.getProducts(tenantId);
    try {
      const { data, error } = await getClient()
        .from('products')
        .select('*')
        .eq('tenant_id', tenantId)
        .order('sort_order', { ascending: true });
      if (error) throw error;
      if (data && data.length > 0) return data as Product[];
      if (process.env.NEXT_PUBLIC_DEMO_MODE === 'false') return [];
      return demoOrderService.getProducts(tenantId);
    } catch {
      if (process.env.NEXT_PUBLIC_DEMO_MODE === 'false') return [];
      return demoOrderService.getProducts(tenantId);
    }
  },

  async createOrder(params: {
    tenantId: string;
    customerName: string;
    customerPhone: string;
    items: CartLineItem[];
    tableLabel?: string;
    note?: string;
    paymentMode?: string;
  }) {
    if (!isSupabaseConfigured()) return demoOrderService.createOrder(params);
    try {
      const client = getClient();
      const { order, items } = buildOrderSnapshots({
        tenantId: params.tenantId,
        customerName: params.customerName,
        customerPhone: params.customerPhone,
        cartItems: params.items,
        tableLabel: params.tableLabel,
        note: params.note,
        depositPercent: 50,
      });

      const { data: insertedOrder, error } = await client
        .from('orders')
        .insert({
          tenant_id: order.tenant_id,
          customer_name: order.customer_name,
          customer_phone: order.customer_phone,
          status: order.status,
          subtotal: order.subtotal,
          deposit_due: order.deposit_due,
          deposit_paid: order.deposit_paid,
          total: order.total,
          payment_status: order.payment_status,
          table_label: order.table_label,
          note: order.note,
          public_token: order.public_token,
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

      return {
        order: { ...(insertedOrder as Order), items: items as any },
        razorpayOrderId: `rzp_order_live_${Date.now()}`,
      };
    } catch (err) {
      if (process.env.NEXT_PUBLIC_DEMO_MODE === 'false') throw err;
      return demoOrderService.createOrder(params);
    }
  },

  async getOrderByToken(token: string): Promise<Order | null> {
    if (!isSupabaseConfigured()) return demoOrderService.getOrderByToken(token);
    try {
      const client = getClient();
      const { data, error } = await client
        .from('orders')
        .select('*')
        .eq('public_token', token)
        .maybeSingle();
      if (error) throw error;
      if (!data) {
        if (process.env.NEXT_PUBLIC_DEMO_MODE === 'false') return null;
        return demoOrderService.getOrderByToken(token);
      }

      const { data: orderItems } = await client
        .from('order_items')
        .select('*')
        .eq('order_id', data.id);

      return { ...(data as Order), items: orderItems || [] };
    } catch {
      if (process.env.NEXT_PUBLIC_DEMO_MODE === 'false') return null;
      return demoOrderService.getOrderByToken(token);
    }
  },

  async updateOrderStatus(orderId: string, status: Order['status']): Promise<Order> {
    if (!isSupabaseConfigured()) return demoOrderService.updateOrderStatus(orderId, status);
    try {
      const { data, error } = await getClient()
        .from('orders')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', orderId)
        .select('*')
        .single();
      if (error) throw error;
      return data as Order;
    } catch (err) {
      if (process.env.NEXT_PUBLIC_DEMO_MODE === 'false') throw err;
      return demoOrderService.updateOrderStatus(orderId, status);
    }
  },

  async getActiveOrders(tenantId: string): Promise<Order[]> {
    if (!isSupabaseConfigured()) return demoOrderService.getActiveOrders(tenantId);
    try {
      const { data, error } = await getClient()
        .from('orders')
        .select('*')
        .eq('tenant_id', tenantId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      if (data && data.length > 0) return data as Order[];
      if (process.env.NEXT_PUBLIC_DEMO_MODE === 'false') return [];
      return demoOrderService.getActiveOrders(tenantId);
    } catch {
      if (process.env.NEXT_PUBLIC_DEMO_MODE === 'false') return [];
      return demoOrderService.getActiveOrders(tenantId);
    }
  },
};

export async function listTenantsFromSource(options?: { includeUnapproved?: boolean }): Promise<{
  tenants: Tenant[];
  source: 'supabase' | 'demo-fallback';
  supabaseError?: string;
}> {
  const includeUnapproved = options?.includeUnapproved ?? false;
  const demoList = getDemoDatabase().tenants;
  const filterDemo = (list: Tenant[]) =>
    includeUnapproved
      ? list
      : list.filter((t) => (t.approval_status ?? (t.is_published ? 'approved' : 'pending')) === 'approved');

  const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE !== 'false';
  if (isDemo || !isSupabaseConfigured()) {
    return { tenants: filterDemo(demoList), source: 'demo-fallback' };
  }

  try {
    const client = getServiceRoleClient();
    let query = client.from('tenants').select('*').order('created_at', { ascending: false });
    if (!includeUnapproved) {
      query = query.eq('is_published', true);
    }
    const { data, error } = await query;
    if (error) throw error;
    if (!data || data.length === 0) {
      return {
        tenants: [],
        source: 'supabase',
      };
    }

    const normalized = (data as Tenant[]).map((t) => ({
      ...t,
      approval_status: t.approval_status ?? (t.is_published ? 'approved' : 'pending'),
    }));

    return {
      tenants: includeUnapproved
        ? normalized
        : normalized.filter((t) => t.approval_status === 'approved'),
      source: 'supabase',
    };
  } catch (err: any) {
    if (!isDemo) {
      return {
        tenants: [],
        source: 'supabase',
        supabaseError: err?.message || 'Could not reach Supabase.',
      };
    }
    return {
      tenants: filterDemo(demoList),
      source: 'demo-fallback',
      supabaseError: err?.message || 'Supabase unreachable; using fallback data.',
    };
  }
}

export async function updateTenantApprovalInSource(params: {
  id: string;
  approvalStatus: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
}): Promise<{ tenant: Tenant | null; source: 'supabase' | 'demo-fallback'; error?: string }> {
  const isApproved = params.approvalStatus === 'approved';
  const patch: Partial<Tenant> = {
    approval_status: params.approvalStatus,
    is_published: isApproved,
    is_live: isApproved,
    approved_at: isApproved ? new Date().toISOString() : null,
    rejection_reason: params.approvalStatus === 'rejected' ? params.rejectionReason || null : null,
    updated_at: new Date().toISOString(),
  };

  const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE !== 'false';
  if (!isDemo && isSupabaseConfigured()) {
    try {
      const client = getServiceRoleClient();
      const { data, error } = await client
        .from('tenants')
        .update(patch)
        .eq('id', params.id)
        .select('*')
        .single();
      if (error) throw error;
      return { tenant: data as Tenant, source: 'supabase' };
    } catch (err: any) {
      // Fallback to demo store if tenant is in-memory or DB offline
      try {
        const updated = await demoTenantService.updateTenant(params.id, patch);
        return { tenant: updated, source: 'demo-fallback', error: err?.message };
      } catch {
        return { tenant: null, source: 'demo-fallback', error: err?.message };
      }
    }
  }

  try {
    const updated = await demoTenantService.updateTenant(params.id, patch);
    return { tenant: updated, source: 'demo-fallback' };
  } catch (err: any) {
    return { tenant: null, source: 'demo-fallback', error: err?.message };
  }
}
