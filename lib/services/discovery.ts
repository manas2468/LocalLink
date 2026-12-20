// ============================================================
// LocalLink — Discovery Normalization & Grounded AI Filter Helpers
// ============================================================

import { Tenant } from '@/types';

export interface DiscoveryBusiness {
  id: string;
  name: string;
  slug: string;
  category: string;
  categoryKey: string;
  icon: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  phone: string;
  whatsapp?: string;
  rating: number;
  reviewsCount: number;
  openStatus: string;
  isOpenNow: boolean;
  highlights: string[];
  coverUrl: string;
  priceStarting: string;
  minPriceInr: number;
  approvalStatus: 'pending' | 'approved' | 'rejected';
}

export interface ExtractedSearchFilters {
  categoryKey: string | null;
  area: string | null;
  maxPriceInr: number | null;
  openNow: boolean;
  keywords: string[];
}

export interface AiMatchedBusiness extends DiscoveryBusiness {
  relevanceScore: number;
  matchReasons: string[];
}

const CATEGORY_ICON_MAP: Record<string, string> = {
  studio: '🎙️',
  health: '🦷',
  fitness: '🏋️',
  service: '🔧',
  property: '🏢',
  salon: '💇',
  grocery: '🛒',
  food: '🍽️',
};

const DEFAULT_COORDS: Record<string, { lat: number; lng: number }> = {
  aurastudio: { lat: 12.9719, lng: 77.6412 },
  drsmile: { lat: 12.9352, lng: 77.6941 },
  apexfitness: { lat: 12.9121, lng: 77.6446 },
  quickfix: { lat: 12.9345, lng: 77.6266 },
  skyline: { lat: 12.9756, lng: 77.6066 },
  bloomsalon: { lat: 12.9702, lng: 77.6387 },
};

export function inferCategoryKey(tenant: Tenant): string {
  if (tenant.category_key) return tenant.category_key;
  const text = `${tenant.category} ${tenant.preset_id || ''} ${tenant.name}`.toLowerCase();
  if (text.includes('studio') || text.includes('podcast') || text.includes('media')) return 'studio';
  if (text.includes('dental') || text.includes('clinic') || text.includes('health') || text.includes('doctor')) return 'health';
  if (text.includes('gym') || text.includes('fitness') || text.includes('yoga')) return 'fitness';
  if (text.includes('plumb') || text.includes('electric') || text.includes('repair') || text.includes('service')) return 'service';
  if (text.includes('real estate') || text.includes('property')) return 'property';
  if (text.includes('salon') || text.includes('hair') || text.includes('spa') || text.includes('beauty')) return 'salon';
  if (text.includes('grocery') || text.includes('mart') || text.includes('kirana')) return 'grocery';
  if (text.includes('cafe') || text.includes('coffee') || text.includes('restaurant') || text.includes('food')) return 'food';
  return 'service';
}

export function computeOpenStatus(tenant: Tenant): { label: string; isOpenNow: boolean } {
  const days = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const tz = tenant.timezone || 'Asia/Kolkata';
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const weekdayPart = (parts.find((p) => p.type === 'weekday')?.value || 'mon').toLowerCase().slice(0, 3);
  const dayKey = days.includes(weekdayPart) ? weekdayPart : days[now.getDay()];
  const hourNum = Number(parts.find((p) => p.type === 'hour')?.value ?? now.getHours()) % 24;
  const minNum = Number(parts.find((p) => p.type === 'minute')?.value ?? now.getMinutes());
  const slots = tenant.opening_hours?.[dayKey];

  if (!slots || slots.length === 0) {
    return { label: 'Closed Today', isOpenNow: false };
  }

  const slot = slots[0];
  if (slot.open === '00:00' && slot.close === '23:59') {
    return { label: 'Open Now • 24/7 Emergency Dispatch', isOpenNow: true };
  }

  const [openH, openM] = slot.open.split(':').map(Number);
  const [closeH, closeM] = slot.close.split(':').map(Number);
  const nowMinutes = hourNum * 60 + minNum;
  const openMinutes = openH * 60 + openM;
  const closeMinutes = closeH * 60 + closeM;

  const format12 = (hhmm: string) => {
    const [h, m] = hhmm.split(':').map(Number);
    const suffix = h >= 12 ? 'PM' : 'AM';
    const hour12 = h % 12 === 0 ? 12 : h % 12;
    return m === 0 ? `${hour12} ${suffix}` : `${hour12}:${String(m).padStart(2, '0')} ${suffix}`;
  };

  if (nowMinutes >= openMinutes && nowMinutes <= closeMinutes) {
    return { label: `Open Now • Closes ${format12(slot.close)}`, isOpenNow: true };
  }
  return { label: `Open Today ${format12(slot.open)} – ${format12(slot.close)}`, isOpenNow: false };
}

