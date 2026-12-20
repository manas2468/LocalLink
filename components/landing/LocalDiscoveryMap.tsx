'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  MapPin,
  Navigation,
  Star,
  Phone,
  ArrowRight,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  LocateFixed,
  Globe,
  Map as MapIcon,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { DiscoveryBusiness } from '@/lib/services/discovery';
import {
  buildExactMapEmbedUrl,
  buildGoogleMapsDirectionsUrl,
  calculateDistanceKm,
  formatDistanceAndEta,
  isPlaceholderBengaluruCoord,
  isValidCoordinates,
} from '@/lib/utils/location';
import { toast } from '@/stores/toastStore';

interface LocalDiscoveryMapProps {
  businesses: DiscoveryBusiness[];
  selectedSlug: string | null;
  onSelectBusiness: (slug: string) => void;
}

export function LocalDiscoveryMap({
  businesses,
  selectedSlug,
  onSelectBusiness,
}: LocalDiscoveryMapProps) {
  const [mapZoom, setMapZoom] = useState(16);
  const [mapMode, setMapMode] = useState<'google' | 'osm'>('google');
  const [travelMode, setTravelMode] = useState<'driving' | 'walking'>('driving');
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locatingUser, setLocatingUser] = useState(false);

  const handleUseMyLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      toast.error('Geolocation is not supported on this device');
      return;
    }
    setLocatingUser(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocatingUser(false);
        setUserCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        toast.success('GPS detected! Distances and turn-by-turn directions updated.');
      },
      () => {
        setLocatingUser(false);
        toast.info('Could not read GPS location. Allow location access to measure distance.');
      },
      { enableHighAccuracy: true, timeout: 7000 }
    );
  };

  const activeBusiness = useMemo(() => {
    if (businesses.length === 0) return null;
    return businesses.find((b) => b.slug === selectedSlug) || businesses[0];
  }, [businesses, selectedSlug]);

  const activeDistanceInfo = useMemo(() => {
    if (!activeBusiness || !userCoords) return null;
    if (
      !isValidCoordinates(activeBusiness.lat, activeBusiness.lng) ||
      isPlaceholderBengaluruCoord(activeBusiness.lat, activeBusiness.lng, activeBusiness.city)
    ) {
      return null;
    }
    const km = calculateDistanceKm(
      userCoords.lat,
      userCoords.lng,
      activeBusiness.lat,
      activeBusiness.lng
    );
    return { km, text: formatDistanceAndEta(km) };
  }, [activeBusiness, userCoords]);

  const mapEmbedUrl = useMemo(() => {
    if (!activeBusiness) return '';
    return buildExactMapEmbedUrl({
      lat: activeBusiness.lat,
      lng: activeBusiness.lng,
      name: activeBusiness.name,
      address: activeBusiness.address,
      city: activeBusiness.city,
      mode: mapMode,
      zoom: mapZoom,
    });
  }, [activeBusiness, mapMode, mapZoom]);

  const googleDirectionsUrl = useMemo(() => {
    if (!activeBusiness) return '#';
    return buildGoogleMapsDirectionsUrl({
      lat: activeBusiness.lat,
      lng: activeBusiness.lng,
      name: activeBusiness.name,
      address: activeBusiness.address,
      city: activeBusiness.city,
      originLat: userCoords?.lat,
      originLng: userCoords?.lng,
      travelMode,
    });
  }, [activeBusiness, userCoords, travelMode]);

  const hasExactPinnedCoords =
    activeBusiness &&
    isValidCoordinates(activeBusiness.lat, activeBusiness.lng) &&
    !isPlaceholderBengaluruCoord(activeBusiness.lat, activeBusiness.lng, activeBusiness.city);

  return (
    <section
      id="discovery-map"
      className="py-12 sm:py-16 bg-[#F5F3EE] border-b-[1.5px] border-[#0F0F0F]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-1.5 text-[#0F0F0F] text-xs font-bold uppercase tracking-wider">
              <MapPin className="w-4 h-4" />
              <span>Interactive Local Discovery Map</span>
            </div>
            <h2 className="font-display font-bold text-2xl sm:text-4xl text-[#0F0F0F] tracking-[-0.035em] mt-1">
              Exact Business Locations &amp; Turn-by-Turn Directions
            </h2>
            <p className="text-xs sm:text-sm text-[#55554F] mt-1">
              Select any local shop to view its exact street map pin, measure distance from your GPS, and launch navigation.
            </p>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar sm:flex-wrap pb-0.5">
            <button
              type="button"
              onClick={handleUseMyLocation}
              disabled={locatingUser}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-full border-[1.5px] border-[#0F0F0F] text-[11px] sm:text-xs font-bold transition-all whitespace-nowrap shrink-0 ${
                userCoords
                  ? 'bg-[#BFF0D4] text-[#0F0F0F]'
                  : 'bg-white hover:bg-[#EDE9DE] text-[#0F0F0F]'
              }`}
            >
              <LocateFixed className="w-3.5 h-3.5 shrink-0" />
              <span>
                {locatingUser
                  ? 'Detecting GPS...'
                  : userCoords
                  ? 'GPS Active'
                  : 'Use My GPS'}
              </span>
            </button>

            {/* Map View Mode Switcher */}
            <div className="inline-flex items-center bg-white border-[1.5px] border-[#0F0F0F] rounded-full p-0.5 sm:p-1 w-fit shrink-0">
              <button
                type="button"
                onClick={() => setMapMode('google')}
                className={`inline-flex items-center gap-1 px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-full text-[11px] sm:text-xs font-bold transition-all whitespace-nowrap ${
                  mapMode === 'google'
                    ? 'bg-[#C8F53C] border border-[#0F0F0F] text-[#0F0F0F]'
                    : 'text-[#55554F] hover:text-[#0F0F0F]'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5 shrink-0" />
                <span>Street Map</span>
              </button>
              <button
                type="button"
                onClick={() => setMapMode('osm')}
                className={`inline-flex items-center gap-1 px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-full text-[11px] sm:text-xs font-bold transition-all whitespace-nowrap ${
                  mapMode === 'osm'
                    ? 'bg-[#C8F53C] border border-[#0F0F0F] text-[#0F0F0F]'
                    : 'text-[#55554F] hover:text-[#0F0F0F]'
                }`}
              >
                <Globe className="w-3.5 h-3.5 shrink-0" />
                <span>OpenStreetMap</span>
              </button>
            </div>
          </div>
        </div>

        {/* Map + Inspector Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Live Real Street Map Viewport */}
          <div className="lg:col-span-8 flex flex-col gap-3">
            <div className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] overflow-hidden relative min-h-[260px] sm:min-h-[440px]">
              {activeBusiness ? (
                <div className="w-full h-[260px] sm:h-[440px] relative bg-[#EDE9DE]">
                  <iframe
                    key={`${activeBusiness.slug}-${mapMode}-${mapZoom}-${activeBusiness.lat}-${activeBusiness.lng}`}
                    title={`Exact map location for ${activeBusiness.name}`}
                    src={mapEmbedUrl}
                    className="w-full h-full border-0"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />

                  {/* Top-Left Exact Pin Callout */}
                  <div className="absolute top-3 left-3 bg-white/95 backdrop-blur border-[1.5px] border-[#0F0F0F] rounded-full px-3.5 py-1.5 text-xs font-bold text-[#0F0F0F] max-w-[82%] truncate flex items-center gap-1.5 shadow-sm">
                    <span>{activeBusiness.icon}</span>
                    <span className="truncate">{activeBusiness.name}</span>
                    <span className="hidden sm:inline text-[#55554F] font-medium truncate">
                      • {activeBusiness.address}
                    </span>
                  </div>

                  {/* Bottom-Right Map Zoom Controls (Google Embed) */}
                  {mapMode === 'google' && (
                    <div className="absolute bottom-3 right-3 flex items-center gap-1 bg-white border-[1.5px] border-[#0F0F0F] rounded-full p-1 shadow-sm z-20">
                      <button
                        type="button"
                        onClick={() => setMapZoom((z) => Math.min(19, z + 1))}
                        aria-label="Zoom in"
                        className="p-1.5 rounded-full hover:bg-[#EDE9DE] text-[#0F0F0F]"
                      >
                        <ZoomIn className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setMapZoom((z) => Math.max(12, z - 1))}
                        aria-label="Zoom out"
                        className="p-1.5 rounded-full hover:bg-[#EDE9DE] text-[#0F0F0F]"
                      >
                        <ZoomOut className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setMapZoom(16)}
                        aria-label="Reset zoom"
                        className="p-1.5 rounded-full hover:bg-[#EDE9DE] text-[#0F0F0F]"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {/* Bottom-Left Quick Navigate Overlay */}
                  <a
                    href={googleDirectionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="absolute bottom-2.5 left-2.5 sm:bottom-3 sm:left-3 inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-full bg-[#0F0F0F] hover:bg-[#232320] text-[#C8F53C] border-[1.5px] border-[#0F0F0F] text-[11px] sm:text-xs font-bold shadow-md z-20"
                  >
                    <Navigation className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {userCoords ? 'Route from GPS' : 'Directions'} ↗
                    </span>
                  </a>
                </div>
              ) : (
                <div className="w-full h-[260px] sm:h-[440px] flex items-center justify-center text-xs text-[#55554F]">
                  No stores available for current filter.
                </div>
              )}
            </div>

            {/* Store Switcher Pins Strip with Live Distance */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              {businesses.map((biz) => {
                const isSelected = activeBusiness?.slug === biz.slug;
                const distKm =
                  userCoords &&
                  isValidCoordinates(biz.lat, biz.lng) &&
                  !isPlaceholderBengaluruCoord(biz.lat, biz.lng, biz.city)
                    ? calculateDistanceKm(userCoords.lat, userCoords.lng, biz.lat, biz.lng)
                    : null;
                return (
                  <button
                    key={biz.slug}
                    type="button"
                    onClick={() => onSelectBusiness(biz.slug)}
                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full border-[1.5px] border-[#0F0F0F] text-xs font-bold whitespace-nowrap transition-all shrink-0 ${
                      isSelected
                        ? 'bg-[#0F0F0F] text-[#C8F53C]'
                        : 'bg-white text-[#0F0F0F] hover:bg-[#EDE9DE]'
                    }`}
                  >
                    <span>{biz.icon}</span>
                    <span>{biz.name}</span>
                    {distKm !== null && (
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                          isSelected
                            ? 'bg-[#C8F53C] text-[#0F0F0F]'
                            : 'bg-[#EDE9DE] text-[#0F0F0F]'
                        }`}
                      >
                        {distKm.toFixed(1)} km
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Inspector Card */}
          <div className="lg:col-span-4 flex flex-col gap-4">
            {activeBusiness ? (
              <div className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] overflow-hidden flex flex-col flex-1 justify-between">
                <div>
                  <div className="relative h-40 w-full bg-[#D9D2FF] border-b-[1.5px] border-[#0F0F0F]">
                    <img
                      src={activeBusiness.coverUrl}
                      alt={activeBusiness.name}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-3 left-3">
                      <span className="px-3 py-1 rounded-full bg-white border-[1.5px] border-[#0F0F0F] text-[#0F0F0F] text-xs font-bold">
                        {activeBusiness.icon} {activeBusiness.category}
                      </span>
                    </div>
                  </div>

                  <div className="p-5 flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display font-bold text-lg text-[#0F0F0F] leading-snug">
                        {activeBusiness.name}
                      </h3>
                      {activeBusiness.reviewsCount > 0 ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-[#0F0F0F] bg-[#F5F3EE] border border-[#0F0F0F] px-2 py-0.5 rounded-full shrink-0">
                          <Star className="w-3.5 h-3.5 text-[#0F0F0F] fill-[#C8F53C]" />
                          {activeBusiness.rating}
                        </span>
                      ) : (
                        <span className="inline-flex items-center text-xs font-bold text-[#0F0F0F] bg-[#F5F3EE] border border-[#0F0F0F] px-2 py-0.5 rounded-full shrink-0">
                          New
                        </span>
                      )}
                    </div>

                    <div className="flex items-start gap-1.5 text-xs text-[#55554F]">
                      <MapPin className="w-4 h-4 text-[#0F0F0F] shrink-0 mt-0.5" />
                      <span>{activeBusiness.address}</span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <Badge variant={activeBusiness.isOpenNow ? 'emerald' : 'orange'} hasDot>
                        {activeBusiness.openStatus}
                      </Badge>
                      <span className="text-xs font-extrabold text-[#0F0F0F]">
                        {activeBusiness.priceStarting}
                      </span>
                    </div>

                    {activeDistanceInfo ? (
                      <div className="text-xs font-bold text-[#0F0F0F] bg-[#BFF0D4] border-[1.5px] border-[#0F0F0F] rounded-2xl px-3 py-2 flex items-center justify-between gap-2">
                        <span>{activeDistanceInfo.text}</span>
                      </div>
                    ) : null}

                    <div className="flex items-center justify-between gap-2 bg-[#F5F3EE] border border-[#CFC7B4] rounded-2xl px-3 py-2">
                      <span className="text-[11px] font-mono text-[#55554F] truncate">
                        {hasExactPinnedCoords
                          ? `Pin: ${activeBusiness.lat.toFixed(5)}°, ${activeBusiness.lng.toFixed(5)}°`
                          : `Address Pin: ${activeBusiness.city}`}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        {(['driving', 'walking'] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setTravelMode(m)}
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              travelMode === m
                                ? 'bg-[#0F0F0F] border-[#0F0F0F] text-[#C8F53C]'
                                : 'bg-white border-[#CFC7B4] text-[#55554F]'
                            }`}
                          >
                            {m === 'driving' ? 'Drive' : 'Walk'}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-5 pt-0 flex flex-col gap-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href={googleDirectionsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-full border-[1.5px] border-[#0F0F0F] bg-[#D9D2FF] hover:bg-[#cbc2ff] text-xs font-bold text-[#0F0F0F] transition-all min-h-[42px]"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      <span>Directions</span>
                    </a>
                    <a
                      href={`tel:${activeBusiness.phone}`}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-full border-[1.5px] border-[#0F0F0F] bg-white hover:bg-[#F5F3EE] text-xs font-bold text-[#0F0F0F] transition-all min-h-[42px]"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>Call Shop</span>
                    </a>
                  </div>

                  <Link
                    href={`/store/${activeBusiness.slug}`}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-full bg-[#C8F53C] hover:bg-[#b8e62c] border-[1.5px] border-[#0F0F0F] text-[#0F0F0F] text-xs font-bold transition-all min-h-[44px]"
                  >
                    <span>Open Customer Storefront</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            ) : (
              <div className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-6 text-center text-xs text-[#55554F]">
                No businesses available for current filter.
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
