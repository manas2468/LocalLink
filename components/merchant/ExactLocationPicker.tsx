'use client';

// ============================================================
// Snap Shopp — Exact Shop Location & GPS Pin Picker
// Shared by Onboarding Identity and Merchant Website Editor.
// ============================================================

import React, { useState } from 'react';
import { LocateFixed, MapPin, Navigation, Search, Link2 } from 'lucide-react';
import {
  buildExactMapEmbedUrl,
  isValidCoordinates,
  parseCoordinatesFromMapsInput,
} from '@/lib/utils/location';
import { toast } from '@/stores/toastStore';

interface ExactLocationPickerProps {
  businessName?: string;
  address: string;
  city: string;
  lat?: number;
  lng?: number;
  onChange: (next: {
    address?: string;
    city?: string;
    lat?: number;
    lng?: number;
  }) => void;
}

export function ExactLocationPicker({
  businessName,
  address,
  city,
  lat,
  lng,
  onChange,
}: ExactLocationPickerProps) {
  const [mapsInput, setMapsInput] = useState('');
  const [isLocating, setIsLocating] = useState(false);
  const [isGeocoding, setIsGeocoding] = useState(false);

  const handleUseMyGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      toast.error('Geolocation is not supported on this browser');
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const nextLat = Number(position.coords.latitude.toFixed(6));
        const nextLng = Number(position.coords.longitude.toFixed(6));
        try {
          const res = await fetch(`/api/location/geocode?lat=${nextLat}&lng=${nextLng}`);
          const data = res.ok ? await res.json() : null;
          onChange({
            lat: nextLat,
            lng: nextLng,
            ...(data?.location?.address
              ? { address: data.location.address }
              : {}),
            ...(data?.location?.city ? { city: data.location.city } : {}),
          });
        } catch {
          onChange({ lat: nextLat, lng: nextLng });
        } finally {
          setIsLocating(false);
          toast.success(`Exact GPS captured (${nextLat.toFixed(5)}, ${nextLng.toFixed(5)})!`);
        }
      },
      () => {
        setIsLocating(false);
        toast.info('Location permission denied or unavailable. Enter address or paste Maps link.');
      },
      { enableHighAccuracy: true, timeout: 7000 }
    );
  };

  const handleFindPinFromAddress = async () => {
    const query = [address, city].filter(Boolean).join(', ').trim();
    if (query.length < 3) {
      toast.error('Enter your street address or area first');
      return;
    }
    setIsGeocoding(true);
    try {
      const res = await fetch(`/api/location/geocode?q=${encodeURIComponent(query)}`);
      const data = await res.json();
      if (res.ok && data?.found && data.location) {
        onChange({
          lat: data.location.lat,
          lng: data.location.lng,
          ...(data.location.city && !city.trim() ? { city: data.location.city } : {}),
        });
        toast.success(
          `Pinned exact location (${Number(data.location.lat).toFixed(5)}, ${Number(
            data.location.lng
          ).toFixed(5)})!`
        );
      } else {
        toast.info('Could not auto-locate exact street. Try pasting your Google Maps share link.');
      }
    } catch {
      toast.error('Network error while locating address');
    } finally {
      setIsGeocoding(false);
    }
  };

  const handleApplyMapsUrl = async () => {
    const raw = mapsInput.trim();
    if (!raw) return;
    const direct = parseCoordinatesFromMapsInput(raw);
    if (direct) {
      onChange({
        lat: Number(direct.lat.toFixed(6)),
        lng: Number(direct.lng.toFixed(6)),
      });
      setMapsInput('');
      toast.success(`Exact pin set (${direct.lat.toFixed(5)}, ${direct.lng.toFixed(5)})!`);
      return;
    }

    setIsGeocoding(true);
    try {
      const res = await fetch(`/api/location/geocode?q=${encodeURIComponent(raw)}`);
      const data = await res.json();
      if (res.ok && data?.found && data.location) {
        onChange({
          lat: data.location.lat,
          lng: data.location.lng,
          address: address || data.location.address,
          city: city || data.location.city,
        });
        setMapsInput('');
        toast.success('Extracted exact coordinates!');
      } else {
        toast.error('Could not extract coordinates. Copy the full Google Maps browser URL or enter lat, lng.');
      }
    } finally {
      setIsGeocoding(false);
    }
  };

  const hasPin = isValidCoordinates(lat, lng);
  const previewUrl = buildExactMapEmbedUrl({
    lat,
    lng,
    name: businessName,
    address,
    city,
    mode: 'google',
    zoom: 16,
  });

  return (
    <div className="p-4 bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F] rounded-[20px] flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-xs font-bold text-[#0F0F0F] flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-[#0F0F0F]" />
          <span>Exact Map Pin &amp; Directions Coordinates</span>
        </span>
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={handleUseMyGps}
            disabled={isLocating}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#C8F53C] border border-[#0F0F0F] text-[11px] font-bold text-[#0F0F0F] hover:bg-[#b8e62c]"
          >
            <LocateFixed className="w-3 h-3" />
            <span>{isLocating ? 'Detecting GPS...' : 'Use Current GPS'}</span>
          </button>
          <button
            type="button"
            onClick={handleFindPinFromAddress}
            disabled={isGeocoding}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-[#0F0F0F] text-[11px] font-bold text-[#0F0F0F] hover:bg-[#EDE9DE]"
          >
            <Search className="w-3 h-3" />
            <span>{isGeocoding ? 'Locating...' : 'Pin from Address'}</span>
          </button>
        </div>
      </div>

      {/* Paste Google Maps URL or lat, lng */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Link2 className="w-3.5 h-3.5 text-[#5E5C56] absolute left-3 top-2.5" />
          <input
            type="text"
            value={mapsInput}
            onChange={(e) => setMapsInput(e.target.value)}
            placeholder="Paste Google Maps link (@lat,lng) or coords (e.g. 19.0865, 72.9082)"
            className="w-full pl-8 pr-3 py-2 rounded-full border-[1.5px] border-[#0F0F0F]/25 bg-white text-[11px] font-medium text-[#0F0F0F] outline-none focus:border-[#0F0F0F]"
          />
        </div>
        <button
          type="button"
          onClick={() => void handleApplyMapsUrl()}
          className="px-3.5 py-2 rounded-full bg-[#0F0F0F] text-[#C8F53C] text-[11px] font-bold shrink-0"
        >
          Apply Pin
        </button>
      </div>

      {/* Fine-tune exact Lat / Lng */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-[10px] font-bold uppercase text-[#5E5C56]">Latitude</label>
          <input
            type="number"
            step="0.000001"
            value={hasPin ? String(lat) : ''}
            onChange={(e) => {
              const v = e.target.value.trim();
              onChange({ lat: v ? Number(v) : undefined });
            }}
            placeholder="e.g. 19.086521"
            className="mt-0.5 w-full px-3 py-2 rounded-xl border border-[#0F0F0F]/25 bg-white text-xs font-mono font-bold text-[#0F0F0F] outline-none focus:border-[#0F0F0F]"
          />
        </div>
        <div>
          <label className="text-[10px] font-bold uppercase text-[#5E5C56]">Longitude</label>
          <input
            type="number"
            step="0.000001"
            value={hasPin ? String(lng) : ''}
            onChange={(e) => {
              const v = e.target.value.trim();
              onChange({ lng: v ? Number(v) : undefined });
            }}
            placeholder="e.g. 72.908214"
            className="mt-0.5 w-full px-3 py-2 rounded-xl border border-[#0F0F0F]/25 bg-white text-xs font-mono font-bold text-[#0F0F0F] outline-none focus:border-[#0F0F0F]"
          />
        </div>
      </div>

      {(hasPin || address.trim() || city.trim()) && (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[11px] text-[#5E5C56]">
            <span className="font-semibold">
              Live Map Pin Preview {hasPin ? `(${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)})` : '(by address)'}
            </span>
            <span className="inline-flex items-center gap-1 font-bold text-[#0F0F0F]">
              <Navigation className="w-3 h-3" /> Customers navigate here
            </span>
          </div>
          <div className="w-full h-40 rounded-2xl border-[1.5px] border-[#0F0F0F] overflow-hidden bg-[#EDE9DE]">
            <iframe
              key={`${lat || ''}-${lng || ''}-${address}-${city}`}
              title="Business exact pin preview"
              src={previewUrl}
              className="w-full h-full border-0"
              loading="lazy"
            />
          </div>
        </div>
      )}
    </div>
  );
}
