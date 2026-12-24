'use client';

// ============================================================
// Snap Shopp — Website Super Admin Control Center (/admin)
// Manage the entire platform: store counts, revenue, orders,
// merchant memberships, approvals, live/pause toggles, and deletions.
// ============================================================

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { SnapShoppLogo } from '@/components/shared/SnapShoppLogo';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency } from '@/lib/utils/cn';
import { toast } from '@/stores/toastStore';
import {
  Activity,
  CheckCircle2,
  CreditCard,
  Crown,
  ExternalLink,
  Gift,
  IndianRupee,
  KeyRound,
  Lock,
  LogOut,
  PauseCircle,
  Pencil,
  PlayCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Store,
  Trash2,
  Users,
  X,
  XCircle,
} from 'lucide-react';

interface AdminStoreRow {
  id: string;
  name: string;
  slug: string;
  category: string;
  city: string;
  address: string;
  phone: string;
  email: string;
  ownerId: string | null;
  coverUrl: string | null;
  isLive: boolean;
  isPublished: boolean;
  approvalStatus: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  productsCount: number;
  resourcesCount: number;
  ordersCount: number;
  paidOrdersCount: number;
  gmvPaise: number;
  payoutProvider: string;
  ownerSubscription: {
    active: boolean;
    planName: string | null;
    expiresAt: string | null;
    daysRemaining?: number;
  };
}

interface AdminMerchantRow {
  userId: string;
  email: string | null;
  phone: string | null;
  createdAt: string | null;
  storesCount: number;
  stores: { id: string; name: string; slug: string }[];
  subscription: {
    active: boolean;
    planId: string | null;
    planName: string | null;
    expiresAt: string | null;
    daysRemaining: number;
    paymentId: string | null;
    amountInr: number;
  };
}

interface AdminOrderRow {
  id: string;
  publicToken: string;
  storeName: string;
  storeSlug: string;
  customerName: string;
  customerPhone: string;
  total: number;
  depositPaid: number;
  status: string;
  paymentStatus: string;
  createdAt: string;
}

interface PlatformDashboardData {
  source: string;
  adminEmail: string | null;
  pricingConfig?: {
    monthlyPriceInr: number;
    yearlyPriceInr: number;
    monthlyDurationDays: number;
    yearlyDurationDays: number;
    updatedAt: string | null;
    updatedBy: string | null;
  };
  summary: {
    totalStores: number;
    liveStores: number;
    pausedStores: number;
    approvedStores: number;
    pendingStores: number;
    rejectedStores: number;
    totalProducts: number;
    totalResources: number;
    totalOrders: number;
    paidOrders: number;
    pendingOrders: number;
    totalOrderGmvPaise: number;
    totalUsers: number;
    activeSubscriptions: number;
    monthlySubscribers: number;
    yearlySubscribers: number;
    subscriptionRevenueInr: number;
  };
  stores: AdminStoreRow[];
  merchants: AdminMerchantRow[];
  recentOrders: AdminOrderRow[];
  system: {
    supabaseConnected: boolean;
    razorpaySubscriptionsLive: boolean;
    razorpaySubscriptionsConfigured: boolean;
    geminiConfigured: boolean;
    storageProvider: string;
    googleOAuthConfigured: boolean;
  };
}

