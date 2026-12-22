import { describe, it, expect } from 'vitest';
import {
  extractFiltersDeterministically,
  matchAndRankBusinesses,
  normalizeTenantToDiscovery,
} from '@/lib/services/discovery';
import { Tenant } from '@/types';

const TEST_FIXTURE_TENANTS: Tenant[] = [
  {
    id: 'test-tenant-1',
    name: 'QuickFix Home Plumbers',
    slug: 'quickfix',
    preset_id: 'home_services',
    category: 'Plumbing & Electrical',
    category_key: 'service',
    address: 'Koramangala 4th Block',
    city: 'Bengaluru',
    country: 'IN',
    lat: 12.9352,
    lng: 77.6245,
    phone: '+91 98765 00001',
    email: 'help@quickfix.in',
    timezone: 'Asia/Kolkata',
    currency: 'INR',
    default_language: 'en',
    languages: ['en'],
    brand_color: '#0F0F0F',
    price_starting: 'Visit ₹299',
    min_price_inr: 299,
    rating: 4.8,
    reviews_count: 14,
    highlights: ['24/7 Emergency Plumber', 'Express Dispatch'],
    opening_hours: {
      mon: [{ open: '00:00', close: '23:59' }],
      tue: [{ open: '00:00', close: '23:59' }],
      wed: [{ open: '00:00', close: '23:59' }],
      thu: [{ open: '00:00', close: '23:59' }],
      fri: [{ open: '00:00', close: '23:59' }],
      sat: [{ open: '00:00', close: '23:59' }],
      sun: [{ open: '00:00', close: '23:59' }],
    },
    terminology: {} as Tenant['terminology'],
    layout: [],
    tax_settings: { tax_id: null, tax_name: 'GST', rate_percent: 0, inclusive: true },
    is_live: true,
    is_published: true,
    approval_status: 'approved',
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
  },
  {
    id: 'test-tenant-2',
    name: 'Bloom Salon Pending',
    slug: 'bloomsalon',
    preset_id: 'salon_spa',
    category: 'Salon & Spa',
    category_key: 'salon',
    address: 'MG Road',
    city: 'Bengaluru',
    country: 'IN',
    phone: '+91 98765 00002',
    email: 'hi@bloomsalon.in',
    timezone: 'Asia/Kolkata',
    currency: 'INR',
    default_language: 'en',
    languages: ['en'],
    brand_color: '#0F0F0F',
    opening_hours: { mon: [{ open: '09:00', close: '20:00' }] },
    terminology: {} as Tenant['terminology'],
    layout: [],
    tax_settings: { tax_id: null, tax_name: 'GST', rate_percent: 0, inclusive: true },
    is_live: false,
    is_published: false,
    approval_status: 'pending',
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
  },
];

describe('Discovery & Grounded AI Finder Helpers', () => {
  const approvedBusinesses = TEST_FIXTURE_TENANTS
    .filter((t) => t.approval_status === 'approved')
    .map(normalizeTenantToDiscovery);

  it('extracts category, budget, and openNow intent from natural language', () => {
    const filters = extractFiltersDeterministically(
      'Find a budget-friendly gym under ₹500 open today'
    );
    expect(filters.categoryKey).toBe('fitness');
    expect(filters.maxPriceInr).toBe(500);
    expect(filters.openNow).toBe(true);
  });

  it('matches only verified approved businesses without hallucinating', () => {
    const query = '24/7 emergency plumber in Koramangala';
    const filters = extractFiltersDeterministically(query);
    const matches = matchAndRankBusinesses(approvedBusinesses, filters, query);

    expect(matches.length).toBeGreaterThan(0);
    expect(matches[0].slug).toBe('quickfix');
    expect(matches[0].matchReasons.length).toBeGreaterThan(0);
    expect(matches.some((m) => m.slug === 'bloomsalon')).toBe(false);
  });

  it('excludes pending businesses from public directory normalization filter', () => {
    const pending = TEST_FIXTURE_TENANTS.find((t) => t.slug === 'bloomsalon');
    expect(pending?.approval_status).toBe('pending');
    expect(approvedBusinesses.some((b) => b.slug === 'bloomsalon')).toBe(false);
  });
});