function buildNormalizedDiscovery(
  tenant: Tenant,
  open: { label: string; isOpenNow: boolean }
): DiscoveryBusiness {
  const categoryKey = inferCategoryKey(tenant);
  const fallbackCoord = DEFAULT_COORDS[tenant.slug] || { lat: 12.9716, lng: 77.6412 };

  return {
    id: tenant.id,
    name: tenant.name,
    slug: tenant.slug,
    category: tenant.category || 'Local Business',
    categoryKey,
    icon: CATEGORY_ICON_MAP[categoryKey] || '🏪',
    address: `${tenant.address}${tenant.city ? `, ${tenant.city}` : ''}`,
    city: tenant.city || 'Bengaluru',
    lat: typeof tenant.lat === 'number' ? tenant.lat : fallbackCoord.lat,
    lng: typeof tenant.lng === 'number' ? tenant.lng : fallbackCoord.lng,
    phone: tenant.phone,
    whatsapp: tenant.whatsapp_number,
    rating: typeof tenant.rating === 'number' ? tenant.rating : 0,
    reviewsCount: typeof tenant.reviews_count === 'number' ? tenant.reviews_count : 0,
    openStatus: open.label,
    isOpenNow: open.isOpenNow,
    highlights:
      tenant.highlights && tenant.highlights.length > 0
        ? tenant.highlights
        : [],
    coverUrl:
      tenant.cover_url ||
      'https://images.unsplash.com/photo-1556740738-b6a63e27c4df?w=800&auto=format&fit=crop',
    priceStarting: tenant.price_starting || 'Enquire for rates',
    minPriceInr: typeof tenant.min_price_inr === 'number' ? tenant.min_price_inr : 500,
    approvalStatus: tenant.approval_status ?? (tenant.is_published ? 'approved' : 'pending'),
  };
}

export function normalizeTenantToDiscovery(tenant: Tenant): DiscoveryBusiness {
  return buildNormalizedDiscovery(tenant, computeOpenStatus(tenant));
}

export function normalizeTenantStatic(tenant: Tenant): DiscoveryBusiness {
  return buildNormalizedDiscovery(tenant, {
    label: 'Verified Storefront',
    isOpenNow: true,
  });
}

