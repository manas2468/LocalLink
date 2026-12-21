// ============================================================
// LocalLink — API: Complete Onboarding Publish (/api/onboarding/publish)
// Saves tenant, preset terminology, modules, resources, products,
// addons, loyalty program, and announcements to Supabase + Demo store.
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getServiceRoleClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { getDemoDatabase } from '@/lib/services/demo';
import { getSessionFromRequest } from '@/lib/services/auth-server';
import { getMerchantSubscriptionStatus } from '@/lib/engines/subscriptions';
import { MODULE_REGISTRY } from '@/lib/modules/registry';
import { INDUSTRY_PRESETS } from '@/lib/presets/presets';
import { geocodeAddressServer } from '@/app/api/location/geocode/route';
import { isPlaceholderBengaluruCoord, isValidCoordinates } from '@/lib/utils/location';
import { Tenant } from '@/types';

const publishSchema = z.object({
  tenant: z.object({
    name: z.string().min(2),
    slug: z.string().min(2),
    preset_id: z.string().optional(),
    category: z.string().optional(),
    address: z.string().optional(),
    city: z.string().optional(),
    lat: z.number().finite().optional(),
    lng: z.number().finite().optional(),
    brand_color: z.string().optional(),
    phone: z.string().optional(),
    whatsapp_number: z.string().optional(),
    email: z.string().optional(),
    owner_id: z.string().optional(),
    cover_url: z.string().optional(),
  }),
  moduleIds: z.array(z.string()).default([]),
  categories: z.array(z.string()).default([]),
  spaces: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        rate: z.number().int().min(0),
        buffer: z.number().int().min(0).default(15),
        imageUrl: z.string().optional(),
        description: z.string().optional(),
      })
    )
    .default([]),
  products: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        price: z.number().int().min(0),
        category: z.string().default('General'),
        description: z.string().optional(),
        imageUrl: z.string().optional(),
      })
    )
    .default([]),
  depositPolicy: z
    .object({
      depositRequired: z.boolean().default(true),
      depositPercent: z.number().int().min(0).max(100).default(50),
    })
    .optional(),
  announcement: z.string().optional(),
});

const PROTECTED_SLUGS = new Set<string>();

const CATEGORY_COVERS: Record<string, string> = {
  salon_spa: 'https://images.unsplash.com/photo-1560066984-138dadb4c035?w=800&auto=format&fit=crop',
  cafe_restaurant: 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=800&auto=format&fit=crop',
  cloud_kitchen: 'https://images.unsplash.com/photo-1556910103-1c02745aae4d?w=800&auto=format&fit=crop',
  clinic_dentist: 'https://images.unsplash.com/photo-1629909613654-28e377c37b09?w=800&auto=format&fit=crop',
  gym_studio: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=800&auto=format&fit=crop',
  home_services: 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?w=800&auto=format&fit=crop',
  real_estate: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=800&auto=format&fit=crop',
  podcast_studio: 'https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?w=800&auto=format&fit=crop',
};

function sanitizeSlug(raw: string): string {
  const clean = raw
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 30);
  return clean || `store-${Date.now().toString().slice(-5)}`;
}

