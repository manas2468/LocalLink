'use client';

// ============================================================
// LocalLink — Screen 6: Complete Multi-Module Customer Storefront
// Route: /store/[slug]
// ============================================================

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { getBookingService } from '@/lib/services/factory';
import { useCartStore } from '@/stores/cartStore';
import { createTerminologyHelper } from '@/lib/i18n/terminology';
import { createCartBookingItem, createCartProductItem } from '@/lib/engines/order';
import { TimeSlot } from '@/lib/engines/availability';
import { computeOpenStatus } from '@/lib/services/discovery';
import { MODULE_REGISTRY } from '@/lib/modules/registry';
import { isCustomModuleConfig } from '@/lib/modules/custom-builder';
import { resolveModuleConfig } from '@/lib/modules/defaults';
import { isVideoAssetUrl } from '@/lib/utils/media';
import { formatCurrency } from '@/lib/utils/cn';
import { buildGoogleMapsDirectionsUrl } from '@/lib/utils/location';
import { toast } from '@/stores/toastStore';
import {
  Addon,
  LoyaltyProgram,
  Product,
  Resource,
  Review,
  Tenant,
  TenantModule,
} from '@/types';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  Download,
  Globe,
  MapPin,
  Megaphone,
  MessageCircle,
  Minus,
  Navigation,
  Plus,
  Share2,
  Star,
  Truck,
  X,
} from 'lucide-react';
import {
  ContactAndCapabilitiesFooter,
  CustomStorefrontModulesSection,
  EngagementModulesSection,
  EnquiryAndFormsSection,
  ExtraCapabilityModulesSection,
  QueueTokenSection,
  RentalsClassesPassesSection,
  ReviewsInteractiveSection,
  StaffAppointmentsSection,
  TableReservationSection,
} from '@/components/store/StorefrontModules';

