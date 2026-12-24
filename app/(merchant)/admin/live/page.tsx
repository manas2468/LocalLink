'use client';

// ============================================================
// Snap Shopp — Merchant Live Operations & Website Editor (/admin/live)
// Manages any generated or seeded storefront: orders, live status,
// site details, announcement banner, catalog, modules, link & QR.
// ============================================================

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import QRCode from 'qrcode';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { SnapShoppLogo } from '@/components/shared/SnapShoppLogo';
import { MODULE_REGISTRY } from '@/lib/modules/registry';
import { CustomModuleBlueprint, isCustomModuleConfig } from '@/lib/modules/custom-builder';
import { resolveModuleConfig } from '@/lib/modules/defaults';
import { formatCurrency } from '@/lib/utils/cn';
import { AiCatalogScanner } from '@/components/merchant/AiCatalogScanner';
import { AiCustomModuleCreator } from '@/components/merchant/AiCustomModuleCreator';
import { ImageUploadField } from '@/components/merchant/ImageUploadField';
import { ExactLocationPicker } from '@/components/merchant/ExactLocationPicker';
import { RazorpaySetupEditor, SingleModuleEditorCard } from '@/components/merchant/ModuleEditors';
import { ExtractedCatalogItem } from '@/lib/services/catalog-ai';
import { toast } from '@/stores/toastStore';
import { useOnboardingStore } from '@/stores/onboardingStore';
import { Addon, LoyaltyProgram, Order, Product, Resource, Review, Tenant, TenantModule } from '@/types';
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  LogOut,
  Megaphone,
  MessageCircle,
  Pencil,
  Plus,
  QrCode,
  Radio,
  RefreshCw,
  Save,
  Settings,
  Sparkles,
  Store,
  Tag,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';

interface TenantSummary {
  id: string;
  name: string;
  slug: string;
  is_live: boolean;
}