export default function SuperAdminPage() {
  const [authChecking, setAuthChecking] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [pinEnabled, setPinEnabled] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [unlocking, setUnlocking] = useState(false);

  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<PlatformDashboardData | null>(null);
  const [activeTab, setActiveTab] = useState<'stores' | 'merchants' | 'orders' | 'system'>('stores');
  const [storeFilter, setStoreFilter] = useState<'all' | 'live' | 'paused' | 'pending' | 'rejected'>('all');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Give / Gift Membership panel state
  const [showGiftPanel, setShowGiftPanel] = useState(false);
  const [giftTargetType, setGiftTargetType] = useState<'person' | 'store'>('person');
  const [giftContact, setGiftContact] = useState('');
  const [giftTenantId, setGiftTenantId] = useState('');
  const [giftPlanId, setGiftPlanId] = useState<'monthly' | 'yearly'>('monthly');
  const [giftDurationMode, setGiftDurationMode] = useState<'30' | '365' | 'custom'>('30');
  const [giftCustomDays, setGiftCustomDays] = useState('30');
  const [giftActivateStore, setGiftActivateStore] = useState(true);
  const [grantingGift, setGrantingGift] = useState(false);

  // Membership Pricing Adjustment modal state
  const [showPricingModal, setShowPricingModal] = useState(false);
  const [monthlyPriceInput, setMonthlyPriceInput] = useState('99');
  const [yearlyPriceInput, setYearlyPriceInput] = useState('799');
  const [monthlyDaysInput, setMonthlyDaysInput] = useState('30');
  const [yearlyDaysInput, setYearlyDaysInput] = useState('365');
  const [savingPricing, setSavingPricing] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const authRes = await fetch('/api/admin/platform/auth', { cache: 'no-store' });
      const authJson = await authRes.json();
      setPinEnabled(Boolean(authJson?.pinEnabled));

      if (!authJson?.authorized) {
        setAuthorized(false);
        setData(null);
        return;
      }

      setAuthorized(true);
      const res = await fetch('/api/admin/platform', { cache: 'no-store' });
      if (res.status === 401 || res.status === 403) {
        setAuthorized(false);
        setData(null);
        return;
      }
      const json = await res.json();
      if (!res.ok) {
        toast.error(json?.error || 'Could not load website overview');
        return;
      }
      setData(json);
      if (json?.pricingConfig) {
        setMonthlyPriceInput(String(json.pricingConfig.monthlyPriceInr ?? 99));
        setYearlyPriceInput(String(json.pricingConfig.yearlyPriceInr ?? 799));
        setMonthlyDaysInput(String(json.pricingConfig.monthlyDurationDays ?? 30));
        setYearlyDaysInput(String(json.pricingConfig.yearlyDurationDays ?? 365));
      }
    } catch {
      toast.error('Network error loading Super Admin panel');
    } finally {
      setAuthChecking(false);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handlePinUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinInput.trim()) return;
    setUnlocking(true);
    try {
      const res = await fetch('/api/admin/platform/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: pinInput.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        toast.error(json?.error || 'Invalid passcode');
        return;
      }
      setPinInput('');
      toast.success('Super Admin session unlocked!');
      await loadDashboard();
    } finally {
      setUnlocking(false);
    }
  };

  const handleAdminSignOut = async () => {
    await fetch('/api/admin/platform/auth', { method: 'DELETE' });
    setAuthorized(false);
    setData(null);
    toast.info('Signed out of Super Admin');
  };

  const handlePatch = async (payload: Record<string, any>, key: string, successMsg: string) => {
    setBusyId(key);
    try {
      const res = await fetch('/api/admin/platform', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json?.error || 'Update failed');
        return;
      }
      toast.success(successMsg);
      await loadDashboard();
    } finally {
      setBusyId(null);
    }
  };

  const handleGiftMembership = async (e: React.FormEvent) => {
    e.preventDefault();
    const effectivePlanId: 'monthly' | 'yearly' =
      giftDurationMode === '365' ? 'yearly' : giftPlanId;
    const customDays =
      giftDurationMode === 'custom'
        ? Math.max(1, Math.min(3650, parseInt(giftCustomDays || '30', 10) || 30))
        : undefined;

    if (giftTargetType === 'person' && !giftContact.trim()) {
      toast.error('Enter an email address or 10-digit phone number.');
      return;
    }
    const chosenStoreId = giftTenantId || (data?.stores?.[0]?.id ?? '');
    if (giftTargetType === 'store' && !chosenStoreId) {
      toast.error('Please select a store.');
      return;
    }

    setGrantingGift(true);
    try {
      const res = await fetch('/api/admin/platform', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'grant_membership_by_target',
          targetType: giftTargetType,
          contact: giftTargetType === 'person' ? giftContact.trim() : undefined,
          tenantId: giftTargetType === 'store' ? chosenStoreId : undefined,
          planId: effectivePlanId,
          customDays,
          activateStore: giftTargetType === 'store' ? giftActivateStore : undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json?.error || 'Could not grant membership.');
        return;
      }
      const daysLabel = customDays ? `${customDays} days` : effectivePlanId === 'yearly' ? '365 days' : '30 days';
      toast.success(
        giftTargetType === 'store'
          ? `Membership (${daysLabel}) activated for "${json.storeName || 'store'}"!`
          : `Membership (${daysLabel}) granted to ${json.grantedTo || giftContact.trim()}!`
      );
      setGiftContact('');
      setShowGiftPanel(false);
      await loadDashboard();
    } finally {
      setGrantingGift(false);
    }
  };

  const openPricingEditor = () => {
    const cfg = data?.pricingConfig;
    if (cfg) {
      setMonthlyPriceInput(String(cfg.monthlyPriceInr));
      setYearlyPriceInput(String(cfg.yearlyPriceInr));
      setMonthlyDaysInput(String(cfg.monthlyDurationDays));
      setYearlyDaysInput(String(cfg.yearlyDurationDays));
    }
    setShowPricingModal(true);
  };

  const handleSavePricing = async (e: React.FormEvent) => {
    e.preventDefault();
    const monthlyPrice = Math.round(Number(monthlyPriceInput));
    const yearlyPrice = Math.round(Number(yearlyPriceInput));
    const monthlyDays = Math.round(Number(monthlyDaysInput));
    const yearlyDays = Math.round(Number(yearlyDaysInput));

    if (!Number.isFinite(monthlyPrice) || monthlyPrice < 1 || monthlyPrice > 50000) {
      toast.error('Monthly price must be between ₹1 and ₹50,000.');
      return;
    }
    if (!Number.isFinite(yearlyPrice) || yearlyPrice < 1 || yearlyPrice > 500000) {
      toast.error('Yearly price must be between ₹1 and ₹500,000.');
      return;
    }
    if (!Number.isFinite(monthlyDays) || monthlyDays < 1 || monthlyDays > 365) {
      toast.error('Monthly duration must be between 1 and 365 days.');
      return;
    }
    if (!Number.isFinite(yearlyDays) || yearlyDays < 1 || yearlyDays > 3650) {
      toast.error('Yearly duration must be between 1 and 3650 days.');
      return;
    }

    setSavingPricing(true);
    try {
      const res = await fetch('/api/admin/platform', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_membership_pricing',
          monthlyPriceInr: monthlyPrice,
          yearlyPriceInr: yearlyPrice,
          monthlyDurationDays: monthlyDays,
          yearlyDurationDays: yearlyDays,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json?.error || 'Could not update membership pricing.');
        return;
      }
      toast.success(`Live membership prices updated to ₹${monthlyPrice}/mo & ₹${yearlyPrice}/yr!`);
      setShowPricingModal(false);
      await loadDashboard();
    } finally {
      setSavingPricing(false);
    }
  };

  const handleDeleteStore = async (store: AdminStoreRow) => {
    setBusyId(`del-${store.id}`);
    try {
      const res = await fetch(
        `/api/admin/platform?tenantId=${encodeURIComponent(store.id)}`,
        { method: 'DELETE' }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json?.error || 'Could not delete store');
        return;
      }
      setConfirmDeleteId(null);
      toast.success(`Deleted "${store.name}" permanently.`);
      await loadDashboard();
    } finally {
      setBusyId(null);
    }
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#F5F3EE] flex flex-col items-center justify-center p-8 gap-3">
        <div className="w-8 h-8 rounded-full border-2 border-[#0F0F0F] border-t-transparent animate-spin" />
        <span className="text-xs font-semibold text-[#5E5C56]">Checking Super Admin access...</span>
      </div>
    );
  }

  if (!authorized) {
    return (
      <div className="min-h-screen bg-[#F5F3EE] text-[#0F0F0F] flex flex-col">
        <header className="bg-[#0F0F0F] text-[#F5F3EE] px-4 sm:px-6 h-14 flex items-center justify-between">
          <SnapShoppLogo size="sm" dark />
          <Link
            href="/"
            className="text-xs font-semibold text-[#F5F3EE]/80 hover:text-[#C8F53C]"
          >
            Back to Site →
          </Link>
        </header>

        <div className="flex-1 flex items-center justify-center px-4 py-10">
          <div className="w-full max-w-md bg-white border-[1.5px] border-[#0F0F0F] rounded-[28px] p-6 sm:p-8 flex flex-col gap-5">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#0F0F0F] text-[#C8F53C] flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h1 className="font-display font-bold text-xl text-[#0F0F0F]">
                  Website Owner Admin Panel
                </h1>
                <p className="text-xs text-[#5E5C56]">
                  Restricted control center for all stores, memberships &amp; revenue.
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <a
                href="/api/auth/google?next=/admin"
                className="w-full min-h-[46px] rounded-full bg-[#C8F53C] hover:bg-[#b8e62c] border-[1.5px] border-[#0F0F0F] text-[#0F0F0F] font-bold text-sm flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Sign in with Owner Google →</span>
              </a>
              <Link
                href="/auth/login?next=/admin"
                className="w-full min-h-[40px] rounded-full bg-[#F5F3EE] hover:bg-[#EDE9DE] border border-[#0F0F0F]/25 text-[#0F0F0F] font-semibold text-xs flex items-center justify-center gap-1.5"
              >
                <span>Or sign in via Merchant Account</span>
              </Link>
            </div>

            {pinEnabled && (
              <>
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#5E5C56]">
                  <div className="flex-1 h-px bg-[#0F0F0F]/15" />
                  <span>Or enter Admin Passcode</span>
                  <div className="flex-1 h-px bg-[#0F0F0F]/15" />
                </div>

                <form onSubmit={handlePinUnlock} className="flex flex-col gap-3">
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-[#5E5C56] absolute left-4 top-3.5" />
                    <input
                      type="password"
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value)}
                      placeholder="Enter Super Admin Passcode"
                      className="w-full min-h-[44px] pl-11 pr-4 rounded-full bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F] text-sm font-semibold outline-none focus:bg-white"
                    />
                  </div>
                  <Button type="submit" variant="secondary" isLoading={unlocking} className="w-full">
                    Unlock Website Admin
                  </Button>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  const s = data?.summary;
  const stores = data?.stores || [];
  const merchants = data?.merchants || [];
  const orders = data?.recentOrders || [];

  const filteredStores = stores.filter((st) => {
    const matchesFilter =
      storeFilter === 'all'
        ? true
        : storeFilter === 'live'
        ? st.isLive && st.isPublished
        : storeFilter === 'paused'
        ? !st.isLive
        : st.approvalStatus === storeFilter;

    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      st.name.toLowerCase().includes(q) ||
      st.slug.toLowerCase().includes(q) ||
      (st.email || '').toLowerCase().includes(q) ||
      (st.city || '').toLowerCase().includes(q) ||
      (st.category || '').toLowerCase().includes(q);

    return matchesFilter && matchesSearch;
  });

  return (
    <div className="min-h-screen bg-[#F5F3EE] text-[#0F0F0F]">
      {/* Dark Ink Super Admin Top Bar */}
      <header className="sticky top-0 z-30 bg-[#0F0F0F] text-[#F5F3EE] border-b-[1.5px] border-[#0F0F0F] px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <SnapShoppLogo size="sm" dark className="shrink-0" />
          <span className="px-2.5 py-0.5 rounded-full bg-[#C8F53C] text-[#0F0F0F] text-[10px] font-extrabold uppercase tracking-wider whitespace-nowrap shrink-0">
            Super Admin
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={openPricingEditor}
            className="p-2 rounded-full border border-[#F5F3EE]/30 hover:border-[#C8F53C] text-[#F5F3EE] hover:text-[#C8F53C] transition-colors cursor-pointer"
            title="Adjust membership prices"
            aria-label="Adjust membership prices"
          >
            <IndianRupee className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setGiftTargetType('person');
              setShowGiftPanel(true);
            }}
            className="p-2 rounded-full border border-[#F5F3EE]/30 hover:border-[#C8F53C] text-[#C8F53C] transition-colors cursor-pointer"
            title="Give membership to someone or an existing store"
            aria-label="Give membership"
          >
            <Gift className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={loadDashboard}
            className="p-2 rounded-full border border-[#F5F3EE]/30 hover:border-[#C8F53C] text-[#F5F3EE]"
            title="Refresh metrics"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <Link
            href="/"
            className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full border border-[#F5F3EE]/30 hover:border-[#C8F53C] text-[11px] font-semibold text-[#F5F3EE] whitespace-nowrap"
          >
            <span className="hidden sm:inline">Public Site</span>
            <span className="sm:hidden">Site</span>
            <ExternalLink className="w-3 h-3" />
          </Link>
          <button
            type="button"
            onClick={handleAdminSignOut}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-[#F5F3EE]/30 hover:bg-red-500/20 text-[11px] font-semibold text-[#F5F3EE]"
            title="Sign out"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-3 sm:px-6 py-5 sm:py-7 flex flex-col gap-5">
        {/* Website Identity & Owner Strip */}
        <div className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#5E5C56] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0F0F0F]" />
              <span>Snap Shopp Website Control Center</span>
            </div>
            <h1 className="font-display font-bold text-xl sm:text-2xl text-[#0F0F0F] mt-0.5">
              Platform Stores, Memberships &amp; Operations
            </h1>
            <p className="text-xs text-[#5E5C56] mt-0.5">
              Signed in as <b>{data?.adminEmail || 'Website Owner'}</b> • Live counts across every storefront &amp; owner account.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/subscribe"
              className="px-3.5 py-2 rounded-full bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F] text-xs font-bold hover:bg-[#C8F53C]"
            >
              View Pricing Page
            </Link>
            <Link
              href="/admin/live"
              className="px-3.5 py-2 rounded-full bg-[#0F0F0F] text-[#C8F53C] border-[1.5px] border-[#0F0F0F] text-xs font-bold"
            >
              Merchant Portal →
            </Link>
          </div>
        </div>

        {/* Website KPI Metrics Grid */}
        {s && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="bg-[#C8F53C] border-[1.5px] border-[#0F0F0F] rounded-[20px] p-3.5 sm:p-4">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#0F0F0F]/80 flex items-center gap-1">
                <Store className="w-3.5 h-3.5" />
                <span>Total Stores</span>
              </div>
              <div className="font-display font-extrabold text-2xl sm:text-3xl mt-1">
                {s.totalStores}
              </div>
              <div className="text-[10px] font-semibold mt-1 text-[#0F0F0F]/80">
                {s.liveStores} live • {s.pausedStores} paused
              </div>
            </div>

            <div className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[20px] p-3.5 sm:p-4">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#5E5C56] flex items-center gap-1">
                <Crown className="w-3.5 h-3.5 text-[#0F0F0F]" />
                <span>Memberships</span>
              </div>
              <div className="font-display font-extrabold text-2xl sm:text-3xl mt-1">
                {s.activeSubscriptions}
              </div>
              <div className="text-[10px] font-semibold mt-1 text-[#5E5C56]">
                {s.monthlySubscribers} monthly • {s.yearlySubscribers} yearly
              </div>
            </div>

            <div className="bg-[#D9D2FF] border-[1.5px] border-[#0F0F0F] rounded-[20px] p-3.5 sm:p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#0F0F0F]/80 flex items-center gap-1 min-w-0">
                  <IndianRupee className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Earned Revenue</span>
                </div>
                <button
                  type="button"
                  onClick={openPricingEditor}
                  title="Edit membership prices"
                  aria-label="Edit membership prices"
                  className="px-2 py-0.5 rounded-full bg-white/85 hover:bg-[#C8F53C] border border-[#0F0F0F]/40 text-[10px] font-bold text-[#0F0F0F] inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Pencil className="w-2.5 h-2.5" />
                  <span>Rates</span>
                </button>
              </div>
              <div className="font-display font-extrabold text-2xl sm:text-3xl mt-1">
                ₹{s.subscriptionRevenueInr.toLocaleString('en-IN')}
              </div>
              <div className="text-[10px] font-semibold mt-1 text-[#0F0F0F]/80">
                Rates: ₹{data?.pricingConfig?.monthlyPriceInr ?? 99}/mo • ₹{data?.pricingConfig?.yearlyPriceInr ?? 799}/yr
              </div>
            </div>

            <div className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[20px] p-3.5 sm:p-4">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#5E5C56] flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-[#0F0F0F]" />
                <span>Merchants</span>
              </div>
              <div className="font-display font-extrabold text-2xl sm:text-3xl mt-1">
                {s.totalUsers}
              </div>
              <div className="text-[10px] font-semibold mt-1 text-[#5E5C56]">
                Registered accounts
              </div>
            </div>

            <div className="bg-[#FFD3C2] border-[1.5px] border-[#0F0F0F] rounded-[20px] p-3.5 sm:p-4">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#0F0F0F]/80 flex items-center gap-1">
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Total Orders</span>
              </div>
              <div className="font-display font-extrabold text-2xl sm:text-3xl mt-1">
                {s.totalOrders}
              </div>
              <div className="text-[10px] font-semibold mt-1 text-[#0F0F0F]/80">
                {formatCurrency(s.totalOrderGmvPaise, 'INR')} paid GMV
              </div>
            </div>

            <div className="bg-[#BFF0D4] border-[1.5px] border-[#0F0F0F] rounded-[20px] p-3.5 sm:p-4">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#0F0F0F]/80 flex items-center gap-1">
                <Activity className="w-3.5 h-3.5" />
                <span>Listings</span>
              </div>
              <div className="font-display font-extrabold text-2xl sm:text-3xl mt-1">
                {s.totalProducts + s.totalResources}
              </div>
              <div className="text-[10px] font-semibold mt-1 text-[#0F0F0F]/80">
                {s.totalProducts} items • {s.totalResources} services
              </div>
            </div>
          </div>
        )}

        {/* Section Tabs */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          {[
            { key: 'stores', label: `All Stores (${stores.length})` },
            { key: 'merchants', label: `Merchants & Plans (${merchants.length})` },
            { key: 'orders', label: `All Orders (${orders.length})` },
            { key: 'system', label: 'Platform Health' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key as any)}
              className={`px-4 py-2 rounded-full text-xs font-bold border-[1.5px] whitespace-nowrap shrink-0 transition-all ${
                activeTab === tab.key
                  ? 'bg-[#0F0F0F] border-[#0F0F0F] text-[#C8F53C]'
                  : 'bg-white border-[#0F0F0F] text-[#0F0F0F] hover:bg-[#EDE9DE]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* TAB 1: ALL STORES */}
        {activeTab === 'stores' && (
          <div className="flex flex-col gap-4">
            <div className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[20px] p-3.5 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#5E5C56] absolute left-3.5 top-2.5" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search store name, slug, owner email, city, category..."
                  className="w-full pl-10 pr-4 py-2 rounded-full bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F]/20 text-xs font-semibold outline-none focus:border-[#0F0F0F]"
                />
              </div>
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                {(['all', 'live', 'paused', 'pending', 'rejected'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setStoreFilter(f)}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-bold capitalize border whitespace-nowrap shrink-0 ${
                      storeFilter === f
                        ? 'bg-[#C8F53C] border-[#0F0F0F] text-[#0F0F0F]'
                        : 'bg-white border-[#0F0F0F]/25 text-[#5E5C56]'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            {filteredStores.length === 0 ? (
              <div className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-8 text-center text-xs text-[#5E5C56]">
                No stores match this filter yet.
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {filteredStores.map((st) => (
                  <div
                    key={st.id}
                    className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[22px] p-4 flex flex-col gap-3"
                  >
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-12 h-12 rounded-2xl border-[1.5px] border-[#0F0F0F] bg-[#F5F3EE] overflow-hidden shrink-0 flex items-center justify-center">
                          {st.coverUrl ? (
                            <img src={st.coverUrl} alt={st.name} className="w-full h-full object-cover" />
                          ) : (
                            <Store className="w-5 h-5 text-[#5E5C56]" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-display font-bold text-base text-[#0F0F0F]">
                              {st.name}
                            </h3>
                            <button
                              type="button"
                              onClick={() => {
                                setGiftTargetType('store');
                                setGiftTenantId(st.id);
                                setShowGiftPanel(true);
                              }}
                              title={`Gift membership to ${st.name}`}
                              aria-label={`Gift membership to ${st.name}`}
                              className="w-6 h-6 rounded-full bg-[#F5F3EE] hover:bg-[#C8F53C] border border-[#0F0F0F]/25 hover:border-[#0F0F0F] inline-flex items-center justify-center text-[#0F0F0F] transition-colors shrink-0 cursor-pointer"
                            >
                              <Gift className="w-3 h-3" />
                            </button>
                            <Badge variant={st.isLive ? 'emerald' : 'orange'} hasDot>
                              {st.isLive ? 'Live' : 'Paused'}
                            </Badge>
                            <Badge
                              variant={
                                st.approvalStatus === 'approved'
                                  ? 'emerald'
                                  : st.approvalStatus === 'rejected'
                                  ? 'red'
                                  : 'orange'
                              }
                            >
                              {st.approvalStatus}
                            </Badge>
                            {st.ownerSubscription.active ? (
                              <span className="px-2 py-0.5 rounded-full bg-[#C8F53C] border border-[#0F0F0F] text-[10px] font-bold">
                                {st.ownerSubscription.planName}
                                {typeof st.ownerSubscription.daysRemaining === 'number' && st.ownerSubscription.daysRemaining > 0
                                  ? ` (${st.ownerSubscription.daysRemaining}d left)`
                                  : ''}
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full bg-[#EDE9DE] border border-[#0F0F0F]/20 text-[10px] font-bold text-[#5E5C56]">
                                No Membership
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[#5E5C56] mt-0.5 break-all">
                            /store/{st.slug} • {st.category} • {st.city}
                          </div>
                          <div className="text-[11px] text-[#5E5C56] mt-0.5 break-all">
                            Owner: <b className="text-[#0F0F0F]">{st.email || '—'}</b> • {st.phone || '—'}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-4 gap-2 shrink-0 text-center bg-[#F5F3EE] p-2.5 rounded-2xl border border-[#0F0F0F]/15">
                        <div>
                          <div className="text-[10px] font-bold uppercase text-[#5E5C56]">Items</div>
                          <div className="font-display font-bold text-sm">{st.productsCount}</div>
                        </div>
                        <div>
                          <div className="text-[10px] font-bold uppercase text-[#5E5C56]">Services</div>
                          <div className="font-display font-bold text-sm">{st.resourcesCount}</div>
                        </div>
                        <div>
                          <div className="text-[10px] font-bold uppercase text-[#5E5C56]">Orders</div>
                          <div className="font-display font-bold text-sm">{st.ordersCount}</div>
                        </div>
                        <div>
                          <div className="text-[10px] font-bold uppercase text-[#5E5C56]">Sales</div>
                          <div className="font-display font-bold text-sm">
                            ₹{Math.round(st.gmvPaise / 100)}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#0F0F0F]/10 text-[11px]">
                      <span className="text-[#5E5C56]">
                        Payout: <b className="text-[#0F0F0F]">{st.payoutProvider}</b> • Created{' '}
                        {new Date(st.createdAt).toLocaleDateString('en-IN')}
                      </span>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link
                          href={`/store/${st.slug}`}
                          target="_blank"
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border-[1.5px] border-[#0F0F0F] font-bold text-[#0F0F0F] hover:bg-[#EDE9DE]"
                        >
                          <span>Open</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>

                        <Button
                          size="sm"
                          variant="outline"
                          isLoading={busyId === `live-${st.id}`}
                          onClick={() =>
                            handlePatch(
                              { action: 'toggle_live', tenantId: st.id, isLive: !st.isLive },
                              `live-${st.id}`,
                              st.isLive ? `Paused "${st.name}"` : `Set "${st.name}" live`
                            )
                          }
                        >
                          {st.isLive ? (
                            <>
                              <PauseCircle className="w-3.5 h-3.5 mr-1" /> Pause
                            </>
                          ) : (
                            <>
                              <PlayCircle className="w-3.5 h-3.5 mr-1" /> Go Live
                            </>
                          )}
                        </Button>

                        {st.approvalStatus !== 'approved' && (
                          <Button
                            size="sm"
                            variant="emerald"
                            isLoading={busyId === `app-${st.id}`}
                            onClick={() =>
                              handlePatch(
                                { action: 'set_approval', tenantId: st.id, approvalStatus: 'approved' },
                                `app-${st.id}`,
                                `Approved "${st.name}"`
                              )
                            }
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Approve
                          </Button>
                        )}

                        {st.approvalStatus !== 'rejected' && (
                          <Button
                            size="sm"
                            variant="outline"
                            isLoading={busyId === `rej-${st.id}`}
                            onClick={() =>
                              handlePatch(
                                { action: 'set_approval', tenantId: st.id, approvalStatus: 'rejected' },
                                `rej-${st.id}`,
                                `Rejected "${st.name}"`
                              )
                            }
                          >
                            <XCircle className="w-3.5 h-3.5 mr-1 text-red-600" /> Reject
                          </Button>
                        )}

                        {confirmDeleteId === st.id ? (
                          <div className="flex items-center gap-1">
                            <Button
                              size="sm"
                              variant="destructive"
                              isLoading={busyId === `del-${st.id}`}
                              onClick={() => handleDeleteStore(st)}
                            >
                              Confirm Delete
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              Cancel
                            </Button>
                          </div>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setConfirmDeleteId(st.id)}
                            className="text-red-600 border-red-300"
                          >
                            <Trash2 className="w-3.5 h-3.5 mr-1" /> Delete
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: MERCHANTS & MEMBERSHIPS */}
        {activeTab === 'merchants' && (
          <div className="flex flex-col gap-3">
            {merchants.length === 0 ? (
              <div className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-8 text-center text-xs text-[#5E5C56]">
                No registered merchant accounts found.
              </div>
            ) : (
              merchants.map((m) => (
                <div
                  key={m.userId}
                  className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[22px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-[#0F0F0F] break-all">
                        {m.email || m.phone || m.userId}
                      </span>
                      {m.subscription.active ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#C8F53C] border border-[#0F0F0F] text-[10px] font-bold">
                          Active • {m.subscription.planName} ({m.subscription.daysRemaining}d left)
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#EDE9DE] border border-[#0F0F0F]/20 text-[10px] font-bold text-[#5E5C56]">
                          No Active Plan
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#5E5C56] flex flex-wrap gap-x-2">
                      <span>Stores ({m.storesCount}): {m.stores.map((x) => x.name).join(', ') || 'None yet'}</span>
                      {m.subscription.paymentId && (
                        <span className="font-mono">• Payment: {m.subscription.paymentId}</span>
                      )}
                      {m.subscription.expiresAt && (
                        <span>• Expires: {new Date(m.subscription.expiresAt).toLocaleDateString('en-IN')}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <Button
                      size="sm"
                      variant="outline"
                      isLoading={busyId === `grant-m-${m.userId}`}
                      onClick={() =>
                        handlePatch(
                          {
                            action: 'grant_membership',
                            userId: m.userId,
                            email: m.email,
                            phone: m.phone,
                            planId: 'monthly',
                          },
                          `grant-m-${m.userId}`,
                          'Granted +30 days Monthly membership'
                        )
                      }
                    >
                      +30d Monthly
                    </Button>
                    <Button
                      size="sm"
                      variant="primary"
                      isLoading={busyId === `grant-y-${m.userId}`}
                      onClick={() =>
                        handlePatch(
                          {
                            action: 'grant_membership',
                            userId: m.userId,
                            email: m.email,
                            phone: m.phone,
                            planId: 'yearly',
                          },
                          `grant-y-${m.userId}`,
                          'Granted +365 days Yearly membership'
                        )
                      }
                    >
                      +365d Yearly
                    </Button>
                    {m.subscription.active && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-red-600 border-red-300"
                        isLoading={busyId === `rev-${m.userId}`}
                        onClick={() =>
                          handlePatch(
                            { action: 'revoke_membership', userId: m.userId },
                            `rev-${m.userId}`,
                            'Revoked merchant membership'
                          )
                        }
                      >
                        Revoke
                      </Button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 3: CROSS-SITE ORDERS */}
        {activeTab === 'orders' && (
          <div className="flex flex-col gap-3">
            {orders.length === 0 ? (
              <div className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-8 text-center text-xs text-[#5E5C56]">
                No orders across stores yet.
              </div>
            ) : (
              orders.map((ord) => (
                <div
                  key={ord.id}
                  className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[20px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-[#0F0F0F]">{ord.customerName}</span>
                      <span className="text-xs font-semibold text-[#5E5C56]">@ {ord.storeName}</span>
                      <Badge variant={ord.paymentStatus === 'paid' ? 'emerald' : 'orange'}>
                        {ord.paymentStatus}
                      </Badge>
                      <Badge variant="indigo">{ord.status}</Badge>
                    </div>
                    <div className="text-[11px] text-[#5E5C56] mt-0.5 font-mono break-all">
                      {ord.publicToken} • {ord.customerPhone} •{' '}
                      {new Date(ord.createdAt).toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="font-display font-bold text-base text-[#0F0F0F] shrink-0">
                    {formatCurrency(ord.total, 'INR')}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 4: SYSTEM HEALTH */}
        {activeTab === 'system' && data?.system && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              {
                label: 'Supabase Database & Auth',
                ok: data.system.supabaseConnected,
                detail: data.system.supabaseConnected ? 'Connected (Live Mode)' : 'Not configured',
              },
              {
                label: 'Membership Razorpay Gateway',
                ok: data.system.razorpaySubscriptionsConfigured,
                detail: data.system.razorpaySubscriptionsLive
                  ? 'Live Mode (Server-Only Secrets)'
                  : data.system.razorpaySubscriptionsConfigured
                  ? 'Test Mode Configured'
                  : 'Missing Server Keys',
              },
              {
                label: 'Cloud Media Storage',
                ok: data.system.storageProvider !== 'Not Configured',
                detail: data.system.storageProvider,
              },
              {
                label: 'Gemini AI Search & Scanner',
                ok: data.system.geminiConfigured,
                detail: data.system.geminiConfigured ? 'Configured' : 'Fallback deterministic mode',
              },
              {
                label: 'Google OAuth Sign-In',
                ok: data.system.googleOAuthConfigured,
                detail: data.system.googleOAuthConfigured ? 'Enabled' : 'Email/OTP mode',
              },
            ].map((item) => (
              <div
                key={item.label}
                className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[20px] p-4 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="text-xs font-bold text-[#0F0F0F]">{item.label}</div>
                  <div className="text-[11px] text-[#5E5C56] mt-0.5">{item.detail}</div>
                </div>
                <Badge variant={item.ok ? 'emerald' : 'orange'} hasDot>
                  {item.ok ? 'Healthy' : 'Check'}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Compact Corner-Triggered Gift Membership Modal */}
      {showGiftPanel && (
        <div
          className="fixed inset-0 z-50 bg-[#0F0F0F]/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setShowGiftPanel(false)}
        >
          <form
            onSubmit={handleGiftMembership}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-5 flex flex-col gap-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#C8F53C] border-[1.5px] border-[#0F0F0F] flex items-center justify-center shrink-0">
                  <Gift className="w-4 h-4 text-[#0F0F0F]" />
                </div>
                <div>
                  <h2 className="font-display font-bold text-base text-[#0F0F0F]">
                    Gift Membership
                  </h2>
                  <p className="text-[11px] text-[#5E5C56]">
                    Grant to someone or an existing store
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGiftPanel(false)}
                className="w-7 h-7 rounded-full border border-[#0F0F0F]/20 hover:bg-[#F5F3EE] flex items-center justify-center text-[#0F0F0F] cursor-pointer"
                aria-label="Close"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5 bg-[#F5F3EE] p-1 rounded-full border border-[#0F0F0F]/15">
              <button
                type="button"
                onClick={() => setGiftTargetType('person')}
                className={`py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  giftTargetType === 'person'
                    ? 'bg-[#0F0F0F] text-[#C8F53C]'
                    : 'text-[#5E5C56] hover:text-[#0F0F0F]'
                }`}
              >
                Someone
              </button>
              <button
                type="button"
                onClick={() => {
                  setGiftTargetType('store');
                  if (!giftTenantId && stores[0]?.id) setGiftTenantId(stores[0].id);
                }}
                className={`py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  giftTargetType === 'store'
                    ? 'bg-[#0F0F0F] text-[#C8F53C]'
                    : 'text-[#5E5C56] hover:text-[#0F0F0F]'
                }`}
              >
                Existing Store
              </button>
            </div>

            {giftTargetType === 'person' ? (
              <div>
                <label className="block text-[11px] font-bold uppercase text-[#5E5C56] mb-1">
                  Email or 10-Digit Phone
                </label>
                <input
                  type="text"
                  value={giftContact}
                  onChange={(e) => setGiftContact(e.target.value)}
                  placeholder="friend@gmail.com or 9876543210"
                  className="w-full min-h-[40px] px-3.5 rounded-xl bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F] text-xs font-semibold outline-none focus:bg-white"
                  autoFocus
                />
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-[#5E5C56] mb-1">
                    Existing Store
                  </label>
                  <select
                    value={giftTenantId || stores[0]?.id || ''}
                    onChange={(e) => setGiftTenantId(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F] text-xs font-semibold outline-none focus:bg-white"
                  >
                    {stores.length === 0 ? (
                      <option value="">No stores available</option>
                    ) : (
                      stores.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.name} (/store/{st.slug})
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F0F0F] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={giftActivateStore}
                    onChange={(e) => setGiftActivateStore(e.target.checked)}
                    className="rounded border-[#0F0F0F]"
                  />
                  <span>Keep store Approved &amp; Live</span>
                </label>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-bold uppercase text-[#5E5C56] mb-1">
                Duration
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setGiftDurationMode('30');
                    setGiftPlanId('monthly');
                  }}
                  className={`py-2 rounded-xl text-xs font-bold border-[1.5px] border-[#0F0F0F] cursor-pointer ${
                    giftDurationMode === '30'
                      ? 'bg-[#C8F53C] text-[#0F0F0F]'
                      : 'bg-[#F5F3EE] text-[#0F0F0F]'
                  }`}
                >
                  30d Monthly
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setGiftDurationMode('365');
                    setGiftPlanId('yearly');
                  }}
                  className={`py-2 rounded-xl text-xs font-bold border-[1.5px] border-[#0F0F0F] cursor-pointer ${
                    giftDurationMode === '365'
                      ? 'bg-[#C8F53C] text-[#0F0F0F]'
                      : 'bg-[#F5F3EE] text-[#0F0F0F]'
                  }`}
                >
                  365d Yearly
                </button>
                <button
                  type="button"
                  onClick={() => setGiftDurationMode('custom')}
                  className={`py-2 rounded-xl text-xs font-bold border-[1.5px] border-[#0F0F0F] cursor-pointer ${
                    giftDurationMode === 'custom'
                      ? 'bg-[#C8F53C] text-[#0F0F0F]'
                      : 'bg-[#F5F3EE] text-[#0F0F0F]'
                  }`}
                >
                  Custom Days
                </button>
              </div>

              {giftDurationMode === 'custom' && (
                <input
                  type="number"
                  min={1}
                  max={3650}
                  value={giftCustomDays}
                  onChange={(e) => setGiftCustomDays(e.target.value)}
                  placeholder="Number of days"
                  className="mt-2 w-full min-h-[38px] px-3.5 rounded-xl bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F] text-xs font-semibold outline-none focus:bg-white"
                />
              )}
            </div>

            <Button type="submit" variant="primary" isLoading={grantingGift} className="w-full min-h-[42px]">
              <Gift className="w-3.5 h-3.5 mr-1.5" />
              <span>
                {giftTargetType === 'store' ? 'Activate on Store' : 'Grant Membership'}
              </span>
            </Button>
          </form>
        </div>
      )}

      {/* Compact Adjust Membership Prices Modal */}
      {showPricingModal && (
        <div
          className="fixed inset-0 z-50 bg-[#0F0F0F]/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setShowPricingModal(false)}
        >
          <form
            onSubmit={handleSavePricing}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-5 flex flex-col gap-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#D9D2FF] border-[1.5px] border-[#0F0F0F] flex items-center justify-center shrink-0">
                  <IndianRupee className="w-4 h-4 text-[#0F0F0F]" />
                </div>
                <div>
                  <h2 className="font-display font-bold text-base text-[#0F0F0F]">
                    Adjust Membership Prices
                  </h2>
                  <p className="text-[11px] text-[#5E5C56]">
                    Updates live Razorpay checkout &amp; pricing across Snap Shopp immediately.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPricingModal(false)}
                className="w-7 h-7 rounded-full border border-[#0F0F0F]/20 hover:bg-[#F5F3EE] flex items-center justify-center text-[#0F0F0F] cursor-pointer"
                aria-label="Close"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-[#5E5C56] mb-1">
                  Monthly Price (₹)
                </label>
                <input
                  type="number"
                  min={1}
                  max={50000}
                  value={monthlyPriceInput}
                  onChange={(e) => setMonthlyPriceInput(e.target.value)}
                  className="w-full min-h-[40px] px-3.5 rounded-xl bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F] text-sm font-bold outline-none focus:bg-white"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-[#5E5C56] mb-1">
                  Monthly Days
                </label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={monthlyDaysInput}
                  onChange={(e) => setMonthlyDaysInput(e.target.value)}
                  className="w-full min-h-[40px] px-3.5 rounded-xl bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F] text-sm font-bold outline-none focus:bg-white"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-[#5E5C56] mb-1">
                  Yearly Price (₹)
                </label>
                <input
                  type="number"
                  min={1}
                  max={500000}
                  value={yearlyPriceInput}
                  onChange={(e) => setYearlyPriceInput(e.target.value)}
                  className="w-full min-h-[40px] px-3.5 rounded-xl bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F] text-sm font-bold outline-none focus:bg-white"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-[#5E5C56] mb-1">
                  Yearly Days
                </label>
                <input
                  type="number"
                  min={1}
                  max={3650}
                  value={yearlyDaysInput}
                  onChange={(e) => setYearlyDaysInput(e.target.value)}
                  className="w-full min-h-[40px] px-3.5 rounded-xl bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F] text-sm font-bold outline-none focus:bg-white"
                  required
                />
              </div>
            </div>

            {(() => {
              const m = Math.max(1, Number(monthlyPriceInput) || 99);
              const y = Math.max(1, Number(yearlyPriceInput) || 799);
              const perMo = Math.max(1, Math.round(y / 12));
              const diff = m * 12 - y;
              return (
                <div className="p-3 rounded-xl bg-[#F5F3EE] border border-[#0F0F0F]/15 text-[11px] text-[#0F0F0F] font-semibold">
                  Yearly equals <b>~₹{perMo}/mo</b>
                  {diff > 0 ? ` — merchants save ₹${diff} compared to 12 monthly renewals.` : '.'}
                </div>
              );
            })()}

            <Button type="submit" variant="primary" isLoading={savingPricing} className="w-full min-h-[42px]">
              <IndianRupee className="w-3.5 h-3.5 mr-1" />
              <span>Save Live Prices</span>
            </Button>
          </form>
        </div>
      )}
    </div>
  );
}
