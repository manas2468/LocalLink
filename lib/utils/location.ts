// ============================================================
// Snap Shopp — Exact Location, Geocoding & Directions Utilities
// Shared helpers for map pins, Google Maps turn-by-turn routes,
// coordinate parsing, and distance/ETA estimates.
// ============================================================

export interface Coordinates {
  lat: number;
  lng: number;
}

export function isValidCoordinates(lat?: number | null, lng?: number | null): boolean {
  if (typeof lat !== 'number' || typeof lng !== 'number') return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat === 0 && lng === 0) return false;
  return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

/**
 * Detects whether stored coordinates are the legacy SQL default placeholder
 * (12.9716, 77.6412) for a shop whose city is outside Bengaluru.
 */
export function isPlaceholderBengaluruCoord(
  lat?: number | null,
  lng?: number | null,
  city?: string | null
): boolean {
  if (!isValidCoordinates(lat, lng)) return true;
  const isDefault =
    Math.abs((lat as number) - 12.9716) < 0.0002 &&
    Math.abs((lng as number) - 77.6412) < 0.0002;
  if (!isDefault) return false;
  const cityClean = String(city || '').toLowerCase();
  if (!cityClean) return false;
  return !cityClean.includes('bengaluru') && !cityClean.includes('bangalore');
}

/**
 * Extracts exact (lat, lng) coordinates from a pasted Google Maps link,
 * OpenStreetMap URL, Apple Maps URL, or plain "lat, lng" string.
 * Prioritizes exact place pin (!3d...!4d...) over camera center (@lat,lng).
 */
export function parseCoordinatesFromMapsInput(raw: string): Coordinates | null {
  const input = String(raw || '').trim();
  if (!input) return null;

  // 1. Google Maps exact place pin (!3dLAT!4dLNG)
  const pinMatch = input.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if (pinMatch) {
    const lat = Number(pinMatch[1]);
    const lng = Number(pinMatch[2]);
    if (isValidCoordinates(lat, lng)) return { lat, lng };
  }

  // 2. Query parameters: ?q=lat,lng | query=lat,lng | ll=lat,lng | destination=lat,lng
  const queryMatch = input.match(
    /(?:[?&](?:q|query|ll|destination|center)=)(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/i
  );
  if (queryMatch) {
    const lat = Number(queryMatch[1]);
    const lng = Number(queryMatch[2]);
    if (isValidCoordinates(lat, lng)) return { lat, lng };
  }

  // 3. Google Maps viewport (@lat,lng,17z)
  const atMatch = input.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  if (atMatch) {
    const lat = Number(atMatch[1]);
    const lng = Number(atMatch[2]);
    if (isValidCoordinates(lat, lng)) return { lat, lng };
  }

  // 4. OpenStreetMap URL mlat=...&mlon=...
  const osmMatch = input.match(/mlat=(-?\d+(?:\.\d+)?)&mlon=(-?\d+(?:\.\d+)?)/i);
  if (osmMatch) {
    const lat = Number(osmMatch[1]);
    const lng = Number(osmMatch[2]);
    if (isValidCoordinates(lat, lng)) return { lat, lng };
  }

  // 5. Plain "lat, lng" text
  const plainMatch = input.match(/^\s*(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (plainMatch) {
    const lat = Number(plainMatch[1]);
    const lng = Number(plainMatch[2]);
    if (isValidCoordinates(lat, lng)) return { lat, lng };
  }

  return null;
}

/**
 * Formats a destination label or coordinate string for map links & embeds.
 */
export function resolveDestinationQuery(params: {
  lat?: number | null;
  lng?: number | null;
  name?: string | null;
  address?: string | null;
  city?: string | null;
}): { useCoords: boolean; query: string } {
  const { lat, lng, name, address, city } = params;
  const textQuery = [name, address, city].filter(Boolean).join(', ').trim();

  if (
    isValidCoordinates(lat, lng) &&
    !isPlaceholderBengaluruCoord(lat, lng, city)
  ) {
    return { useCoords: true, query: `${Number(lat).toFixed(6)},${Number(lng).toFixed(6)}` };
  }

  if (textQuery) {
    return { useCoords: false, query: textQuery };
  }

  return { useCoords: true, query: '12.971600,77.641200' };
}

/**
 * Builds an official Google Maps turn-by-turn Directions URL.
 * Includes the customer's origin coordinates when provided.
 */
export function buildGoogleMapsDirectionsUrl(params: {
  lat?: number | null;
  lng?: number | null;
  name?: string | null;
  address?: string | null;
  city?: string | null;
  originLat?: number | null;
  originLng?: number | null;
  travelMode?: 'driving' | 'walking' | 'transit' | 'bicycling';
}): string {
  const dest = resolveDestinationQuery(params);
  const url = new URL('https://www.google.com/maps/dir/');
  url.searchParams.set('api', '1');
  url.searchParams.set('destination', dest.query);
  if (isValidCoordinates(params.originLat, params.originLng)) {
    url.searchParams.set(
      'origin',
      `${Number(params.originLat).toFixed(6)},${Number(params.originLng).toFixed(6)}`
    );
  }
  if (params.travelMode) {
    url.searchParams.set('travelmode', params.travelMode);
  }
  return url.toString();
}

/**
 * Builds a live map iframe URL (Google Maps standard embed by default, or OSM embed).
 */
export function buildExactMapEmbedUrl(params: {
  lat?: number | null;
  lng?: number | null;
  name?: string | null;
  address?: string | null;
  city?: string | null;
  mode?: 'google' | 'osm';
  zoom?: number;
}): string {
  const { mode = 'google', zoom = 16 } = params;
  const dest = resolveDestinationQuery(params);

  if (mode === 'osm' && isValidCoordinates(params.lat, params.lng) && !isPlaceholderBengaluruCoord(params.lat, params.lng, params.city)) {
    const lat = Number(params.lat);
    const lng = Number(params.lng);
    const delta = 0.008;
    return `https://www.openstreetmap.org/export/embed.html?bbox=${(lng - delta).toFixed(
      6
    )}%2C${(lat - delta).toFixed(6)}%2C${(lng + delta).toFixed(6)}%2C${(lat + delta).toFixed(
      6
    )}&layer=mapnik&marker=${lat.toFixed(6)}%2C${lng.toFixed(6)}`;
  }

  return `https://maps.google.com/maps?q=${encodeURIComponent(dest.query)}&z=${zoom}&output=embed`;
}

/**
 * Haversine great-circle distance in kilometers between two GPS points.
 */
export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

export function formatDistanceAndEta(distanceKm: number): string {
  const distText =
    distanceKm < 1
      ? `${Math.max(50, Math.round(distanceKm * 1000))} m away`
      : `${distanceKm.toFixed(1)} km away`;
  // Average urban speed estimate (~25 km/h drive, ~4.5 km/h walk)
  const driveMins = Math.max(2, Math.round((distanceKm / 25) * 60));
  if (distanceKm <= 1.2) {
    const walkMins = Math.max(1, Math.round((distanceKm / 4.5) * 60));
    return `${distText} • ~${walkMins} min walk / ${driveMins} min drive`;
  }
  return `${distText} • ~${driveMins} min drive`;
}
