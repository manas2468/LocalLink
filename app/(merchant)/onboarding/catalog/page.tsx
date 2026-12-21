'use client';

// ============================================================
// Snap Shopp — Screen 4: Catalog & Menu Category Setup (/onboarding/catalog)
// Create custom menu categories (e.g. Cones, Cups, Starters, Mains)
// and add menu items / bookable services before publishing.
// ============================================================

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { SnapShoppLogo } from '@/components/shared/SnapShoppLogo';
import { useOnboardingStore } from '@/stores/onboardingStore';
import { useSubscriptionGuard } from '@/lib/hooks/useSubscriptionGuard';
import { AiCatalogScanner } from '@/components/merchant/AiCatalogScanner';
import { toast } from '@/stores/toastStore';
import {
  CheckCircle2,
  Plus,
  Trash2,
  Check,
  Loader2,
  Megaphone,
  Tag,
  X,
} from 'lucide-react';

export default function CatalogPage() {
  const router = useRouter();
  const { checking: subChecking, allowed: subAllowed } = useSubscriptionGuard('/onboarding/catalog');
  const store = useOnboardingStore();

  const initialSpaces: {
    id: string;
    name: string;
    rate: number;
    buffer: number;
    description: string;
    imageUrl: string;
  }[] = [];

  const initialProducts: {
    id: string;
    name: string;
    price: number;
    category: string;
    description: string;
  }[] = [];

  const initialCategories = ['General'];

  const [spaces, setSpaces] = useState(initialSpaces);
  const [categories, setCategories] = useState<string[]>(initialCategories);
  const [newCategoryInput, setNewCategoryInput] = useState('');
  const [activeMenuCat, setActiveMenuCat] = useState<string>(initialCategories[0] || 'General');
  const [products, setProducts] = useState(initialProducts);

  const [announcement, setAnnouncement] = useState('');

  const [depositRequired, setDepositRequired] = useState(store.depositRequired);
  const [depositPercent, setDepositPercent] = useState(store.depositPercent);

  const [isPublishing, setIsPublishing] = useState(false);
  const [publishStep, setPublishStep] = useState(1);

  const enabledModules = store.selectedModuleIds;
  const hasScheduling = enabledModules.some((m) =>
    ['bookings', 'staff_services', 'classes', 'rentals', 'table_reservations', 'passes'].includes(m)
  );
  const hasCatalog = enabledModules.some((m) =>
    ['catalog', 'ordering', 'digital_products', 'memberships', 'custom_collections'].includes(m)
  );
  const hasPayments = enabledModules.includes('payments');

  const tabs: { key: string; label: string }[] = [];
  if (hasCatalog) tabs.push({ key: 'products', label: 'Menu & Categories' });
  if (hasScheduling) tabs.push({ key: 'spaces', label: 'Services & Slots' });
  if (!hasCatalog && !hasScheduling) tabs.push({ key: 'products', label: 'Menu & Categories' });
  tabs.push({ key: 'policies', label: hasPayments ? 'Policies & Banner' : 'Store Notice' });

  const [activeTab, setActiveTab] = useState(tabs[0]?.key || 'products');

  const handleAddCategory = () => {
    const clean = newCategoryInput.trim();
    if (!clean) return;
    if (categories.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      toast.info(`Category "${clean}" already exists`);
      return;
    }
    setCategories([...categories, clean]);
    setActiveMenuCat(clean);
    setNewCategoryInput('');
    toast.success(`Added category "${clean}"`);
  };

  const handleRemoveCategory = (cat: string) => {
    if (categories.length <= 1) {
      toast.error('Keep at least 1 category');
      return;
    }
    const nextCats = categories.filter((c) => c !== cat);
    setCategories(nextCats);
    setProducts(products.map((p) => (p.category === cat ? { ...p, category: nextCats[0] } : p)));
    if (activeMenuCat === cat) setActiveMenuCat(nextCats[0]);
  };

  const handleAddSpace = () => {
    setSpaces([
      ...spaces,
      {
        id: `space-${Date.now()}`,
        name: '',
        rate: 0,
        buffer: 15,
        description: '',
        imageUrl: '',
      },
    ]);
  };

  const handleRemoveSpace = (id: string) => {
    setSpaces(spaces.filter((s) => s.id !== id));
  };

  const handleAddProduct = (targetCategory?: string) => {
    const cat = targetCategory || activeMenuCat || categories[0] || 'General';
    setProducts([
      ...products,
      {
        id: `prod-${Date.now()}`,
        name: '',
        price: 0,
        category: cat,
        description: '',
      },
    ]);
  };

  const handleRemoveProduct = (id: string) => {
    setProducts(products.filter((p) => p.id !== id));
  };

  const handlePublish = async () => {
    setIsPublishing(true);
    setPublishStep(1);

    try {
      store.setDepositPolicy(depositRequired, depositPercent);

      const finalSpaces = hasScheduling ? spaces.filter((s) => s.name.trim().length > 0) : [];
      const finalProducts = products.filter((p) => p.name.trim().length > 0);
      const res = await fetch('/api/onboarding/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenant: {
            name: store.storeName,
            slug: store.slug,
            preset_id: store.presetId,
            category: store.category,
            address: store.address,
            city: store.city,
            lat: store.lat,
            lng: store.lng,
            brand_color: store.brandColor,
            cover_url: store.coverUrl || undefined,
            phone: store.phone ? `${store.countryCode}${store.phone}` : undefined,
            email: store.email || undefined,
            owner_id: store.userId || undefined,
          },
          moduleIds: store.selectedModuleIds,
          categories,
          spaces: finalSpaces,
          products: finalProducts,
          depositPolicy: { depositRequired, depositPercent },
          announcement,
        }),
      });

      const data = await res.json();
      if (res.status === 402 || data.code === 'SUBSCRIPTION_REQUIRED') {
        setIsPublishing(false);
        toast.error(data.error || 'Active membership required to launch your site.');
        router.push('/subscribe?next=/onboarding/catalog&reason=required');
        return;
      }
      if (!res.ok || !data.success || !data.tenant) {
        throw new Error(data.error || 'Failed to publish storefront');
      }

      store.setIdentity({ slug: data.tenant.slug, storeName: data.tenant.name });
      if (typeof window !== 'undefined') {
        localStorage.setItem('locallink_last_slug', data.tenant.slug);
        localStorage.setItem('locallink_last_name', data.tenant.name);
      }

      setPublishStep(2);
      setTimeout(() => {
        setPublishStep(3);
        setTimeout(() => {
          setIsPublishing(false);
          toast.success(`"${data.tenant.name}" is now live with ${categories.length} menu categories!`);
          router.push('/dashboard/publish');
        }, 450);
      }, 450);
    } catch (e: any) {
      setIsPublishing(false);
      toast.error(e.message || 'Error publishing application');
    }
  };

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
        <span className="px-3 py-1 rounded-full bg-[#C8F53C] border-[1.5px] border-[#0F0F0F] text-[11px] font-bold">
          Builder • Step 3 / 3
        </span>
      </header>

      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 flex flex-col gap-5">
        {/* Step Progress Bar */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-[#0F0F0F] flex items-center gap-1">
              <Check className="w-3.5 h-3.5" /> Step 3 of 3: Menu, Categories &amp; Setup
            </span>
            <span className="text-[#0F0F0F] font-extrabold">100%</span>
          </div>
          <div className="w-full h-3 bg-white border-[1.5px] border-[#0F0F0F] rounded-full overflow-hidden p-0.5">
            <div className="h-full bg-[#C8F53C] rounded-full transition-all duration-300 w-full" />
          </div>
        </div>

        {/* Header */}
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-[#0F0F0F] tracking-tight">
            Build your menu &amp; categories
          </h1>
          <p className="text-xs sm:text-sm text-[#5E5C56] font-medium mt-1">
            Create custom categories (e.g. <b>Cones, Cups, Sundaes</b> or <b>Starters, Mains</b>) and add items for <b>{store.storeName}</b>. You can also update anytime in Merchant Portal.
          </p>
        </div>

        {/* Dynamic Tabs */}
        {tabs.length > 0 && (
          <div className="flex border-b-[1.5px] border-[#0F0F0F]/15 gap-2 overflow-x-auto no-scrollbar">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`pb-2.5 px-3 text-xs font-bold border-b-2 transition-all whitespace-nowrap ${
                    isActive
                      ? 'border-[#0F0F0F] text-[#0F0F0F]'
                      : 'border-transparent text-[#5E5C56] hover:text-[#0F0F0F]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}

      {/* Tab: Products & Custom Categories */}
      {activeTab === 'products' && (
        <div className="flex flex-col gap-4">
          <AiCatalogScanner
            businessName={store.storeName}
            businessCategory={store.category}
            onApply={({ categories: scannedCats, items: scannedItems, mode }) => {
              const mapped = scannedItems.map((it, idx) => ({
                id: `scan-${Date.now()}-${idx}`,
                name: it.name,
                price: Math.max(0, Math.round(it.priceInr * 100)),
                category: it.category || scannedCats[0] || 'Featured',
                description: it.description || '',
              }));

              if (mode === 'replace') {
                setCategories(scannedCats);
                setProducts(mapped);
                setActiveMenuCat(scannedCats[0] || 'Featured');
              } else {
                const mergedCats = Array.from(new Set([...categories, ...scannedCats]));
                setCategories(mergedCats);
                setProducts((prev) => [...prev, ...mapped]);
                if (scannedCats[0]) setActiveMenuCat(scannedCats[0]);
              }
              toast.success(`Imported ${mapped.length} items from catalog photo!`);
            }}
          />

          {/* Custom Categories Builder */}
          <div className="p-4 bg-[#D9D2FF] border-[1.5px] border-[#0F0F0F] rounded-[24px] flex flex-col gap-2.5">
            <label className="text-xs font-bold text-[#0F0F0F] flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-[#0F0F0F]" />
              <span>1. Create Menu Categories ({categories.length})</span>
            </label>

            <div className="flex gap-2">
              <input
                type="text"
                value={newCategoryInput}
                onChange={(e) => setNewCategoryInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCategory();
                  }
                }}
                placeholder="e.g. Cones, Cups, Sundaes, Shakes..."
                className="flex-1 min-h-[38px] px-3.5 bg-white border-[1.5px] border-[#0F0F0F] rounded-full text-xs font-semibold text-[#0F0F0F] outline-none"
              />
              <Button type="button" size="sm" variant="secondary" onClick={handleAddCategory}>
                + Category
              </Button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => {
                const isActive = activeMenuCat === cat;
                return (
                  <div
                    key={cat}
                    className={`inline-flex items-center gap-1 pl-3 pr-2 py-1 rounded-full text-xs font-bold border-[1.5px] border-[#0F0F0F] transition-all ${
                      isActive
                        ? 'bg-[#0F0F0F] text-[#C8F53C]'
                        : 'bg-white text-[#0F0F0F]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveMenuCat(cat)}
                      className="text-left"
                    >
                      {cat}
                    </button>
                    {categories.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveCategory(cat)}
                        className={`p-0.5 rounded-full ${
                          isActive ? 'hover:bg-white/20 text-[#C8F53C]' : 'hover:bg-[#EDE9DE] text-[#5E5C56]'
                        }`}
                        title={`Remove ${cat}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Menu Items Header */}
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#0F0F0F]">
              2. Menu Items ({products.length})
            </span>
            <button
              type="button"
              onClick={() => handleAddProduct(activeMenuCat)}
              className="text-xs font-bold text-[#0F0F0F] underline flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Item to {activeMenuCat}</span>
            </button>
          </div>

          {/* Products List */}
          <div className="flex flex-col gap-3">
            {products.length === 0 && (
              <div className="p-5 bg-white border-[1.5px] border-dashed border-[#0F0F0F]/30 rounded-[24px] text-center flex flex-col items-center gap-2">
                <p className="text-xs font-bold text-[#0F0F0F]">No items added yet</p>
                <p className="text-[11px] text-[#5E5C56]">
                  Upload a catalog/menu photo above to auto-import items, or tap below to add your own.
                </p>
                <Button type="button" size="sm" variant="primary" onClick={() => handleAddProduct(activeMenuCat)}>
                  + Add Your First Item
                </Button>
              </div>
            )}
            {products.map((prod, idx) => (
              <div
                key={prod.id}
                className="p-4 bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] flex flex-col gap-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={prod.name}
                    onChange={(e) => {
                      const next = [...products];
                      next[idx].name = e.target.value;
                      setProducts(next);
                    }}
                    placeholder="Item Name (e.g. Belgian Chocolate Cone)"
                    className="flex-1 text-xs font-bold text-[#0F0F0F] bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F]/20 rounded-xl px-3 py-2 outline-none focus:border-[#0F0F0F]"
                  />

                  <button
                    type="button"
                    onClick={() => handleRemoveProduct(prod.id)}
                    className="text-[#5E5C56] hover:text-red-600 p-1.5"
                    title="Remove item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] font-bold uppercase text-[#5E5C56]">Category</label>
                    <select
                      value={prod.category}
                      onChange={(e) => {
                        const next = [...products];
                        next[idx].category = e.target.value;
                        setProducts(next);
                      }}
                      className="mt-0.5 w-full h-9 bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F]/20 rounded-xl px-2 text-xs font-bold text-[#0F0F0F] outline-none"
                    >
                      {categories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] font-bold uppercase text-[#5E5C56]">Price (₹)</label>
                    <div className="mt-0.5 flex items-center h-9 bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F]/20 rounded-xl px-2.5 text-xs font-mono font-bold text-[#0F0F0F]">
                      <span className="text-[#5E5C56] mr-1">₹</span>
                      <input
                        type="number"
                        value={Math.round(prod.price / 100)}
                        onChange={(e) => {
                          const next = [...products];
                          next[idx].price = Math.round(Number(e.target.value) * 100);
                          setProducts(next);
                        }}
                        className="w-full bg-transparent outline-none"
                      />
                    </div>
                  </div>
                </div>

                <input
                  type="text"
                  value={prod.description}
                  onChange={(e) => {
                    const next = [...products];
                    next[idx].description = e.target.value;
                    setProducts(next);
                  }}
                  placeholder="Short description / flavours / toppings (optional)"
                  className="w-full text-[11px] text-[#0F0F0F] bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F]/20 rounded-xl px-3 py-1.5 outline-none focus:border-[#0F0F0F]"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab: Services & Bookable Spaces */}
      {activeTab === 'spaces' && (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#0F0F0F]">Bookable Services / Suites</span>
            <button
              type="button"
              onClick={handleAddSpace}
              className="text-xs font-bold text-[#0F0F0F] underline flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Service</span>
            </button>
          </div>

          <div className="flex flex-col gap-3">
            {spaces.length === 0 && (
              <div className="p-5 bg-white border-[1.5px] border-dashed border-[#0F0F0F]/30 rounded-[24px] text-center flex flex-col items-center gap-2">
                <p className="text-xs font-bold text-[#0F0F0F]">No bookable services or rooms added yet</p>
                <p className="text-[11px] text-[#5E5C56]">
                  Add only the real services or booking slots your business offers.
                </p>
                <Button type="button" size="sm" variant="primary" onClick={handleAddSpace}>
                  + Add Service / Room
                </Button>
              </div>
            )}
            {spaces.map((space, idx) => (
              <div
                key={space.id}
                className="p-4 bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] flex flex-col gap-3"
              >
                <Input
                  label="Service / Room Name"
                  value={space.name}
                  onChange={(e) => {
                    const next = [...spaces];
                    next[idx].name = e.target.value;
                    setSpaces(next);
                  }}
                />

                <div className="grid grid-cols-2 gap-2">
                  <div className="flex flex-col gap-1">
                    <label className="text-xs font-bold text-[#0F0F0F]">Rate (₹)</label>
                    <div className="flex items-center bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F]/25 rounded-full px-3.5 py-2 text-xs font-semibold text-[#0F0F0F]">
                      <span className="text-[#5E5C56] mr-1">₹</span>
                      <input
                        type="number"
                        value={Math.round(space.rate / 100)}
                        onChange={(e) => {
                          const next = [...spaces];
                          next[idx].rate = Math.round(Number(e.target.value) * 100);
                          setSpaces(next);
                        }}
                        className="w-full bg-transparent outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-xs font-bold text-[#0F0F0F]">Slot Buffer</label>
                    <select
                      value={space.buffer}
                      onChange={(e) => {
                        const next = [...spaces];
                        next[idx].buffer = Number(e.target.value);
                        setSpaces(next);
                      }}
                      className="min-h-[42px] bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F]/25 rounded-full px-3 text-xs font-semibold text-[#0F0F0F] outline-none"
                    >
                      <option value={0}>None</option>
                      <option value={15}>15 mins (Standard)</option>
                      <option value={30}>30 mins</option>
                      <option value={60}>60 mins</option>
                    </select>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleRemoveSpace(space.id)}
                  className="self-end text-xs font-semibold text-red-600 hover:underline flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab: Policies & Store Notice */}
      {activeTab === 'policies' && (
        <div className="flex flex-col gap-4">
          <div className="p-4 bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] flex flex-col gap-2">
            <label className="text-xs font-bold text-[#0F0F0F] flex items-center gap-1.5">
              <Megaphone className="w-3.5 h-3.5 text-[#0F0F0F]" />
              <span>Storefront Top Announcement Banner</span>
            </label>
            <input
              type="text"
              value={announcement}
              onChange={(e) => setAnnouncement(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-full border-[1.5px] border-[#0F0F0F]/25 bg-[#F5F3EE] text-xs font-medium text-[#0F0F0F] outline-none focus:border-[#0F0F0F]"
            />
          </div>

          {hasPayments && (
            <div className="p-4 bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-[#0F0F0F]">
                    Require Upfront Booking Deposit
                  </span>
                  <span className="text-[11px] text-[#5E5C56]">
                    Reduces no-shows by collecting a deposit online. Balance paid at venue.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={depositRequired}
                  onChange={(e) => setDepositRequired(e.target.checked)}
                  className="w-5 h-5 accent-[#0F0F0F] rounded cursor-pointer"
                />
              </div>

              {depositRequired && (
                <div className="flex flex-col gap-2 pt-2 border-t border-[#0F0F0F]/15">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-[#0F0F0F]">Deposit Percentage</span>
                    <span className="text-[#0F0F0F] bg-[#C8F53C] px-2 py-0.5 rounded-full border border-[#0F0F0F]">{depositPercent}% Due Online</span>
                  </div>
                  <input
                    type="range"
                    min="10"
                    max="100"
                    step="5"
                    value={depositPercent}
                    onChange={(e) => setDepositPercent(Number(e.target.value))}
                    className="w-full accent-[#0F0F0F] cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-[#5E5C56] font-bold">
                    <span>10% Token</span>
                    <span>50% (Recommended)</span>
                    <span>100% Full Payment</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Primary Floating Action: Generate & Publish */}
      <div className="pt-4 flex flex-col gap-2">
        <Button
          onClick={handlePublish}
          disabled={isPublishing}
          variant="primary"
          className="w-full min-h-[50px] justify-between"
        >
          <span>Generate &amp; Publish My App</span>
          <span>Publish Storefront →</span>
        </Button>
      </div>

      {/* Step-by-Step Publishing Modal Overlay */}
      {isPublishing && (
        <div className="fixed inset-0 bg-[#0F0F0F]/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white border-[1.5px] border-[#0F0F0F] rounded-[28px] p-6 shadow-2xl flex flex-col gap-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-[#C8F53C] border-[1.5px] border-[#0F0F0F] text-[#0F0F0F] flex items-center justify-center mx-auto">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>

            <div>
              <h3 className="font-display font-bold text-lg text-[#0F0F0F]">
                Publishing Your Snap Shopp App
              </h3>
              <p className="text-xs text-[#5E5C56] mt-0.5">
                Saving menu categories, items, QR code &amp; storefront setup...
              </p>
            </div>

            <div className="flex flex-col gap-2.5 text-left text-xs font-semibold">
              <div
                className={`p-2.5 rounded-2xl border flex items-center gap-2 ${
                  publishStep >= 1 ? 'bg-[#BFF0D4] border-[#0F0F0F] text-[#0F0F0F]' : 'bg-[#F5F3EE] border-transparent text-[#8E8C84]'
                }`}
              >
                {publishStep > 1 ? (
                  <CheckCircle2 className="w-4 h-4 text-[#0F0F0F]" />
                ) : (
                  <Loader2 className="w-4 h-4 animate-spin text-[#0F0F0F]" />
                )}
                <span>1. Creating storefront, categories &amp; menu...</span>
              </div>

              <div
                className={`p-2.5 rounded-2xl border flex items-center gap-2 ${
                  publishStep >= 2 ? 'bg-[#BFF0D4] border-[#0F0F0F] text-[#0F0F0F]' : 'bg-[#F5F3EE] border-transparent text-[#8E8C84]'
                }`}
              >
                {publishStep > 2 ? (
                  <CheckCircle2 className="w-4 h-4 text-[#0F0F0F]" />
                ) : publishStep === 2 ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#0F0F0F]" />
                ) : (
                  <div className="w-4 h-4 rounded-full border border-[#0F0F0F]/30" />
                )}
                <span>2. Generating scannable QR code &amp; PWA manifest...</span>
              </div>

              <div
                className={`p-2.5 rounded-2xl border flex items-center gap-2 ${
                  publishStep >= 3 ? 'bg-[#BFF0D4] border-[#0F0F0F] text-[#0F0F0F]' : 'bg-[#F5F3EE] border-transparent text-[#8E8C84]'
                }`}
              >
                {publishStep === 3 ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#0F0F0F]" />
                ) : (
                  <div className="w-4 h-4 rounded-full border border-[#0F0F0F]/30" />
                )}
                <span>3. Publishing live web app route...</span>
              </div>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
