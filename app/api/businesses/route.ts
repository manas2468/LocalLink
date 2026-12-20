// ============================================================
// LocalLink — API: Public Approved Businesses Directory
// GET /api/businesses
// ============================================================

import { NextResponse } from 'next/server';
import { listTenantsFromSource } from '@/lib/services/supabase';
import { normalizeTenantToDiscovery } from '@/lib/services/discovery';

export const dynamic = 'force-dynamic';

export async function GET() {
  const { tenants, source, supabaseError } = await listTenantsFromSource({
    includeUnapproved: false,
  });

  const businesses = tenants.map(normalizeTenantToDiscovery);

  return NextResponse.json({
    businesses,
    source,
    ...(supabaseError ? { note: supabaseError } : {}),
  });
}
