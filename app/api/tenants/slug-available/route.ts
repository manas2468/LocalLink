// ============================================================
// LocalLink — API: Check Slug Availability (/api/tenants/slug-available)
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { getTenantService } from '@/lib/services/factory';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const slug = searchParams.get('slug');

  if (!slug || slug.length < 2) {
    return NextResponse.json({ available: false, reason: 'Slug too short' });
  }

  // Regex rule: ^[a-z0-9](?:[a-z0-9-]{1,28})[a-z0-9]$
  const validRegex = /^[a-z0-9](?:[a-z0-9-]{0,28})[a-z0-9]?$/;
  if (!validRegex.test(slug)) {
    return NextResponse.json({ available: false, reason: 'Invalid slug characters' });
  }

  const tenantService = getTenantService();
  const available = await tenantService.isSlugAvailable(slug);

  return NextResponse.json({ available });
}
