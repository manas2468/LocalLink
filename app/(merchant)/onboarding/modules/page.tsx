'use client';

// ============================================================
// Snap Shopp — Screen 3: Modules Browser (/onboarding/modules)
// ============================================================

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { SnapShoppLogo } from '@/components/shared/SnapShoppLogo';
import { useOnboardingStore } from '@/stores/onboardingStore';
import { useSubscriptionGuard } from '@/lib/hooks/useSubscriptionGuard';
import { MODULE_REGISTRY, ModuleGroup } from '@/lib/modules/registry';
import { resolveModules, checkDisablingBlockers } from '@/lib/modules/resolve';
import { INDUSTRY_PRESETS } from '@/lib/presets/presets';
import { toast } from '@/stores/toastStore';
import {
  Search,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Eye,
  Database,
  ArrowRight,
  X,
} from 'lucide-react';

const GROUPS: { key: string; label: string }[] = [
  { key: 'all', label: 'All Modules' },
  { key: 'scheduling', label: 'Scheduling' },
  { key: 'selling', label: 'Selling' },
  { key: 'services', label: 'Services' },
  { key: 'money', label: 'Money' },
  { key: 'engagement', label: 'Engagement' },
  { key: 'operations', label: 'Operations' },
  { key: 'custom', label: 'Custom' },
];

