'use client';

// ============================================================
// Snap Shopp — Platform Admin Business Approval Queue (/admin/approvals)
// ============================================================

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { SnapShoppLogo } from '@/components/shared/SnapShoppLogo';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Clock,
  Store,
  MapPin,
  Phone,
  Plus,
  ExternalLink,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { toast } from '@/stores/toastStore';

interface ApprovalItem {
  id: string;
  name: string;
  slug: string;
  category: string;
  icon: string;
  address: string;
  city: string;
  phone: string;
  email?: string;
  priceStarting: string;
  approvalStatus: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string | null;
  approvedAt?: string | null;
  createdAt?: string;
}

interface ApprovalCounts {
  all: number;
  pending: number;
  approved: number;
  rejected: number;
}

export default function AdminApprovalsPage() {
  const [items, setItems] = useState<ApprovalItem[]>([]);
  const [counts, setCounts] = useState<ApprovalCounts>({
    all: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
  });
  const [dataSource, setDataSource] = useState<string>('loading');
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Quick submit form state
  const [newName, setNewName] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newCity, setNewCity] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadApprovals = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/approvals');
      const data = await res.json();
      if (res.status === 401 || res.status === 403) {
        setStatusNote('Super Admin sign-in required. Redirecting to /admin...');
        setItems([]);
        return;
      }
      if (res.ok) {
        setItems(data.items || []);
        setCounts(data.counts || { all: 0, pending: 0, approved: 0, rejected: 0 });
        setDataSource(data.source || 'demo-fallback');
        setStatusNote(data.note || null);
      } else {
        toast.error(data.error || 'Failed to load business approvals');
      }
    } catch {
      toast.error('Network error loading approval queue');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadApprovals();
  }, [loadApprovals]);

  const handleStatusChange = async (
    id: string,
    approvalStatus: 'pending' | 'approved' | 'rejected',
    name: string
  ) => {
    let rejectionReason: string | undefined;
    if (approvalStatus === 'rejected') {
      const reason = window.prompt(`Optional rejection reason for "${name}":`, 'Incomplete business verification');
      if (reason === null) return;
      rejectionReason = reason;
    }

    setBusyId(id);
    try {
      const res = await fetch('/api/admin/approvals', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, approvalStatus, rejectionReason }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not update business status');
      } else {
        toast.success(
          approvalStatus === 'approved'
            ? `"${name}" approved and published to directory, AI Finder & Map!`
            : approvalStatus === 'rejected'
            ? `"${name}" marked rejected`
            : `"${name}" moved back to Pending Review`
        );
        await loadApprovals();
      }
    } catch {
      toast.error('Network error updating approval');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/approvals?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || 'Could not delete store');
      } else {
        setConfirmDeleteId(null);
        toast.success(`Deleted "${name}" permanently.`);
        await loadApprovals();
      }
    } catch {
      toast.error('Network error deleting store');
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmitNew = async (e: React.FormEvent) => {
    e.preventDefault();
    const slug =
      newSlug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-') ||
      newName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/approvals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newName.trim(),
          slug,
          category: newCategory.trim(),
          address: newAddress.trim(),
          city: newCity.trim(),
          phone: newPhone.trim(),
          priceStarting: newPrice.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to submit business');
      } else {
        toast.success(`"${newName}" submitted to Pending Review queue!`);
        setNewName('');
        setNewSlug('');
        setNewAddress('');
        setShowCreateForm(false);
        setFilter('pending');
        await loadApprovals();
      }
    } catch {
      toast.error('Network error submitting business');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredItems = items.filter((item) =>
    filter === 'all' ? true : item.approvalStatus === filter
  );

  return (
    <div className="min-h-screen bg-[#F5F3EE] text-[#0F0F0F]">
      <header className="sticky top-0 z-30 bg-[#0F0F0F] text-[#F5F3EE] border-b-[1.5px] border-[#0F0F0F] px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <SnapShoppLogo size="sm" dark className="shrink-0" />
          <span className="px-2.5 py-1 rounded-full bg-[#C8F53C] text-[#0F0F0F] text-[10px] font-bold uppercase tracking-wider whitespace-nowrap shrink-0">
            Admin
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#C8F53C] text-[#0F0F0F] text-[11px] sm:text-xs font-bold shrink-0 whitespace-nowrap"
          >
            <span>Website Admin</span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#F5F3EE]/30 hover:border-[#C8F53C] text-[11px] sm:text-xs font-semibold text-[#F5F3EE] hover:text-[#C8F53C] transition-colors shrink-0 whitespace-nowrap"
          >
            <span className="hidden sm:inline">View Public Site</span>
            <span className="sm:hidden">Site</span>
            <ExternalLink className="w-3 h-3" />
          </Link>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 flex flex-col gap-6">
        {/* Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-5">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#5E5C56]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#0F0F0F]" />
                Standalone Operations Console
              </span>
            </div>
            <div className="flex items-center gap-2.5 mt-1">
              <div className="w-10 h-10 rounded-xl bg-[#0F0F0F] flex items-center justify-center text-[#C8F53C]">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h1 className="font-display font-bold text-xl text-[#0F0F0F] tracking-tight">
                  Business Moderation &amp; Approval Queue
                </h1>
                <p className="text-xs text-[#5E5C56]">
                  Dedicated platform admin control panel — separate from the public directory and merchant portals.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={loadApprovals}
              className="p-2.5 rounded-full border-[1.5px] border-[#0F0F0F] bg-white hover:bg-[#EDE9DE] text-[#0F0F0F]"
              title="Refresh queue"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setShowCreateForm((v) => !v)}
            >
              <Plus className="w-4 h-4 mr-1" />
              <span>Submit New Shop</span>
            </Button>
          </div>
        </div>

        {statusNote && (
          <div className="bg-[#FFE98A] border-[1.5px] border-[#0F0F0F] text-[#0F0F0F] rounded-2xl px-4 py-2.5 text-xs font-semibold">
            {statusNote}
          </div>
        )}

        {/* Quick Submit New Shop Form */}
        {showCreateForm && (
          <form
            onSubmit={handleSubmitNew}
            className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-5 flex flex-col gap-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-base text-[#0F0F0F]">
                Register New Local Business (Enters Pending Queue)
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="text-xs font-bold text-[#5E5C56] hover:text-[#0F0F0F]"
              >
                Cancel
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <input
                required
                placeholder="Business Name (e.g. FreshBasket Mart)"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="px-4 py-2.5 rounded-full border-[1.5px] border-[#0F0F0F]/25 text-sm bg-[#F5F3EE] outline-none focus:border-[#0F0F0F]"
              />
              <input
                placeholder="URL Slug (auto-generated if blank)"
                value={newSlug}
                onChange={(e) => setNewSlug(e.target.value)}
                className="px-4 py-2.5 rounded-full border-[1.5px] border-[#0F0F0F]/25 text-sm bg-[#F5F3EE] outline-none focus:border-[#0F0F0F]"
              />
              <input
                required
                placeholder="Category (e.g. Grocery / Kirana)"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="px-4 py-2.5 rounded-full border-[1.5px] border-[#0F0F0F]/25 text-sm bg-[#F5F3EE] outline-none focus:border-[#0F0F0F]"
              />
              <input
                required
                placeholder="Street Address"
                value={newAddress}
                onChange={(e) => setNewAddress(e.target.value)}
                className="px-4 py-2.5 rounded-full border-[1.5px] border-[#0F0F0F]/25 text-sm bg-[#F5F3EE] outline-none focus:border-[#0F0F0F]"
              />
              <input
                required
                placeholder="City"
                value={newCity}
                onChange={(e) => setNewCity(e.target.value)}
                className="px-4 py-2.5 rounded-full border-[1.5px] border-[#0F0F0F]/25 text-sm bg-[#F5F3EE] outline-none focus:border-[#0F0F0F]"
              />
              <input
                required
                placeholder="Phone (+91 ...)"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                className="px-4 py-2.5 rounded-full border-[1.5px] border-[#0F0F0F]/25 text-sm bg-[#F5F3EE] outline-none focus:border-[#0F0F0F]"
              />
              <input
                placeholder="Starting Price (e.g. From ₹199)"
                value={newPrice}
                onChange={(e) => setNewPrice(e.target.value)}
                className="px-4 py-2.5 rounded-full border-[1.5px] border-[#0F0F0F]/25 text-sm bg-[#F5F3EE] outline-none focus:border-[#0F0F0F]"
              />
            </div>
            <div className="flex justify-end">
              <Button type="submit" variant="primary" isLoading={submitting}>
                Submit for Admin Approval
              </Button>
            </div>
          </form>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-[#FFE98A] border-[1.5px] border-[#0F0F0F] rounded-[20px] p-4">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#0F0F0F]/75">
              Pending Review
            </span>
            <p className="font-display font-extrabold text-2xl text-[#0F0F0F] mt-1">
              {counts.pending}
            </p>
          </div>
          <div className="bg-[#BFF0D4] border-[1.5px] border-[#0F0F0F] rounded-[20px] p-4">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#0F0F0F]/75">
              Approved &amp; Live
            </span>
            <p className="font-display font-extrabold text-2xl text-[#0F0F0F] mt-1">
              {counts.approved}
            </p>
          </div>
          <div className="bg-[#FFD3C2] border-[1.5px] border-[#0F0F0F] rounded-[20px] p-4">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#0F0F0F]/75">
              Rejected
            </span>
            <p className="font-display font-extrabold text-2xl text-[#0F0F0F] mt-1">
              {counts.rejected}
            </p>
          </div>
          <div className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[20px] p-4">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#5E5C56]">
              Total Registered
            </span>
            <p className="font-display font-extrabold text-2xl text-[#0F0F0F] mt-1">
              {counts.all}
            </p>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-2 flex-wrap">
          {(
            [
              { key: 'all', label: `All (${counts.all})` },
              { key: 'pending', label: `Pending (${counts.pending})` },
              { key: 'approved', label: `Approved (${counts.approved})` },
              { key: 'rejected', label: `Rejected (${counts.rejected})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`px-4 py-2 rounded-full text-xs font-bold border-[1.5px] border-[#0F0F0F] transition-all min-h-[40px] ${
                filter === tab.key
                  ? 'bg-[#0F0F0F] text-[#C8F53C]'
                  : 'bg-white text-[#0F0F0F] hover:bg-[#EDE9DE]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Listings Queue */}
        {loading ? (
          <div className="grid grid-cols-1 gap-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-28 bg-[#EDE9DE] rounded-[24px] animate-pulse"
              />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-10 text-center">
            <Store className="w-8 h-8 text-[#5E5C56] mx-auto mb-2" />
            <p className="text-sm font-bold text-[#0F0F0F]">No businesses in this queue</p>
            <p className="text-xs text-[#5E5C56] mt-1">
              Click &ldquo;Submit New Shop&rdquo; above or onboard via /auth/signup to add a listing.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {filteredItems.map((item) => {
              const isBusy = busyId === item.id;
              return (
                <div
                  key={item.id}
                  className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="w-12 h-12 rounded-2xl bg-[#D9D2FF] border-[1.5px] border-[#0F0F0F] flex items-center justify-center text-2xl shrink-0">
                      {item.icon}
                    </div>
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-display font-bold text-base text-[#0F0F0F]">
                          {item.name}
                        </h3>
                        <Badge
                          variant={
                            item.approvalStatus === 'approved'
                              ? 'emerald'
                              : item.approvalStatus === 'rejected'
                              ? 'red'
                              : 'orange'
                          }
                          hasDot
                        >
                          {item.approvalStatus === 'approved'
                            ? 'Approved & Live'
                            : item.approvalStatus === 'rejected'
                            ? 'Rejected'
                            : 'Pending Review'}
                        </Badge>
                      </div>

                      <div className="flex items-center gap-3 flex-wrap text-xs text-[#5E5C56]">
                        <span className="font-semibold text-[#0F0F0F]">{item.category}</span>
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-[#5E5C56]" />
                          {item.address}
                        </span>
                        <span className="flex items-center gap-1">
                          <Phone className="w-3.5 h-3.5 text-[#5E5C56]" />
                          {item.phone}
                        </span>
                      </div>

                      {item.priceStarting || item.rejectionReason ? (
                        <div className="flex items-center gap-3 text-[11px] text-[#5E5C56]">
                          {item.priceStarting && <span>{item.priceStarting}</span>}
                          {item.rejectionReason && (
                            <span className="text-red-600 font-semibold">
                              Reason: {item.rejectionReason}
                            </span>
                          )}
                        </div>
                      ) : null}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center gap-2 flex-wrap shrink-0">
                    <Link
                      href={`/store/${item.slug}`}
                      className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full border-[1.5px] border-[#0F0F0F] hover:bg-[#EDE9DE] text-xs font-bold text-[#0F0F0F] min-h-[40px]"
                    >
                      <span>Storefront</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>

                    {item.approvalStatus !== 'approved' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatusChange(item.id, 'approved', item.name)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#C8F53C] border-[1.5px] border-[#0F0F0F] hover:bg-[#D5FF52] disabled:opacity-50 text-[#0F0F0F] text-xs font-bold min-h-[40px]"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Approve &amp; Publish</span>
                      </button>
                    )}

                    {item.approvalStatus !== 'rejected' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatusChange(item.id, 'rejected', item.name)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FFD3C2] hover:bg-[#ffc1a8] border-[1.5px] border-[#0F0F0F] disabled:opacity-50 text-[#0F0F0F] text-xs font-bold min-h-[40px]"
                      >
                        <XCircle className="w-4 h-4" />
                        <span>Reject</span>
                      </button>
                    )}

                    {item.approvalStatus !== 'pending' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatusChange(item.id, 'pending', item.name)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#EDE9DE] hover:bg-[#E4E1D8] border-[1.5px] border-[#0F0F0F]/30 disabled:opacity-50 text-[#0F0F0F] text-xs font-bold min-h-[40px]"
                      >
                        <Clock className="w-3.5 h-3.5" />
                        <span>Set Pending</span>
                      </button>
                    )}

                    {confirmDeleteId === item.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDelete(item.id, item.name)}
                          className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] border-[1.5px] border-[#0F0F0F] disabled:opacity-50 text-white text-xs font-bold min-h-[40px]"
                        >
                          <span>Confirm Delete</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(null)}
                          className="inline-flex items-center px-3 py-2 rounded-full bg-white hover:bg-[#EDE9DE] border-[1.5px] border-[#0F0F0F] text-[#0F0F0F] text-xs font-bold min-h-[40px]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(item.id)}
                        className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-[#FFF5F5] hover:bg-[#FEE2E2] border-[1.5px] border-[#DC2626] disabled:opacity-50 text-[#DC2626] text-xs font-bold min-h-[40px]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