export async function POST(req: NextRequest) {
  try {
    const session = getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json(
        { error: 'Please sign in as a business owner first.', code: 'AUTH_REQUIRED' },
        { status: 401 }
      );
    }

    const sub = await getMerchantSubscriptionStatus(session);
    if (!sub.active) {
      return NextResponse.json(
        {
          error: 'An active Snap Shopp Monthly or Yearly membership is required to create and publish a live site.',
          code: 'SUBSCRIPTION_REQUIRED',
        },
        { status: 402 }
      );
    }

    const body = await req.json();
    const parsed = publishSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid onboarding publish payload' },
        { status: 400 }
      );
    }

    const { tenant: tInput, moduleIds, categories, spaces, products, depositPolicy, announcement } = parsed.data;
    const derivedCats = Array.from(
      new Set([
        ...categories.map((c) => c.trim()).filter(Boolean),
        ...products.map((p) => p.category.trim()).filter(Boolean),
      ])
    );
    const finalCategories = derivedCats.length > 0 ? derivedCats : ['Featured'];
    const ownerId = session.userId || tInput.owner_id || null;
    const ownerEmail = session.email || tInput.email || undefined;
    const ownerPhone = session.phone || tInput.phone || undefined;
    const preset = INDUSTRY_PRESETS.find((p) => p.id === tInput.preset_id);

    let slug = sanitizeSlug(tInput.slug);
    if (PROTECTED_SLUGS.has(slug)) {
      slug = `${slug}-${Math.floor(100 + Math.random() * 900)}`;
    }

    const minPrices = [
      ...spaces.map((s) => Math.round(s.rate / 100)),
      ...products.map((p) => Math.round(p.price / 100)),
    ].filter((n) => n >= 0);
    const minPriceInr = minPrices.length > 0 ? Math.min(...minPrices) : 299;
    const priceStarting = `From ₹${minPriceInr.toLocaleString('en-IN')}`;

    const coverUrl =
      tInput.cover_url ||
      (tInput.preset_id && CATEGORY_COVERS[tInput.preset_id]) ||
      'https://images.unsplash.com/photo-1556740738-b6a63e27c4df?w=800&auto=format&fit=crop';

    const defaultTerminology: Tenant['terminology'] = {
      customer: 'Customer',
      booking: 'Booking',
      bookings: 'Bookings',
      resource: 'Space',
      service: 'Service',
      staff: 'Staff',
      order: 'Order',
      item: 'Item',
      menu: 'Catalog',
      class: 'Class',
      member: 'Member',
      enquiry: 'Enquiry',
      appointment: 'Appointment',
      checkout_button: 'Pay & Confirm',
      book_cta: 'Book Now',
      order_cta: 'Add to Order',
      session: 'Session',
      ...(preset?.terminology || {}),
    };

    const highlights = [
      ...spaces.slice(0, 2).map((s) => s.name),
      ...products.slice(0, 2).map((p) => p.name),
    ].slice(0, 3);

    const now = new Date().toISOString();
    let resolvedLat =
      isValidCoordinates(tInput.lat, tInput.lng) &&
      !isPlaceholderBengaluruCoord(tInput.lat, tInput.lng, tInput.city)
        ? Number(tInput.lat)
        : 12.9716;
    let resolvedLng =
      isValidCoordinates(tInput.lat, tInput.lng) &&
      !isPlaceholderBengaluruCoord(tInput.lat, tInput.lng, tInput.city)
        ? Number(tInput.lng)
        : 77.6412;

    if (
      !isValidCoordinates(tInput.lat, tInput.lng) ||
      isPlaceholderBengaluruCoord(tInput.lat, tInput.lng, tInput.city)
    ) {
      const addrQuery = [tInput.address, tInput.city].filter(Boolean).join(', ').trim();
      if (addrQuery.length >= 3) {
        const geo = await geocodeAddressServer(addrQuery);
        if (geo) {
          resolvedLat = geo.lat;
          resolvedLng = geo.lng;
        }
      }
    }

    let savedTenant: Tenant | null = null;
    let source: 'supabase' | 'demo-fallback' = 'demo-fallback';

    const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE !== 'false';
    if (!isDemo && isSupabaseConfigured()) {
      try {
        const client = getServiceRoleClient();

        // Check if slug already exists (non-protected custom store re-publish)
        const { data: existingSlug } = await client
          .from('tenants')
          .select('id, slug')
          .ilike('slug', slug)
          .maybeSingle();

        if (existingSlug) {
          slug = `${slug}-${Math.floor(10 + Math.random() * 89)}`;
        }

        const phoneClean = (ownerPhone || '+91 98765 00000').replace(/\D/g, '');
        const { data: created, error: createErr } = await client
          .from('tenants')
          .insert({
            name: tInput.name,
            slug,
            preset_id: tInput.preset_id || null,
            category: tInput.category || preset?.label || 'Local Business',
            address: tInput.address || 'Local High Street',
            city: tInput.city || 'Bengaluru',
            country: 'IN',
            lat: resolvedLat,
            lng: resolvedLng,
            phone: ownerPhone || '+91 98765 00000',
            whatsapp_number: tInput.whatsapp_number || phoneClean || '919876500000',
            email: ownerEmail || `hello@${slug}.in`,
            timezone: 'Asia/Kolkata',
            currency: 'INR',
            brand_color: tInput.brand_color || '#4F46E5',
            cover_url: coverUrl,
            terminology: defaultTerminology,
            is_live: true,
            is_published: true,
            approval_status: 'approved',
            approved_at: now,
            price_starting: priceStarting,
            min_price_inr: minPriceInr,
            highlights,
            owner_id: ownerId,
          })
          .select('*')
          .single();

        if (createErr || !created) throw createErr || new Error('Insert tenant failed');

        const tenantId = created.id as string;

        // Save enabled modules
        if (moduleIds.length > 0) {
          const modRows = moduleIds.map((mid, idx) => ({
            tenant_id: tenantId,
            module_id: mid,
            enabled: true,
            config:
              mid === 'payments' && depositPolicy
                ? {
                    deposit_required: depositPolicy.depositRequired,
                    deposit_percent: depositPolicy.depositPercent,
                    mode: depositPolicy.depositRequired ? 'online_deposit' : 'pay_at_venue',
                  }
                : mid === 'catalog'
                ? {
                    ...(MODULE_REGISTRY[mid]?.defaultConfig || {}),
                    categories: finalCategories,
                  }
                : MODULE_REGISTRY[mid]?.defaultConfig || {},
            sort_order: idx + 1,
          }));
          await client.from('tenant_modules').upsert(modRows, { onConflict: 'tenant_id,module_id' });
        }

        // Save resources (spaces/rooms/chairs)
        if (spaces.length > 0) {
          await client.from('resources').insert(
            spaces.map((s, idx) => ({
              tenant_id: tenantId,
              type: 'space',
              name: s.name,
              description: s.description || `Bookable ${s.name} at ${tInput.name}`,
              image_url: s.imageUrl || coverUrl,
              rate: s.rate,
              rate_unit: 'hour',
              buffer_minutes: s.buffer ?? 15,
              capacity: 1,
              status: 'active',
              sort_order: idx + 1,
            }))
          );
        }

        // Save products / catalog items
        if (products.length > 0) {
          await client.from('products').insert(
            products.map((p, idx) => ({
              tenant_id: tenantId,
              name: p.name,
              description: p.description || `${p.name} — available direct from ${tInput.name}`,
              price: p.price,
              image_url: p.imageUrl || null,
              category: p.category || 'General',
              stock_status: 'in_stock',
              track_inventory: false,
              stock_count: 50,
              sort_order: idx + 1,
            }))
          );
        }

        // Save announcement if provided or module enabled
        if (announcement?.trim() || moduleIds.includes('announcements')) {
          const text =
            announcement?.trim() || `Welcome to ${tInput.name}! Book directly with 0% fees.`;
          await client.from('announcements').insert({
            tenant_id: tenantId,
            title: text,
            body: text,
            type: 'offer',
            is_pinned: true,
          });
        }

        // Save loyalty program if enabled
        if (moduleIds.includes('loyalty')) {
          await client.from('loyalty_programs').upsert(
            {
              tenant_id: tenantId,
              rule_text: 'Complete 5 Visits & Unlock 1 Free Reward',
              required_count: 5,
              reward_text: '1 Free Session / Item',
            },
            { onConflict: 'tenant_id' }
          );
        }

        savedTenant = created as Tenant;
        source = 'supabase';
      } catch (err) {
        console.error('Supabase onboarding publish fallback:', err);
        savedTenant = null;
      }
    }

    // Mirror into in-memory demo store (always available + instant fallback)
    const demoDb = getDemoDatabase();
    const tenantId = savedTenant?.id || `tenant-${Date.now()}`;

    const demoTenant: Tenant = savedTenant || {
      id: tenantId,
      name: tInput.name,
      slug,
      preset_id: tInput.preset_id,
      category: tInput.category || preset?.label || 'Local Business',
      address: tInput.address || 'Local High Street',
      city: tInput.city || 'Bengaluru',
      country: 'IN',
      lat: resolvedLat,
      lng: resolvedLng,
      phone: ownerPhone || '+91 98765 00000',
      whatsapp_number:
        tInput.whatsapp_number || (ownerPhone || '919876500000').replace(/\D/g, ''),
      email: ownerEmail || `hello@${slug}.in`,
      owner_id: ownerId || undefined,
      timezone: 'Asia/Kolkata',
      currency: 'INR',
      default_language: 'en',
      languages: ['en'],
      brand_color: tInput.brand_color || '#4F46E5',
      cover_url: coverUrl,
      opening_hours: {
        mon: [{ open: '09:00', close: '21:00' }],
        tue: [{ open: '09:00', close: '21:00' }],
        wed: [{ open: '09:00', close: '21:00' }],
        thu: [{ open: '09:00', close: '21:00' }],
        fri: [{ open: '09:00', close: '21:00' }],
        sat: [{ open: '09:00', close: '22:00' }],
        sun: [{ open: '10:00', close: '20:00' }],
      },
      terminology: defaultTerminology,
      layout: ['announcements', 'bookables', 'catalog', 'reviews', 'contact'],
      tax_settings: { tax_id: null, tax_name: 'GST', rate_percent: 5, inclusive: true },
      is_live: true,
      is_published: true,
      approval_status: 'approved',
      approved_at: now,
      price_starting: priceStarting,
      min_price_inr: minPriceInr,
      highlights,
      created_at: now,
      updated_at: now,
    };

    const existingIdx = demoDb.tenants.findIndex((t) => t.id === tenantId || t.slug === slug);
    if (existingIdx >= 0) {
      demoDb.tenants[existingIdx] = demoTenant;
    } else {
      demoDb.tenants.push(demoTenant);
    }

    demoDb.tenantModules[tenantId] = moduleIds.map((mid, idx) => ({
      id: `tm-${tenantId}-${mid}`,
      tenant_id: tenantId,
      module_id: mid,
      enabled: true,
      config:
        mid === 'payments' && depositPolicy
          ? {
              deposit_required: depositPolicy.depositRequired,
              deposit_percent: depositPolicy.depositPercent,
              mode: depositPolicy.depositRequired ? 'online_deposit' : 'pay_at_venue',
            }
          : mid === 'catalog'
          ? {
              ...(MODULE_REGISTRY[mid]?.defaultConfig || {}),
              categories: finalCategories,
            }
          : MODULE_REGISTRY[mid]?.defaultConfig || {},
      sort_order: idx + 1,
    }));

    demoDb.resources[tenantId] = spaces.map((s, idx) => ({
      id: s.id || `res-${tenantId}-${idx}`,
      tenant_id: tenantId,
      type: 'space',
      name: s.name,
      description: s.description || `Bookable ${s.name} at ${tInput.name}`,
      image_url: s.imageUrl || coverUrl,
      rate: s.rate,
      rate_unit: 'hour',
      buffer_minutes: s.buffer ?? 15,
      capacity: 1,
      status: 'active',
      attributes: {},
      sort_order: idx + 1,
    }));

    demoDb.products[tenantId] = products.map((p, idx) => ({
      id: p.id || `prod-${tenantId}-${idx}`,
      tenant_id: tenantId,
      name: p.name,
      description: p.description || `${p.name} — available direct from ${tInput.name}`,
      price: p.price,
      image_url: p.imageUrl,
      category: p.category || 'General',
      stock_status: 'in_stock',
      track_inventory: false,
      stock_count: 50,
      sort_order: idx + 1,
    }));

    if (moduleIds.includes('loyalty')) {
      demoDb.loyaltyPrograms[tenantId] = {
        id: `lp-${tenantId}`,
        tenant_id: tenantId,
        rule_text: 'Complete 5 Visits & Unlock 1 Free Reward',
        required_count: 5,
        reward_text: '1 Free Session / Item',
      };
    }

    return NextResponse.json({
      success: true,
      source,
      tenant: demoTenant,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to publish storefront' },
      { status: 500 }
    );
  }
}
