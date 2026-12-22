// ============================================================
// LocalLink — API: Platform Admin Business Approval Queue
// GET /api/admin/approvals | PATCH /api/admin/approvals | POST /api/admin/approvals
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getServiceRoleClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { getDemoDatabase } from '@/lib/services/demo';
import {
  listTenantsFromSource,
  supabaseTenantService,
  updateTenantApprovalInSource,
} from '@/lib/services/supabase';
import { normalizeTenantToDiscovery } from '@/lib/services/discovery';
import { verifySuperAdminRequest } from '@/lib/services/admin-auth';

export const dynamic = 'force-dynamic';

const patchSchema = z.object({
  id: z.string().min(1),
  approvalStatus: z.enum(['pending', 'approved', 'rejected']),
  rejectionReason: z.string().optional(),
});

const createSchema = z.object({
  name: z.string().min(2),
  slug: z.string().min(2).regex(/^[a-z0-9-]+$/),
  category: z.string().min(2),
  address: z.string().min(2),
  city: z.string().min(2).default('Bengaluru'),
  phone: z.string().min(8),
  email: z.string().email().optional(),
  priceStarting: z.string().optional(),
  minPriceInr: z.number().int().min(0).optional(),
});

export async function GET(req: NextRequest) {
  const auth = verifySuperAdminRequest(req);
  if (!auth.authorized) {
    return NextResponse.json({ error: 'Admin authentication required' }, { status: 401 });
  }
  const { tenants, source, supabaseError } = await listTenantsFromSource({
    includeUnapproved: true,
  });

  const items = tenants.map((t) => ({
    ...normalizeTenantToDiscovery(t),
    email: t.email,
    rejectionReason: t.rejection_reason || null,
    approvedAt: t.approved_at || null,
    createdAt: t.created_at,
  }));

  const counts = {
    all: items.length,
    pending: items.filter((i) => i.approvalStatus === 'pending').length,
    approved: items.filter((i) => i.approvalStatus === 'approved').length,
    rejected: items.filter((i) => i.approvalStatus === 'rejected').length,
  };

  return NextResponse.json({
    items,
    counts,
    source,
    ...(supabaseError ? { note: supabaseError } : {}),
  });
}

export async function PATCH(req: NextRequest) {
  const auth = verifySuperAdminRequest(req);
  if (!auth.authorized) {
    return NextResponse.json({ error: 'Admin authentication required' }, { status: 401 });
  }
  try {
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid approval update payload' }, { status: 400 });
    }

    const result = await updateTenantApprovalInSource(parsed.data);
    if (!result.tenant) {
      return NextResponse.json(
        { error: result.error || 'Business listing not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      source: result.source,
      item: normalizeTenantToDiscovery(result.tenant),
    });
  } catch {
    return NextResponse.json({ error: 'Failed to update approval status' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = verifySuperAdminRequest(req);
  if (!auth.authorized) {
    return NextResponse.json({ error: 'Admin authentication required' }, { status: 401 });
  }
  try {
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Please provide valid business name, slug, category, address, and phone' },
        { status: 400 }
      );
    }

    const created = await supabaseTenantService.createTenant({
      name: parsed.data.name,
      slug: parsed.data.slug.toLowerCase(),
      category: parsed.data.category,
      address: parsed.data.address,
      city: parsed.data.city,
      phone: parsed.data.phone,
      email: parsed.data.email || `hello@${parsed.data.slug.toLowerCase()}.in`,
      price_starting: parsed.data.priceStarting || 'From ₹499',
      min_price_inr: parsed.data.minPriceInr ?? 499,
      approval_status: 'pending',
      is_published: false,
      is_live: false,
    });

    return NextResponse.json({
      success: true,
      item: normalizeTenantToDiscovery(created),
    });
  } catch {
    return NextResponse.json({ error: 'Failed to submit business for approval' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = verifySuperAdminRequest(req);
  if (!auth.authorized) {
    return NextResponse.json({ error: 'Admin authentication required' }, { status: 401 });
  }
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Store id required' }, { status: 400 });
    }

    const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE !== 'false';
    const useSupabase = !isDemo && isSupabaseConfigured();
    if (useSupabase) {
      const client = getServiceRoleClient();
      const { error } = await client.from('tenants').delete().eq('id', id);
      if (error) throw error;
    }

    const demoDb = getDemoDatabase();
    demoDb.tenants = demoDb.tenants.filter((t) => t.id !== id);
    delete demoDb.tenantModules[id];
    delete demoDb.resources[id];
    delete demoDb.products[id];
    delete demoDb.addons[id];
    delete demoDb.orders[id];
    delete demoDb.reviews[id];
    delete demoDb.collections[id];
    delete demoDb.loyaltyPrograms[id];
    delete demoDb.queueTokens[id];

    return NextResponse.json({ success: true, deletedId: id });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to delete store' }, { status: 500 });
  }
}