export default function StorefrontPage({ params }: { params: { slug: string } }) {
  const router = useRouter();
  const bookingService = getBookingService();
  const cartStore = useCartStore();

  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [tenantModules, setTenantModules] = useState<TenantModule[]>([]);
  const [enabledModuleIds, setEnabledModuleIds] = useState<string[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [selectedResourceIdx, setSelectedResourceIdx] = useState(0);
  const [products, setProducts] = useState<Product[]>([]);
  const [menuCategories, setMenuCategories] = useState<string[]>([]);
  const [selectedMenuCat, setSelectedMenuCat] = useState<string>('All');
  const [addons, setAddons] = useState<Addon[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loyaltyProgram, setLoyaltyProgram] = useState<LoyaltyProgram | null>(null);
  const [announcements, setAnnouncements] = useState<{ id: string; title: string }[]>([]);
  const [activeTab, setActiveTab] = useState<'all' | 'book' | 'catalog' | 'more'>('all');
  const [lang, setLang] = useState<'en' | 'hi'>('en');

  // Booking widget state
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [selectedDuration, setSelectedDuration] = useState(1);
  const [availableSlots, setAvailableSlots] = useState<TimeSlot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<string | null>('11:30');
  const [selectedAddons, setSelectedAddons] = useState<Record<string, boolean>>({});

  // PWA install banner state
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallBanner, setShowInstallBanner] = useState(true);
  const [isIos, setIsIos] = useState(false);
  const [showIosInstructions, setShowIosInstructions] = useState(false);

  useEffect(() => {
    cartStore.initCart(params.slug);

    async function loadStorefront() {
      try {
        const res = await fetch(`/api/stores/${encodeURIComponent(params.slug)}`, {
          cache: 'no-store',
        });
        if (!res.ok) {
          setNotFound(true);
          return;
        }
        const data = await res.json();
        const t: Tenant = data.tenant;
        const mods: TenantModule[] = data.modules || [];
        const activeIds = mods.filter((m) => m.enabled).map((m) => m.module_id);

        setTenant(t);
        setTenantModules(mods);
        setEnabledModuleIds(activeIds.length > 0 ? activeIds : ['bookings', 'catalog', 'ordering', 'contact_chat']);
        setResources(data.resources || []);
        setProducts(data.products || []);
        const cats: string[] = Array.isArray(data.categories)
          ? data.categories
          : Array.from(new Set((data.products || []).map((p: Product) => p.category).filter(Boolean)));
        setMenuCategories(cats);
        setAddons(data.addons || []);
        setReviews(data.reviews || []);
        setLoyaltyProgram(data.loyaltyProgram || null);
        setAnnouncements(data.announcements || []);

        if (typeof document !== 'undefined') {
          document.title = `${t.name} — Book & Order Directly`;
          let manifestEl = document.querySelector('link[rel="manifest"]') as HTMLLinkElement | null;
          if (!manifestEl) {
            manifestEl = document.createElement('link');
            manifestEl.rel = 'manifest';
            document.head.appendChild(manifestEl);
          }
          manifestEl.href = `/manifest/${encodeURIComponent(t.slug)}`;
        }

        if (data.addons && data.addons.length > 0) {
          setSelectedAddons({ [data.addons[0].id]: true });
        }
      } catch {
        setNotFound(true);
      }
    }

    loadStorefront();

    const handleBeforeInstall = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowInstallBanner(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    const isIosDevice = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
    setIsIos(isIosDevice);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    };
  }, [params.slug]);

  const activeResource = resources[selectedResourceIdx] || resources[0];

  useEffect(() => {
    if (!tenant || !enabledModuleIds.includes('bookings') || !activeResource) return;

    async function fetchSlots() {
      const slots = await bookingService.getAvailableSlots({
        tenantId: tenant!.id,
        resourceId: activeResource.id,
        date: selectedDate,
        durationHours: selectedDuration,
      });
      setAvailableSlots(slots);
      if (slots.length > 0 && (!selectedSlot || !slots.some((s) => s.time === selectedSlot && s.available))) {
        const firstFree = slots.find((s) => s.available);
        if (firstFree) setSelectedSlot(firstFree.time);
      }
    }

    fetchSlots();
  }, [tenant, selectedDate, selectedDuration, activeResource, enabledModuleIds]);

  if (notFound) {
    return (
      <div className="min-h-screen bg-[#F5F3EE] flex flex-col items-center justify-center p-8 text-center gap-3">
        <h1 className="font-display font-extrabold text-2xl text-[#0F0F0F]">Storefront Not Found</h1>
        <p className="text-xs text-[#5E5C56] max-w-sm">
          We couldn&apos;t find a business with slug <code className="font-mono">{params.slug}</code>.
        </p>
        <Link
          href="/"
          className="px-5 py-2.5 rounded-full bg-[#C8F53C] border-[1.5px] border-[#0F0F0F] text-[#0F0F0F] text-xs font-bold hover:bg-[#D5FF52]"
        >
          Back to Snap Shopp Directory
        </Link>
      </div>
    );
  }

  if (!tenant) {
    return (
      <div className="min-h-screen bg-[#F5F3EE] flex flex-col items-center justify-center p-8 text-center gap-3">
        <div className="w-10 h-10 rounded-full border-2 border-[#0F0F0F] border-t-transparent animate-spin" />
        <span className="text-xs font-semibold text-[#5E5C56]">Loading {params.slug} storefront...</span>
      </div>
    );
  }

  const t = createTerminologyHelper(tenant.terminology);
  const openInfo = computeOpenStatus(tenant);
  const brandColor = tenant.brand_color || '#4F46E5';

  const handleAddBookingToCart = () => {
    if (!selectedSlot || !activeResource) {
      toast.error('Please select an available time slot');
      return;
    }

    const chosenAddonsList = addons
      .filter((a) => selectedAddons[a.id])
      .map((a) => ({ id: a.id, name: a.name, price: a.price }));

    const item = createCartBookingItem({
      resource: activeResource,
      date: selectedDate,
      timeSlot: selectedSlot,
      durationHours: selectedDuration,
      addons: chosenAddonsList,
    });

    cartStore.addItem(item);
    toast.success(`Added ${activeResource.name} (${selectedSlot}) to cart!`);
  };

  const handleAddProductToCart = (prod: Product) => {
    cartStore.addItem(createCartProductItem(prod, 1));
    toast.success(`Added ${prod.name} to cart!`);
  };

  const cartItemCount = cartStore.items.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = cartStore.items.reduce((sum, item) => {
    let itemTotal = item.unit_price * item.quantity;
    if (item.details?.addons) {
      for (const a of item.details.addons) {
        itemTotal += a.price * item.quantity;
      }
    }
    return sum + itemTotal;
  }, 0);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') setShowInstallBanner(false);
      setDeferredPrompt(null);
    } else if (isIos) {
      setShowIosInstructions(true);
    } else {
      toast.info('Open your browser menu and tap "Install App" or "Add to Home Screen"');
    }
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: tenant.name, url: shareUrl });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    await navigator.clipboard.writeText(shareUrl);
    toast.success('Storefront link copied!');
  };

  const datePills = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const dateStr = d.toISOString().slice(0, 10);
    const dayName = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString('en-US', { weekday: 'short' });
    return { dateStr, dayName, dayNumber: d.getDate() };
  });

  const announcementCfg = resolveModuleConfig(tenantModules, 'announcements', tenant);
  const catalogCfg = resolveModuleConfig(tenantModules, 'catalog', tenant);
  const orderingCfg = resolveModuleConfig(tenantModules, 'ordering', tenant);
  const deliveryCfg = resolveModuleConfig(modulesOrFallback(), 'delivery', tenant);
  const multiLangCfg = resolveModuleConfig(modulesOrFallback(), 'multilingual', tenant);
  const inventoryCfg = resolveModuleConfig(modulesOrFallback(), 'inventory', tenant);

  function modulesOrFallback() {
    return tenantModules;
  }

  const showBookings = enabledModuleIds.includes('bookings') && resources.length > 0;
  const showCatalog =
    enabledModuleIds.includes('catalog') ||
    enabledModuleIds.includes('ordering') ||
    products.length > 0;
  const canOrder = enabledModuleIds.includes('ordering') || enabledModuleIds.includes('catalog');
  const showPrices = catalogCfg.show_prices !== false;
  const orderCtaLabel = orderingCfg.order_cta_label || '+ Add';

  return (
    <div className="min-h-screen bg-[#F5F3EE] text-[#0F0F0F] pb-28">
      {/* Snap Shopp Attribution Top Strip (Site.dc.html style) */}
      <div className="bg-[#0F0F0F] text-[#F5F3EE] text-center text-xs font-medium px-4 py-2">
        This website is made with{' '}
        <Link href="/" className="text-[#C8F53C] font-bold hover:underline">
          Snap Shopp
        </Link>
      </div>

      {/* PWA Install Banner */}
      {showInstallBanner && (
        <div className="bg-[#C8F53C] border-b-[1.5px] border-[#0F0F0F] px-4 py-2.5 text-[#0F0F0F] flex items-center justify-between text-xs font-semibold">
          <div className="max-w-5xl w-full mx-auto flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 truncate">
              <Download className="w-4 h-4 shrink-0" />
              <span className="truncate">
                Install <b>{tenant.name}</b> app for offline access &amp; instant bookings
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleInstallClick}
                className="px-3 py-1 bg-[#0F0F0F] text-[#C8F53C] rounded-full text-xs font-bold"
              >
                Install
              </button>
              <button
                type="button"
                onClick={() => setShowInstallBanner(false)}
                aria-label="Dismiss install banner"
                className="p-1 opacity-80 hover:opacity-100"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top Sticky Storefront Navbar */}
      <header className="sticky top-0 z-30 bg-[#F5F3EE]/95 backdrop-blur-md border-b-[1.5px] border-[#0F0F0F]">
        <div className="max-w-5xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
            <Link
              href="/"
              className="p-1.5 sm:p-2 rounded-full border-[1.5px] border-[#0F0F0F] bg-white hover:bg-[#EDE9DE] text-[#0F0F0F] shrink-0"
              title="Back to Snap Shopp Directory"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div
              style={{ backgroundColor: brandColor }}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full border-[1.5px] border-[#0F0F0F] text-white font-display font-bold text-xs sm:text-sm flex items-center justify-center shrink-0 overflow-hidden"
            >
              {tenant.logo_url ? (
                <img src={tenant.logo_url} alt={tenant.name} className="w-full h-full object-cover" />
              ) : (
                tenant.name.charAt(0).toUpperCase()
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-display font-bold text-xs sm:text-sm text-[#0F0F0F] truncate">
                {tenant.name}
              </div>
              <div className="text-[10px] sm:text-[11px] text-[#55554F] truncate">
                {tenant.category} • {tenant.city}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {enabledModuleIds.includes('multilingual') && (
              <button
                type="button"
                onClick={() => {
                  const supported: string[] = Array.isArray(multiLangCfg.supported_languages)
                    ? multiLangCfg.supported_languages
                    : ['en', 'hi'];
                  const next = lang === 'en' ? (supported.find((l) => l !== 'en') || 'hi') : 'en';
                  setLang(next as any);
                  toast.info(
                    next !== 'en'
                      ? multiLangCfg.tagline_hi || 'Language switched (हिन्दी)'
                      : 'Language switched to English'
                  );
                }}
                className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full border-[1.5px] border-[#0F0F0F] bg-white text-[11px] sm:text-xs font-bold text-[#0F0F0F] hover:bg-[#EDE9DE]"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>{lang.toUpperCase()}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleShare}
              className="p-1.5 sm:p-2 rounded-full border-[1.5px] border-[#0F0F0F] bg-white hover:bg-[#EDE9DE] text-[#0F0F0F]"
              title="Share Storefront"
            >
              <Share2 className="w-4 h-4" />
            </button>

            <a
              href={`https://wa.me/${(tenant.whatsapp_number || tenant.phone).replace(/\D/g, '')}?text=Hi%20${encodeURIComponent(tenant.name)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 bg-[#C8F53C] text-[#0F0F0F] border-[1.5px] border-[#0F0F0F] rounded-full text-xs font-bold hover:bg-[#b8e62c]"
              aria-label="WhatsApp"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">WhatsApp</span>
            </a>
          </div>
        </div>
      </header>

      {/* Main Responsive Container */}
      <main className="max-w-5xl mx-auto px-3 sm:px-6 py-4 sm:py-5 flex flex-col gap-5 sm:gap-6">
        {/* Hero Cover Card — Clean Responsive Split That Never Clips on Small Phones */}
        <div className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] sm:rounded-[28px] overflow-hidden">
          <div className="relative w-full h-40 sm:h-60 bg-[#EDE9DE]">
            {isVideoAssetUrl(tenant.cover_url) ? (
              <video
                src={tenant.cover_url}
                autoPlay
                muted
                loop
                playsInline
                className="w-full h-full object-cover"
              />
            ) : (
              <img
                src={
                  tenant.cover_url ||
                  'https://images.unsplash.com/photo-1556740738-b6a63e27c4df?w=800&auto=format&fit=crop'
                }
                alt={tenant.name}
                className="w-full h-full object-cover"
              />
            )}
            <div className="absolute inset-0 bg-slate-900/20" />
            <div className="absolute top-3 right-3 flex items-center gap-1.5">
              <Badge variant={openInfo.isOpenNow ? 'emerald' : 'orange'} hasDot>
                {openInfo.label}
              </Badge>
            </div>
          </div>

          <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
            <div className="flex items-start gap-3 min-w-0">
              <div
                style={{ backgroundColor: brandColor }}
                className="w-12 h-12 sm:w-16 sm:h-16 -mt-8 sm:-mt-10 relative z-10 rounded-2xl border-[2px] border-[#0F0F0F] shadow-sm flex items-center justify-center text-white font-display font-extrabold text-xl sm:text-2xl shrink-0 overflow-hidden bg-white"
              >
                {tenant.logo_url ? (
                  <img src={tenant.logo_url} alt={tenant.name} className="w-full h-full object-cover" />
                ) : (
                  tenant.name.charAt(0).toUpperCase()
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="px-2 py-0.5 rounded-full bg-[#F5F3EE] border border-[#0F0F0F]/25 text-[#0F0F0F] text-[10px] sm:text-[11px] font-bold">
                    {tenant.category}
                  </span>
                  {tenant.approval_status === 'pending' && (
                    <span className="px-2 py-0.5 rounded-full bg-orange-500 text-white text-[10px] font-bold">
                      Pending Admin Approval
                    </span>
                  )}
                </div>
                <h1 className="font-display font-extrabold text-lg sm:text-2xl text-[#0F0F0F] leading-tight mt-1 break-words">
                  {tenant.name}
                </h1>
                <div className="flex items-center gap-2 text-xs text-[#55554F] mt-1 flex-wrap">
                  {reviews.length > 0 || (tenant.reviews_count ?? 0) > 0 ? (
                    <>
                      <span className="flex items-center gap-1 font-bold text-[#0F0F0F]">
                        <Star className="w-3.5 h-3.5 text-orange-500 fill-orange-500" />
                        {tenant.rating ??
                          (reviews.length > 0
                            ? (
                                reviews.reduce((sum, r) => sum + Number(r.rating || 5), 0) /
                                reviews.length
                              ).toFixed(1)
                            : '0.0')}
                      </span>
                      <span>({tenant.reviews_count ?? reviews.length} reviews)</span>
                      {(tenant.address || tenant.city) && <span>•</span>}
                    </>
                  ) : null}
                  {(tenant.address || tenant.city) && (
                    <span className="leading-snug">
                      {[tenant.address, tenant.city].filter(Boolean).join(', ')}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap shrink-0">
              <a
                href="#mod-contact"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border-[1.5px] border-[#0F0F0F] text-[#0F0F0F] text-xs font-bold hover:bg-[#EDE9DE] transition-colors"
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>Exact Map</span>
              </a>
              <a
                href={buildGoogleMapsDirectionsUrl({
                  lat: tenant.lat,
                  lng: tenant.lng,
                  name: tenant.name,
                  address: tenant.address,
                  city: tenant.city,
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#C8F53C] border-[1.5px] border-[#0F0F0F] text-[#0F0F0F] text-xs font-bold hover:bg-[#b8e62c] transition-colors"
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>Directions</span>
              </a>
            </div>
          </div>

          {/* Active Modules Bar */}
          <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mr-1">
                Active Capabilities ({enabledModuleIds.length}):
              </span>
              {enabledModuleIds.slice(0, 6).map((mid) => {
                const modObj = tenantModules.find((m) => m.module_id === mid);
                const label =
                  MODULE_REGISTRY[mid]?.name ||
                  (modObj && isCustomModuleConfig(modObj.config) ? modObj.config.name : mid);
                return (
                  <span
                    key={mid}
                    className="px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-slate-700"
                  >
                    {label}
                  </span>
                );
              })}
              {enabledModuleIds.length > 6 && (
                <span className="text-[11px] font-bold text-indigo-600">
                  +{enabledModuleIds.length - 6} more
                </span>
              )}
            </div>

            {tenant.price_starting && (
              <span className="text-xs font-extrabold text-indigo-700">
                {tenant.price_starting}
              </span>
            )}
          </div>
        </div>

        {/* ANNOUNCEMENTS BANNER */}
        {(enabledModuleIds.includes('announcements') || announcements.length > 0) && (
          <div className="bg-orange-50 border border-orange-200 rounded-2xl px-4 py-3 flex items-center gap-3">
            <Megaphone className="w-5 h-5 text-orange-600 shrink-0" />
            <p className="text-xs font-bold text-orange-950">
              {announcements[0]?.title ||
                announcementCfg.banner_text ||
                `Special Direct Offer at ${tenant.name}: Book or order directly with 0% extra platform fees!`}
            </p>
          </div>
        )}

        {enabledModuleIds.includes('multilingual') && lang !== 'en' && multiLangCfg.tagline_hi && (
          <div className="bg-indigo-50 border border-indigo-200 rounded-2xl px-4 py-2.5 text-xs font-bold text-indigo-900">
            {multiLangCfg.tagline_hi}
          </div>
        )}

        {/* Section Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {(
            [
              { key: 'all', label: 'All Sections' },
              ...(showBookings || enabledModuleIds.includes('staff_services')
                ? [{ key: 'book' as const, label: t('bookings') }]
                : []),
              ...(showCatalog ? [{ key: 'catalog' as const, label: t('menu') }] : []),
              { key: 'more', label: 'Map, Services & Contact' },
            ] as { key: 'all' | 'book' | 'catalog' | 'more'; label: string }[]
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`px-4 py-2 rounded-full text-xs font-bold border-[1.5px] border-[#0F0F0F] transition-all whitespace-nowrap ${
                activeTab === tab.key
                  ? 'bg-[#0F0F0F] text-[#C8F53C]'
                  : 'bg-white text-[#0F0F0F] hover:bg-[#EDE9DE]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* BOOKINGS SECTION */}
        {showBookings && (activeTab === 'all' || activeTab === 'book') && activeResource && (
          <section className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="font-display font-bold text-lg text-slate-900 flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-indigo-600" />
                  <span>Book {activeResource.name}</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">{activeResource.description}</p>
              </div>
              <span className="text-sm font-extrabold text-indigo-700 tabular-nums shrink-0">
                {formatCurrency(activeResource.rate, tenant.currency)} / {activeResource.rate_unit || 'hr'}
              </span>
            </div>

            {/* Multi-Resource Selector */}
            {resources.length > 1 && (
              <div className="flex gap-2 flex-wrap">
                {resources.map((res, idx) => (
                  <button
                    key={res.id}
                    type="button"
                    onClick={() => setSelectedResourceIdx(idx)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                      selectedResourceIdx === idx
                        ? 'bg-indigo-50 border-indigo-600 text-indigo-700'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    {res.name} ({formatCurrency(res.rate, tenant.currency)})
                  </button>
                ))}
              </div>
            )}

            {/* Date Pills */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Select Date
              </span>
              <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                {datePills.map((p) => {
                  const isSelected = selectedDate === p.dateStr;
                  return (
                    <button
                      key={p.dateStr}
                      type="button"
                      onClick={() => setSelectedDate(p.dateStr)}
                      className={`flex flex-col items-center px-3.5 py-2 rounded-2xl border-[1.5px] text-xs font-bold transition-all min-w-[68px] ${
                        isSelected
                          ? 'bg-[#0F0F0F] border-[#0F0F0F] text-[#C8F53C]'
                          : 'bg-[#F5F3EE] border-[#0F0F0F]/20 text-[#0F0F0F] hover:border-[#0F0F0F]'
                      }`}
                    >
                      <span className="text-[10px] font-medium opacity-90">{p.dayName}</span>
                      <span className="text-sm font-bold">{p.dayNumber}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Duration & Time Slots */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
              <div className="md:col-span-4 flex flex-col gap-2">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Duration
                </span>
                <div className="flex gap-2 flex-wrap">
                  {[1, 2, 3, 4].map((hrs) => (
                    <button
                      key={hrs}
                      type="button"
                      onClick={() => setSelectedDuration(hrs)}
                      className={`px-3.5 py-2 rounded-full text-xs font-bold border-[1.5px] transition-all ${
                        selectedDuration === hrs
                          ? 'bg-[#C8F53C] border-[#0F0F0F] text-[#0F0F0F]'
                          : 'bg-[#F5F3EE] border-[#0F0F0F]/20 text-[#0F0F0F] hover:border-[#0F0F0F]'
                      }`}
                    >
                      {hrs} hr
                    </button>
                  ))}
                </div>
              </div>

              <div className="md:col-span-8 flex flex-col gap-2">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Available Time Slots
                </span>
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
                  {availableSlots.map((slot) => {
                    const isSelected = selectedSlot === slot.time;
                    return (
                      <button
                        key={slot.time}
                        type="button"
                        disabled={!slot.available}
                        onClick={() => setSelectedSlot(slot.time)}
                        className={`py-2 px-2 rounded-full text-xs font-semibold text-center border-[1.5px] transition-all ${
                          !slot.available
                            ? 'bg-[#EDE9DE] border-[#0F0F0F]/10 text-[#8E8C84] line-through cursor-not-allowed'
                            : isSelected
                            ? 'bg-[#0F0F0F] border-[#0F0F0F] text-[#C8F53C] font-bold'
                            : 'bg-white border-[#0F0F0F]/20 text-[#0F0F0F] hover:border-[#0F0F0F]'
                        }`}
                      >
                        {slot.displayTime}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Add-ons */}
            {enabledModuleIds.includes('addons') && addons.length > 0 && (
              <div className="flex flex-col gap-2 pt-3 border-t border-slate-100">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Optional Add-ons
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {addons.map((addon) => {
                    const isChecked = !!selectedAddons[addon.id];
                    return (
                      <label
                        key={addon.id}
                        className="flex items-center justify-between p-3 bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F]/20 rounded-2xl cursor-pointer hover:border-[#0F0F0F] transition-all select-none"
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) =>
                              setSelectedAddons({
                                ...selectedAddons,
                                [addon.id]: e.target.checked,
                              })
                            }
                            className="w-4 h-4 accent-[#0F0F0F] rounded cursor-pointer"
                          />
                          <div className="flex flex-col">
                            <span className="text-xs font-bold text-[#0F0F0F]">{addon.name}</span>
                            <span className="text-[11px] text-[#5E5C56]">{addon.description}</span>
                          </div>
                        </div>
                        <span className="text-xs font-bold text-[#0F0F0F] whitespace-nowrap ml-2">
                          +{formatCurrency(addon.price, tenant.currency)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <Button onClick={handleAddBookingToCart} variant="primary" className="w-full justify-between min-h-[46px]">
              <span>Add {t('booking')} to Cart</span>
              <span className="font-mono">
                {formatCurrency(
                  activeResource.rate * selectedDuration +
                    addons
                      .filter((a) => selectedAddons[a.id])
                      .reduce((sum, a) => sum + a.price, 0),
                  tenant.currency
                )}
              </span>
            </Button>
          </section>
        )}

        {/* STAFF APPOINTMENTS */}
        {enabledModuleIds.includes('staff_services') && (activeTab === 'all' || activeTab === 'book') && (
          <StaffAppointmentsSection
            tenant={tenant}
            enabledModuleIds={enabledModuleIds}
            modules={tenantModules}
            onAddCartItem={cartStore.addItem}
          />
        )}

        {/* TABLE RESERVATIONS */}
        {enabledModuleIds.includes('table_reservations') && (activeTab === 'all' || activeTab === 'book') && (
          <TableReservationSection
            tenant={tenant}
            enabledModuleIds={enabledModuleIds}
            modules={tenantModules}
            onAddCartItem={cartStore.addItem}
          />
        )}

        {/* RENTALS / CLASSES / PASSES / MEMBERSHIPS */}
        {(activeTab === 'all' || activeTab === 'book' || activeTab === 'more') && (
          <RentalsClassesPassesSection
            tenant={tenant}
            enabledModuleIds={enabledModuleIds}
            modules={tenantModules}
            onAddCartItem={cartStore.addItem}
          />
        )}

        {/* WALK-IN QUEUE TOKENS */}
        {enabledModuleIds.includes('queue_tokens') && (activeTab === 'all' || activeTab === 'more') && (
          <QueueTokenSection tenant={tenant} modules={tenantModules} />
        )}

        {/* PRODUCTS & MENU CATALOG WITH CATEGORIES */}
        {showCatalog && (activeTab === 'all' || activeTab === 'catalog') && (
          <section className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-5 sm:p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h2 className="font-display font-bold text-lg text-slate-900">
                  {t('menu')} ({products.length})
                </h2>
                <p className="text-xs text-slate-500">
                  {catalogCfg.subtitle || 'Direct ordering & pickup with zero commission markups.'}
                </p>
              </div>
              {enabledModuleIds.includes('delivery') && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                  <Truck className="w-3.5 h-3.5" />
                  {deliveryCfg.badge_text || 'Local Delivery Available'} • {deliveryCfg.eta_text || '30–45 mins'}
                  {Number(deliveryCfg.default_fee_inr ?? 40) > 0
                    ? ` (Free above ₹${deliveryCfg.free_over_inr ?? 500})`
                    : ' (Free)'}
                </span>
              )}
            </div>

            {products.length === 0 && (
              <div className="p-5 bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F]/20 rounded-2xl text-center text-xs text-[#5E5C56]">
                Menu &amp; catalog is active! Store owner can add custom categories and items in{' '}
                <Link href={`/admin/live?slug=${tenant.slug}`} className="font-bold text-[#0F0F0F] underline">
                  Merchant Portal → Services &amp; Menu
                </Link>
                .
              </div>
            )}

            {/* Menu Category Tabs */}
            {menuCategories.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                <button
                  type="button"
                  onClick={() => setSelectedMenuCat('All')}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold border-[1.5px] border-[#0F0F0F] transition-all shrink-0 ${
                    selectedMenuCat === 'All'
                      ? 'bg-[#0F0F0F] text-[#C8F53C]'
                      : 'bg-[#F5F3EE] text-[#0F0F0F] hover:bg-[#EDE9DE]'
                  }`}
                >
                  All ({products.length})
                </button>
                {menuCategories.map((cat) => {
                  const count = products.filter((p) => (p.category || 'General') === cat).length;
                  if (count === 0) return null;
                  const active = selectedMenuCat === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedMenuCat(cat)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold border-[1.5px] border-[#0F0F0F] transition-all shrink-0 ${
                        active
                          ? 'bg-[#0F0F0F] text-[#C8F53C]'
                          : 'bg-[#F5F3EE] text-[#0F0F0F] hover:bg-[#EDE9DE]'
                      }`}
                    >
                      {cat} ({count})
                    </button>
                  );
                })}
              </div>
            )}

            {/* Grouped Category Sections */}
            <div className="flex flex-col gap-5">
              {(selectedMenuCat === 'All'
                ? Array.from(
                    new Set([
                      ...menuCategories,
                      ...products.map((p) => p.category || 'General'),
                    ])
                  )
                : [selectedMenuCat]
              ).map((cat) => {
                const catProducts = products.filter((p) => (p.category || 'General') === cat);
                if (catProducts.length === 0) return null;

                return (
                  <div key={cat} className="flex flex-col gap-2.5">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                      <h3 className="font-display font-bold text-sm text-slate-900">{cat}</h3>
                      <span className="text-[11px] font-bold text-slate-400">
                        {catProducts.length} {catProducts.length === 1 ? 'item' : 'items'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {catProducts.map((prod) => {
                        const cartItem = cartStore.items.find((i) => i.reference_id === prod.id);
                        const qtyInCart = cartItem ? cartItem.quantity : 0;
                        const isOut = prod.stock_status === 'out_of_stock';

                        return (
                          <div
                            key={prod.id}
                            className="p-3.5 bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F]/20 rounded-2xl flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              {prod.image_url && (
                                <img
                                  src={prod.image_url}
                                  alt={prod.name}
                                  className="w-16 h-16 rounded-xl object-cover border-[1.5px] border-[#0F0F0F] shrink-0"
                                />
                              )}
                              <div className="flex flex-col min-w-0">
                                <span className="text-xs font-bold text-[#0F0F0F] truncate">
                                  {prod.name}
                                </span>
                                {prod.description && (
                                  <span className="text-[11px] text-[#5E5C56] line-clamp-2">
                                    {prod.description}
                                  </span>
                                )}
                                <div className="flex items-center gap-2 mt-1">
                                  {showPrices && (
                                    <span className="text-xs font-extrabold text-[#0F0F0F] tabular-nums">
                                      {formatCurrency(prod.price, tenant.currency)}
                                    </span>
                                  )}
                                  {isOut ? (
                                    <span className="text-[10px] font-bold text-red-700 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded-full">
                                      Sold Out
                                    </span>
                                  ) : (
                                    enabledModuleIds.includes('inventory') && inventoryCfg.show_stock_badge !== false && (
                                      <span className="text-[10px] font-bold text-[#0F0F0F] bg-[#BFF0D4] border border-[#0F0F0F] px-2 py-0.5 rounded-full">
                                        {prod.stock_count > 0 && prod.stock_count <= Number(inventoryCfg.low_stock_threshold ?? 5)
                                          ? `Only ${prod.stock_count} left`
                                          : 'In Stock'}
                                      </span>
                                    )
                                  )}
                                </div>
                              </div>
                            </div>

                            {canOrder && !isOut && (
                              <div className="shrink-0">
                                {qtyInCart === 0 ? (
                                  <button
                                    type="button"
                                    onClick={() => handleAddProductToCart(prod)}
                                    className="px-3 sm:px-4 py-1.5 sm:py-2 bg-[#C8F53C] border-[1.5px] border-[#0F0F0F] text-[#0F0F0F] rounded-full text-xs font-bold hover:bg-[#D5FF52] active:scale-95 transition-all whitespace-nowrap"
                                  >
                                    {orderCtaLabel}
                                  </button>
                                ) : (
                                  <div className="flex items-center bg-white border-[1.5px] border-[#0F0F0F] rounded-full px-1.5 py-1">
                                    <button
                                      type="button"
                                      onClick={() => cartStore.updateQuantity(cartItem!.id, qtyInCart - 1)}
                                      className="w-6 h-6 flex items-center justify-center text-[#0F0F0F] font-bold"
                                    >
                                      <Minus className="w-3 h-3" />
                                    </button>
                                    <span className="w-6 text-center text-xs font-bold text-[#0F0F0F]">
                                      {qtyInCart}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => cartStore.updateQuantity(cartItem!.id, qtyInCart + 1)}
                                      className="w-6 h-6 flex items-center justify-center text-[#0F0F0F] font-bold"
                                    >
                                      <Plus className="w-3 h-3" />
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* QUOTES / CUSTOM ORDERS / INTAKE FORMS */}
        {(activeTab === 'all' || activeTab === 'more') && (
          <EnquiryAndFormsSection tenant={tenant} enabledModuleIds={enabledModuleIds} modules={tenantModules} />
        )}

        {/* ENGAGEMENT: PORTFOLIO, LOYALTY, COUPONS, WALLET, DIGITAL, DONATIONS, PUSH */}
        {(activeTab === 'all' || activeTab === 'more') && (
          <EngagementModulesSection
            tenant={tenant}
            enabledModuleIds={enabledModuleIds}
            modules={tenantModules}
            loyaltyProgram={loyaltyProgram}
            onAddCartItem={cartStore.addItem}
          />
        )}

        {/* EXTRA CAPABILITY MODULES: MULTI-LOCATION, LISTINGS, CUSTOM COLLECTIONS, TEAM */}
        {(activeTab === 'all' || activeTab === 'more') && (
          <ExtraCapabilityModulesSection
            tenant={tenant}
            enabledModuleIds={enabledModuleIds}
            modules={tenantModules}
            onAddCartItem={cartStore.addItem}
          />
        )}

        {/* CUSTOM AI STOREFRONT DISPLAY & FORM MODULES */}
        {(activeTab === 'all' || activeTab === 'more') && (
          <CustomStorefrontModulesSection tenant={tenant} modules={tenantModules} />
        )}

        {/* REVIEWS */}
        {(enabledModuleIds.includes('reviews') || reviews.length > 0) &&
          (activeTab === 'all' || activeTab === 'more') && (
            <ReviewsInteractiveSection
              tenant={tenant}
              reviews={reviews}
              modules={tenantModules}
              onAddReview={(rev) => setReviews((prev) => [rev, ...prev])}
            />
          )}

        {/* CONTACT, MAP DIRECTIONS & FAQ FOOTER */}
        <ContactAndCapabilitiesFooter tenant={tenant} enabledModuleIds={enabledModuleIds} modules={tenantModules} />
      </main>

      {/* FLOATING CART PILL */}
      {cartItemCount > 0 && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 w-[92%] max-w-md z-40">
          <div
            onClick={() => router.push(`/store/${params.slug}/checkout`)}
            className="w-full bg-[#0F0F0F] border-[1.5px] border-[#0F0F0F] text-[#F5F3EE] shadow-xl rounded-full p-2.5 pl-3 flex items-center justify-between cursor-pointer active:scale-[0.99] transition-all"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#C8F53C] text-[#0F0F0F] flex items-center justify-center font-bold text-sm">
                {cartItemCount}
              </div>
              <div>
                <div className="text-xs font-bold text-[#F5F3EE]">
                  {cartItemCount} {cartItemCount === 1 ? 'Item' : 'Items'} Selected
                </div>
                <div className="text-xs font-mono font-bold text-[#C8F53C]">
                  {formatCurrency(cartSubtotal, tenant.currency)}
                </div>
              </div>
            </div>

            <Button size="sm" variant="primary" className="gap-1.5">
              <span>Checkout</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      )}

      {/* iOS Safari Add to Home Screen Instructions Modal */}
      {showIosInstructions && (
        <div className="fixed inset-0 bg-[#0F0F0F]/60 backdrop-blur-sm z-50 flex items-end justify-center p-4">
          <div className="w-full max-w-sm bg-white border-[1.5px] border-[#0F0F0F] rounded-[28px] p-5 shadow-2xl flex flex-col gap-3 text-center">
            <h3 className="font-bold text-sm text-[#0F0F0F]">Install on iPhone / iPad</h3>
            <p className="text-xs text-[#5E5C56]">
              1. Tap the <b>Share</b> button in Safari browser toolbar below.
              <br />
              2. Scroll down and tap <b>Add to Home Screen</b>.
            </p>
            <Button onClick={() => setShowIosInstructions(false)} variant="primary" size="sm">
              Got it
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
