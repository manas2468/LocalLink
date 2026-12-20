'use client';

// ============================================================
// Snap Shopp — Universal Admin Module Editor Panel
// Provides live editing UI for ALL 35 modules in MODULE_REGISTRY.
// Every added module on a storefront can be edited here and saved
// directly to Supabase (tenant_modules.config & entity tables).
// ============================================================

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Lock,
  MessageSquare,
  Pencil,
  Plus,
  Save,
  ShieldCheck,
  Smartphone,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ImageUploadField } from '@/components/merchant/ImageUploadField';
import { CustomModuleWorkspace } from '@/components/merchant/CustomModuleWorkspace';
import { MODULE_REGISTRY } from '@/lib/modules/registry';
import { isCustomModuleConfig } from '@/lib/modules/custom-builder';
import { isVideoAssetUrl } from '@/lib/utils/media';
import { resolveModuleConfig } from '@/lib/modules/defaults';
import { formatCurrency } from '@/lib/utils/cn';
import {
  Addon,
  LoyaltyProgram,
  Order,
  Product,
  Resource,
  Review,
  Tenant,
  TenantModule,
} from '@/types';

interface FieldSpec {
  key: string;
  label: string;
  type?: 'text' | 'number' | 'select';
  options?: string[];
  placeholder?: string;
}

