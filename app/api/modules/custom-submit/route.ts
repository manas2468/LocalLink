// ============================================================
// LocalLink — API: Customer Storefront Custom Module Form Submit
// POST /api/modules/custom-submit
// Safely allows storefront visitors to submit storefront_form custom
// modules while strictly rejecting admin_only modules.
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getServiceRoleClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { getDemoDatabase } from '@/lib/services/demo';
import { supabaseTenantService } from '@/lib/services/supabase';
import { isCustomModuleConfig } from '@/lib/modules/custom-builder';

export const dynamic = 'force-dynamic';

const submitSchema = z.object({
  slug: z.string().min(2),
  moduleId: z.string().min(4),
  values: z.record(z.any()),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = submitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid submission payload' }, { status: 400 });
    }

    const { slug, moduleId, values } = parsed.data;
    const tenant = await supabaseTenantService.getTenantBySlug(slug);
    if (!tenant) {
      return NextResponse.json({ error: 'Storefront not found' }, { status: 404 });
    }

    const modules = await supabaseTenantService.getTenantModules(tenant.id);
    const targetMod = modules.find((m) => m.module_id === moduleId && m.enabled);
    if (!targetMod || !isCustomModuleConfig(targetMod.config)) {
      return NextResponse.json({ error: 'Custom module not active' }, { status: 404 });
    }

    const blueprint = targetMod.config;
    if (blueprint.visibility !== 'storefront_form') {
      return NextResponse.json(
        { error: 'This module does not accept public storefront submissions' },
        { status: 403 }
      );
    }

    const entry: Record<string, any> = {
      id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      submittedAt: new Date().toISOString().slice(0, 10),
    };

    for (const field of blueprint.fields) {
      const rawVal = values[field.key];
      if (field.required && (rawVal === undefined || rawVal === null || String(rawVal).trim() === '')) {
        return NextResponse.json(
          { error: `Please fill in "${field.label}"` },
          { status: 400 }
        );
      }

      if (field.key === 'status' && field.type === 'select' && field.options?.length) {
        entry[field.key] = field.options[0];
      } else if (field.type === 'number' || field.type === 'currency') {
        entry[field.key] = Number(rawVal ?? 0) || 0;
      } else if (field.type === 'checkbox') {
        entry[field.key] = Boolean(rawVal);
      } else {
        entry[field.key] = String(rawVal ?? '').trim().slice(0, 500);
      }
    }

    const updatedBlueprint = {
      ...blueprint,
      entries: [entry, ...(Array.isArray(blueprint.entries) ? blueprint.entries : [])].slice(0, 100),
    };

    const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE !== 'false';
    if (!isDemo && isSupabaseConfigured()) {
      const client = getServiceRoleClient();
      const { error } = await client
        .from('tenant_modules')
        .update({ config: updatedBlueprint, updated_at: new Date().toISOString() })
        .eq('tenant_id', tenant.id)
        .eq('module_id', moduleId);
      if (error) throw error;
    }

    const demoDb = getDemoDatabase();
    const list = demoDb.tenantModules[tenant.id] || [];
    const memIdx = list.findIndex((m) => m.module_id === moduleId);
    if (memIdx >= 0) {
      list[memIdx].config = updatedBlueprint;
    }

    return NextResponse.json({
      success: true,
      entry,
      message: `Submitted to ${tenant.name}!`,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to submit form' },
      { status: 500 }
    );
  }
}
