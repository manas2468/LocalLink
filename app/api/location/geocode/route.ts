// ============================================================
// Snap Shopp — Server Geocoding & Reverse Geocoding API
// GET /api/location/geocode?q=... OR ?lat=...&lng=...
// Uses OpenStreetMap Nominatim (free, zero API key required).
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { isValidCoordinates, parseCoordinatesFromMapsInput } from '@/lib/utils/location';

export const dynamic = 'force-dynamic';

export async function geocodeAddressServer(query: string): Promise<{
  lat: number;
  lng: number;
  displayName: string;
  address: string;
  city: string;
} | null> {
  const cleaned = query.trim();
  if (!cleaned) return null;

  // Check if user already gave coordinates or a Google Maps URL
  const parsedCoords = parseCoordinatesFromMapsInput(cleaned);
  if (parsedCoords) {
    return {
      lat: parsedCoords.lat,
      lng: parsedCoords.lng,
      displayName: cleaned,
      address: cleaned,
      city: '',
    };
  }

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=1&q=${encodeURIComponent(
      cleaned
    )}`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'SnapShopp-LocalBusinessApp/1.0',
        Accept: 'application/json',
      },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as any[];
    if (!Array.isArray(rows) || rows.length === 0) return null;

    const top = rows[0];
    const lat = Number(top.lat);
    const lng = Number(top.lon);
    if (!isValidCoordinates(lat, lng)) return null;

    const addrObj = top.address || {};
    const city =
      addrObj.city ||
      addrObj.town ||
      addrObj.municipality ||
      addrObj.state_district ||
      addrObj.county ||
      addrObj.state ||
      '';
    const roadParts = [
      addrObj.house_number,
      addrObj.road || addrObj.neighbourhood || addrObj.suburb,
      addrObj.suburb && addrObj.road ? addrObj.suburb : null,
    ].filter(Boolean);

    return {
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      displayName: String(top.display_name || cleaned),
      address: roadParts.join(', ') || String(top.display_name || cleaned).split(',').slice(0, 2).join(', '),
      city: String(city || ''),
    };
  } catch {
    return null;
  }
}

export async function reverseGeocodeServer(lat: number, lng: number): Promise<{
  lat: number;
  lng: number;
  address: string;
  city: string;
  displayName: string;
} | null> {
  if (!isValidCoordinates(lat, lng)) return null;
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lng)}`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'SnapShopp-LocalBusinessApp/1.0',
        Accept: 'application/json',
      },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as any;
    const addrObj = data?.address || {};
    const city =
      addrObj.city ||
      addrObj.town ||
      addrObj.municipality ||
      addrObj.state_district ||
      addrObj.county ||
      addrObj.state ||
      '';
    const streetParts = [
      addrObj.house_number,
      addrObj.road || addrObj.neighbourhood || addrObj.suburb,
      addrObj.suburb && addrObj.road ? addrObj.suburb : null,
    ].filter(Boolean);

    return {
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      address:
        streetParts.join(', ') ||
        String(data?.display_name || '').split(',').slice(0, 2).join(', ') ||
        `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
      city: String(city || ''),
      displayName: String(data?.display_name || ''),
    };
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const q = searchParams.get('q');
  const latStr = searchParams.get('lat');
  const lngStr = searchParams.get('lng');

  if (latStr && lngStr) {
    const lat = Number(latStr);
    const lng = Number(lngStr);
    if (!isValidCoordinates(lat, lng)) {
      return NextResponse.json({ error: 'Invalid coordinates' }, { status: 400 });
    }
    const result = await reverseGeocodeServer(lat, lng);
    return NextResponse.json({
      found: Boolean(result),
      location: result || {
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
        address: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        city: '',
        displayName: '',
      },
    });
  }

  if (q && q.trim().length >= 2) {
    const result = await geocodeAddressServer(q);
    if (!result) {
      return NextResponse.json({ found: false, location: null }, { status: 200 });
    }
    return NextResponse.json({ found: true, location: result });
  }

  return NextResponse.json(
    { error: 'Provide q=<address or Google Maps URL> or lat & lng' },
    { status: 400 }
  );
}