export function extractFiltersDeterministically(query: string): ExtractedSearchFilters {
  const q = query.toLowerCase();

  let categoryKey: string | null = null;
  if (/\b(studio|podcast|mic|camera|record|coffee|espresso)\b/.test(q)) categoryKey = 'studio';
  else if (/\b(dentist|dental|clinic|doctor|health|tooth|teeth|physio)\b/.test(q)) categoryKey = 'health';
  else if (/\b(gym|fitness|yoga|workout|hiit|training)\b/.test(q)) categoryKey = 'fitness';
  else if (/\b(plumber|plumbing|electrician|ac|repair|fix|technician)\b/.test(q)) categoryKey = 'service';
  else if (/\b(property|real estate|penthouse|villa|flat|house|apartment)\b/.test(q)) categoryKey = 'property';
  else if (/\b(salon|hair|haircut|spa|grooming|beard|beauty)\b/.test(q)) categoryKey = 'salon';

  let maxPriceInr: number | null = null;
  const priceMatch = q.match(/(?:under|below|less than|max|within|₹|rs\.?)\s*(\d{2,6})/);
  if (priceMatch) {
    maxPriceInr = Number(priceMatch[1]);
  } else if (/\b(budget|cheap|affordable|low cost|free)\b/.test(q)) {
    maxPriceInr = /\bfree\b/.test(q) ? 0 : 600;
  }

  let area: string | null = null;
  const areaCandidates = [
    'indiranagar',
    'hsr layout',
    'hsr',
    'koramangala',
    'mg road',
    'outer ring',
    'ghatkopar',
    'bengaluru',
  ];
  for (const cand of areaCandidates) {
    if (q.includes(cand)) {
      area = cand;
      break;
    }
  }

  const openNow = /\b(open|today|now|24\/7|emergency|available)\b/.test(q);

  const stopWords = new Set([
    'find', 'looking', 'for', 'near', 'me', 'a', 'an', 'the', 'is', 'that', 'in', 'with',
    'under', 'below', 'open', 'today', 'now', 'budget', 'friendly', 'best', 'good', 'need',
    'want', 'show', 'local', 'shop', 'business', 'around', 'please',
  ]);
  const keywords = q
    .replace(/[^a-z0-9₹\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !stopWords.has(w));

  return { categoryKey, area, maxPriceInr, openNow, keywords };
}

export function matchAndRankBusinesses(
  businesses: DiscoveryBusiness[],
  filters: ExtractedSearchFilters,
  rawQuery: string
): AiMatchedBusiness[] {
  const qLower = rawQuery.toLowerCase();

  const scored = businesses.map((biz) => {
    let score = 0;
    const reasons: string[] = [];
    const haystack = `${biz.name} ${biz.category} ${biz.address} ${biz.highlights.join(' ')} ${biz.priceStarting}`.toLowerCase();

    if (filters.categoryKey && biz.categoryKey === filters.categoryKey) {
      score += 45;
      reasons.push(`Matches requested category (${biz.category})`);
    }

    if (filters.area && biz.address.toLowerCase().includes(filters.area.toLowerCase())) {
      score += 25;
      reasons.push(`Located in ${biz.address}`);
    }

    if (filters.maxPriceInr !== null) {
      if (biz.minPriceInr <= filters.maxPriceInr) {
        score += 20;
        reasons.push(`Fits budget (${biz.priceStarting})`);
      } else {
        score -= 15;
      }
    }

    if (filters.openNow) {
      if (biz.isOpenNow || biz.openStatus.includes('Open')) {
        score += 12;
        reasons.push(`Availability: ${biz.openStatus}`);
      }
    }

    const matchedKeywords = filters.keywords.filter((kw) => haystack.includes(kw));
    if (matchedKeywords.length > 0) {
      score += Math.min(30, matchedKeywords.length * 10);
      reasons.push(`Relevant services: ${matchedKeywords.slice(0, 3).join(', ')}`);
    }

    if (qLower.includes(biz.name.toLowerCase()) || qLower.includes(biz.slug.toLowerCase())) {
      score += 50;
      reasons.push(`Direct name match for "${biz.name}"`);
    }

    // Deduplicate reasons and ensure at least one grounded reason if matched
    const uniqueReasons = Array.from(new Set(reasons));
    if (uniqueReasons.length === 0 && score > 0) {
      uniqueReasons.push(`Verified ${biz.category} at ${biz.address}`);
    }

    return {
      ...biz,
      relevanceScore: score,
      matchReasons: uniqueReasons,
    };
  });

  const positive = scored
    .filter((b) => b.relevanceScore > 0)
    .sort((a, b) => b.relevanceScore - a.relevanceScore || b.rating - a.rating);

  return positive;
}