export default function ModulesPage() {
  const router = useRouter();
  const { checking: subChecking, allowed: subAllowed } = useSubscriptionGuard('/onboarding/modules');
  const store = useOnboardingStore();

  const [activeGroup, setActiveGroup] = useState('all');
  const [search, setSearch] = useState('');
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [showCustomModal, setShowCustomModal] = useState(false);

  // Custom collection builder state
  const [customName, setCustomName] = useState('');
  const [customSingular, setCustomSingular] = useState('');

  const currentPreset = store.presetId
    ? INDUSTRY_PRESETS.find((p) => p.id === store.presetId) || null
    : null;

  const handleToggle = (moduleId: string) => {
    const isCurrentlyEnabled = store.selectedModuleIds.includes(moduleId);

    if (isCurrentlyEnabled) {
      // Check if disabling breaks other active modules
      const blockerCheck = checkDisablingBlockers(moduleId, store.selectedModuleIds);
      if (!blockerCheck.canDisable) {
        const names = blockerCheck.blockers.map((b) => b.moduleName).join(', ');
        toast.error(`Cannot disable: ${names} depends on it`);
        return;
      }
      store.toggleModule(moduleId);
    } else {
      store.toggleModule(moduleId);
      // Check if newly enabled module has missing dependencies
      const nextList = [...store.selectedModuleIds, moduleId];
      const res = resolveModules(nextList);
      if (!res.ok && res.suggestedAdditions.length > 0) {
        toast.info(`Note: ${MODULE_REGISTRY[moduleId]?.name} needs ${res.suggestedAdditions.join(', ')}`);
      }
    }
  };

  const handleAutoAdd = (missingModuleId: string) => {
    store.enableModules([missingModuleId]);
    toast.success(`Added required module: ${MODULE_REGISTRY[missingModuleId]?.name}`);
  };

  const handleCreateCustomCollection = () => {
    if (!customName.trim()) {
      toast.error('Please enter a collection name');
      return;
    }
    store.enableModules(['custom_collections']);
    setShowCustomModal(false);
    toast.success(`Custom collection "${customName}" created and module enabled!`);
  };

  const handleContinue = () => {
    // If all modules off, allow with info message
    if (store.selectedModuleIds.length === 0) {
      toast.info('Info-only storefront will be generated');
    }
    router.push('/onboarding/catalog');
  };

  // Run resolution on current selection
  const resolveResult = resolveModules(store.selectedModuleIds);

  const moduleList = Object.values(MODULE_REGISTRY).filter((m) => {
    const matchesGroup = activeGroup === 'all' || m.group === activeGroup;
    const matchesSearch =
      m.name.toLowerCase().includes(search.toLowerCase()) ||
      m.description.toLowerCase().includes(search.toLowerCase()) ||
      m.greatFor.toLowerCase().includes(search.toLowerCase());
    return matchesGroup && matchesSearch;
  });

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
          Builder • Step 2 / 3
        </span>
      </header>

      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 flex flex-col gap-5">
        {/* Step Progress Bar */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-[#0F0F0F]">Step 2 of 3: Feature Modules</span>
            <span className="text-[#5E5C56]">66%</span>
          </div>
          <div className="w-full h-3 bg-white border-[1.5px] border-[#0F0F0F] rounded-full overflow-hidden p-0.5">
            <div className="h-full bg-[#C8F53C] rounded-full transition-all duration-300 w-2/3" />
          </div>
        </div>

        {/* Preset Banner */}
        <div className="p-3.5 bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#C8F53C] border-[1.5px] border-[#0F0F0F] flex items-center justify-center font-bold text-xs text-[#0F0F0F]">
              ★
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#5E5C56]">
                Business Type
              </div>
              <div className="text-xs font-bold text-[#0F0F0F]">
                {currentPreset?.label || store.category || 'Custom Store'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => router.push('/onboarding/identity')}
            className="text-xs font-bold text-[#0F0F0F] underline"
          >
            Change type
          </button>
        </div>

        {/* Header */}
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-[#0F0F0F] tracking-tight">
            What does your business offer?
          </h1>
          <p className="text-xs sm:text-sm text-[#5E5C56] font-medium mt-1">
            Pick only what you need. You can toggle these on or off at any time.
          </p>
        </div>

        {/* Missing Dependencies Warning Chip Banner */}
        {!resolveResult.ok && resolveResult.suggestedAdditions.length > 0 && (
          <div className="p-3 bg-[#FFE98A] border-[1.5px] border-[#0F0F0F] rounded-2xl flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 text-xs text-[#0F0F0F] font-semibold">
              <AlertTriangle className="w-4 h-4 text-[#0F0F0F] flex-shrink-0" />
              <span>Missing dependencies for selected features</span>
            </div>
            <div className="flex gap-1.5">
              {resolveResult.suggestedAdditions.map((dep) => (
                <button
                  key={dep}
                  type="button"
                  onClick={() => handleAutoAdd(dep)}
                  className="px-3 py-1 bg-white border-[1.5px] border-[#0F0F0F] rounded-full text-[11px] font-bold text-[#0F0F0F] hover:bg-[#C8F53C]"
                >
                  + Add {MODULE_REGISTRY[dep]?.name.split(' ')[0]}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Search & Group Filters */}
        <div className="flex flex-col gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-4 top-3.5 text-[#5E5C56]" />
            <input
              type="text"
              placeholder="Search all 35 modules..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full min-h-[42px] pl-10 pr-4 bg-white border-[1.5px] border-[#0F0F0F] rounded-full text-xs font-semibold text-[#0F0F0F] placeholder:text-[#8E8C84] outline-none"
            />
          </div>

          {/* Group Filter Chips */}
          <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {GROUPS.map((g) => {
              const isActive = activeGroup === g.key;
              return (
                <button
                  key={g.key}
                  type="button"
                  onClick={() => setActiveGroup(g.key)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all border-[1.5px] border-[#0F0F0F] ${
                    isActive
                      ? 'bg-[#0F0F0F] text-[#C8F53C]'
                      : 'bg-white text-[#0F0F0F] hover:bg-[#EDE9DE]'
                  }`}
                >
                  {g.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom Collection Builder Promotion Card */}
        <div
          onClick={() => setShowCustomModal(true)}
          className="p-4 bg-[#D9D2FF] border-[1.5px] border-[#0F0F0F] border-dashed rounded-[24px] flex items-center justify-between cursor-pointer hover:bg-[#cfc5ff] transition-all"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#0F0F0F] flex items-center justify-center text-[#C8F53C]">
              <Database className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-[#0F0F0F]">
                Can&apos;t find what you need?
              </div>
              <div className="text-[11px] text-[#0F0F0F]/75">
                Build your own with Custom Collections
              </div>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-white border border-[#0F0F0F] text-xs font-bold text-[#0F0F0F]">+ Create</span>
        </div>

        {/* Module Toggle Cards */}
        <div className="flex flex-col gap-2.5">
          {moduleList.map((m) => {
            const isEnabled = store.selectedModuleIds.includes(m.id);
            const isRecommended = currentPreset ? currentPreset.modules.includes(m.id) : false;

            return (
              <div
                key={m.id}
                role="checkbox"
                aria-checked={isEnabled}
                tabIndex={0}
                onClick={() => handleToggle(m.id)}
                onKeyDown={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    handleToggle(m.id);
                  }
                }}
                className={`p-4 rounded-[22px] border-[1.5px] text-left cursor-pointer transition-all select-none flex flex-col gap-1.5 ${
                  isEnabled
                    ? 'bg-[#C8F53C]/35 border-[#0F0F0F]'
                    : 'bg-white border-[#0F0F0F]/20 hover:border-[#0F0F0F]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-[#0F0F0F]">{m.name}</span>
                    {isRecommended && (
                      <span className="px-2 py-0.5 bg-[#D9D2FF] border border-[#0F0F0F] text-[#0F0F0F] rounded-full text-[10px] font-bold">
                        Recommended
                      </span>
                    )}
                  </div>

                  <div
                    className={`w-5 h-5 rounded-md flex items-center justify-center border-[1.5px] border-[#0F0F0F] transition-all ${
                      isEnabled
                        ? 'bg-[#0F0F0F] text-[#C8F53C]'
                        : 'bg-white'
                    }`}
                  >
                    {isEnabled && <CheckCircle2 className="w-3.5 h-3.5" />}
                  </div>
                </div>

                <p className="text-xs text-[#5E5C56] leading-relaxed">{m.description}</p>

                <div className="text-[11px] text-[#5E5C56] mt-0.5">
                  <span className="font-semibold text-[#0F0F0F]">Great for:</span> {m.greatFor}
                </div>
              </div>
            );
          })}
        </div>

        {/* Selection Summary Pill & Customer Preview Modal Trigger */}
        <div className="flex items-center justify-between p-3.5 bg-white border-[1.5px] border-[#0F0F0F] rounded-2xl">
          <div className="flex items-center gap-2">
            <Badge variant="indigo">
              {store.selectedModuleIds.length} modules selected
            </Badge>
            {store.selectedModuleIds.length === 0 && (
              <span className="text-[11px] text-[#5E5C56] font-medium">
                (Will produce an info-only storefront)
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowPreviewModal(true)}
            className="text-xs font-bold text-[#0F0F0F] underline flex items-center gap-1"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Preview UI</span>
          </button>
        </div>

        {/* Floating CTA */}
        <div className="pt-2">
          <Button
            onClick={handleContinue}
            variant="primary"
            className="w-full min-h-[50px] justify-between"
          >
            <span>Build My Catalog</span>
            <span>Step 3 of 3 →</span>
          </Button>
        </div>

        {/* Customer Storefront Live Mini-Preview Sheet */}
        {showPreviewModal && (
          <div className="fixed inset-0 bg-[#0F0F0F]/50 backdrop-blur-sm z-50 flex items-end justify-center p-3">
            <div className="w-full max-w-sm bg-white rounded-[28px] p-5 border-[1.5px] border-[#0F0F0F] shadow-2xl flex flex-col gap-4 animate-in slide-in-from-bottom duration-200">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#0F0F0F]">
                  What your customers will see
                </span>
                <button
                  onClick={() => setShowPreviewModal(false)}
                  className="p-1 rounded-full text-[#5E5C56] hover:text-[#0F0F0F]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-[#5E5C56]">
                Sections composed on customer storefront based on your active modules:
              </p>

              <div className="flex flex-col gap-2 bg-[#F5F3EE] p-3 rounded-2xl border border-[#0F0F0F]/15 text-xs">
                <div className="p-2 bg-white rounded-xl border border-[#0F0F0F]/20 font-semibold text-[#0F0F0F]">
                  Hero: Store name, hours, rating &amp; install app banner
                </div>
                {store.selectedModuleIds.includes('bookings') && (
                  <div className="p-2 bg-[#D9D2FF] border border-[#0F0F0F] rounded-xl text-[#0F0F0F] font-semibold">
                    📅 Service / Slot Booking Card &amp; Live Slot Picker
                  </div>
                )}
                {store.selectedModuleIds.includes('catalog') && (
                  <div className="p-2 bg-white rounded-xl border border-[#0F0F0F]/20 font-semibold text-[#0F0F0F]">
                    🛍️ Menu &amp; Catalog Products Grid
                  </div>
                )}
                {store.selectedModuleIds.includes('ordering') && (
                  <div className="p-2 bg-[#C8F53C] border border-[#0F0F0F] rounded-xl text-[#0F0F0F] font-semibold">
                    🛍️ Live Floating Cart &amp; Express Checkout
                  </div>
                )}
                {store.selectedModuleIds.includes('reviews') && (
                  <div className="p-2 bg-white rounded-xl border border-[#0F0F0F]/20 font-semibold text-[#0F0F0F]">
                    ★ Verified Customer Reviews &amp; Star Ratings
                  </div>
                )}
                {store.selectedModuleIds.includes('contact_chat') && (
                  <div className="p-2 bg-white rounded-xl border border-[#0F0F0F]/20 font-semibold text-[#0F0F0F]">
                    💬 WhatsApp 1-Click Chat &amp; Directions
                  </div>
                )}
              </div>

              <Button onClick={() => setShowPreviewModal(false)} variant="primary">
                Got it
              </Button>
            </div>
          </div>
        )}

        {/* Custom Collection Builder Sheet */}
        {showCustomModal && (
          <div className="fixed inset-0 bg-[#0F0F0F]/50 backdrop-blur-sm z-50 flex items-end justify-center p-3">
            <div className="w-full max-w-sm bg-white rounded-[28px] p-5 border-[1.5px] border-[#0F0F0F] shadow-2xl flex flex-col gap-4 animate-in slide-in-from-bottom duration-200">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#0F0F0F]">
                  Custom Collection Builder
                </span>
                <button
                  onClick={() => setShowCustomModal(false)}
                  className="p-1 rounded-full text-[#5E5C56] hover:text-[#0F0F0F]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-[#5E5C56]">
                Create a custom record type for anything unique to your business (e.g. Artwork, Fleet, Doctors, Properties).
              </p>

              <div className="flex flex-col gap-3">
                <input
                  type="text"
                  placeholder="Collection name (e.g. Artwork Gallery)"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  className="w-full min-h-[42px] px-4 bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F]/25 rounded-full text-xs font-semibold text-[#0F0F0F] outline-none focus:border-[#0F0F0F]"
                />
                <input
                  type="text"
                  placeholder="Singular label (e.g. Piece)"
                  value={customSingular}
                  onChange={(e) => setCustomSingular(e.target.value)}
                  className="w-full min-h-[42px] px-4 bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F]/25 rounded-full text-xs font-semibold text-[#0F0F0F] outline-none focus:border-[#0F0F0F]"
                />
              </div>

              <Button onClick={handleCreateCustomCollection} variant="primary">
                Save Collection &amp; Enable
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
