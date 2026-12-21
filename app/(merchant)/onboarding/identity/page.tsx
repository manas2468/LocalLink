'use client';

// ============================================================
// Snap Shopp — Screen 2: Identity (/onboarding/identity)
// ============================================================

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { SnapShoppLogo } from '@/components/shared/SnapShoppLogo';
import { ImageUploadField } from '@/components/merchant/ImageUploadField';
import { ExactLocationPicker } from '@/components/merchant/ExactLocationPicker';
import { parseCoordinatesFromMapsInput } from '@/lib/utils/location';
import { useOnboardingStore } from '@/stores/onboardingStore';
import { useSubscriptionGuard } from '@/lib/hooks/useSubscriptionGuard';
import { INDUSTRY_PRESETS, IndustryPreset } from '@/lib/presets/presets';
import { matchBusinessDescription } from '@/lib/presets/matcher';
import { getTenantService } from '@/lib/services/factory';
import { toast } from '@/stores/toastStore';
import {
  Sparkles,
  Search,
  CheckCircle2,
  Check,
  AlertCircle,
} from 'lucide-react';

export default function IdentityPage() {
  const router = useRouter();
  const { checking: subChecking, allowed: subAllowed } = useSubscriptionGuard('/onboarding/identity');
  const tenantService = getTenantService();
  const store = useOnboardingStore();

  const [storeName, setStoreName] = useState(store.storeName);
  const [slug, setSlug] = useState(store.slug);
  const [address, setAddress] = useState(store.address);
  const [city, setCity] = useState(store.city);
  const [lat, setLat] = useState<number | undefined>(store.lat);
  const [lng, setLng] = useState<number | undefined>(store.lng);
  const [selectedPresetId, setSelectedPresetId] = useState(store.presetId);
  const [customCategory, setCustomCategory] = useState(store.category || '');
  const [coverUrl, setCoverUrl] = useState(store.coverUrl || '');

  // Magic Autofill
  const [magicQuery, setMagicQuery] = useState('');
  const [isSearchingMagic, setIsSearchingMagic] = useState(false);
  const [magicFound, setMagicFound] = useState(false);

  // "Describe what you do" smart matcher
  const [descriptionQuery, setDescriptionQuery] = useState('');
  const [smartSuggestions, setSmartSuggestions] = useState<IndustryPreset[]>([]);

  // Search filter for presets grid
  const [presetSearch, setPresetSearch] = useState('');

  // Slug availability check
  const [isSlugChecking, setIsSlugChecking] = useState(false);
  const [isSlugValid, setIsSlugValid] = useState(true);

  // Sync Google OAuth redirect params into onboarding store
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('auth') === 'google') {
      const email = params.get('email') || '';
      const userId = params.get('userId') || null;
      store.setAuthUser({ userId, email });
      store.setVerified(true);
      toast.success(`Signed in with Google (${email})`);
    }
  }, []);

  // Debounced slug check
  useEffect(() => {
    if (!slug) return;
    const clean = slug
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '')
      .replace(/^-+|-+$/g, '');

    setIsSlugChecking(true);
    const timeout = setTimeout(async () => {
      try {
        const available = await tenantService.isSlugAvailable(clean);
        setIsSlugValid(available);
      } catch (e) {
        setIsSlugValid(true);
      } finally {
        setIsSlugChecking(false);
      }
    }, 350);

    return () => clearTimeout(timeout);
  }, [slug]);

  // Update suggestions when user types business description
  useEffect(() => {
    if (descriptionQuery.trim().length > 1) {
      const matches = matchBusinessDescription(descriptionQuery);
      setSmartSuggestions(matches);
    } else {
      setSmartSuggestions([]);
    }
  }, [descriptionQuery]);

  // Magic autofill: extract real Google Maps coordinates / address when pasted
  const handleMagicAutofill = async () => {
    const raw = magicQuery.trim();
    if (!raw) return;
    setIsSearchingMagic(true);
    try {
      const parsed = parseCoordinatesFromMapsInput(raw);
      if (parsed) {
        setLat(parsed.lat);
        setLng(parsed.lng);
        const res = await fetch(`/api/location/geocode?lat=${parsed.lat}&lng=${parsed.lng}`);
        const data = res.ok ? await res.json() : null;
        if (data?.location?.address) setAddress(data.location.address);
        if (data?.location?.city) setCity(data.location.city);
        setMagicFound(true);
        toast.success(`Extracted exact location (${parsed.lat.toFixed(5)}, ${parsed.lng.toFixed(5)})!`);
        return;
      }

      const geoRes = await fetch(`/api/location/geocode?q=${encodeURIComponent(raw)}`);
      const geoData = geoRes.ok ? await geoRes.json() : null;
      if (geoData?.found && geoData.location) {
        setLat(geoData.location.lat);
        setLng(geoData.location.lng);
        if (geoData.location.address) setAddress(geoData.location.address);
        if (geoData.location.city) setCity(geoData.location.city);
        setMagicFound(true);
        toast.success(`Located "${geoData.location.address}" on map!`);
      } else {
        setStoreName(raw);
        setMagicFound(true);
        toast.info('Applied business name. Pin exact street below or paste Maps @lat,lng URL.');
      }
    } finally {
      setIsSearchingMagic(false);
    }
  };

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setStoreName(val);
    const generatedSlug = val
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 30);
    setSlug(generatedSlug || 'my-store');
  };

  const handleSelectPreset = (preset: IndustryPreset) => {
    setSelectedPresetId(preset.id);
    setCustomCategory(preset.label);
    store.applyPreset(preset);
    toast.info(`Selected preset: ${preset.label}`);
  };

  const handleUseCustomCategory = (label: string) => {
    const clean = label.trim();
    if (!clean) return;
    setSelectedPresetId('custom');
    setCustomCategory(clean);
    store.setIdentity({
      presetId: 'custom',
      category: clean,
      selectedModuleIds: ['catalog', 'ordering', 'payments', 'announcements', 'reviews', 'contact_chat'],
      sampleItems: [],
    });
    toast.success(`Custom category "${clean}" applied! Choose any modules next.`);
  };

  const handleContinue = () => {
    if (storeName.length < 2) {
      toast.error('Store name must be at least 2 characters');
      return;
    }
    if (!slug || !isSlugValid) {
      toast.error('Please choose a valid available subdomain');
      return;
    }

    store.setIdentity({
      storeName,
      slug,
      address,
      city,
      lat,
      lng,
      presetId: selectedPresetId,
      category: customCategory.trim() || store.category,
      coverUrl: coverUrl.trim(),
    });

    router.push('/onboarding/modules');
  };

  // Filtered presets
  const filteredPresets = INDUSTRY_PRESETS.filter(
    (p) =>
      p.label.toLowerCase().includes(presetSearch.toLowerCase()) ||
      p.searchKeywords.some((kw) => kw.includes(presetSearch.toLowerCase()))
  );

  if (subChecking || !subAllowed) {
    return (
      <div className="min-h-screen bg-[#F5F3EE] flex flex-col items-center justify-center p-8 gap-3 text-center">
        <div className="w-8 h-8 rounded-full border-2 border-[#0F0F0F] border-t-transparent animate-spin" />
        <span className="text-xs font-semibold text-[#5E5C56]">
          Verifying Snap Shopp membership...
        </span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F3EE] text-[#0F0F0F]">
      <header className="sticky top-0 z-30 bg-[#F5F3EE]/95 backdrop-blur border-b-[1.5px] border-[#0F0F0F]/15 px-4 sm:px-6 h-14 flex items-center justify-between">
        <Link href="/">
          <SnapShoppLogo size="sm" />
        </Link>
        <span className="px-3 py-1 rounded-full bg-white border-[1.5px] border-[#0F0F0F] text-[11px] font-bold">
          Builder • Step 1 / 3
        </span>
      </header>

      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 flex flex-col gap-6">
        {/* Step Progress Bar */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-[#0F0F0F]">Step 1 of 3: Business Identity</span>
            <span className="text-[#5E5C56]">33%</span>
          </div>
          <div className="w-full h-3 bg-white border-[1.5px] border-[#0F0F0F] rounded-full overflow-hidden p-0.5">
            <div className="h-full bg-[#C8F53C] rounded-full transition-all duration-300 w-1/3" />
          </div>
        </div>

        {/* Header */}
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-[#0F0F0F] tracking-tight">
            Tell us about your business
          </h1>
          <p className="text-xs sm:text-sm text-[#5E5C56] font-medium mt-1">
            We will customize your Snap Shopp storefront, terminology, and modules instantly.
          </p>
        </div>

        {/* Magic Autofill Input */}
        <div className="p-4 bg-[#D9D2FF] border-[1.5px] border-[#0F0F0F] rounded-[24px] flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#0F0F0F] flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#0F0F0F]" />
              <span>Magic Autofill (Paste Google Maps link or name)</span>
            </span>
            {magicFound && (
              <Badge variant="emerald" hasDot>
                Details found
              </Badge>
            )}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="e.g. maps.app.goo.gl/... or Fresh Cone Gelato"
              value={magicQuery}
              onChange={(e) => setMagicQuery(e.target.value)}
              className="flex-1 min-h-[42px] px-4 bg-white border-[1.5px] border-[#0F0F0F] rounded-full text-xs font-semibold text-[#0F0F0F] placeholder:text-[#8E8C84] outline-none"
            />
            <Button
              onClick={handleMagicAutofill}
              isLoading={isSearchingMagic}
              size="sm"
              variant="secondary"
            >
              Autofill
            </Button>
          </div>
        </div>

        {/* Store Name & Live Slug Preview */}
        <div className="flex flex-col gap-4">
          <Input
            label="Store / Business Name *"
            value={storeName}
            onChange={handleNameChange}
            placeholder="e.g. Fresh Cone Gelato"
          />

          {/* Live Subdomain Preview */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-bold text-[#0F0F0F]">Your Free PWA Store Link</label>
            <div className="flex items-center bg-white border-[1.5px] border-[#0F0F0F] rounded-full px-4 py-2.5 text-xs font-mono font-medium text-[#5E5C56]">
              <span className="text-[#0F0F0F] font-bold">{slug || 'yourstore'}</span>
              <span className="text-[#5E5C56]">.snapshopp.app</span>
              <div className="ml-auto flex items-center gap-1">
                {isSlugChecking ? (
                  <span className="text-[10px] text-[#5E5C56]">Checking...</span>
                ) : isSlugValid ? (
                  <span className="text-[#0F0F0F] bg-[#C8F53C] border border-[#0F0F0F] px-2 py-0.5 rounded-full flex items-center gap-1 font-sans text-[11px] font-bold">
                    <Check className="w-3 h-3" /> Available
                  </span>
                ) : (
                  <span className="text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full flex items-center gap-1 font-sans text-[11px] font-bold">
                    <AlertCircle className="w-3 h-3" /> Taken
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* "Describe what you do" Smart Matcher */}
        <div className="flex flex-col gap-2 p-4 bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px]">
          <label className="text-xs font-bold text-[#0F0F0F] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#0F0F0F]" />
            <span>Describe what you do in one line (any language)</span>
          </label>
          <input
            type="text"
            placeholder="e.g. bakery, clothing boutique, salon, or electronics repair"
            value={descriptionQuery}
            onChange={(e) => setDescriptionQuery(e.target.value)}
            className="w-full min-h-[42px] px-4 bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F]/25 rounded-full text-xs font-semibold text-[#0F0F0F] placeholder:text-[#8E8C84] outline-none focus:border-[#0F0F0F] focus:bg-white"
          />

          {smartSuggestions.length > 0 && (
            <div className="flex flex-col gap-1.5 mt-1">
              <span className="text-[11px] font-bold text-[#0F0F0F] uppercase">
                Top Smart Recommendations:
              </span>
              <div className="flex flex-col gap-1.5">
                {smartSuggestions.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => handleSelectPreset(p)}
                    className="flex items-center justify-between p-3 bg-[#C8F53C]/40 border-[1.5px] border-[#0F0F0F] rounded-2xl cursor-pointer hover:bg-[#C8F53C]/65 transition-all"
                  >
                    <div className="flex flex-col">
                      <span className="text-xs font-bold text-[#0F0F0F]">{p.label}</span>
                      <span className="text-[11px] text-[#5E5C56]">{p.description}</span>
                    </div>
                    <Button size="sm" variant="secondary">
                      Use this
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Business Type Preset Picker */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-[#0F0F0F]">
              Select Business Preset (40+ Pre-Configured)
            </label>
            <span className="text-[11px] font-bold text-[#5E5C56]">
              {filteredPresets.length} presets
            </span>
          </div>

          {/* Preset search */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-4 top-3 text-[#5E5C56]" />
            <input
              type="text"
              placeholder="Search cafe, salon, clinic, turf, plumber, gym..."
              value={presetSearch}
              onChange={(e) => setPresetSearch(e.target.value)}
              className="w-full min-h-[40px] pl-10 pr-4 bg-white border-[1.5px] border-[#0F0F0F] rounded-full text-xs font-medium text-[#0F0F0F] placeholder:text-[#8E8C84] outline-none"
            />
          </div>

          {/* Grid of presets */}
          <div className="max-h-60 overflow-y-auto grid grid-cols-1 gap-2 pr-1">
            {filteredPresets.map((p) => {
              const isSelected = selectedPresetId === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectPreset(p)}
                  className={`p-3 rounded-2xl border-[1.5px] text-left flex items-start gap-3 transition-all ${
                    isSelected
                      ? 'bg-[#C8F53C] border-[#0F0F0F]'
                      : 'bg-white border-[#0F0F0F]/20 hover:border-[#0F0F0F]'
                  }`}
                >
                  <div className={`w-8 h-8 rounded-xl border border-[#0F0F0F] flex items-center justify-center flex-shrink-0 font-bold text-xs ${isSelected ? 'bg-[#0F0F0F] text-[#C8F53C]' : 'bg-[#F5F3EE] text-[#0F0F0F]'}`}>
                    {p.label.slice(0, 1)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#0F0F0F] truncate">
                        {p.label}
                      </span>
                      {isSelected && (
                        <CheckCircle2 className="w-4 h-4 text-[#0F0F0F] flex-shrink-0 ml-1" />
                      )}
                    </div>
                    <p className="text-[11px] text-[#5E5C56] truncate mt-0.5">
                      {p.description}
                    </p>
                  </div>
                </button>
              );
            })}

            {filteredPresets.length === 0 && presetSearch.trim() && (
              <button
                type="button"
                onClick={() => handleUseCustomCategory(presetSearch)}
                className="p-3 rounded-2xl border-[1.5px] border-[#0F0F0F] bg-[#C8F53C] text-left flex items-center justify-between gap-2"
              >
                <div>
                  <div className="text-xs font-bold text-[#0F0F0F]">
                    Use Custom Category: &ldquo;{presetSearch.trim()}&rdquo;
                  </div>
                  <div className="text-[11px] text-[#0F0F0F]/75">
                    Start with Catalog, Ordering &amp; Custom Menu Categories
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-[#0F0F0F] text-[#C8F53C] text-xs font-bold shrink-0">
                  Use →
                </span>
              </button>
            )}
          </div>

          {/* Custom Category Fallback Input */}
          <div className="p-3.5 bg-[#EDE9DE] border-[1.5px] border-[#0F0F0F]/25 rounded-2xl flex flex-col gap-2">
            <label className="text-[11px] font-bold uppercase tracking-wider text-[#0F0F0F]">
              Not in templates? Enter Custom Business Category
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                placeholder="e.g. Ice Cream Shop, Juice Bar, Sweet Mart..."
                className="flex-1 min-h-[38px] px-3.5 bg-white border-[1.5px] border-[#0F0F0F]/30 rounded-full text-xs font-semibold text-[#0F0F0F] outline-none focus:border-[#0F0F0F]"
              />
              <Button
                type="button"
                size="sm"
                variant={selectedPresetId === 'custom' ? 'primary' : 'outline'}
                onClick={() => handleUseCustomCategory(customCategory)}
              >
                {selectedPresetId === 'custom' ? 'Custom Active ✓' : 'Set Custom'}
              </Button>
            </div>
          </div>
        </div>

        {/* Address & Exact Map Pin */}
        <div className="flex flex-col gap-3">
          <label className="text-xs font-bold text-[#0F0F0F]">Business Address &amp; Exact Map Pin</label>
          <Input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Street address or landmark (e.g. MG Road, Ghatkopar West)"
          />
          <Input
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="City (e.g. Mumbai, Bengaluru, Pune)"
          />
          <ExactLocationPicker
            businessName={storeName}
            address={address}
            city={city}
            lat={lat}
            lng={lng}
            onChange={(next) => {
              if (next.address !== undefined) setAddress(next.address);
              if (next.city !== undefined) setCity(next.city);
              if ('lat' in next) setLat(next.lat);
              if ('lng' in next) setLng(next.lng);
            }}
          />
        </div>

        <ImageUploadField
          label="Storefront Cover Photo or Promo Video (stored in Cloud Storage)"
          value={coverUrl}
          onChange={setCoverUrl}
          folder="covers"
          compact
          allowVideo
        />

        {/* Floating Continue CTA */}
        <div className="pt-4">
          <Button
            onClick={handleContinue}
            variant="primary"
            className="w-full min-h-[50px] justify-between"
          >
            <span>Save &amp; Choose Modules</span>
            <span>Step 2 of 3 →</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