export default function AdminLivePage() {
  const router = useRouter();

  const [tenantsList, setTenantsList] = useState<TenantSummary[]>([]);
  const [authUser, setAuthUser] = useState<{ userId: string; email: string | null; phone: string | null } | null>(null);
  const [isPlatformOwner, setIsPlatformOwner] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [modules, setModules] = useState<TenantModule[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [addons, setAddons] = useState<Addon[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loyaltyProgram, setLoyaltyProgram] = useState<LoyaltyProgram | null>(null);
  const [menuCategories, setMenuCategories] = useState<string[]>([]);
  const [selectedMenuCat, setSelectedMenuCat] = useState<string>('All');
  const [newCategoryName, setNewCategoryName] = useState('');
  const [orders, setOrders] = useState<Order[]>([]);
  const [subscription, setSubscription] = useState<{
    active: boolean;
    planId: string | null;
    planName: string | null;
    status: string;
    expiresAt: string | null;
    daysRemaining: number;
  } | null>(null);
  const [planPrices, setPlanPrices] = useState<{ monthly: number; yearly: number }>({
    monthly: 99,
    yearly: 799,
  });
  const [dataSource, setDataSource] = useState<string>('loading');
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<
    'orders' | 'edit' | 'catalog' | 'payments' | 'editors' | 'modules'
  >('orders');
  const [editingModuleId, setEditingModuleId] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [paymentDraft, setPaymentDraft] = useState<Record<string, any>>({});
  const [savingPayments, setSavingPayments] = useState(false);

  // Share link & QR state
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  // Edit site form state
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editLat, setEditLat] = useState<number | undefined>(undefined);
  const [editLng, setEditLng] = useState<number | undefined>(undefined);
  const [editPhone, setEditPhone] = useState('');
  const [editColor, setEditColor] = useState('#4F46E5');
  const [editCoverUrl, setEditCoverUrl] = useState('');
  const [editLogoUrl, setEditLogoUrl] = useState('');
  const [editAnnouncement, setEditAnnouncement] = useState('');
  const [savingSite, setSavingSite] = useState(false);
  const [notifiedOrderIds, setNotifiedOrderIds] = useState<Record<string, boolean>>({});
  const [r2Status, setR2Status] = useState<{ r2Configured: boolean; activeProvider: string } | null>(null);

  // Add & edit item forms
  const [newServiceName, setNewServiceName] = useState('');
  const [newServiceRate, setNewServiceRate] = useState('');
  const [newProductName, setNewProductName] = useState('');
  const [newProductPrice, setNewProductPrice] = useState('');
  const [newProductCategory, setNewProductCategory] = useState('General');
  const [newProductDesc, setNewProductDesc] = useState('');
  const [newProductImageUrl, setNewProductImageUrl] = useState('');
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [editProdName, setEditProdName] = useState('');
  const [editProdPrice, setEditProdPrice] = useState('0');
  const [editProdCategory, setEditProdCategory] = useState('General');
  const [editProdDesc, setEditProdDesc] = useState('');
  const [editProdImageUrl, setEditProdImageUrl] = useState('');
  const [editingResourceId, setEditingResourceId] = useState<string | null>(null);
  const [editResName, setEditResName] = useState('');
  const [editResRate, setEditResRate] = useState('0');
  const [editResUnit, setEditResUnit] = useState('hour');
  const [editResDesc, setEditResDesc] = useState('');
  const [addingItem, setAddingItem] = useState(false);
  const [confirmDeleteStore, setConfirmDeleteStore] = useState(false);
  const [deletingStore, setDeletingStore] = useState(false);

  const handleDeleteStore = async () => {
    if (!tenant) return;
    setDeletingStore(true);
    try {
      const res = await fetch(
        `/api/admin/store?kind=tenant&id=${encodeURIComponent(tenant.id)}&tenantId=${encodeURIComponent(tenant.id)}`,
        { method: 'DELETE' }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || 'Could not delete store.');
        return;
      }
      if (typeof window !== 'undefined') {
        if (window.localStorage.getItem('locallink_last_slug') === tenant.slug) {
          window.localStorage.removeItem('locallink_last_slug');
          window.localStorage.removeItem('locallink_last_name');
        }
      }
      useOnboardingStore.getState().resetOnboarding();
      setConfirmDeleteStore(false);
      toast.success('Storefront deleted. You can create a new store anytime.');
      await loadStore();
    } catch {
      toast.error('Failed to delete store.');
    } finally {
      setDeletingStore(false);
    }
  };

  const loadStore = useCallback(async (slugOverride?: string) => {
    setLoading(true);
    try {
      let targetSlug = slugOverride;
      if (!targetSlug && typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        targetSlug =
          params.get('slug') ||
          localStorage.getItem('locallink_last_slug') ||
          undefined;
      }

      const url = targetSlug
        ? `/api/admin/store?slug=${encodeURIComponent(targetSlug)}`
        : '/api/admin/store';
      const res = await fetch(url, { cache: 'no-store' });
      if (res.status === 401) {
        router.replace('/auth/login?next=/admin/live');
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load store');

      setAuthChecked(true);
      setAuthUser(data.user || null);
      setIsPlatformOwner(Boolean(data.isPlatformOwner));
      setSubscription(data.subscription || null);
      setTenantsList(data.tenants || []);
      setTenant(data.tenant || null);
      setModules(data.modules || []);
      setResources(data.resources || []);
      setProducts(data.products || []);
      setAddons(data.addons || []);
      setReviews(data.reviews || []);
      setLoyaltyProgram(data.loyaltyProgram || null);
      const cats: string[] =
        Array.isArray(data.categories) && data.categories.length > 0
          ? data.categories
          : ['General'];
      setMenuCategories(cats);
      setNewProductCategory((prev) => (cats.includes(prev) ? prev : cats[0]));
      setOrders(data.orders || []);
      setDataSource(data.source || 'supabase');

      const t: Tenant | null = data.tenant || null;
      if (!t) {
        setLoading(false);
        return;
      }
      setPaymentDraft(resolveModuleConfig(data.modules || [], 'payments', t));
      setEditName(t.name || '');
      setEditCategory(t.category || '');
      setEditAddress(t.address || '');
      setEditCity(t.city || '');
      setEditLat(typeof t.lat === 'number' ? t.lat : undefined);
      setEditLng(typeof t.lng === 'number' ? t.lng : undefined);
      setEditPhone(t.phone || '');
      setEditColor(t.brand_color || '#4F46E5');
      setEditCoverUrl(t.cover_url || '');
      setEditLogoUrl(t.logo_url || '');
      setEditAnnouncement(data.announcement || '');

      if (typeof window !== 'undefined') {
        localStorage.setItem('locallink_last_slug', t.slug);
        localStorage.setItem('locallink_last_name', t.name);
        const liveUrl = `${window.location.origin}/store/${t.slug}`;
        QRCode.toDataURL(liveUrl, {
          errorCorrectionLevel: 'H',
          margin: 2,
          width: 240,
          color: { dark: '#0F172A', light: '#FFFFFF' },
        })
          .then(setQrDataUrl)
          .catch(() => {});
      }
    } catch (e: any) {
      toast.error(e.message || 'Could not load merchant admin');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStore();
    if (typeof window !== 'undefined') {
      const tabParam = new URLSearchParams(window.location.search).get('tab');
      if (tabParam === 'payments' || tabParam === 'orders' || tabParam === 'edit' || tabParam === 'catalog' || tabParam === 'editors' || tabParam === 'modules') {
        setActiveTab(tabParam);
      }
    }
    fetch('/api/storage/upload')
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => s && setR2Status({ r2Configured: Boolean(s.r2Configured), activeProvider: s.activeProvider }))
      .catch(() => {});
    fetch('/api/subscriptions/status', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const m = d?.plans?.find((p: any) => p.id === 'monthly')?.priceInr;
        const y = d?.plans?.find((p: any) => p.id === 'yearly')?.priceInr;
        if (typeof m === 'number' && typeof y === 'number') {
          setPlanPrices({ monthly: m, yearly: y });
        }
      })
      .catch(() => {});
  }, [loadStore]);

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    localStorage.removeItem('locallink_last_slug');
    localStorage.removeItem('locallink_last_name');
    toast.info('Signed out of Merchant Portal');
    router.replace('/auth/login?next=/admin/live');
  };

  const liveUrl =
    typeof window !== 'undefined' && tenant
      ? `${window.location.origin}/store/${tenant.slug}`
      : tenant
      ? `/store/${tenant.slug}`
      : '';

  const handleCopyLink = async () => {
    if (!liveUrl) return;
    await navigator.clipboard.writeText(liveUrl);
    setCopiedLink(true);
    toast.success('Live storefront link copied!');
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleToggleStoreLive = async () => {
    if (!tenant) return;
    const nextLive = !tenant.is_live;
    const res = await fetch('/api/admin/store', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update_tenant',
        tenantId: tenant.id,
        is_live: nextLive,
      }),
    });
    const data = await res.json().catch(() => null);
    if (res.status === 402 || data?.code === 'SUBSCRIPTION_REQUIRED') {
      toast.error(data?.error || 'Membership required to make your store live.');
      router.push('/subscribe?next=/admin/live&reason=go_live');
      return;
    }
    if (res.ok) {
      setTenant({ ...tenant, is_live: nextLive });
      toast.success(
        nextLive
          ? 'Store is now LIVE and accepting orders!'
          : 'Store PAUSED — storefront checkout temporarily disabled.'
      );
    } else {
      toast.error(data?.error || 'Failed to update live status');
    }
  };

  const handleSaveSite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenant) return;
    setSavingSite(true);
    try {
      const res = await fetch('/api/admin/store', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_tenant',
          tenantId: tenant.id,
          name: editName,
          category: editCategory,
          address: editAddress,
          city: editCity,
          ...(typeof editLat === 'number' && Number.isFinite(editLat) ? { lat: editLat } : {}),
          ...(typeof editLng === 'number' && Number.isFinite(editLng) ? { lng: editLng } : {}),
          phone: editPhone,
          brand_color: editColor,
          cover_url: editCoverUrl,
          logo_url: editLogoUrl,
          announcement: editAnnouncement,
        }),
      });
      if (!res.ok) throw new Error('Update failed');
      toast.success('Website changes saved!');
      await loadStore(tenant.slug);
    } catch {
      toast.error('Could not save website changes');
    } finally {
      setSavingSite(false);
    }
  };

  const handleOrderStatus = async (orderId: string, status: Order['status']) => {
    if (!tenant) return;
    setProcessingId(orderId);
    try {
      const res = await fetch('/api/admin/store', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_order_status',
          tenantId: tenant.id,
          orderId,
          status,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || 'Could not update order status');
        return;
      }

      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
      setNotifiedOrderIds((prev) => ({ ...prev, [orderId]: true }));

      const smsTag = data?.notification?.smsSent ? ' + SMS sent' : '';
      toast.success(
        status === 'accepted'
          ? `Order accepted — live notification sent to customer${smsTag}!`
          : status === 'ready'
          ? `Order marked ready — customer alerted${smsTag}!`
          : `Order marked ${status} — customer notified${smsTag}`
      );
    } catch {
      toast.error('Network error while updating order');
    } finally {
      setProcessingId(null);
    }
  };

  const handleMarkOrderPaid = async (orderId: string) => {
    if (!tenant) return;
    setProcessingId(orderId);
    try {
      const res = await fetch('/api/admin/store', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'mark_order_paid',
          tenantId: tenant.id,
          orderId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || 'Could not mark order as paid');
        return;
      }
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId ? { ...o, payment_status: 'paid', deposit_paid: o.total } : o
        )
      );
      toast.success('Order marked PAID — customer receipt updated!');
    } catch {
      toast.error('Network error while marking order paid');
    } finally {
      setProcessingId(null);
    }
  };

  const getCustomerWhatsappHref = (order: Order): string | null => {
    const digits = String(order.customer_phone || '').replace(/\D/g, '');
    if (digits.length < 10) return null;
    const intl = digits.length === 10 ? `91${digits}` : digits;
    const storeTitle = tenant?.name || 'Snap Shopp Store';
    const statusText =
      order.status === 'accepted'
        ? 'has been ACCEPTED'
        : order.status === 'ready'
        ? 'is READY for pickup / check-in'
        : order.status === 'completed'
        ? 'is COMPLETED'
        : order.status === 'declined' || order.status === 'cancelled'
        ? `was ${order.status}`
        : `status is ${order.status}`;
    const msg = `Hi ${order.customer_name}, your order (${order.public_token}) at ${storeTitle} ${statusText}.`;
    return `https://wa.me/${intl}?text=${encodeURIComponent(msg)}`;
  };

  const handleToggleModule = async (moduleId: string, currentEnabled: boolean) => {
    if (!tenant) return;
    const next = !currentEnabled;
    const res = await fetch('/api/admin/store', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'toggle_module',
        tenantId: tenant.id,
        moduleId,
        enabled: next,
      }),
    });
    if (res.ok) {
      setModules((prev) => {
        const exists = prev.some((m) => m.module_id === moduleId);
        if (exists) {
          return prev.map((m) => (m.module_id === moduleId ? { ...m, enabled: next } : m));
        }
        return [
          ...prev,
          {
            id: `tm-${moduleId}`,
            tenant_id: tenant.id,
            module_id: moduleId,
            enabled: next,
            config: {},
            sort_order: prev.length + 1,
          },
        ];
      });
      toast.success(
        next
          ? `${MODULE_REGISTRY[moduleId]?.name || moduleId} enabled — edit its settings below!`
          : `${MODULE_REGISTRY[moduleId]?.name || moduleId} disabled on storefront`
      );
      if (next) {
        setEditingModuleId(moduleId);
      } else if (editingModuleId === moduleId) {
        setEditingModuleId(null);
      }
    } else {
      const errData = await res.json().catch(() => null);
      toast.error(errData?.error || 'Could not update module in database');
    }
  };

  const handleSaveModuleConfig = async (
    moduleId: string,
    config: Record<string, any>
  ): Promise<boolean> => {
    if (!tenant) return false;
    const res = await fetch('/api/admin/store', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'save_module_config',
        tenantId: tenant.id,
        moduleId,
        config,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      toast.error(data.error || 'Could not save module settings');
      return false;
    }
    const savedConfig = data.config || config;
    setModules((prev) => {
      const exists = prev.some((m) => m.module_id === moduleId);
      if (exists) {
        return prev.map((m) => (m.module_id === moduleId ? { ...m, config: savedConfig } : m));
      }
      return [
        ...prev,
        {
          id: `tm-${moduleId}`,
          tenant_id: tenant.id,
          module_id: moduleId,
          enabled: true,
          config: savedConfig,
          sort_order: prev.length + 1,
        },
      ];
    });
    if (moduleId === 'payments') {
      setPaymentDraft(savedConfig);
    }
    if (moduleId === 'loyalty') {
      setLoyaltyProgram({
        id: loyaltyProgram?.id || `loy-${tenant.id}`,
        tenant_id: tenant.id,
        required_count: Number(savedConfig.required_count ?? 5),
        rule_text: String(savedConfig.rule_text || ''),
        reward_text: String(savedConfig.reward_text || ''),
      });
    }
    const label = savedConfig?.name || MODULE_REGISTRY[moduleId]?.name || moduleId;
    if (!isCustomModuleConfig(savedConfig)) {
      toast.success(`Saved ${label} settings!`);
    }
    return true;
  };

  const handleSaveDedicatedPayments = async () => {
    if (!tenant) return;
    setSavingPayments(true);
    try {
      const isPayEnabled = enabledMap.get('payments');
      if (!isPayEnabled) {
        await fetch('/api/admin/store', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'toggle_module',
            tenantId: tenant.id,
            moduleId: 'payments',
            enabled: true,
          }),
        });
      }
      const ok = await handleSaveModuleConfig('payments', paymentDraft);
      if (ok) {
        await loadStore(tenant.slug);
      }
    } finally {
      setSavingPayments(false);
    }
  };

  const handleDeleteCustomModule = async (moduleId: string) => {
    if (!tenant) return;
    const res = await fetch('/api/admin/store', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'delete_custom_module',
        tenantId: tenant.id,
        moduleId,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast.error(data.error || 'Could not remove custom module');
      return;
    }
    setModules((prev) => prev.filter((m) => m.module_id !== moduleId));
    if (editingModuleId === moduleId) setEditingModuleId(null);
    toast.success('Custom module deleted');
  };

  const handleCustomModuleCreated = async (moduleId: string, blueprint: CustomModuleBlueprint) => {
    if (!tenant) return;
    setModules((prev) => [
      {
        id: `tm-${tenant.id}-${moduleId}`,
        tenant_id: tenant.id,
        module_id: moduleId,
        enabled: true,
        config: blueprint,
        sort_order: prev.length + 1,
      },
      ...prev.filter((m) => m.module_id !== moduleId),
    ]);
    setEditingModuleId(moduleId);
    setActiveTab('modules');
    await loadStore(tenant.slug);
    setEditingModuleId(moduleId);
  };

  const handleSaveEditedResource = async (resourceId: string) => {
    if (!tenant || !editResName.trim()) return;
    const priceInr = Number(editResRate || 0);
    const res = await fetch('/api/admin/store', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update_resource',
        tenantId: tenant.id,
        resourceId,
        name: editResName.trim(),
        priceInr,
        rate_unit: editResUnit,
        description: editResDesc.trim(),
      }),
    });
    if (res.ok) {
      setResources((prev) =>
        prev.map((r) =>
          r.id === resourceId
            ? {
                ...r,
                name: editResName.trim(),
                rate: Math.max(0, Math.round(priceInr * 100)),
                rate_unit: editResUnit as any,
                description: editResDesc.trim(),
              }
            : r
        )
      );
      setEditingResourceId(null);
      toast.success('Bookable service/space updated on live storefront!');
    }
  };

  const handleToggleResource = async (r: Resource) => {
    if (!tenant) return;
    const nextStatus = r.status === 'active' ? 'maintenance' : 'active';
    const res = await fetch('/api/admin/store', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'toggle_resource_status',
        tenantId: tenant.id,
        resourceId: r.id,
        status: nextStatus,
      }),
    });
    if (res.ok) {
      setResources((prev) => prev.map((x) => (x.id === r.id ? { ...x, status: nextStatus } : x)));
      toast.info(`${r.name} marked ${nextStatus}`);
    }
  };

  const handleToggleProduct = async (p: Product) => {
    if (!tenant) return;
    const nextStatus = p.stock_status === 'in_stock' ? 'out_of_stock' : 'in_stock';
    const res = await fetch('/api/admin/store', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'toggle_product_stock',
        tenantId: tenant.id,
        productId: p.id,
        stock_status: nextStatus,
      }),
    });
    if (res.ok) {
      setProducts((prev) =>
        prev.map((x) => (x.id === p.id ? { ...x, stock_status: nextStatus } : x))
      );
      toast.info(`${p.name} marked ${nextStatus === 'in_stock' ? 'In Stock' : 'Out of Stock'}`);
    }
  };

  const handleAddCategory = async () => {
    if (!tenant) return;
    const clean = newCategoryName.trim();
    if (!clean) return;
    if (menuCategories.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      toast.info(`Category "${clean}" already exists`);
      return;
    }
    const nextCats = [...menuCategories, clean];
    const res = await fetch('/api/admin/store', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'save_categories',
        tenantId: tenant.id,
        categories: nextCats,
      }),
    });
    if (res.ok) {
      setMenuCategories(nextCats);
      setNewProductCategory(clean);
      setSelectedMenuCat(clean);
      setNewCategoryName('');
      toast.success(`Created menu category "${clean}"!`);
    }
  };

  const handleRemoveCategory = async (cat: string) => {
    if (!tenant) return;
    if (menuCategories.length <= 1) {
      toast.error('Keep at least 1 category');
      return;
    }
    const nextCats = menuCategories.filter((c) => c !== cat);
    const res = await fetch('/api/admin/store', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'save_categories',
        tenantId: tenant.id,
        categories: nextCats,
        removedCategory: cat,
      }),
    });
    if (res.ok) {
      setMenuCategories(nextCats);
      setProducts((prev) =>
        prev.map((p) => (p.category === cat ? { ...p, category: nextCats[0] } : p))
      );
      if (selectedMenuCat === cat) setSelectedMenuCat('All');
      if (newProductCategory === cat) setNewProductCategory(nextCats[0]);
      toast.info(`Removed "${cat}" (items moved to ${nextCats[0]})`);
    }
  };

  const handleSaveEditedProduct = async (productId: string) => {
    if (!tenant || !editProdName.trim()) return;
    const priceInr = Number(editProdPrice || 0);
    const res = await fetch('/api/admin/store', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update_product',
        tenantId: tenant.id,
        productId,
        name: editProdName.trim(),
        priceInr,
        category: editProdCategory,
        description: editProdDesc.trim(),
        image_url: editProdImageUrl.trim(),
      }),
    });
    if (res.ok) {
      setProducts((prev) =>
        prev.map((p) =>
          p.id === productId
            ? {
                ...p,
                name: editProdName.trim(),
                price: Math.max(0, Math.round(priceInr * 100)),
                category: editProdCategory,
                description: editProdDesc.trim(),
                image_url: editProdImageUrl.trim() || undefined,
              }
            : p
        )
      );
      setEditingProductId(null);
      toast.success('Menu item updated on live storefront!');
    }
  };

  const handleAddItem = async (kind: 'resource' | 'product') => {
    if (!tenant) return;
    const name = kind === 'resource' ? newServiceName.trim() : newProductName.trim();
    const priceInr = kind === 'resource' ? Number(newServiceRate) : Number(newProductPrice);
    if (!name) {
      toast.error('Enter a name first');
      return;
    }

    setAddingItem(true);
    try {
      const res = await fetch('/api/admin/store', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind,
          tenantId: tenant.id,
          name,
          priceInr,
          ...(kind === 'product'
            ? {
                category: newProductCategory,
                description: newProductDesc.trim(),
                image_url: newProductImageUrl.trim(),
              }
            : {}),
        }),
      });
      const data = await res.json();
      if (res.ok && data.item) {
        if (kind === 'resource') {
          setResources((prev) => [...prev, data.item]);
          setNewServiceName('');
        } else {
          setProducts((prev) => [...prev, data.item]);
          if (!menuCategories.includes(data.item.category)) {
            setMenuCategories((prev) => [...prev, data.item.category]);
          }
          setNewProductName('');
          setNewProductDesc('');
          setNewProductImageUrl('');
        }
        toast.success(`Added "${name}" to live storefront!`);
      }
    } finally {
      setAddingItem(false);
    }
  };

  const handleDeleteItem = async (kind: 'resource' | 'product', id: string) => {
    if (!tenant) return;
    const res = await fetch(
      `/api/admin/store?kind=${kind}&id=${encodeURIComponent(id)}&tenantId=${encodeURIComponent(
        tenant.id
      )}`,
      { method: 'DELETE' }
    );
    if (res.ok) {
      if (kind === 'resource') setResources((prev) => prev.filter((r) => r.id !== id));
      else setProducts((prev) => prev.filter((p) => p.id !== id));
      toast.info('Removed from catalog');
    }
  };

  const enabledMap = new Map(modules.map((m) => [m.module_id, m.enabled]));
  const enabledCount = modules.filter((m) => m.enabled).length;
  const grossSales = orders.reduce((s, o) => s + (o.total || 0), 0);
  const pendingOrdersCount = orders.filter((o) => o.status === 'pending').length;

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#F5F3EE] flex flex-col items-center justify-center p-8 gap-3 text-center">
        <div className="w-8 h-8 rounded-full border-2 border-[#0F0F0F] border-t-transparent animate-spin" />
        <span className="text-xs font-semibold text-[#5E5C56]">Verifying merchant session...</span>
      </div>
    );
  }

  if (authChecked && !tenant) {
    return (
      <div className="min-h-screen bg-[#F5F3EE] flex flex-col items-center justify-center px-4 py-12">
        <div className="max-w-md w-full bg-white border-[1.5px] border-[#0F0F0F] rounded-[28px] p-6 text-center flex flex-col gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#D9D2FF] border-[1.5px] border-[#0F0F0F] text-[#0F0F0F] flex items-center justify-center mx-auto">
            <Store className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display font-bold text-xl text-[#0F0F0F]">
              No Stores Connected Yet
            </h1>
            <p className="text-xs text-[#5E5C56] mt-1">
              Signed in as{' '}
              <b className="text-[#0F0F0F]">
                {authUser?.email || authUser?.phone || 'Merchant'}
              </b>
              . You don&apos;t have any stores linked to this account yet.
            </p>
            {subscription?.active && (
              <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#C8F53C] border-[1.5px] border-[#0F0F0F] text-[11px] font-bold text-[#0F0F0F]">
                Active Membership Ready — Launch Your Next Store Free
              </div>
            )}
          </div>
          <Button
            variant="primary"
            onClick={() => {
              useOnboardingStore.getState().resetOnboarding();
              router.push('/onboarding/identity');
            }}
            className="w-full"
          >
            Launch Your First Store →
          </Button>
          {isPlatformOwner && (
            <Link
              href="/admin"
              className="w-full min-h-[42px] rounded-full bg-[#0F0F0F] text-[#C8F53C] border-[1.5px] border-[#0F0F0F] text-xs font-bold flex items-center justify-center gap-1.5"
            >
              Open Website Owner Admin (/admin) →
            </Link>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="text-xs font-bold text-[#5E5C56] hover:text-red-600 flex items-center justify-center gap-1"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out / Switch Account</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F3EE] text-[#0F0F0F] pb-24">
      <header className="sticky top-0 z-30 bg-[#F5F3EE]/95 backdrop-blur border-b-[1.5px] border-[#0F0F0F]/15 px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
        <Link href="/" className="shrink-0">
          <SnapShoppLogo size="sm" />
        </Link>
        <div className="flex items-center gap-2 text-xs font-bold shrink-0">
          {isPlatformOwner && (
            <Link
              href="/admin"
              className="px-2.5 sm:px-3 py-1 rounded-full bg-[#0F0F0F] text-[#C8F53C] border-[1.5px] border-[#0F0F0F] text-[10px] sm:text-[11px] whitespace-nowrap hover:opacity-90"
            >
              Website Admin →
            </Link>
          )}
          <span className="px-2.5 sm:px-3 py-1 rounded-full bg-[#C8F53C] border-[1.5px] border-[#0F0F0F] text-[10px] sm:text-[11px] whitespace-nowrap">
            {isPlatformOwner ? 'Owner Portal' : 'Merchant Portal'}
          </span>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-3 sm:px-6 py-4 sm:py-6 flex flex-col gap-4 sm:gap-5">
        {/* Top Bar with Store Switcher + Live Toggle */}
        <div className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[22px] sm:rounded-[24px] p-3.5 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3.5 sm:gap-4">
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex items-center gap-2 text-xs font-bold text-[#5E5C56] flex-wrap">
              <Link href="/" className="hover:text-[#0F0F0F]">
                Home
              </Link>
              <span>•</span>
              <span>Merchant Admin</span>
              {authUser && (
                <span className="px-2 py-0.5 rounded-full bg-[#EDE9DE] border border-[#0F0F0F]/20 text-[#0F0F0F] text-[10px] sm:text-[11px] font-semibold truncate max-w-[200px] sm:max-w-none">
                  {authUser.email || authUser.phone}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 mt-1 min-w-0">
              <Store className="w-4 h-4 sm:w-5 sm:h-5 text-[#0F0F0F] shrink-0" />
              <select
                value={tenant?.slug || ''}
                onChange={(e) => loadStore(e.target.value)}
                aria-label="Select business to manage"
                className="flex-1 min-w-0 max-w-full font-display font-bold text-sm sm:text-lg text-[#0F0F0F] bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F] rounded-full px-3 sm:px-4 py-1.5 outline-none truncate"
              >
                {tenantsList.map((t) => (
                  <option key={t.id} value={t.slug}>
                    {t.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => loadStore(tenant?.slug)}
                className="p-2 rounded-full border-[1.5px] border-[#0F0F0F] bg-white hover:bg-[#EDE9DE] shrink-0"
                title="Refresh store data"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => {
                  useOnboardingStore.getState().resetOnboarding();
                  router.push('/onboarding/identity');
                }}
                className="px-3 py-1.5 rounded-full border-[1.5px] border-[#0F0F0F] bg-[#C8F53C] hover:bg-[#b8e52e] text-[#0F0F0F] font-bold text-xs whitespace-nowrap shrink-0"
                title="Create another storefront"
              >
                + New
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            {tenant && (
              <>
                <button
                  type="button"
                  onClick={handleToggleStoreLive}
                  className={`px-3.5 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 border-[1.5px] border-[#0F0F0F] transition-all ${
                    tenant.is_live
                      ? 'bg-[#BFF0D4] text-[#0F0F0F]'
                      : 'bg-[#FFE98A] text-[#0F0F0F]'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      tenant.is_live ? 'bg-emerald-600 animate-pulse' : 'bg-amber-600'
                    }`}
                  />
                  <span>{tenant.is_live ? 'Open' : 'Paused'}</span>
                </button>

                <Link
                  href={`/store/${tenant.slug}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0F0F0F] hover:bg-[#232320] text-[#C8F53C] text-xs font-bold transition-colors"
                >
                  <span>Open Storefront</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>

                {!confirmDeleteStore ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteStore(true)}
                    title="Delete this store"
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-full bg-[#FFF5F5] border-[1.5px] border-[#DC2626] hover:bg-[#FEE2E2] text-xs font-bold text-[#DC2626] whitespace-nowrap cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Store</span>
                  </button>
                ) : (
                  <div className="inline-flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      disabled={deletingStore}
                      onClick={handleDeleteStore}
                      className="px-3 py-2 rounded-full bg-[#DC2626] text-white border-[1.5px] border-[#0F0F0F] hover:bg-[#B91C1C] text-xs font-bold whitespace-nowrap disabled:opacity-60 cursor-pointer"
                    >
                      {deletingStore ? 'Deleting...' : 'Confirm Delete'}
                    </button>
                    <button
                      type="button"
                      disabled={deletingStore}
                      onClick={() => setConfirmDeleteStore(false)}
                      className="px-2.5 py-2 rounded-full bg-white text-[#0F0F0F] border-[1.5px] border-[#0F0F0F] hover:bg-[#EDE9DE] text-xs font-bold whitespace-nowrap cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleLogout}
                  title="Sign out"
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full border-[1.5px] border-[#0F0F0F]/30 hover:border-[#0F0F0F] hover:bg-[#FFD3C2] text-xs font-bold text-[#0F0F0F]"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Merchant Membership Status Strip */}
        {subscription && (
          <div
            className={`p-3 rounded-2xl border-[1.5px] border-[#0F0F0F] flex flex-wrap items-center justify-between gap-2 text-xs ${
              subscription.active ? 'bg-[#C8F53C]/50' : 'bg-[#D9D2FF]'
            }`}
          >
            <div className="font-semibold text-[#0F0F0F]">
              {subscription.active ? (
                <span>
                  Membership: <b>{subscription.planName}</b> • {subscription.daysRemaining} day{subscription.daysRemaining === 1 ? '' : 's'} left
                </span>
              ) : (
                <span>
                  No active website membership • Subscribe (₹{planPrices.monthly}/mo or ₹{planPrices.yearly}/yr) to create or go live
                </span>
              )}
            </div>
            <Link
              href="/subscribe?next=/admin/live"
              className="px-3 py-1 rounded-full bg-[#0F0F0F] text-[#C8F53C] text-[11px] font-bold whitespace-nowrap"
            >
              {subscription.active ? 'Manage Plan' : 'Activate Plan →'}
            </Link>
          </div>
        )}

        {/* Store Paused Banner */}
        {tenant && !tenant.is_live && (
          <div className="p-3.5 bg-[#FFE98A] border-[1.5px] border-[#0F0F0F] rounded-2xl flex items-center gap-2.5 text-xs text-[#0F0F0F] font-semibold">
            <AlertTriangle className="w-4 h-4 text-[#0F0F0F] shrink-0" />
            <span>Store is currently PAUSED. Customer checkout is disabled until resumed.</span>
          </div>
        )}

        {/* Live Link & Scannable QR Code Kit */}
        {tenant && (
          <div className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[22px] sm:rounded-[24px] p-3.5 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4">
            <div className="flex items-center gap-3 sm:gap-4 min-w-0">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border-[1.5px] border-[#0F0F0F] bg-white p-1.5 shrink-0 flex items-center justify-center">
                {qrDataUrl ? (
                  <img src={qrDataUrl} alt={`QR for ${tenant.name}`} className="w-full h-full object-contain" />
                ) : (
                  <QrCode className="w-8 h-8 text-[#5E5C56]" />
                )}
              </div>
              <div className="flex flex-col gap-1 min-w-0 flex-1">
                <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#5E5C56]">
                  Generated Storefront Link &amp; QR Code
                </span>
                <span className="text-[11px] sm:text-xs font-mono font-bold text-[#0F0F0F] break-all sm:truncate">
                  {liveUrl}
                </span>
                <div className="flex items-center gap-2 flex-wrap mt-1">
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border-[1.5px] border-[#0F0F0F]/30 bg-[#F5F3EE] hover:border-[#0F0F0F] text-xs font-bold text-[#0F0F0F]"
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5 text-[#0F0F0F]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedLink ? 'Copied!' : 'Copy Link'}</span>
                  </button>
                  {qrDataUrl && (
                    <a
                      href={qrDataUrl}
                      download={`${tenant.slug}-qr.png`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border-[1.5px] border-[#0F0F0F]/30 bg-[#F5F3EE] hover:border-[#0F0F0F] text-xs font-bold text-[#0F0F0F]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download QR</span>
                    </a>
                  )}
                  <Link
                    href="/dashboard/publish"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border-[1.5px] border-[#0F0F0F] bg-[#D9D2FF] hover:bg-[#cbbff9] text-xs font-bold text-[#0F0F0F]"
                  >
                    <span>Table Tent PDF &amp; Stickers →</span>
                  </Link>
                </div>
              </div>
            </div>

            {/* Live Metrics */}
            <div className="grid grid-cols-3 gap-1.5 sm:gap-2 shrink-0">
              <div className="p-2 sm:p-3 bg-[#C8F53C] border-[1.5px] border-[#0F0F0F] rounded-2xl text-center">
                <div className="text-[10px] font-bold text-[#0F0F0F]/75 uppercase">Sales</div>
                <div className="font-mono text-xs sm:text-sm font-extrabold text-[#0F0F0F] truncate">
                  {formatCurrency(grossSales, tenant.currency)}
                </div>
              </div>
              <div className="p-2 sm:p-3 bg-[#D9D2FF] border-[1.5px] border-[#0F0F0F] rounded-2xl text-center">
                <div className="text-[10px] font-bold text-[#0F0F0F]/75 uppercase">Orders</div>
                <div className="font-mono text-xs sm:text-sm font-extrabold text-[#0F0F0F]">{orders.length}</div>
              </div>
              <div className="p-2 sm:p-3 bg-[#FFE98A] border-[1.5px] border-[#0F0F0F] rounded-2xl text-center">
                <div className="text-[10px] font-bold text-[#0F0F0F]/75 uppercase">Pending</div>
                <div className="font-mono text-xs sm:text-sm font-extrabold text-[#0F0F0F]">
                  {pendingOrdersCount}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Admin Tabs — Horizontal Swipe on Mobile, Clean Wrap on Tablet/Desktop */}
        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar sm:flex-wrap pb-1">
          {(() => {
            const pMod = modules.find((m) => m.module_id === 'payments');
            const pCfg = pMod?.config || {};
            const payReady = Boolean(
              (pCfg.payout_provider === 'merchant_razorpay' && pCfg.razorpay_key_id && pCfg.has_razorpay_secret) ||
                (pCfg.payout_provider === 'merchant_upi' && pCfg.upi_id) ||
                (pCfg.payout_provider === 'razorpay_route' && pCfg.razorpay_account_id)
            );
            return (
              [
                { key: 'orders', label: `Orders & Queue (${orders.length})` },
                { key: 'edit', label: 'Edit Website & Banner' },
                { key: 'catalog', label: `Services & Products (${resources.length + products.length})` },
                {
                  key: 'payments',
                  label: payReady ? 'Payments & Razorpay ✓' : 'Payments & Razorpay',
                  highlight: !payReady,
                },
                { key: 'editors', label: `Module Content (${enabledCount})` },
                { key: 'modules', label: `All Modules (${enabledCount})` },
              ] as const
            ).map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveTab(t.key)}
                className={`px-3.5 sm:px-4 py-2 rounded-full text-[11px] sm:text-xs font-bold border-[1.5px] border-[#0F0F0F] transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  activeTab === t.key
                    ? 'bg-[#0F0F0F] text-[#C8F53C]'
                    : 'highlight' in t && t.highlight
                    ? 'bg-[#FFE98A] text-[#0F0F0F] hover:bg-[#ffe166]'
                    : 'bg-white text-[#0F0F0F] hover:bg-[#EDE9DE]'
                }`}
              >
                {t.key === 'payments' && <CreditCard className="w-3.5 h-3.5" />}
                <span>{t.label}</span>
              </button>
            ));
          })()}
        </div>

        {/* TAB 1: ORDERS & QUEUE */}
        {activeTab === 'orders' && (
          <div className="flex flex-col gap-3">
            {orders.length === 0 ? (
              <div className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-8 text-center">
                <p className="text-sm font-bold text-[#0F0F0F]">No incoming orders yet</p>
                <p className="text-xs text-[#5E5C56] mt-1">
                  Open your storefront, add a service or item to cart, and complete checkout to see incoming orders appear here.
                </p>
              </div>
            ) : (
              orders.map((order) => (
                <div
                  key={order.id}
                  className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">{order.customer_name}</span>
                      <Badge
                        variant={
                          order.status === 'accepted' || order.status === 'ready' || order.status === 'completed'
                            ? 'emerald'
                            : order.status === 'declined'
                            ? 'red'
                            : 'orange'
                        }
                      >
                        {order.status}
                      </Badge>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2 flex-wrap">
                      <span>
                        {order.customer_phone} • Token <span className="font-mono">{order.public_token}</span> • Total{' '}
                        <b>{formatCurrency(order.total, tenant?.currency || 'INR')}</b>
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          order.payment_status === 'paid'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            : order.payment_status === 'partial'
                            ? 'bg-amber-50 border-amber-200 text-amber-800'
                            : 'bg-slate-50 border-slate-200 text-slate-600'
                        }`}
                      >
                        {order.payment_status === 'paid'
                          ? 'Paid'
                          : order.payment_status === 'partial'
                          ? `Deposit Paid (${formatCurrency(order.deposit_paid || 0, tenant?.currency || 'INR')})`
                          : 'Unpaid (Pay at Store)'}
                      </span>
                    </div>
                    {order.note && <div className="text-xs text-slate-600 mt-1">Note: {order.note}</div>}
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {order.payment_status !== 'paid' && order.status !== 'declined' && order.status !== 'cancelled' && (
                      <Button
                        size="sm"
                        variant="outline"
                        isLoading={processingId === order.id}
                        onClick={() => handleMarkOrderPaid(order.id)}
                      >
                        Mark Paid
                      </Button>
                    )}
                    {order.status === 'pending' && (
                      <>
                        <Button
                          size="sm"
                          variant="emerald"
                          isLoading={processingId === order.id}
                          onClick={() => handleOrderStatus(order.id, 'accepted')}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Accept
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          isLoading={processingId === order.id}
                          onClick={() => handleOrderStatus(order.id, 'declined')}
                          className="text-red-600"
                        >
                          <XCircle className="w-3.5 h-3.5 mr-1" /> Decline
                        </Button>
                      </>
                    )}

                    {(order.status === 'accepted' || order.status === 'preparing') && (
                      <>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-700">
                          <Check className="w-3.5 h-3.5" />
                          {notifiedOrderIds[order.id] ? 'Accepted • Notified' : 'Accepted'}
                        </span>
                        <Button
                          size="sm"
                          variant="primary"
                          isLoading={processingId === order.id}
                          onClick={() => handleOrderStatus(order.id, 'ready')}
                        >
                          Mark Ready
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          isLoading={processingId === order.id}
                          onClick={() => handleOrderStatus(order.id, 'completed')}
                        >
                          Complete
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          isLoading={processingId === order.id}
                          onClick={() => handleOrderStatus(order.id, 'cancelled')}
                          className="text-red-600"
                        >
                          <XCircle className="w-3.5 h-3.5 mr-1" /> Cancel
                        </Button>
                      </>
                    )}

                    {order.status === 'ready' && (
                      <>
                        <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#D9D2FF] border-[1.5px] border-[#0F0F0F] text-[11px] font-bold text-[#0F0F0F]">
                          <Bell className="w-3.5 h-3.5" /> Ready • Notified
                        </span>
                        <Button
                          size="sm"
                          variant="emerald"
                          isLoading={processingId === order.id}
                          onClick={() => handleOrderStatus(order.id, 'completed')}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Mark Completed
                        </Button>
                      </>
                    )}

                    {(order.status === 'completed' || order.status === 'declined' || order.status === 'cancelled') && (
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold capitalize ${
                          order.status === 'completed'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            : 'bg-red-50 border-red-200 text-red-700'
                        }`}
                      >
                        {order.status === 'completed' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5" />
                        )}
                        {order.status}
                      </span>
                    )}

                    {order.status !== 'pending' && getCustomerWhatsappHref(order) && (
                      <a
                        href={getCustomerWhatsappHref(order) || '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100 transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                        WhatsApp Customer
                      </a>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 2: EDIT WEBSITE & BANNER */}
        {activeTab === 'edit' && tenant && (
          <form
            onSubmit={handleSaveSite}
            className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-5 flex flex-col gap-4"
          >
            <h2 className="font-display font-bold text-base text-[#0F0F0F] flex items-center gap-2">
              <Settings className="w-4 h-4 text-[#0F0F0F]" />
              <span>Update Generated Website Details</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700">Business Name</label>
                <input
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold outline-none focus:border-indigo-600"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700">Category</label>
                <input
                  required
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold outline-none focus:border-indigo-600"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700">Address</label>
                <input
                  required
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold outline-none focus:border-indigo-600"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700">City</label>
                <input
                  required
                  value={editCity}
                  onChange={(e) => setEditCity(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold outline-none focus:border-indigo-600"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700">Phone / WhatsApp</label>
                <input
                  required
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold outline-none focus:border-indigo-600"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700">Brand Accent Color</label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="color"
                    value={editColor}
                    onChange={(e) => setEditColor(e.target.value)}
                    className="w-10 h-10 rounded-lg border border-slate-200 cursor-pointer"
                  />
                  <input
                    value={editColor}
                    onChange={(e) => setEditColor(e.target.value)}
                    className="flex-1 px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-mono"
                  />
                </div>
              </div>
            </div>

            <div>
              <ExactLocationPicker
                businessName={editName}
                address={editAddress}
                city={editCity}
                lat={editLat}
                lng={editLng}
                onChange={(next) => {
                  if (next.address !== undefined) setEditAddress(next.address);
                  if (next.city !== undefined) setEditCity(next.city);
                  if ('lat' in next) setEditLat(next.lat);
                  if ('lng' in next) setEditLng(next.lng);
                }}
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700">Top Announcement / Offer Banner</label>
              <input
                value={editAnnouncement}
                onChange={(e) => setEditAnnouncement(e.target.value)}
                placeholder="e.g. 20% Off Weekend Bookings!"
                className="mt-1 w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold outline-none focus:border-indigo-600"
              />
            </div>

            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex flex-col gap-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs font-bold text-slate-900">
                  Store Banner &amp; Logo Media
                </span>
                {r2Status && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      r2Status.r2Configured
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-indigo-100 text-indigo-800'
                    }`}
                  >
                    {r2Status.r2Configured
                      ? 'Cloud Media Connected'
                      : 'Media Storage Ready'}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <ImageUploadField
                  label="Hero Cover Photo / Promo Video (MP4)"
                  value={editCoverUrl}
                  onChange={setEditCoverUrl}
                  folder="covers"
                  tenantId={tenant.id}
                  allowVideo
                />
                <ImageUploadField
                  label="Store Logo"
                  value={editLogoUrl}
                  onChange={setEditLogoUrl}
                  folder="logos"
                  tenantId={tenant.id}
                />
              </div>
            </div>

            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-3 flex-wrap">
              <div>
                <div className="text-xs font-bold text-slate-900">Store Payment &amp; Razorpay Account</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {(() => {
                    const pMod = modules.find((m) => m.module_id === 'payments');
                    const cfg = pMod?.config || {};
                    if (cfg.payout_provider === 'merchant_razorpay' && cfg.razorpay_key_id) {
                      return `Connected to store Razorpay (${cfg.razorpay_key_id})`;
                    }
                    if (cfg.payout_provider === 'merchant_upi' && cfg.upi_id) {
                      return `Connected to Direct Merchant UPI (${cfg.upi_id})`;
                    }
                    if (cfg.payout_provider === 'razorpay_route' && cfg.razorpay_account_id) {
                      return `Connected to Razorpay Route (${cfg.razorpay_account_id})`;
                    }
                    return 'Pay at Store active — connect your own Razorpay Key or UPI ID for online payments.';
                  })()}
                </div>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setActiveTab('payments')}
              >
                Configure Store Razorpay / UPI →
              </Button>
            </div>

            <div className="flex justify-end">
              <Button type="submit" variant="primary" isLoading={savingSite}>
                <Save className="w-4 h-4 mr-1.5" />
                <span>Save Website Changes</span>
              </Button>
            </div>
          </form>
        )}

        {activeTab === 'edit' && tenant && (
          <div className="mt-6 bg-[#FFF5F5] border-[1.5px] border-[#DC2626] rounded-[24px] p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h3 className="font-display font-bold text-base text-[#991B1B]">
                  Danger Zone — Delete Storefront
                </h3>
                <p className="text-xs text-[#7F1D1D] mt-1 leading-relaxed">
                  Permanently deletes <b className="text-[#0F0F0F]">{tenant.name}</b> along with its items,
                  orders, bookings, and modules. Your active Snap Shopp membership stays attached to your
                  account so you can immediately launch another store.
                </p>
              </div>
              {!confirmDeleteStore ? (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteStore(true)}
                  className="px-4 py-2.5 rounded-full bg-white border-[1.5px] border-[#DC2626] text-[#DC2626] hover:bg-[#FEE2E2] font-bold text-xs whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Delete This Store
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={deletingStore}
                    onClick={handleDeleteStore}
                    className="px-4 py-2.5 rounded-full bg-[#DC2626] text-white border-[1.5px] border-[#0F0F0F] hover:bg-[#B91C1C] font-bold text-xs whitespace-nowrap disabled:opacity-60 cursor-pointer"
                  >
                    {deletingStore ? 'Deleting...' : 'Confirm Permanent Delete'}
                  </button>
                  <button
                    type="button"
                    disabled={deletingStore}
                    onClick={() => setConfirmDeleteStore(false)}
                    className="px-4 py-2.5 rounded-full bg-white text-[#0F0F0F] border-[1.5px] border-[#0F0F0F] hover:bg-[#EDE9DE] font-bold text-xs whitespace-nowrap disabled:opacity-60 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: SERVICES & PRODUCTS */}
        {activeTab === 'catalog' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Services / Bookables */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-col gap-3">
              <h3 className="font-display font-bold text-sm text-slate-900">
                Bookable Services &amp; Spaces ({resources.length})
              </h3>
              <div className="flex gap-2">
                <input
                  placeholder="New service name"
                  value={newServiceName}
                  onChange={(e) => setNewServiceName(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
                <input
                  type="number"
                  placeholder="₹"
                  value={newServiceRate}
                  onChange={(e) => setNewServiceRate(e.target.value)}
                  className="w-20 px-2.5 py-2 rounded-xl border border-slate-200 text-xs"
                />
                <Button
                  size="sm"
                  variant="primary"
                  isLoading={addingItem}
                  onClick={() => handleAddItem('resource')}
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
              <div className="flex flex-col gap-2">
                {resources.map((r) => {
                  const isEditingRes = editingResourceId === r.id;
                  if (isEditingRes) {
                    return (
                      <div
                        key={r.id}
                        className="p-3 bg-[#D9D2FF]/50 border-[1.5px] border-[#0F0F0F] rounded-2xl flex flex-col gap-2"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            value={editResName}
                            onChange={(e) => setEditResName(e.target.value)}
                            placeholder="Service / Space Name"
                            className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold outline-none"
                          />
                          <div className="flex gap-1.5">
                            <input
                              type="number"
                              value={editResRate}
                              onChange={(e) => setEditResRate(e.target.value)}
                              placeholder="₹"
                              className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold outline-none"
                            />
                            <select
                              value={editResUnit}
                              onChange={(e) => setEditResUnit(e.target.value)}
                              className="flex-1 px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold outline-none"
                            >
                              <option value="hour">/ hr</option>
                              <option value="session">/ session</option>
                              <option value="day">/ day</option>
                              <option value="fixed">fixed</option>
                            </select>
                          </div>
                        </div>
                        <input
                          value={editResDesc}
                          onChange={(e) => setEditResDesc(e.target.value)}
                          placeholder="Short description..."
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs outline-none"
                        />
                        <div className="flex gap-2">
                          <Button size="sm" variant="primary" onClick={() => handleSaveEditedResource(r.id)}>
                            Save
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => setEditingResourceId(null)}>
                            Cancel
                          </Button>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={r.id}
                      className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">{r.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {formatCurrency(r.rate, tenant?.currency || 'INR')} / {r.rate_unit || 'hr'} • {r.status}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingResourceId(r.id);
                            setEditResName(r.name);
                            setEditResRate(String(Math.round(r.rate / 100)));
                            setEditResUnit(r.rate_unit || 'hour');
                            setEditResDesc(r.description || '');
                          }}
                          className="p-1.5 rounded-full border-[1.5px] border-[#0F0F0F]/25 bg-white text-[#0F0F0F] hover:border-[#0F0F0F]"
                          title="Edit service / space"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleResource(r)}
                          className={`px-2 py-1 rounded-lg text-[11px] font-bold border ${
                            r.status === 'active'
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                              : 'bg-orange-50 border-orange-200 text-orange-700'
                          }`}
                        >
                          {r.status === 'active' ? 'Active' : 'Maintenance'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteItem('resource', r.id)}
                          className="p-1 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Products / Menu & Custom Categories */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-col gap-3.5">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-sm text-slate-900">
                  Menu Categories &amp; Items ({products.length})
                </h3>
                <span className="text-[11px] font-bold text-indigo-600">
                  {menuCategories.length} Categories
                </span>
              </div>

              <AiCatalogScanner
                businessName={tenant?.name}
                businessCategory={tenant?.category}
                onApply={async ({
                  categories: scannedCats,
                  items: scannedItems,
                  mode,
                }: {
                  categories: string[];
                  items: ExtractedCatalogItem[];
                  mode: 'append' | 'replace';
                }) => {
                  if (!tenant) return;
                  const res = await fetch('/api/admin/store', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      kind: 'batch_catalog',
                      tenantId: tenant.id,
                      mode,
                      categories: scannedCats,
                      items: scannedItems,
                    }),
                  });
                  const data = await res.json();
                  if (!res.ok || !data.success) {
                    toast.error(data.error || 'Could not import scanned catalog');
                    return;
                  }
                  const nextCats: string[] = data.categories || scannedCats;
                  setMenuCategories(nextCats);
                  if (mode === 'replace') {
                    setProducts(data.items || []);
                  } else {
                    setProducts((prev) => [...prev, ...(data.items || [])]);
                  }
                  setNewProductCategory(nextCats[0] || 'General');
                  setSelectedMenuCat('All');
                  toast.success(
                    `Saved ${data.items?.length || 0} scanned items! Edit any item below.`
                  );
                }}
              />

              {/* Create Custom Category Box */}
              <div className="p-3.5 bg-[#D9D2FF] border-[1.5px] border-[#0F0F0F] rounded-2xl flex flex-col gap-2">
                <label className="text-[11px] font-bold text-[#0F0F0F] flex items-center gap-1">
                  <Tag className="w-3.5 h-3.5 text-[#0F0F0F]" />
                  <span>Menu Categories (e.g. Cones, Cups, Sundaes, Starters)</span>
                </label>
                <div className="flex gap-2">
                  <input
                    placeholder="New category name..."
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCategory();
                      }
                    }}
                    className="flex-1 px-3.5 py-1.5 rounded-full border-[1.5px] border-[#0F0F0F] bg-white text-xs font-semibold outline-none"
                  />
                  <Button size="sm" variant="secondary" onClick={handleAddCategory}>
                    + Category
                  </Button>
                </div>

                {/* Filter Chips */}
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedMenuCat('All')}
                    className={`px-3 py-1 rounded-full text-[11px] font-bold border-[1.5px] border-[#0F0F0F] ${
                      selectedMenuCat === 'All'
                        ? 'bg-[#0F0F0F] text-[#C8F53C]'
                        : 'bg-white text-[#0F0F0F]'
                    }`}
                  >
                    All ({products.length})
                  </button>
                  {menuCategories.map((cat) => {
                    const active = selectedMenuCat === cat;
                    const count = products.filter((p) => p.category === cat).length;
                    return (
                      <div
                        key={cat}
                        className={`inline-flex items-center gap-1 pl-3 pr-2 py-1 rounded-full text-[11px] font-bold border-[1.5px] border-[#0F0F0F] ${
                          active
                            ? 'bg-[#0F0F0F] text-[#C8F53C]'
                            : 'bg-white text-[#0F0F0F]'
                        }`}
                      >
                        <button type="button" onClick={() => setSelectedMenuCat(cat)}>
                          {cat} ({count})
                        </button>
                        {menuCategories.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveCategory(cat)}
                            className="p-0.5 rounded-full hover:bg-slate-200/40"
                            title={`Delete category ${cat}`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Add Item Under Selected Category */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-col gap-2">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    value={newProductCategory}
                    onChange={(e) => setNewProductCategory(e.target.value)}
                    aria-label="Menu item category"
                    className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-800"
                  >
                    {menuCategories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <input
                    placeholder="Item name (e.g. Waffle Cone)"
                    value={newProductName}
                    onChange={(e) => setNewProductName(e.target.value)}
                    className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold outline-none focus:border-indigo-600"
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    placeholder="Description / toppings (optional)"
                    value={newProductDesc}
                    onChange={(e) => setNewProductDesc(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs outline-none focus:border-indigo-600"
                  />
                  <div className="flex items-center bg-white border border-slate-200 rounded-lg px-2 w-24">
                    <span className="text-xs text-slate-400 mr-1">₹</span>
                    <input
                      type="number"
                      placeholder="150"
                      value={newProductPrice}
                      onChange={(e) => setNewProductPrice(e.target.value)}
                      className="w-full text-xs font-mono font-bold outline-none"
                    />
                  </div>
                  <Button
                    size="sm"
                    variant="primary"
                    isLoading={addingItem}
                    onClick={() => handleAddItem('product')}
                  >
                    <Plus className="w-4 h-4 mr-1" /> Add
                  </Button>
                </div>
                <ImageUploadField
                  label="Item Photo / Video (optional)"
                  value={newProductImageUrl}
                  onChange={setNewProductImageUrl}
                  folder="products"
                  tenantId={tenant?.id}
                  compact
                  allowVideo
                />
              </div>

              {/* Filtered Products List */}
              <div className="flex flex-col gap-2">
                {products
                  .filter((p) => selectedMenuCat === 'All' || p.category === selectedMenuCat)
                  .map((p) => {
                    const isEditing = editingProductId === p.id;
                    if (isEditing) {
                      return (
                        <div
                          key={p.id}
                          className="p-3.5 bg-[#D9D2FF]/50 border-[1.5px] border-[#0F0F0F] rounded-2xl flex flex-col gap-2"
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <select
                              value={editProdCategory}
                              onChange={(e) => setEditProdCategory(e.target.value)}
                              className="px-2.5 py-1.5 rounded-xl border-[1.5px] border-[#0F0F0F] bg-white text-xs font-bold"
                            >
                              {menuCategories.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                            <input
                              value={editProdName}
                              onChange={(e) => setEditProdName(e.target.value)}
                              className="sm:col-span-2 px-3 py-1.5 rounded-xl border-[1.5px] border-[#0F0F0F] bg-white text-xs font-bold"
                            />
                          </div>
                          <div className="flex gap-2">
                            <input
                              value={editProdDesc}
                              onChange={(e) => setEditProdDesc(e.target.value)}
                              placeholder="Description"
                              className="flex-1 px-3 py-1.5 rounded-xl border-[1.5px] border-[#0F0F0F]/40 bg-white text-xs"
                            />
                            <input
                              type="number"
                              value={editProdPrice}
                              onChange={(e) => setEditProdPrice(e.target.value)}
                              className="w-20 px-2.5 py-1.5 rounded-xl border-[1.5px] border-[#0F0F0F]/40 bg-white text-xs font-mono font-bold"
                            />
                            <Button
                              size="sm"
                              variant="emerald"
                              onClick={() => handleSaveEditedProduct(p.id)}
                            >
                              Save
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setEditingProductId(null)}
                            >
                              Cancel
                            </Button>
                          </div>
                          <ImageUploadField
                            label="Item Photo"
                            value={editProdImageUrl}
                            onChange={setEditProdImageUrl}
                            folder="products"
                            tenantId={tenant?.id}
                            compact
                          />
                        </div>
                      );
                    }

                    return (
                      <div
                        key={p.id}
                        className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {p.image_url && (
                            <img
                              src={p.image_url}
                              alt={p.name}
                              className="w-9 h-9 rounded-lg object-cover border border-slate-200 shrink-0"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="px-2 py-0.5 rounded-full bg-[#C8F53C] border border-[#0F0F0F] text-[#0F0F0F] text-[10px] font-bold">
                                {p.category || 'General'}
                              </span>
                              <span className="text-xs font-bold text-slate-900 truncate">{p.name}</span>
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                              {formatCurrency(p.price, tenant?.currency || 'INR')} • {p.stock_status}
                              {p.description ? ` • ${p.description}` : ''}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProductId(p.id);
                              setEditProdName(p.name);
                              setEditProdPrice(String(Math.round(p.price / 100)));
                              setEditProdCategory(p.category || menuCategories[0] || 'General');
                              setEditProdDesc(p.description || '');
                              setEditProdImageUrl(p.image_url || '');
                            }}
                            className="p-1.5 rounded-full border-[1.5px] border-[#0F0F0F]/25 bg-white text-[#0F0F0F] hover:border-[#0F0F0F]"
                            title="Edit item"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleProduct(p)}
                            className={`px-2 py-1 rounded-lg text-[11px] font-bold border ${
                              p.stock_status === 'in_stock'
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                : 'bg-red-50 border-red-200 text-red-700'
                            }`}
                          >
                            {p.stock_status === 'in_stock' ? 'In Stock' : 'Out of Stock'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteItem('product', p.id)}
                            className="p-1 text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        )}

        {/* TAB: PAYMENTS & RAZORPAY */}
        {activeTab === 'payments' && tenant && (
          <div className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-4 sm:p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3 flex-wrap border-b border-[#0F0F0F]/10 pb-3">
              <div>
                <h2 className="font-display font-bold text-base sm:text-lg text-[#0F0F0F]">
                  Razorpay &amp; Payment Setup
                </h2>
                <p className="text-xs text-[#5E5C56]">
                  Connect your own Razorpay account so customer payments go straight to you and issue verified Paid Receipts.
                </p>
              </div>
              {tenant.slug && (
                <Link
                  href={`/store/${tenant.slug}/checkout`}
                  className="text-xs font-bold text-[#0F0F0F] underline"
                >
                  View Store Checkout →
                </Link>
              )}
            </div>

            <RazorpaySetupEditor
              tenant={tenant}
              draft={paymentDraft}
              setField={(key, val) => setPaymentDraft((prev) => ({ ...prev, [key]: val }))}
              onSave={handleSaveDedicatedPayments}
              saving={savingPayments}
              showSaveButton
            />
          </div>
        )}

        {/* TAB 4: MODULE CONTENT & SETTINGS EDITORS (EVERY ENABLED MODULE) */}
        {activeTab === 'editors' && tenant && (
          <div className="flex flex-col gap-4">
            <div className="bg-[#D9D2FF] border-[1.5px] border-[#0F0F0F] rounded-[24px] p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <div className="text-xs font-bold text-[#0F0F0F]">
                    Customize Every Active Module ({enabledCount})
                  </div>
                  <p className="text-[11px] text-[#0F0F0F]/75 mt-0.5">
                    Every built-in and custom AI module enabled for your business has its live workspace below.
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Button size="sm" variant="primary" onClick={() => setActiveTab('modules')}>
                    <Sparkles className="w-3.5 h-3.5 mr-1" /> Create Custom Module (AI)
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setActiveTab('modules')}>
                    + Toggle Modules
                  </Button>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {modules
                  .filter((m) => m.enabled && (MODULE_REGISTRY[m.module_id] || isCustomModuleConfig(m.config)))
                  .map((m) => (
                    <a
                      key={m.module_id}
                      href={`#editor-${m.module_id}`}
                      className="px-3 py-1 rounded-full bg-white border-[1.5px] border-[#0F0F0F] text-[11px] font-bold text-[#0F0F0F] hover:bg-[#C8F53C] transition-all"
                    >
                      {MODULE_REGISTRY[m.module_id]?.name ||
                        (isCustomModuleConfig(m.config) ? `✦ ${m.config.name}` : m.module_id)}
                    </a>
                  ))}
              </div>
            </div>

            {modules.filter((m) => m.enabled && (MODULE_REGISTRY[m.module_id] || isCustomModuleConfig(m.config)))
              .length === 0 ? (
              <div className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-8 text-center">
                <p className="text-sm font-bold text-[#0F0F0F]">No active modules yet</p>
                <p className="text-xs text-[#5E5C56] mt-1">
                  Open the All Modules tab to activate built-in capabilities or create your own module with AI.
                </p>
                <Button className="mt-3" size="sm" variant="primary" onClick={() => setActiveTab('modules')}>
                  Choose or Create Modules →
                </Button>
              </div>
            ) : (
              modules
                .filter((m) => m.enabled && (MODULE_REGISTRY[m.module_id] || isCustomModuleConfig(m.config)))
                .map((m) => (
                  <SingleModuleEditorCard
                    key={m.module_id}
                    tenant={tenant}
                    moduleId={m.module_id}
                    modules={modules}
                    resources={resources}
                    products={products}
                    addons={addons}
                    reviews={reviews}
                    orders={orders}
                    loyaltyProgram={loyaltyProgram}
                    onSaveModuleConfig={handleSaveModuleConfig}
                    onDeleteCustomModule={handleDeleteCustomModule}
                    onJumpToCatalogTab={() => setActiveTab('catalog')}
                    onMutateEntity={() => loadStore(tenant.slug)}
                  />
                ))
            )}
          </div>
        )}

        {/* TAB 5: ALL MODULES TOGGLES + AI CUSTOM MODULE STUDIO + INLINE WORKSPACE */}
        {activeTab === 'modules' && tenant && (
          <div className="flex flex-col gap-4">
            <div className="bg-[#D9D2FF] border-[1.5px] border-[#0F0F0F] rounded-[24px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-[#0F0F0F]">
                  {enabledCount} Active Storefront Modules
                </div>
                <p className="text-[11px] text-[#0F0F0F]/75 mt-0.5">
                  Toggle any built-in module below, click <b>Edit Content</b> to customize it, or build your own module with AI.
                </p>
              </div>
              <Link
                href={`/store/${tenant.slug}`}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#0F0F0F] hover:bg-[#232320] text-[#C8F53C] text-xs font-bold shrink-0"
              >
                <span>Open Storefront ({enabledCount} Modules)</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>

            <AiCustomModuleCreator
              tenantId={tenant.id}
              businessName={tenant.name}
              businessCategory={tenant.category}
              onCreated={handleCustomModuleCreated}
            />

            {editingModuleId && enabledMap.get(editingModuleId) && (
              <SingleModuleEditorCard
                tenant={tenant}
                moduleId={editingModuleId}
                modules={modules}
                resources={resources}
                products={products}
                addons={addons}
                reviews={reviews}
                orders={orders}
                loyaltyProgram={loyaltyProgram}
                onSaveModuleConfig={handleSaveModuleConfig}
                onDeleteCustomModule={handleDeleteCustomModule}
                onJumpToCatalogTab={() => setActiveTab('catalog')}
                onMutateEntity={() => loadStore(tenant.slug)}
                onClose={() => setEditingModuleId(null)}
              />
            )}

            {/* Custom AI Modules Created by Merchant */}
            {modules.some((m) => isCustomModuleConfig(m.config)) && (
              <div className="flex flex-col gap-2">
                <div className="text-xs font-bold text-[#0F0F0F] uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#0F0F0F]" />
                  <span>Your Custom AI Modules</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {modules
                    .filter((m) => isCustomModuleConfig(m.config))
                    .map((m) => {
                      const bp = m.config as CustomModuleBlueprint;
                      const isEditingNow = editingModuleId === m.module_id;
                      return (
                        <div
                          key={m.module_id}
                          className={`p-3.5 rounded-[20px] border-[1.5px] flex flex-col justify-between gap-2.5 transition-all ${
                            isEditingNow
                              ? 'bg-[#C8F53C] border-[#0F0F0F]'
                              : m.enabled
                              ? 'bg-[#D9D2FF]/45 border-[#0F0F0F]'
                              : 'bg-white border-[#0F0F0F]/20'
                          }`}
                        >
                          <label className="flex items-start justify-between gap-2 cursor-pointer">
                            <div>
                              <div className="text-xs font-bold text-[#0F0F0F]">{bp.name}</div>
                              <div className="text-[11px] text-[#5E5C56] mt-0.5 line-clamp-2">
                                {bp.description}
                              </div>
                            </div>
                            <input
                              type="checkbox"
                              checked={m.enabled}
                              onChange={() => handleToggleModule(m.module_id, m.enabled)}
                              className="w-5 h-5 accent-[#0F0F0F] rounded cursor-pointer shrink-0 mt-0.5"
                            />
                          </label>
                          <div className="flex items-center justify-between pt-1.5 border-t border-[#0F0F0F]/15 gap-2">
                            <span className="text-[10px] font-bold text-[#0F0F0F] uppercase">
                              {bp.visibility === 'admin_only' ? 'Admin Only' : 'Storefront'} • {bp.entries?.length || 0} rows
                            </span>
                            <div className="flex items-center gap-1.5">
                              {m.enabled && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingModuleId(m.module_id);
                                    if (typeof window !== 'undefined') {
                                      window.scrollTo({ top: 340, behavior: 'smooth' });
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white border-[1.5px] border-[#0F0F0F] hover:bg-[#0F0F0F] hover:text-[#C8F53C] text-[11px] font-bold text-[#0F0F0F] transition-colors"
                                >
                                  <Pencil className="w-3 h-3" />
                                  <span>{isEditingNow ? 'Open Above' : 'Open Workspace'}</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => void handleDeleteCustomModule(m.module_id)}
                                className="p-1.5 rounded-full border border-red-200 text-red-600 hover:bg-red-50 bg-white"
                                title="Delete custom module"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {Object.values(MODULE_REGISTRY).map((mod) => {
                const isEnabled = Boolean(enabledMap.get(mod.id));
                const isEditingNow = editingModuleId === mod.id;
                return (
                  <div
                    key={mod.id}
                    className={`p-3.5 rounded-[20px] border-[1.5px] flex flex-col justify-between gap-2.5 transition-all ${
                      isEditingNow
                        ? 'bg-[#C8F53C] border-[#0F0F0F]'
                        : isEnabled
                        ? 'bg-[#C8F53C]/30 border-[#0F0F0F]'
                        : 'bg-white border-[#0F0F0F]/20 hover:border-[#0F0F0F]'
                    }`}
                  >
                    <label className="flex items-start justify-between gap-2 cursor-pointer">
                      <div>
                        <div className="text-xs font-bold text-[#0F0F0F]">{mod.name}</div>
                        <div className="text-[11px] text-[#5E5C56] mt-0.5 line-clamp-2">
                          {mod.description}
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={isEnabled}
                        onChange={() => handleToggleModule(mod.id, isEnabled)}
                        className="w-5 h-5 accent-[#0F0F0F] rounded cursor-pointer shrink-0 mt-0.5"
                      />
                    </label>
                    {isEnabled && (
                      <div className="flex items-center justify-between pt-1.5 border-t border-[#0F0F0F]/15">
                        <span className="text-[10px] font-bold text-[#0F0F0F] uppercase">Active</span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingModuleId(mod.id);
                            if (typeof window !== 'undefined') {
                              window.scrollTo({ top: 180, behavior: 'smooth' });
                            }
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white border-[1.5px] border-[#0F0F0F] hover:bg-[#0F0F0F] hover:text-[#C8F53C] text-[11px] font-bold text-[#0F0F0F] transition-colors"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>{isEditingNow ? 'Editing Above' : 'Edit Content'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Navigation Bar */}
      <div className="fixed bottom-3 left-1/2 -translate-x-1/2 w-[92%] max-w-md bg-[#0F0F0F] border-[1.5px] border-[#0F0F0F] px-4 py-2.5 flex items-center justify-around z-40 shadow-xl rounded-full">
        <button
          onClick={() => router.push(`/admin/live${tenant ? `?slug=${tenant.slug}` : ''}`)}
          className="flex flex-col items-center gap-0.5 text-[#C8F53C] font-bold text-[10px]"
        >
          <Radio className="w-4 h-4" />
          <span>Dashboard</span>
        </button>

        <button
          onClick={() => {
            if (tenant?.slug) {
              router.push(`/store/${tenant.slug}`);
            } else {
              router.push('/');
            }
          }}
          className="flex flex-col items-center gap-0.5 text-[#F5F3EE]/65 hover:text-[#F5F3EE] font-bold text-[10px]"
        >
          <ExternalLink className="w-4 h-4" />
          <span>Storefront</span>
        </button>

        <button
          onClick={() => router.push('/dashboard/publish')}
          className="flex flex-col items-center gap-0.5 text-[#F5F3EE]/65 hover:text-[#F5F3EE] font-bold text-[10px]"
        >
          <QrCode className="w-4 h-4" />
          <span>Link &amp; QR</span>
        </button>

        <button
          onClick={() => router.push(`/admin/marketing${tenant ? `?slug=${tenant.slug}` : ''}`)}
          className="flex flex-col items-center gap-0.5 text-[#F5F3EE]/65 hover:text-[#F5F3EE] font-bold text-[10px]"
        >
          <Megaphone className="w-4 h-4" />
          <span>Marketing</span>
        </button>
      </div>
    </div>
  );
}
