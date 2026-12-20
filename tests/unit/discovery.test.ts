import { describe, it, expect } from 'vitest';
import {
  extractFiltersDeterministically,
  matchAndRankBusinesses,
  normalizeTenantToDiscovery,
} from '@/lib/services/discovery';
import { initialDemoDatabase } from '@/lib/services/demo/data';

describe('Discovery & Grounded AI Finder Helpers', () => {
  const approvedBusinesses = initialDemoDatabase.tenants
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
    const pending = initialDemoDatabase.tenants.find((t) => t.slug === 'bloomsalon');
    expect(pending?.approval_status).toBe('pending');
    expect(approvedBusinesses.some((b) => b.slug === 'bloomsalon')).toBe(false);
  });
});
