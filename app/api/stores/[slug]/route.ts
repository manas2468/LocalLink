// ============================================================
// LocalLink — API: Full Storefront Payload (/api/stores/[slug])
// Loads tenant, enabled modules, resources, products, addons,
// reviews, announcements, and loyalty program in one call.
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { getServiceRoleClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { getDemoDatabase } from '@/lib/services/demo';
import { supabaseTenantService } from '@/lib/services/supabase';
import { sanitizePublicModuleConfig } from '@/lib/engines/merchant-payments';
import { isCustomModuleConfig } from '@/lib/modules/custom-builder';
import { Tenant } from '@/types';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    const slug = params.slug;
    const demoDb = getDemoDatabase();
    const tenant = await supabaseTenantService.getTenantBySlug(slug);

    if (!tenant) {
      return NextResponse.json({ error: 'Storefront not found' }, { status: 404 });
    }

    const rawModules = await supabaseTenantService.getTenantModules(tenant.id);
    const modules = rawModules
      // Never expose admin-only custom operations modules (e.g. Staff Salary, Attendance) on public storefront API
      .filter((m) => !(isCustomModuleConfig(m.config) && m.config.visibility === 'admin_only'))
      .map((m) => ({
        ...m,
        config: sanitizePublicModuleConfig(m.module_id, m.config),
      }));
    const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE !== 'false';
    const useLiveDb = !isDemo && isSupabaseConfigured();

    let resources = useLiveDb ? [] : demoDb.resources[tenant.id] || [];
    let products = useLiveDb ? [] : demoDb.products[tenant.id] || [];
    let addons = useLiveDb ? [] : demoDb.addons[tenant.id] || [];
    let reviews = useLiveDb ? [] : demoDb.reviews[tenant.id] || [];
    let loyaltyProgram = useLiveDb ? null : demoDb.loyaltyPrograms[tenant.id] || null;
    let announcements: { id: string; title: string }[] = [];

    if (useLiveDb) {
      try {
        const client = getServiceRoleClient();
        const [resQ, prodQ, addonQ, revQ, loyQ, annQ] = await Promise.all([
          client.from('resources').select('*').eq('tenant_id', tenant.id).order('sort_order'),
          client.from('products').select('*').eq('tenant_id', tenant.id).order('sort_order'),
          client.from('addons').select('*').eq('tenant_id', tenant.id),
          client.from('reviews').select('*').eq('tenant_id', tenant.id).order('created_at', { ascending: false }),
          client.from('loyalty_programs').select('*').eq('tenant_id', tenant.id).maybeSingle(),
          client.from('announcements').select('id,title,body').eq('tenant_id', tenant.id).order('created_at', { ascending: false }),
        ]);

        if (resQ.data) resources = resQ.data as any;
        if (prodQ.data) products = prodQ.data as any;
        if (addonQ.data) addons = addonQ.data as any;
        if (revQ.data) reviews = revQ.data as any;
        if (loyQ.data) loyaltyProgram = loyQ.data as any;
        if (annQ.data) announcements = annQ.data as any;
      } catch {
        // Keep empty user-data state
      }
    }

    const catalogMod = modules.find((m) => m.module_id === 'catalog');
    const configuredCats = Array.isArray(catalogMod?.config?.categories)
      ? (catalogMod.config.categories as string[])
      : [];
    const productCats = products.map((p) => p.category).filter(Boolean);
    const categories = Array.from(new Set([...configuredCats, ...productCats]));

    return NextResponse.json({
      tenant: tenant as Tenant,
      modules,
      categories,
      resources,
      products,
      addons,
      reviews,
      loyaltyProgram,
      announcements,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to load storefront' },
      { status: 500 }
    );
  }
}