function CollectionListEditor({
  title,
  items,
  fields,
  onChange,
  addLabel = '+ Add Entry',
  createEmpty,
  previewImageKey,
  tenantId,
}: {
  title: string;
  items: Record<string, any>[];
  fields: FieldSpec[];
  onChange: (next: Record<string, any>[]) => void;
  addLabel?: string;
  createEmpty: () => Record<string, any>;
  previewImageKey?: string;
  tenantId?: string;
}) {
  const [newItem, setNewItem] = useState<Record<string, any>>(createEmpty);

  const handleAdd = () => {
    const firstKey = fields[0]?.key;
    if (firstKey && !String(newItem[firstKey] ?? '').trim()) return;
    onChange([...items, { ...newItem, id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}` }]);
    setNewItem(createEmpty());
  };

  const handleUpdate = (idx: number, key: string, val: any) => {
    const next = items.map((item, i) => (i === idx ? { ...item, [key]: val } : item));
    onChange(next);
  };

  const handleDelete = (idx: number) => {
    onChange(items.filter((_, i) => i !== idx));
  };

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-slate-800">{title} ({items.length})</span>
      </div>

      {/* Existing Editable Rows */}
      <div className="flex flex-col gap-2">
        {items.map((item, idx) => (
          <div
            key={item.id || idx}
            className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-col gap-2"
          >
            <div className="flex items-start gap-2.5">
              {previewImageKey && item[previewImageKey] && (
                isVideoAssetUrl(String(item[previewImageKey])) ? (
                  <video
                    src={String(item[previewImageKey])}
                    muted
                    playsInline
                    className="w-12 h-12 rounded-lg object-cover border border-slate-200 bg-slate-900 shrink-0"
                  />
                ) : (
                  <img
                    src={String(item[previewImageKey])}
                    alt="Preview"
                    className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
                  />
                )
              )}
              <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {fields.map((f) => (
                  <div key={f.key} className="flex flex-col gap-0.5">
                    <label className="text-[10px] font-bold uppercase text-slate-500">{f.label}</label>
                    {f.key === previewImageKey ? (
                      <ImageUploadField
                        compact
                        allowVideo
                        value={String(item[f.key] ?? '')}
                        onChange={(url) => handleUpdate(idx, f.key, url)}
                        folder="portfolio"
                        tenantId={tenantId}
                        placeholder={f.placeholder}
                      />
                    ) : f.type === 'select' && f.options ? (
                      <select
                        value={String(item[f.key] ?? f.options[0])}
                        onChange={(e) => handleUpdate(idx, f.key, e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold outline-none focus:border-[#0F0F0F]"
                      >
                        {f.options.map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type={f.type || 'text'}
                        value={item[f.key] ?? ''}
                        placeholder={f.placeholder}
                        onChange={(e) =>
                          handleUpdate(
                            idx,
                            f.key,
                            f.type === 'number' ? Number(e.target.value) : e.target.value
                          )
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold outline-none focus:border-[#0F0F0F]"
                      />
                    )}
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => handleDelete(idx)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-white border border-transparent hover:border-red-200 shrink-0 mt-4"
                title="Remove entry"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Add New Row */}
      <div className="p-3 bg-[#D9D2FF] border border-[#0F0F0F]/40 rounded-xl flex flex-col gap-2">
        <span className="text-[11px] font-bold text-[#0F0F0F]">{addLabel}</span>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {fields.map((f) => (
            <div key={f.key} className="flex flex-col gap-0.5">
              <label className="text-[10px] font-bold uppercase text-[#0F0F0F]">{f.label}</label>
              {f.key === previewImageKey ? (
                <ImageUploadField
                  compact
                  allowVideo
                  value={String(newItem[f.key] ?? '')}
                  onChange={(url) => setNewItem({ ...newItem, [f.key]: url })}
                  folder="portfolio"
                  tenantId={tenantId}
                  placeholder={f.placeholder || f.label}
                />
              ) : f.type === 'select' && f.options ? (
                <select
                  value={String(newItem[f.key] ?? f.options[0])}
                  onChange={(e) => setNewItem({ ...newItem, [f.key]: e.target.value })}
                  className="px-2.5 py-1.5 rounded-lg border border-[#0F0F0F]/40 bg-white text-xs font-semibold outline-none focus:border-[#0F0F0F]"
                >
                  {f.options.map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              ) : (
                <input
                  type={f.type || 'text'}
                  value={newItem[f.key] ?? ''}
                  placeholder={f.placeholder || f.label}
                  onChange={(e) =>
                    setNewItem({
                      ...newItem,
                      [f.key]: f.type === 'number' ? Number(e.target.value) : e.target.value,
                    })
                  }
                  className="px-2.5 py-1.5 rounded-lg border border-[#0F0F0F]/40 bg-white text-xs font-semibold outline-none focus:border-[#0F0F0F]"
                />
              )}
            </div>
          ))}
        </div>
        <div className="flex justify-end">
          <Button type="button" size="sm" variant="primary" onClick={handleAdd}>
            <Plus className="w-3.5 h-3.5 mr-1" />
            <span>{addLabel}</span>
          </Button>
        </div>
      </div>
    </div>
  );
}

function TagChipsEditor({
  label,
  values,
  placeholder,
  onChange,
}: {
  label: string;
  values: (string | number)[];
  placeholder?: string;
  onChange: (next: string[]) => void;
}) {
  const [input, setInput] = useState('');

  const handleAdd = () => {
    const clean = input.trim();
    if (!clean) return;
    if (!values.map(String).includes(clean)) {
      onChange([...values.map(String), clean]);
    }
    setInput('');
  };

  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-xs font-bold text-slate-700">{label}</label>
      <div className="flex flex-wrap gap-1.5">
        {values.map((v, i) => (
          <span
            key={`${v}-${i}`}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#D9D2FF] border border-[#0F0F0F]/40 text-xs font-bold text-[#0F0F0F]"
          >
            <span>{String(v)}</span>
            <button
              type="button"
              onClick={() => onChange(values.map(String).filter((_, idx) => idx !== i))}
              className="text-[#0F0F0F] hover:text-red-600"
              aria-label={`Remove ${v}`}
            >
              <X className="w-3 h-3" />
            </button>
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleAdd();
            }
          }}
          placeholder={placeholder || 'Add entry...'}
          className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold outline-none focus:border-[#0F0F0F]"
        />
        <Button type="button" size="sm" variant="outline" onClick={handleAdd}>
          + Add
        </Button>
      </div>
    </div>
  );
}

export interface ModuleEditorSharedProps {
  tenant: Tenant;
  moduleId: string;
  modules: TenantModule[];
  resources: Resource[];
  products: Product[];
  addons: Addon[];
  reviews: Review[];
  orders: Order[];
  loyaltyProgram: LoyaltyProgram | null;
  onSaveModuleConfig: (moduleId: string, config: Record<string, any>) => Promise<void | boolean>;
  onDeleteCustomModule?: (moduleId: string) => Promise<void>;
  onJumpToCatalogTab: () => void;
  onMutateEntity: () => Promise<void>;
  onClose?: () => void;
}

export function RazorpaySetupEditor({
  tenant,
  draft,
  setField,
  onSave,
  saving,
  showSaveButton = false,
}: {
  tenant: Tenant;
  draft: Record<string, any>;
  setField: (key: string, val: any) => void;
  onSave?: () => Promise<void> | void;
  saving?: boolean;
  showSaveButton?: boolean;
}) {
  const [showSecretInput, setShowSecretInput] = useState(false);
  const [testingKeys, setTestingKeys] = useState(false);
  const [testFeedback, setTestFeedback] = useState<{ valid: boolean; message: string } | null>(null);

  const activeProvider =
    draft.payout_provider && draft.payout_provider !== 'demo_sandbox'
      ? draft.payout_provider
      : draft.razorpay_key_id
      ? 'merchant_razorpay'
      : draft.upi_id
      ? 'merchant_upi'
      : 'pay_at_venue';

  const keyIdTrim = String(draft.razorpay_key_id || '').trim();
  const keyMode = keyIdTrim.startsWith('rzp_live_')
    ? 'Live Mode'
    : keyIdTrim.startsWith('rzp_test_')
    ? 'Test Mode'
    : null;

  const handleTestKeys = async () => {
    setTestingKeys(true);
    setTestFeedback(null);
    try {
      const res = await fetch('/api/admin/store', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'test_razorpay_keys',
          tenantId: tenant.id,
          razorpayKeyId: keyIdTrim,
          razorpayKeySecret: draft.razorpay_key_secret || '',
        }),
      });
      const data = await res.json();
      setTestFeedback({
        valid: Boolean(res.ok && data.valid),
        message: data.message || (res.ok ? 'Razorpay keys verified!' : 'Could not verify keys'),
      });
    } catch {
      setTestFeedback({ valid: false, message: 'Network error while testing Razorpay keys.' });
    } finally {
      setTestingKeys(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Plain-English Benefit Strip */}
      <div className="p-3.5 bg-[#D9D2FF] border-[1.5px] border-[#0F0F0F] rounded-2xl flex items-start gap-2.5 text-xs text-[#0F0F0F]">
        <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
        <div>
          <b>100% Direct to {tenant.name}&apos;s Account:</b> Attach your own Razorpay keys or UPI ID below. Every online payment settles straight to your business bank account and automatically gives the customer an official <b>Paid Receipt</b>.
        </div>
      </div>

      {/* Step 1: Choose How Customers Pay */}
      <div className="flex flex-col gap-2">
        <span className="text-xs font-bold text-[#0F0F0F]">1. Choose How Customers Pay You</span>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {[
            {
              id: 'merchant_razorpay',
              title: 'Own Razorpay',
              desc: 'UPI, Cards, NetBanking + Instant Paid Receipt',
              icon: CreditCard,
              badge: 'Recommended',
            },
            {
              id: 'merchant_upi',
              title: 'Direct UPI ID',
              desc: '0% fee UPI QR & app link (manual check)',
              icon: Smartphone,
            },
            {
              id: 'pay_at_venue',
              title: 'Pay at Store',
              desc: 'Reserve online, pay cash/POS on arrival',
              icon: Store,
            },
          ].map((opt) => {
            const Icon = opt.icon;
            const selected = activeProvider === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setField('payout_provider', opt.id);
                  if (opt.id === 'pay_at_venue') {
                    setField('mode', 'pay_at_venue');
                  } else if (draft.mode === 'pay_at_venue' || !draft.mode) {
                    setField('mode', 'full_online');
                    setField('deposit_percent', 100);
                    setField('deposit_required', true);
                  }
                }}
                className={`p-3 rounded-2xl border-[1.5px] text-left flex flex-col gap-1 transition-all ${
                  selected
                    ? 'bg-[#C8F53C] border-[#0F0F0F]'
                    : 'bg-[#F5F3EE] border-[#0F0F0F]/20 hover:border-[#0F0F0F]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <Icon className="w-4 h-4 text-[#0F0F0F]" />
                  {opt.badge && (
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-[#0F0F0F] text-[#C8F53C]">
                      {opt.badge}
                    </span>
                  )}
                </div>
                <div className="text-xs font-extrabold text-[#0F0F0F] mt-1">{opt.title}</div>
                <div className="text-[11px] text-[#0F0F0F]/75 leading-snug">{opt.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Razorpay Guided Setup */}
      {activeProvider === 'merchant_razorpay' && (
        <div className="p-4 bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F]/25 rounded-2xl flex flex-col gap-3.5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-extrabold text-[#0F0F0F]">
                2. Paste Your Razorpay API Keys
              </span>
              {keyMode && (
                <span className="px-2 py-0.5 rounded-full bg-white border border-[#0F0F0F]/25 text-[10px] font-bold text-[#0F0F0F]">
                  {keyMode}
                </span>
              )}
            </div>
            {draft.has_razorpay_secret ? (
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                Encrypted &amp; Saved ({draft.secret_preview || '••••'})
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-800 text-[10px] font-bold">
                Keys Needed
              </span>
            )}
          </div>

          {/* Easy 3-Step Guide */}
          <div className="p-3 bg-white rounded-xl border border-[#0F0F0F]/15 text-[11px] text-[#55554F] flex flex-col gap-1 leading-relaxed">
            <div className="font-bold text-[#0F0F0F]">How to get your keys in 60 seconds:</div>
            <div>1. Log in to <b>dashboard.razorpay.com</b> → open <b>Account &amp; Settings</b> → <b>API Keys</b>.</div>
            <div>2. Click <b>Generate Key</b> (start with <b>Test Mode</b> keys <code className="font-mono">rzp_test_...</code> to test safely, or switch to <b>Live Mode</b> <code className="font-mono">rzp_live_...</code> for real bank payouts).</div>
            <div>3. Paste your <b>Key ID</b> and <b>Key Secret</b> below and click <b>Test Connection</b>.</div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-[#0F0F0F]">Razorpay Key ID *</label>
              <input
                value={draft.razorpay_key_id || ''}
                onChange={(e) => {
                  setField('razorpay_key_id', e.target.value);
                  setTestFeedback(null);
                }}
                placeholder="rzp_test_... or rzp_live_..."
                className="mt-1 w-full px-3 py-2.5 rounded-xl border-[1.5px] border-[#0F0F0F]/25 bg-white text-xs font-mono font-semibold outline-none focus:border-[#0F0F0F]"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-[#0F0F0F]">
                Razorpay Key Secret {draft.has_razorpay_secret ? '(Leave blank to keep saved)' : '*'}
              </label>
              <div className="relative mt-1">
                <input
                  type={showSecretInput ? 'text' : 'password'}
                  value={draft.razorpay_key_secret || ''}
                  onChange={(e) => {
                    setField('razorpay_key_secret', e.target.value);
                    if (draft.clear_razorpay_secret) setField('clear_razorpay_secret', false);
                    setTestFeedback(null);
                  }}
                  placeholder={draft.has_razorpay_secret ? '•••••• (encrypted on server)' : 'Paste your Key Secret'}
                  className="w-full px-3 py-2.5 pr-9 rounded-xl border-[1.5px] border-[#0F0F0F]/25 bg-white text-xs font-mono font-semibold outline-none focus:border-[#0F0F0F]"
                />
                <button
                  type="button"
                  onClick={() => setShowSecretInput((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5E5C56] hover:text-[#0F0F0F]"
                  aria-label="Toggle key visibility"
                >
                  {showSecretInput ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <Button
                type="button"
                size="sm"
                variant="outline"
                isLoading={testingKeys}
                onClick={handleTestKeys}
              >
                <Check className="w-3.5 h-3.5 mr-1" />
                <span>Test Connection</span>
              </Button>
              {draft.has_razorpay_secret && (
                <button
                  type="button"
                  onClick={() => {
                    setField('clear_razorpay_secret', true);
                    setField('razorpay_key_secret', '');
                    setField('has_razorpay_secret', false);
                    setTestFeedback(null);
                  }}
                  className="text-[11px] font-bold text-red-600 hover:underline px-2"
                >
                  Remove Saved Secret
                </button>
              )}
            </div>

            <span className="text-[10px] text-[#55554F] flex items-center gap-1">
              <Lock className="w-3 h-3" /> AES-256 encrypted server-side — never sent to browsers
            </span>
          </div>

          {testFeedback && (
            <div
              className={`p-2.5 rounded-xl border text-xs font-semibold ${
                testFeedback.valid
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              {testFeedback.message}
            </div>
          )}
        </div>
      )}

      {/* Direct Merchant UPI ID */}
      {activeProvider === 'merchant_upi' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F]/25 rounded-2xl">
          <div>
            <label className="text-xs font-bold text-[#0F0F0F]">Merchant UPI ID / VPA *</label>
            <input
              value={draft.upi_id || ''}
              onChange={(e) => setField('upi_id', e.target.value)}
              placeholder="yourshop@okicici"
              className="mt-1 w-full px-3 py-2.5 rounded-xl border-[1.5px] border-[#0F0F0F]/25 bg-white text-xs font-mono font-semibold outline-none focus:border-[#0F0F0F]"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-[#0F0F0F]">Business Name on UPI</label>
            <input
              value={draft.upi_payee_name ?? tenant.name}
              onChange={(e) => setField('upi_payee_name', e.target.value)}
              placeholder={tenant.name}
              className="mt-1 w-full px-3 py-2.5 rounded-xl border-[1.5px] border-[#0F0F0F]/25 bg-white text-xs font-semibold outline-none focus:border-[#0F0F0F]"
            />
          </div>
        </div>
      )}

      {/* Backwards compatibility for linked Razorpay Route accounts if already saved */}
      {activeProvider === 'razorpay_route' && (
        <div className="p-4 bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F]/25 rounded-2xl flex flex-col gap-2">
          <label className="text-xs font-bold text-[#0F0F0F]">Linked Razorpay Account ID</label>
          <input
            value={draft.razorpay_account_id || ''}
            onChange={(e) => setField('razorpay_account_id', e.target.value)}
            placeholder="acc_..."
            className="w-full px-3 py-2 rounded-xl border border-[#0F0F0F]/25 bg-white text-xs font-mono font-semibold outline-none"
          />
        </div>
      )}

      {/* Collection Timing when Online Payment Selected */}
      {(activeProvider === 'merchant_razorpay' || activeProvider === 'merchant_upi' || activeProvider === 'razorpay_route') && (
        <div className="p-4 bg-white border-[1.5px] border-[#0F0F0F]/20 rounded-2xl flex flex-col gap-3">
          <span className="text-xs font-bold text-[#0F0F0F]">3. How Much Should Customer Pay at Checkout?</span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setField('mode', 'full_online');
                setField('deposit_percent', 100);
                setField('deposit_required', true);
              }}
              className={`p-3 rounded-xl border-[1.5px] text-left transition-all ${
                draft.mode === 'full_online'
                  ? 'bg-[#C8F53C] border-[#0F0F0F]'
                  : 'bg-[#F5F3EE] border-[#0F0F0F]/20 hover:border-[#0F0F0F]'
              }`}
            >
              <div className="text-xs font-extrabold text-[#0F0F0F]">Full Payment Online (100%)</div>
              <div className="text-[11px] text-[#55554F]">Customer pays entire bill upfront</div>
            </button>

            <button
              type="button"
              onClick={() => {
                setField('mode', 'online_deposit');
                setField('deposit_required', true);
                if (!draft.deposit_percent || Number(draft.deposit_percent) === 100) {
                  setField('deposit_percent', 50);
                }
              }}
              className={`p-3 rounded-xl border-[1.5px] text-left transition-all ${
                draft.mode !== 'full_online' && draft.mode !== 'pay_at_venue'
                  ? 'bg-[#C8F53C] border-[#0F0F0F]'
                  : 'bg-[#F5F3EE] border-[#0F0F0F]/20 hover:border-[#0F0F0F]'
              }`}
            >
              <div className="text-xs font-extrabold text-[#0F0F0F]">Advance Booking Deposit</div>
              <div className="text-[11px] text-[#55554F]">Pay deposit online, balance at store</div>
            </button>
          </div>

          {draft.mode !== 'full_online' && draft.mode !== 'pay_at_venue' && (
            <div className="flex items-center gap-3 pt-1">
              <label className="text-xs font-bold text-[#0F0F0F]">Deposit %:</label>
              <input
                type="number"
                min={1}
                max={100}
                value={draft.deposit_percent ?? 50}
                onChange={(e) => setField('deposit_percent', Math.min(100, Math.max(1, Number(e.target.value))))}
                className="w-24 px-3 py-1.5 rounded-xl border-[1.5px] border-[#0F0F0F]/25 text-xs font-mono font-bold outline-none"
              />
              <span className="text-[11px] text-[#55554F]">of order total charged online</span>
            </div>
          )}
        </div>
      )}

      {showSaveButton && onSave && (
        <div className="flex justify-end">
          <Button type="button" variant="primary" isLoading={saving} onClick={onSave}>
            <Save className="w-4 h-4 mr-1.5" />
            <span>Save Razorpay &amp; Payment Settings</span>
          </Button>
        </div>
      )}
    </div>
  );
}

export function SingleModuleEditorCard({
  tenant,
  moduleId,
  modules,
  resources,
  products,
  addons,
  reviews,
  orders,
  loyaltyProgram,
  onSaveModuleConfig,
  onDeleteCustomModule,
  onJumpToCatalogTab,
  onMutateEntity,
  onClose,
}: ModuleEditorSharedProps) {
  const def = MODULE_REGISTRY[moduleId];
  const resolved = resolveModuleConfig(modules, moduleId, tenant);
  const [draft, setDraft] = useState<Record<string, any>>(resolved);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  // Local entity states for Add-ons, Reviews, Inventory
  const [newAddonName, setNewAddonName] = useState('');
  const [newAddonPrice, setNewAddonPrice] = useState('150');
  const [newAddonDesc, setNewAddonDesc] = useState('');
  const [editingAddonId, setEditingAddonId] = useState<string | null>(null);
  const [editAddonName, setEditAddonName] = useState('');
  const [editAddonPrice, setEditAddonPrice] = useState('0');
  const [editAddonDesc, setEditAddonDesc] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [stockDrafts, setStockDrafts] = useState<Record<string, number>>({});

  useEffect(() => {
    const base = resolveModuleConfig(modules, moduleId, tenant);
    if (moduleId === 'loyalty' && loyaltyProgram) {
      base.required_count = loyaltyProgram.required_count;
      base.rule_text = loyaltyProgram.rule_text;
      base.reward_text = loyaltyProgram.reward_text;
    }
    setDraft(base);
  }, [moduleId, modules, tenant, loyaltyProgram]);

  const customMod = modules.find((m) => m.module_id === moduleId);
  if (customMod && isCustomModuleConfig(customMod.config)) {
    return (
      <CustomModuleWorkspace
        tenantSlug={tenant.slug}
        moduleId={moduleId}
        blueprint={customMod.config}
        onSaveBlueprint={async (id, next) => {
          await onSaveModuleConfig(id, next);
        }}
        onDeleteCustomModule={onDeleteCustomModule}
        onClose={onClose}
      />
    );
  }

  if (!def) return null;

  const handleSave = async () => {
    setSaving(true);
    try {
      const ok = await onSaveModuleConfig(moduleId, draft);
      if (ok !== false) {
        setSavedNotice(true);
        setTimeout(() => setSavedNotice(false), 2500);
      }
    } finally {
      setSaving(false);
    }
  };

  const setField = (key: string, val: any) => setDraft((prev) => ({ ...prev, [key]: val }));

  const handleAddAddon = async () => {
    if (!newAddonName.trim()) return;
    setSaving(true);
    try {
      const res = await fetch('/api/admin/store', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'addon',
          tenantId: tenant.id,
          name: newAddonName.trim(),
          priceInr: Number(newAddonPrice || 0),
          applies_to: 'all',
          description: newAddonDesc.trim() || 'Optional add-on',
        }),
      });
      if (res.ok) {
        setNewAddonName('');
        setNewAddonDesc('');
        await onMutateEntity();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEditedAddon = async (addonId: string) => {
    setSaving(true);
    try {
      const res = await fetch('/api/admin/store', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_addon',
          tenantId: tenant.id,
          addonId,
          name: editAddonName.trim(),
          priceInr: Number(editAddonPrice || 0),
          applies_to: 'all',
          description: editAddonDesc.trim(),
        }),
      });
      if (res.ok) {
        setEditingAddonId(null);
        await onMutateEntity();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAddon = async (id: string) => {
    const res = await fetch(
      `/api/admin/store?kind=addon&id=${encodeURIComponent(id)}&tenantId=${encodeURIComponent(tenant.id)}`,
      { method: 'DELETE' }
    );
    if (res.ok) await onMutateEntity();
  };

  const handleSaveStock = async (prod: Product) => {
    const count = stockDrafts[prod.id] ?? prod.stock_count;
    await fetch('/api/admin/store', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update_product_stock',
        tenantId: tenant.id,
        productId: prod.id,
        stock_count: count,
        stock_status: count <= 0 ? 'out_of_stock' : 'in_stock',
      }),
    });
    await onMutateEntity();
  };

  const handleReplyReview = async (reviewId: string) => {
    await fetch('/api/admin/store', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'reply_review',
        tenantId: tenant.id,
        reviewId,
        merchant_reply: replyDrafts[reviewId] || '',
      }),
    });
    await onMutateEntity();
  };

  const handleDeleteReview = async (id: string) => {
    const res = await fetch(
      `/api/admin/store?kind=review&id=${encodeURIComponent(id)}&tenantId=${encodeURIComponent(tenant.id)}`,
      { method: 'DELETE' }
    );
    if (res.ok) await onMutateEntity();
  };

  const handleDownloadCsv = () => {
    const headers = ['Order ID', 'Token', 'Customer Name', 'Phone', 'Status', 'Total', 'Created At'];
    const rows = orders.map((o) => [
      o.id,
      o.public_token,
      `"${(o.customer_name || '').replace(/"/g, '""')}"`,
      o.customer_phone,
      o.status,
      (o.total / 100).toFixed(2),
      o.created_at,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${tenant.slug}-orders.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderBody = () => {
    switch (moduleId) {
      case 'staff_services':
        return (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700">Header Badge Text</label>
                <input
                  value={draft.badge_text || ''}
                  onChange={(e) => setField('badge_text', e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none focus:border-[#0F0F0F]"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 pt-5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(draft.allow_any_staff)}
                  onChange={(e) => setField('allow_any_staff', e.target.checked)}
                  className="w-4 h-4 accent-[#0F0F0F]"
                />
                <span>Allow &ldquo;Any Available&rdquo; quick booking</span>
              </label>
            </div>

            <CollectionListEditor
              title="Staff / Specialists"
              items={Array.isArray(draft.staff) ? draft.staff : []}
              fields={[
                { key: 'name', label: 'Staff Name', placeholder: 'e.g. Aarav Mehta' },
                { key: 'role', label: 'Role / Specialty', placeholder: 'Senior Stylist' },
                { key: 'exp', label: 'Experience / Note', placeholder: '7 yrs exp' },
                { key: 'rateInr', label: 'Fee (₹)', type: 'number', placeholder: '500' },
              ]}
              onChange={(next) => setField('staff', next)}
              addLabel="Add Staff Member"
              createEmpty={() => ({ name: '', role: 'Specialist', exp: '3 yrs exp', rateInr: 500 })}
            />

            <TagChipsEditor
              label="Available Appointment Time Slots"
              values={Array.isArray(draft.slots) ? draft.slots : []}
              placeholder="e.g. 05:30 PM"
              onChange={(next) => setField('slots', next)}
            />
          </div>
        );

      case 'table_reservations':
        return (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="sm:col-span-2">
                <label className="text-xs font-bold text-slate-700">Section Heading</label>
                <input
                  value={draft.heading || ''}
                  onChange={(e) => setField('heading', e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700">Badge Text</label>
                <input
                  value={draft.badge_text || ''}
                  onChange={(e) => setField('badge_text', e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700">Max Party Size</label>
                <input
                  type="number"
                  min={1}
                  value={draft.max_party_size ?? 12}
                  onChange={(e) => setField('max_party_size', Math.max(1, Number(e.target.value)))}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
                />
              </div>
            </div>
            <TagChipsEditor
              label="Seating Zones"
              values={Array.isArray(draft.seating_zones) ? draft.seating_zones : []}
              placeholder="e.g. Rooftop Lounge"
              onChange={(next) => setField('seating_zones', next)}
            />
            <TagChipsEditor
              label="Reservation Time Slots"
              values={Array.isArray(draft.slots) ? draft.slots : []}
              placeholder="e.g. 08:00 PM"
              onChange={(next) => setField('slots', next)}
            />
          </div>
        );

      case 'rentals':
        return (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700">Section Heading</label>
                <input
                  value={draft.heading || ''}
                  onChange={(e) => setField('heading', e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700">Badge Label</label>
                <input
                  value={draft.badge_text || ''}
                  onChange={(e) => setField('badge_text', e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
                />
              </div>
            </div>
            <CollectionListEditor
              title="Rentable Equipment / Vehicles"
              items={Array.isArray(draft.items) ? draft.items : []}
              fields={[
                { key: 'name', label: 'Item Name', placeholder: 'Sony FX3 Camera Kit' },
                { key: 'description', label: 'Description', placeholder: 'Includes lens & battery' },
                { key: 'unit', label: 'Billing Unit', type: 'select', options: ['hour', 'day', 'week'] },
                { key: 'rateInr', label: 'Rate (₹)', type: 'number', placeholder: '800' },
              ]}
              onChange={(next) => setField('items', next)}
              addLabel="Add Rental Item"
              createEmpty={() => ({ name: '', description: '', unit: 'day', rateInr: 800 })}
            />
          </div>
        );

      case 'classes':
        return (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700">Section Heading</label>
                <input
                  value={draft.heading || ''}
                  onChange={(e) => setField('heading', e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700">Default Max Capacity</label>
                <input
                  type="number"
                  value={draft.max_capacity ?? 25}
                  onChange={(e) => setField('max_capacity', Number(e.target.value))}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
                />
              </div>
            </div>
            <CollectionListEditor
              title="Classes & Batches"
              items={Array.isArray(draft.items) ? draft.items : []}
              fields={[
                { key: 'name', label: 'Class / Batch Name', placeholder: 'Morning Yoga Batch' },
                { key: 'schedule', label: 'Timing & Level', placeholder: '7 AM – 8 AM • All Levels' },
                { key: 'seatsLeft', label: 'Seats Left', type: 'number', placeholder: '6' },
                { key: 'priceInr', label: 'Fee (₹)', type: 'number', placeholder: '450' },
              ]}
              onChange={(next) => setField('items', next)}
              addLabel="Add Class Batch"
              createEmpty={() => ({ name: '', schedule: '6:30 PM – 7:30 PM', seatsLeft: 10, priceInr: 450 })}
            />
          </div>
        );

      case 'passes':
        return (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700">Section Heading</label>
                <input
                  value={draft.heading || ''}
                  onChange={(e) => setField('heading', e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700">Badge Text</label>
                <input
                  value={draft.badge_text || ''}
                  onChange={(e) => setField('badge_text', e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
                />
              </div>
            </div>
            <CollectionListEditor
              title="Event Passes & Ticket Tiers"
              items={Array.isArray(draft.items) ? draft.items : []}
              fields={[
                { key: 'name', label: 'Pass Title', placeholder: 'VIP All-Access Pass' },
                { key: 'perks', label: 'Perks / Details', placeholder: 'Priority entry + beverage' },
                { key: 'priceInr', label: 'Price (₹)', type: 'number', placeholder: '499' },
              ]}
              onChange={(next) => setField('items', next)}
              addLabel="Add Ticket / Pass"
              createEmpty={() => ({ name: '', perks: 'Instant QR gate ticket', priceInr: 499 })}
            />
          </div>
        );

      case 'memberships':
        return (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700">Section Heading</label>
                <input
                  value={draft.heading || ''}
                  onChange={(e) => setField('heading', e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700">Badge Text</label>
                <input
                  value={draft.badge_text || ''}
                  onChange={(e) => setField('badge_text', e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
                />
              </div>
            </div>
            <CollectionListEditor
              title="Membership Plans"
              items={Array.isArray(draft.plans) ? draft.plans : []}
              fields={[
                { key: 'name', label: 'Plan Name', placeholder: 'Gold Monthly Plan' },
                { key: 'billingCycle', label: 'Billing Cycle', placeholder: 'Monthly / Yearly' },
                { key: 'perks', label: 'Included Benefits', placeholder: 'Unlimited visits' },
                { key: 'priceInr', label: 'Price (₹)', type: 'number', placeholder: '1999' },
              ]}
              onChange={(next) => setField('plans', next)}
              addLabel="Add Membership Plan"
              createEmpty={() => ({ name: '', billingCycle: 'Monthly', perks: 'Priority access', priceInr: 1499 })}
            />
          </div>
        );

      case 'queue_tokens':
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-slate-700">Section Heading</label>
              <input
                value={draft.heading || ''}
                onChange={(e) => setField('heading', e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700">Token Prefix</label>
              <input
                value={draft.token_prefix || 'Q-'}
                onChange={(e) => setField('token_prefix', e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono font-bold outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700">Wait per Token (mins)</label>
              <input
                type="number"
                min={1}
                value={draft.avg_wait_per_token_min ?? 8}
                onChange={(e) => setField('avg_wait_per_token_min', Math.max(1, Number(e.target.value)))}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700">Initial Walk-in Queue Count</label>
              <input
                type="number"
                min={0}
                value={draft.initial_ahead_count ?? 3}
                onChange={(e) => setField('initial_ahead_count', Math.max(0, Number(e.target.value)))}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
              />
            </div>
          </div>
        );

      case 'bookings':
        return (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700">Slot Duration (mins)</label>
                <input
                  type="number"
                  value={draft.slot_duration_minutes ?? 60}
                  onChange={(e) => setField('slot_duration_minutes', Number(e.target.value))}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700">Buffer Between Slots (mins)</label>
                <input
                  type="number"
                  value={draft.buffer_minutes ?? 15}
                  onChange={(e) => setField('buffer_minutes', Number(e.target.value))}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700">Advance Booking Window (days)</label>
                <input
                  type="number"
                  value={draft.advance_days ?? 14}
                  onChange={(e) => setField('advance_days', Number(e.target.value))}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
                />
              </div>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-2">
              <span className="text-xs text-slate-600">
                Currently <b>{resources.length}</b> bookable spaces/services configured. Add or edit prices in Services &amp; Products.
              </span>
              <Button type="button" size="sm" variant="outline" onClick={onJumpToCatalogTab}>
                Edit Spaces &amp; Services →
              </Button>
            </div>
          </div>
        );

      case 'catalog':
        return (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700">Menu Subtitle</label>
                <input
                  value={draft.subtitle || ''}
                  onChange={(e) => setField('subtitle', e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 pt-5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.show_prices !== false}
                  onChange={(e) => setField('show_prices', e.target.checked)}
                  className="w-4 h-4 accent-[#0F0F0F]"
                />
                <span>Display item prices publicly on storefront</span>
              </label>
            </div>
            <div className="p-3 bg-[#D9D2FF] border border-[#0F0F0F]/40 rounded-xl flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs text-[#0F0F0F] font-semibold">
                Manage <b>{products.length}</b> items, custom categories (Cones, Cups, Combos), or scan a photo with Gemini AI.
              </span>
              <Button type="button" size="sm" variant="primary" onClick={onJumpToCatalogTab}>
                Open Menu &amp; AI Photo Scanner →
              </Button>
            </div>
          </div>
        );

      case 'ordering':
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700">Add Button Text</label>
              <input
                value={draft.order_cta_label || '+ Add'}
                onChange={(e) => setField('order_cta_label', e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700">Minimum Order Amount (₹)</label>
              <input
                type="number"
                min={0}
                value={draft.min_order_inr ?? 0}
                onChange={(e) => setField('min_order_inr', Math.max(0, Number(e.target.value)))}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.allow_notes !== false}
                onChange={(e) => setField('allow_notes', e.target.checked)}
                className="w-4 h-4 accent-[#0F0F0F]"
              />
              <span>Allow special cooking / order instructions</span>
            </label>
            <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.table_ordering !== false}
                onChange={(e) => setField('table_ordering', e.target.checked)}
                className="w-4 h-4 accent-[#0F0F0F]"
              />
              <span>Enable dine-in table label at checkout</span>
            </label>
          </div>
        );

      case 'delivery':
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700">Storefront Delivery Badge</label>
              <input
                value={draft.badge_text || ''}
                onChange={(e) => setField('badge_text', e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700">Estimated Delivery Time (ETA)</label>
              <input
                value={draft.eta_text || ''}
                onChange={(e) => setField('eta_text', e.target.value)}
                placeholder="30–45 mins"
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700">Delivery Fee (₹)</label>
              <input
                type="number"
                min={0}
                value={draft.default_fee_inr ?? 40}
                onChange={(e) => setField('default_fee_inr', Math.max(0, Number(e.target.value)))}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700">Free Delivery Above (₹)</label>
              <input
                type="number"
                min={0}
                value={draft.free_over_inr ?? 500}
                onChange={(e) => setField('free_over_inr', Math.max(0, Number(e.target.value)))}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-slate-700">Serviceable Pincodes / Areas</label>
              <input
                value={draft.delivery_zones || ''}
                onChange={(e) => setField('delivery_zones', e.target.value)}
                placeholder="Ghatkopar East, Ghatkopar West, 400077, 400086"
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
              />
            </div>
          </div>
        );

      case 'custom_orders':
      case 'quotes_leads':
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700">Form Heading</label>
              <input
                value={draft.heading || ''}
                onChange={(e) => setField('heading', e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700">Response Badge Text</label>
              <input
                value={draft.badge_text || ''}
                onChange={(e) => setField('badge_text', e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-slate-700">Requirement Input Placeholder</label>
              <input
                value={draft.placeholder || ''}
                onChange={(e) => setField('placeholder', e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
              />
            </div>
          </div>
        );

      case 'home_service_dispatch':
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700">Dispatch Section Title</label>
              <input
                value={draft.heading || ''}
                onChange={(e) => setField('heading', e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700">Visit / Inspection Fee (₹)</label>
              <input
                type="number"
                value={draft.visit_fee_inr ?? 199}
                onChange={(e) => setField('visit_fee_inr', Number(e.target.value))}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700">Service Areas Covered</label>
              <input
                value={draft.service_areas || ''}
                onChange={(e) => setField('service_areas', e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700">Dispatch Hours</label>
              <input
                value={draft.dispatch_hours || ''}
                onChange={(e) => setField('dispatch_hours', e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
              />
            </div>
          </div>
        );

      case 'intake_forms':
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700">Form Title</label>
              <input
                value={draft.title || ''}
                onChange={(e) => setField('title', e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700">Notes Prompt Placeholder</label>
              <input
                value={draft.field_placeholder || ''}
                onChange={(e) => setField('field_placeholder', e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-slate-700">Instructions Subtitle</label>
              <input
                value={draft.description || ''}
                onChange={(e) => setField('description', e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-slate-700">Consent Checkbox Statement</label>
              <input
                value={draft.consent_text || ''}
                onChange={(e) => setField('consent_text', e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
              />
            </div>
          </div>
        );

      case 'digital_products':
        return (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700">Section Heading</label>
                <input
                  value={draft.heading || ''}
                  onChange={(e) => setField('heading', e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700">Download Link Expiry (hours)</label>
                <input
                  type="number"
                  value={draft.link_expiry_hours ?? 48}
                  onChange={(e) => setField('link_expiry_hours', Number(e.target.value))}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
                />
              </div>
            </div>
            <CollectionListEditor
              title="Digital Downloads"
              items={Array.isArray(draft.items) ? draft.items : []}
              fields={[
                { key: 'name', label: 'Pack Title', placeholder: 'Starter Guide PDF' },
                { key: 'description', label: 'Summary', placeholder: 'Instant PDF download' },
                { key: 'priceInr', label: 'Price (₹)', type: 'number', placeholder: '199' },
                { key: 'fileUrl', label: 'Download URL (optional)', placeholder: 'https://...' },
              ]}
              onChange={(next) => setField('items', next)}
              addLabel="Add Digital Product"
              createEmpty={() => ({ name: '', description: '', priceInr: 199, fileUrl: '' })}
            />
          </div>
        );

      case 'gift_coupons':
        return (
          <div className="flex flex-col gap-4">
            <CollectionListEditor
              title="Discount Promo Codes"
              items={Array.isArray(draft.coupons) ? draft.coupons : []}
              fields={[
                { key: 'code', label: 'Coupon Code', placeholder: 'SAVE10' },
                { key: 'percentOff', label: 'Discount (%)', type: 'number', placeholder: '10' },
                { key: 'description', label: 'Offer Text', placeholder: '10% off your direct order' },
              ]}
              onChange={(next) => setField('coupons', next)}
              addLabel="Add Promo Code"
              createEmpty={() => ({ code: '', percentOff: 10, description: 'Special discount' })}
            />
            <CollectionListEditor
              title="Digital Gift Vouchers"
              items={Array.isArray(draft.gift_cards) ? draft.gift_cards : []}
              fields={[
                { key: 'name', label: 'Gift Card Title', placeholder: 'Digital Gift Card' },
                { key: 'amountInr', label: 'Value (₹)', type: 'number', placeholder: '500' },
              ]}
              onChange={(next) => setField('gift_cards', next)}
              addLabel="Add Gift Card"
              createEmpty={() => ({ name: `${tenant.name} Gift Voucher`, amountInr: 500 })}
            />
          </div>
        );

      case 'addons':
        return (
          <div className="flex flex-col gap-3">
            <div className="p-3 bg-[#D9D2FF] border border-[#0F0F0F]/40 rounded-xl flex flex-col gap-2">
              <span className="text-[11px] font-bold text-[#0F0F0F]">Add New Add-on / Extra</span>
              <div className="flex flex-wrap gap-2">
                <input
                  value={newAddonName}
                  onChange={(e) => setNewAddonName(e.target.value)}
                  placeholder="Add-on name (e.g. Hot Fudge Topping / Express Setup)"
                  className="flex-1 min-w-[160px] px-3 py-1.5 rounded-lg border border-[#0F0F0F]/40 bg-white text-xs font-semibold outline-none"
                />
                <input
                  type="number"
                  value={newAddonPrice}
                  onChange={(e) => setNewAddonPrice(e.target.value)}
                  placeholder="₹"
                  className="w-24 px-2.5 py-1.5 rounded-lg border border-[#0F0F0F]/40 bg-white text-xs font-semibold outline-none"
                />
                <input
                  value={newAddonDesc}
                  onChange={(e) => setNewAddonDesc(e.target.value)}
                  placeholder="Short description"
                  className="flex-1 min-w-[140px] px-3 py-1.5 rounded-lg border border-[#0F0F0F]/40 bg-white text-xs font-semibold outline-none"
                />
                <Button type="button" size="sm" variant="primary" isLoading={saving} onClick={handleAddAddon}>
                  + Add Extra
                </Button>
              </div>
            </div>

            {addons.length === 0 ? (
              <p className="text-xs text-slate-500">
                No custom add-ons added yet. Add one above to replace default storefront extras.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {addons.map((a) =>
                  editingAddonId === a.id ? (
                    <div key={a.id} className="p-2.5 bg-[#D9D2FF] border border-[#0F0F0F] rounded-xl flex flex-wrap gap-2 items-center">
                      <input
                        value={editAddonName}
                        onChange={(e) => setEditAddonName(e.target.value)}
                        className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
                      />
                      <input
                        type="number"
                        value={editAddonPrice}
                        onChange={(e) => setEditAddonPrice(e.target.value)}
                        className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
                      />
                      <input
                        value={editAddonDesc}
                        onChange={(e) => setEditAddonDesc(e.target.value)}
                        className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                      />
                      <Button type="button" size="sm" variant="primary" onClick={() => handleSaveEditedAddon(a.id)}>
                        Save
                      </Button>
                      <Button type="button" size="sm" variant="outline" onClick={() => setEditingAddonId(null)}>
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <div key={a.id} className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-slate-900">
                          {a.name} • <span className="text-[#0F0F0F]">{formatCurrency(a.price, tenant.currency)}</span>
                        </div>
                        {a.description && <div className="text-[11px] text-slate-500">{a.description}</div>}
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingAddonId(a.id);
                            setEditAddonName(a.name);
                            setEditAddonPrice(String(Math.round(a.price / 100)));
                            setEditAddonDesc(a.description || '');
                          }}
                          className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-[#0F0F0F]"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteAddon(a.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )
                )}
              </div>
            )}
          </div>
        );

      case 'listings':
        return (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700">Showcase Title</label>
                <input
                  value={draft.heading || ''}
                  onChange={(e) => setField('heading', e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700">Badge Text</label>
                <input
                  value={draft.badge_text || ''}
                  onChange={(e) => setField('badge_text', e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
                />
              </div>
            </div>
            <CollectionListEditor
              title="Showcase Listings"
              items={Array.isArray(draft.items) ? draft.items : []}
              fields={[
                { key: 'title', label: 'Title', placeholder: 'Package / Listing Name' },
                { key: 'tag', label: 'Badge Tag', placeholder: 'Popular / New' },
                { key: 'priceInr', label: 'Price (₹)', type: 'number', placeholder: '999' },
                { key: 'details', label: 'Details', placeholder: 'Highlight summary' },
              ]}
              onChange={(next) => setField('items', next)}
              addLabel="Add Showcase Listing"
              createEmpty={() => ({ title: '', tag: 'Featured', priceInr: 999, details: '' })}
            />
          </div>
        );

      case 'portfolio':
        return (
          <div className="flex flex-col gap-4">
            <div>
              <label className="text-xs font-bold text-slate-700">Gallery Section Heading</label>
              <input
                value={draft.heading || ''}
                onChange={(e) => setField('heading', e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
              />
            </div>
            <CollectionListEditor
              title="Portfolio Photos & Promo Videos"
              items={Array.isArray(draft.items) ? draft.items : []}
              previewImageKey="imageUrl"
              tenantId={tenant.id}
              fields={[
                { key: 'title', label: 'Caption / Project Title', placeholder: 'Shop Tour Video or Highlight' },
                { key: 'imageUrl', label: 'Image / Video (R2)', placeholder: 'Upload photo/video or paste URL' },
              ]}
              onChange={(next) => setField('items', next)}
              addLabel="Add Photo or Video to Portfolio"
              createEmpty={() => ({
                title: `${tenant.name} Work`,
                imageUrl: 'https://images.unsplash.com/photo-1556740738-b6a63e27c4df?w=400&auto=format&fit=crop',
              })}
            />
          </div>
        );

      case 'payments':
        return <RazorpaySetupEditor tenant={tenant} draft={draft} setField={setField} />;

      case 'invoicing_tax':
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700">Tax Label (e.g. GST, VAT)</label>
              <input
                value={draft.tax_name || 'GST'}
                onChange={(e) => setField('tax_name', e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700">Tax Rate (%)</label>
              <input
                type="number"
                min={0}
                max={50}
                value={draft.rate_percent ?? 5}
                onChange={(e) => setField('rate_percent', Math.max(0, Number(e.target.value)))}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700">GSTIN / Tax Registration Number</label>
              <input
                value={draft.tax_id || ''}
                onChange={(e) => setField('tax_id', e.target.value)}
                placeholder="27ABCDE1234F1Z5"
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono font-semibold outline-none"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-bold text-slate-700 pt-5 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.inclusive !== false}
                onChange={(e) => setField('inclusive', e.target.checked)}
                className="w-4 h-4 accent-[#0F0F0F]"
              />
              <span>Prices already include tax (tax-inclusive)</span>
            </label>
          </div>
        );

      case 'donations':
        return (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700">Campaign Title</label>
                <input
                  value={draft.campaign_title || ''}
                  onChange={(e) => setField('campaign_title', e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700">Goal Amount (₹)</label>
                <input
                  type="number"
                  min={1}
                  value={draft.goal_inr ?? 25000}
                  onChange={(e) => setField('goal_inr', Math.max(1, Number(e.target.value)))}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700">Raised So Far (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={draft.raised_inr ?? 17000}
                  onChange={(e) => setField('raised_inr', Math.max(0, Number(e.target.value)))}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
                />
              </div>
            </div>
            <TagChipsEditor
              label="Quick Contribution Amounts (₹)"
              values={Array.isArray(draft.presets) ? draft.presets : [100, 500, 1000]}
              placeholder="e.g. 2000"
              onChange={(next) =>
                setField(
                  'presets',
                  next.map((v) => Number(v)).filter((n) => Number.isFinite(n) && n > 0)
                )
              }
            />
          </div>
        );

      case 'wallet_credits':
        return (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700">Section Title</label>
                <input
                  value={draft.heading || ''}
                  onChange={(e) => setField('heading', e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700">Subtitle</label>
                <input
                  value={draft.subtitle || ''}
                  onChange={(e) => setField('subtitle', e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
                />
              </div>
            </div>
            <CollectionListEditor
              title="Prepaid Top-Up Packs"
              items={Array.isArray(draft.packs) ? draft.packs : []}
              fields={[
                { key: 'name', label: 'Pack Title', placeholder: '₹1,000 Top-up (+₹100 Bonus)' },
                { key: 'payInr', label: 'Customer Pays (₹)', type: 'number', placeholder: '1000' },
                { key: 'creditInr', label: 'Wallet Value (₹)', type: 'number', placeholder: '1100' },
              ]}
              onChange={(next) => setField('packs', next)}
              addLabel="Add Top-Up Pack"
              createEmpty={() => ({ name: 'Wallet Pack', payInr: 500, creditInr: 550 })}
            />
          </div>
        );

      case 'loyalty':
        return (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700">Stamps Required</label>
              <input
                type="number"
                min={2}
                max={20}
                value={draft.required_count ?? 5}
                onChange={(e) => setField('required_count', Math.min(20, Math.max(2, Number(e.target.value))))}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700">Reward Earned</label>
              <input
                value={draft.reward_text || ''}
                onChange={(e) => setField('reward_text', e.target.value)}
                placeholder="1 Free Cone / Session"
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="text-xs font-bold text-slate-700">Stamp Card Rule Text Shown to Customers</label>
              <input
                value={draft.rule_text || ''}
                onChange={(e) => setField('rule_text', e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
              />
            </div>
          </div>
        );

      case 'reviews':
        return (
          <div className="flex flex-col gap-3">
            <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.allow_photos !== false}
                onChange={(e) => setField('allow_photos', e.target.checked)}
                className="w-4 h-4 accent-[#0F0F0F]"
              />
              <span>Allow customers to post & view verified reviews on storefront</span>
            </label>

            {reviews.length === 0 ? (
              <p className="text-xs text-slate-500">No customer reviews yet for {tenant.name}.</p>
            ) : (
              <div className="flex flex-col gap-2">
                {reviews.map((rev) => (
                  <div key={rev.id} className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">
                        {rev.customer_name} • {rev.rating} ★
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteReview(rev.id)}
                        className="text-slate-400 hover:text-red-600"
                        title="Delete review"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-xs text-slate-600">{rev.text}</p>
                    <div className="flex gap-2">
                      <input
                        value={replyDrafts[rev.id] ?? (rev.merchant_reply || '')}
                        onChange={(e) => setReplyDrafts({ ...replyDrafts, [rev.id]: e.target.value })}
                        placeholder="Write owner reply..."
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs outline-none"
                      />
                      <Button type="button" size="sm" variant="outline" onClick={() => handleReplyReview(rev.id)}>
                        <MessageSquare className="w-3 h-3 mr-1" /> Reply
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );

      case 'push_campaigns':
        return (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700">Opt-in Headline</label>
                <input
                  value={draft.headline || ''}
                  onChange={(e) => setField('headline', e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700">Button Label</label>
                <input
                  value={draft.button_text || 'Notify Me'}
                  onChange={(e) => setField('button_text', e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="text-xs font-bold text-slate-700">Subtitle</label>
                <input
                  value={draft.subtitle || ''}
                  onChange={(e) => setField('subtitle', e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
                />
              </div>
            </div>
            <Link
              href={`/admin/marketing?slug=${tenant.slug}`}
              className="text-xs font-bold text-[#0F0F0F] hover:underline self-start flex items-center gap-1"
            >
              <span>Broadcast New Push Campaign →</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          </div>
        );

      case 'announcements':
        return (
          <div>
            <label className="text-xs font-bold text-slate-700">Top Offer / Notice Banner Message</label>
            <input
              value={draft.banner_text || ''}
              onChange={(e) => setField('banner_text', e.target.value)}
              placeholder="e.g. Weekend Buy 1 Get 1 Offer! Open till 11 PM"
              className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none focus:border-[#0F0F0F]"
            />
          </div>
        );

      case 'contact_chat':
        return (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700">WhatsApp Number</label>
                <input
                  value={draft.whatsapp_number || ''}
                  onChange={(e) => setField('whatsapp_number', e.target.value)}
                  placeholder="+91 98765 00000"
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700">Opening Hours Summary Label</label>
                <input
                  value={draft.hours_label || ''}
                  onChange={(e) => setField('hours_label', e.target.value)}
                  placeholder="Open 10 AM – 10 PM Daily"
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
                />
              </div>
            </div>
            <CollectionListEditor
              title="Storefront FAQ Accordion"
              items={Array.isArray(draft.faqs) ? draft.faqs : []}
              fields={[
                { key: 'q', label: 'Question', placeholder: 'Do you accept UPI?' },
                { key: 'a', label: 'Answer', placeholder: 'Yes, all UPI apps and cards accepted.' },
              ]}
              onChange={(next) => setField('faqs', next)}
              addLabel="Add FAQ Item"
              createEmpty={() => ({ q: '', a: '' })}
            />
          </div>
        );

      case 'inventory':
        return (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700">Low Stock Warning Threshold</label>
                <input
                  type="number"
                  min={1}
                  value={draft.low_stock_threshold ?? 5}
                  onChange={(e) => setField('low_stock_threshold', Math.max(1, Number(e.target.value)))}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 pt-5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.show_stock_badge !== false}
                  onChange={(e) => setField('show_stock_badge', e.target.checked)}
                  className="w-4 h-4 accent-[#0F0F0F]"
                />
                <span>Show In Stock / Sold Out badges on storefront</span>
              </label>
            </div>
            {products.length > 0 && (
              <div className="flex flex-col gap-1.5 max-h-60 overflow-y-auto pr-1">
                {products.map((p) => (
                  <div key={p.id} className="p-2 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800 truncate">{p.name}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <input
                        type="number"
                        min={0}
                        value={stockDrafts[p.id] ?? p.stock_count}
                        onChange={(e) =>
                          setStockDrafts({ ...stockDrafts, [p.id]: Math.max(0, Number(e.target.value)) })
                        }
                        className="w-16 px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs font-mono text-center"
                      />
                      <Button type="button" size="sm" variant="outline" onClick={() => handleSaveStock(p)}>
                        Set
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );

      case 'team_roles':
        return (
          <div className="flex flex-col gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700">Team Section Heading</label>
              <input
                value={draft.heading || ''}
                onChange={(e) => setField('heading', e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
              />
            </div>
            <CollectionListEditor
              title="Team & Staff Directory"
              items={Array.isArray(draft.members) ? draft.members : []}
              fields={[
                { key: 'name', label: 'Name / Title', placeholder: 'Rohan Sharma' },
                { key: 'role', label: 'Role / Department', placeholder: 'Store Manager' },
              ]}
              onChange={(next) => setField('members', next)}
              addLabel="Add Team Member"
              createEmpty={() => ({ name: '', role: 'Specialist' })}
            />
          </div>
        );

      case 'multi_location':
        return (
          <div className="flex flex-col gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700">Branch Selector Heading</label>
              <input
                value={draft.heading || ''}
                onChange={(e) => setField('heading', e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
              />
            </div>
            <CollectionListEditor
              title="Store Branches / Outlets"
              items={Array.isArray(draft.branches) ? draft.branches : []}
              fields={[
                { key: 'name', label: 'Branch Label', placeholder: 'Ghatkopar West Flagship' },
                { key: 'address', label: 'Address', placeholder: 'MG Road, Mumbai' },
                { key: 'phone', label: 'Branch Phone', placeholder: '+91 98765 00000' },
              ]}
              onChange={(next) => setField('branches', next)}
              addLabel="Add Branch Outlet"
              createEmpty={() => ({ name: '', address: tenant.city, phone: tenant.phone })}
            />
          </div>
        );

      case 'analytics': {
        const totalRevenue = orders.reduce((s, o) => s + (o.total || 0), 0);
        const avgOrder = orders.length > 0 ? Math.round(totalRevenue / orders.length) : 0;
        return (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-3 gap-2">
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                <div className="text-[10px] font-bold uppercase text-slate-500">Total Revenue</div>
                <div className="text-sm font-extrabold font-mono text-slate-900">
                  {formatCurrency(totalRevenue, tenant.currency)}
                </div>
              </div>
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                <div className="text-[10px] font-bold uppercase text-slate-500">Orders</div>
                <div className="text-sm font-extrabold font-mono text-slate-900">{orders.length}</div>
              </div>
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                <div className="text-[10px] font-bold uppercase text-slate-500">Avg Ticket</div>
                <div className="text-sm font-extrabold font-mono text-slate-900">
                  {formatCurrency(avgOrder, tenant.currency)}
                </div>
              </div>
            </div>
            <div className="flex items-end justify-between gap-3 flex-wrap">
              <div className="flex-1 min-w-[160px]">
                <label className="text-xs font-bold text-slate-700">Daily Revenue Target (₹)</label>
                <input
                  type="number"
                  value={draft.daily_target_inr ?? 5000}
                  onChange={(e) => setField('daily_target_inr', Number(e.target.value))}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
                />
              </div>
              <Button type="button" size="sm" variant="outline" onClick={handleDownloadCsv}>
                <Download className="w-3.5 h-3.5 mr-1.5" /> Export Orders CSV
              </Button>
            </div>
          </div>
        );
      }

      case 'multilingual':
        return (
          <div className="flex flex-col gap-3">
            <TagChipsEditor
              label="Supported Language Codes (e.g. en, hi, mr)"
              values={Array.isArray(draft.supported_languages) ? draft.supported_languages : ['en', 'hi']}
              placeholder="e.g. mr"
              onChange={(next) => setField('supported_languages', next)}
            />
            <div>
              <label className="text-xs font-bold text-slate-700">Translated Tagline (shown when toggled to HI)</label>
              <input
                value={draft.tagline_hi || ''}
                onChange={(e) => setField('tagline_hi', e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
              />
            </div>
          </div>
        );

      case 'custom_collections':
        return (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700">Collection Section Title</label>
                <input
                  value={draft.heading || ''}
                  onChange={(e) => setField('heading', e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700">Badge Label</label>
                <input
                  value={draft.badge_text || ''}
                  onChange={(e) => setField('badge_text', e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none"
                />
              </div>
            </div>
            <CollectionListEditor
              title="Custom Collection Entries"
              items={Array.isArray(draft.items) ? draft.items : []}
              fields={[
                { key: 'name', label: 'Entry Title', placeholder: 'Special Combo' },
                { key: 'note', label: 'Custom Note / Fields', placeholder: 'Curated special' },
                { key: 'priceInr', label: 'Price (₹)', type: 'number', placeholder: '249' },
              ]}
              onChange={(next) => setField('items', next)}
              addLabel="Add Custom Collection Item"
              createEmpty={() => ({ name: '', note: '', priceInr: 249 })}
            />
          </div>
        );

      default:
        return (
          <div className="text-xs text-slate-600">
            Configure settings for <b>{def.name}</b> below and save directly to your storefront.
          </div>
        );
    }
  };

  // Modules backed exclusively by entity tables (addons/analytics) still allow saving config cleanly
  return (
    <div
      id={`editor-${moduleId}`}
      className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] p-4 sm:p-5 flex flex-col gap-4"
    >
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-display font-bold text-sm sm:text-base text-slate-900">{def.name}</h3>
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-700 uppercase">
              Active on Storefront
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">{def.description}</p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-900"
            aria-label="Close module editor"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {renderBody()}

      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 flex-wrap">
        <span className="text-[11px] text-slate-500">
          Changes save immediately to your storefront.
        </span>
        <Button type="button" size="sm" variant="primary" isLoading={saving} onClick={handleSave}>
          {savedNotice ? <Check className="w-3.5 h-3.5 mr-1.5" /> : <Save className="w-3.5 h-3.5 mr-1.5" />}
          <span>{savedNotice ? 'Saved to Storefront!' : `Save ${def.name}`}</span>
        </Button>
      </div>
    </div>
  );
}
