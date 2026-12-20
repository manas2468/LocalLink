// ============================================================
// LocalLink — Per-Tenant Web App Manifest (/manifest/[slug]/route.ts)
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { supabaseTenantService } from '@/lib/services/supabase';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: NextRequest,
  { params }: { params: { slug: string } }
) {
  const tenant = await supabaseTenantService.getTenantBySlug(params.slug);

  const name = tenant ? tenant.name : 'Snap Shopp Storefront';
  const shortName = name.slice(0, 15);
  const brandColor = tenant?.brand_color || '#C8F53C';

  const manifest = {
    name: name,
    short_name: shortName,
    description: `Direct app for ${name} on Snap Shopp`,
    start_url: `/store/${params.slug}`,
    scope: `/store/${params.slug}`,
    display: 'standalone',
    background_color: '#F5F3EE',
    theme_color: brandColor,
    orientation: 'portrait-primary',
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
    shortcuts: [
      {
        name: 'Book Slot',
        url: `/store/${params.slug}#book`,
      },
      {
        name: 'Order',
        url: `/store/${params.slug}#order`,
      },
    ],
  };

  return NextResponse.json(manifest, {
    headers: {
      'Content-Type': 'application/manifest+json',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
