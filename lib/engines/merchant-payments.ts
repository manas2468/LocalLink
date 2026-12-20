// ============================================================
// LocalLink — Per-Merchant Payment Credentials & Gateway Engine
// Guarantees each merchant storefront settles to THAT merchant's
// own Razorpay account, Route account, or UPI ID — isolated per tenant.
// ============================================================

import crypto from 'crypto';
import { getServiceRoleClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { getDemoDatabase } from '@/lib/services/demo';
import { MODULE_REGISTRY } from '@/lib/modules/registry';
import { generateUPIDeepLink } from './payment';

export type PayoutProvider =
  | 'merchant_razorpay'
  | 'razorpay_route'
  | 'merchant_upi'
  | 'pay_at_venue'
  | 'demo_sandbox';

export interface MerchantPaymentCredentials {
  tenantId: string;
  payoutProvider: PayoutProvider;
  mode: 'online_deposit' | 'full_online' | 'pay_at_venue';
  depositRequired: boolean;
  depositPercent: number;
  razorpayKeyId: string;
  razorpayKeySecret: string; // Server-only plain secret (decrypted in memory)
  hasRazorpaySecret: boolean;
  secretPreview: string;
  razorpayAccountId: string;
  upiId: string;
  upiPayeeName: string;
}

export interface SaveMerchantPaymentInput {
  payoutProvider?: PayoutProvider;
  mode?: 'online_deposit' | 'full_online' | 'pay_at_venue';
  depositRequired?: boolean;
  depositPercent?: number;
  razorpayKeyId?: string;
  razorpayKeySecret?: string; // Omit or pass empty string to keep existing secret
  clearRazorpaySecret?: boolean;
  razorpayAccountId?: string;
  upiId?: string;
  upiPayeeName?: string;
}

const VALID_PROVIDERS: PayoutProvider[] = [
  'merchant_razorpay',
  'razorpay_route',
  'merchant_upi',
  'pay_at_venue',
  'demo_sandbox',
];

function deriveEncryptionKey(): Buffer {
  const seed =
    process.env.PAYMENT_ENCRYPTION_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.AUTH_SECRET ||
    'locallink-local-encryption-seed';
  return crypto.createHash('sha256').update(seed).digest();
}

export function encryptPaymentSecret(plainText: string): string {
  const clean = plainText.trim();
  if (!clean) return '';
  const key = deriveEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(clean, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptPaymentSecret(payload: string | null | undefined): string {
  if (!payload || typeof payload !== 'string') return '';
  if (!payload.startsWith('v1:')) return payload;
  const parts = payload.split(':');
  if (parts.length !== 4) return '';
  try {
    const [, ivHex, tagHex, encHex] = parts;
    const key = deriveEncryptionKey();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(encHex, 'hex')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch {
    return '';
  }
}

export function maskSecret(secret: string): string {
  const trimmed = secret.trim();
  if (!trimmed) return '';
  const tail = trimmed.slice(-4);
  return `••••••${tail}`;
}

/**
 * Strip any secret fields before sending tenant_modules config to public browsers.
 */
export function sanitizePublicModuleConfig(
  moduleId: string,
  config: Record<string, any> | null | undefined
): Record<string, any> {
  if (!config || typeof config !== 'object') return {};
  if (moduleId !== 'payments') return config;
  const copy = { ...config };
  delete copy.razorpay_key_secret;
  delete copy.razorpay_key_secret_enc;
  delete copy.secretPreview;
  return copy;
}

// In-memory demo store for encrypted merchant payment secrets
const globalForSecrets = globalThis as unknown as {
  __locallinkPaymentSecrets?: Record<string, string>;
};
function getDemoSecretMap(): Record<string, string> {
  if (!globalForSecrets.__locallinkPaymentSecrets) {
    globalForSecrets.__locallinkPaymentSecrets = {};
  }
  return globalForSecrets.__locallinkPaymentSecrets;
}

async function readStoredSecretFromVault(tenantId: string): Promise<string> {
  const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE !== 'false';
  if (!isDemo && isSupabaseConfigured()) {
    const client = getServiceRoleClient();
    // 1. Prefer dedicated merchant_payment_accounts table if migration 004 was applied
    const { data: acctRow, error: acctErr } = await client
      .from('merchant_payment_accounts')
      .select('razorpay_key_secret_enc')
      .eq('tenant_id', tenantId)
      .maybeSingle();
    if (!acctErr && acctRow?.razorpay_key_secret_enc) {
      return decryptPaymentSecret(acctRow.razorpay_key_secret_enc);
    }

    // 2. Fallback to RLS-locked audit_log vault record (service-role only)
    const { data: logRow } = await client
      .from('audit_log')
      .select('meta')
      .eq('tenant_id', tenantId)
      .eq('entity', 'payment_credentials')
      .eq('action', 'set_razorpay_secret')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    const enc = (logRow?.meta as any)?.razorpay_key_secret_enc;
    if (typeof enc === 'string') {
      return decryptPaymentSecret(enc);
    }
  }

  return decryptPaymentSecret(getDemoSecretMap()[tenantId]);
}

async function writeStoredSecretToVault(tenantId: string, encryptedSecret: string): Promise<void> {
  getDemoSecretMap()[tenantId] = encryptedSecret;

  const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE !== 'false';
  if (!isDemo && isSupabaseConfigured()) {
    const client = getServiceRoleClient();
    const { error: upsertErr } = await client.from('merchant_payment_accounts').upsert(
      {
        tenant_id: tenantId,
        razorpay_key_secret_enc: encryptedSecret || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'tenant_id' }
    );

    if (upsertErr) {
      // Migration 004 not applied yet -> store ciphertext inside RLS-protected audit_log (service-role only)
      await client
        .from('audit_log')
        .delete()
        .eq('tenant_id', tenantId)
        .eq('entity', 'payment_credentials')
        .eq('action', 'set_razorpay_secret');

      await client.from('audit_log').insert({
        tenant_id: tenantId,
        action: 'set_razorpay_secret',
        entity: 'payment_credentials',
        entity_id: tenantId,
        meta: { razorpay_key_secret_enc: encryptedSecret },
      });
    }
  }
}

export async function getMerchantPaymentCredentials(
  tenantId: string
): Promise<MerchantPaymentCredentials> {
  const demoDb = getDemoDatabase();
  const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE !== 'false';

  let payConfig: Record<string, any> = {};
  if (!isDemo && isSupabaseConfigured()) {
    try {
      const client = getServiceRoleClient();
      const { data } = await client
        .from('tenant_modules')
        .select('config')
        .eq('tenant_id', tenantId)
        .eq('module_id', 'payments')
        .maybeSingle();
      if (data?.config && typeof data.config === 'object') {
        payConfig = data.config as Record<string, any>;
      }
    } catch {
      // Fallback below
    }
  }
  if (Object.keys(payConfig).length === 0) {
    const mod = (demoDb.tenantModules[tenantId] || []).find((m) => m.module_id === 'payments');
    if (mod?.config) payConfig = mod.config;
  }

  const secretPlain = await readStoredSecretFromVault(tenantId);
  const razorpayKeyId = String(payConfig.razorpay_key_id || '').trim();
  const razorpayAccountId = String(payConfig.razorpay_account_id || '').trim();
  const upiId = String(payConfig.upi_id || '').trim();
  const upiPayeeName = String(payConfig.upi_payee_name || '').trim();

  let payoutProvider: PayoutProvider = VALID_PROVIDERS.includes(payConfig.payout_provider)
    ? payConfig.payout_provider
    : razorpayKeyId && secretPlain
    ? 'merchant_razorpay'
    : razorpayAccountId
    ? 'razorpay_route'
    : upiId
    ? 'merchant_upi'
    : 'demo_sandbox';

  const mode = ['online_deposit', 'full_online', 'pay_at_venue'].includes(payConfig.mode)
    ? payConfig.mode
    : 'online_deposit';

  if (mode === 'pay_at_venue' && !payConfig.payout_provider) {
    payoutProvider = 'pay_at_venue';
  }

  return {
    tenantId,
    payoutProvider,
    mode,
    depositRequired: payConfig.deposit_required !== false,
    depositPercent: Number(payConfig.deposit_percent ?? 50),
    razorpayKeyId,
    razorpayKeySecret: secretPlain,
    hasRazorpaySecret: Boolean(secretPlain),
    secretPreview: maskSecret(secretPlain),
    razorpayAccountId,
    upiId,
    upiPayeeName,
  };
}

/**
 * Validate a merchant's Razorpay Key ID & Secret against Razorpay API.
 */
export async function validateMerchantRazorpayKeys(
  keyId: string,
  keySecret: string
): Promise<{ valid: boolean; mode?: 'test' | 'live'; message: string }> {
  const cleanId = keyId.trim();
  const cleanSecret = keySecret.trim();

  if (!/^rzp_(test|live)_[A-Za-z0-9]+$/.test(cleanId)) {
    return {
      valid: false,
      message: 'Razorpay Key ID must start with rzp_test_ or rzp_live_.',
    };
  }
  if (cleanSecret.length < 10) {
    return {
      valid: false,
      message: 'Please enter a valid Razorpay Key Secret.',
    };
  }

  try {
    const auth = Buffer.from(`${cleanId}:${cleanSecret}`).toString('base64');
    const res = await fetch('https://api.razorpay.com/v1/orders?count=1', {
      method: 'GET',
      headers: { Authorization: `Basic ${auth}` },
    });
    const mode: 'test' | 'live' = cleanId.startsWith('rzp_live_') ? 'live' : 'test';
    if (res.ok) {
      return {
        valid: true,
        mode,
        message:
          mode === 'live'
            ? 'Connected! Razorpay Live Mode keys verified.'
            : 'Connected! Razorpay Test Mode keys verified.',
      };
    }
    const errJson = await res.json().catch(() => null);
    return {
      valid: false,
      mode,
      message:
        errJson?.error?.description ||
        (res.status === 401
          ? 'Razorpay rejected these keys (Authentication failed). Double check Key ID & Secret.'
          : `Razorpay check failed (${res.status})`),
    };
  } catch (err: any) {
    return {
      valid: false,
      message: err?.message || 'Could not reach Razorpay API to verify keys.',
    };
  }
}

export interface RazorpayPaymentInspection {
  verifiedByApi: boolean;
  tampered: boolean;
  reason?: string;
  method?: string;
  cardLast4?: string;
  vpa?: string;
  bank?: string;
  wallet?: string;
  amount?: number;
  currency?: string;
  status?: string;
}

/**
 * Fetch payment directly from Razorpay using the owning merchant's credentials
 * to confirm order binding, paid amount, and extract clean receipt metadata.
 */
export async function verifyMerchantPaymentWithRazorpayApi(params: {
  razorpayKeyId: string;
  razorpayKeySecret: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  expectedAmountMinorUnits: number;
}): Promise<RazorpayPaymentInspection> {
  if (!params.razorpayKeyId || !params.razorpayKeySecret || !params.razorpayPaymentId) {
    return { verifiedByApi: false, tampered: false };
  }
  try {
    const auth = Buffer.from(`${params.razorpayKeyId}:${params.razorpayKeySecret}`).toString('base64');
    const res = await fetch(
      `https://api.razorpay.com/v1/payments/${encodeURIComponent(params.razorpayPaymentId)}`,
      {
        method: 'GET',
        headers: { Authorization: `Basic ${auth}` },
      }
    );
    if (!res.ok) {
      return { verifiedByApi: false, tampered: false };
    }
    const p = await res.json();
    if (p?.order_id && p.order_id !== params.razorpayOrderId) {
      return {
        verifiedByApi: true,
        tampered: true,
        reason: 'Payment ID belongs to a different Razorpay order.',
      };
    }
    if (p?.status === 'failed') {
      return {
        verifiedByApi: true,
        tampered: true,
        reason: p?.error_description || 'Razorpay reported this payment as failed.',
      };
    }
    if (typeof p?.amount === 'number' && p.amount < params.expectedAmountMinorUnits) {
      return {
        verifiedByApi: true,
        tampered: true,
        reason: 'Paid amount is less than the required order amount.',
      };
    }
    return {
      verifiedByApi: true,
      tampered: false,
      method: typeof p?.method === 'string' ? p.method : undefined,
      cardLast4: p?.card?.last4 ? String(p.card.last4) : undefined,
      vpa: typeof p?.vpa === 'string' ? p.vpa : undefined,
      bank: typeof p?.bank === 'string' ? p.bank : undefined,
      wallet: typeof p?.wallet === 'string' ? p.wallet : undefined,
      amount: typeof p?.amount === 'number' ? p.amount : undefined,
      currency: typeof p?.currency === 'string' ? p.currency : undefined,
      status: typeof p?.status === 'string' ? p.status : undefined,
    };
  } catch {
    return { verifiedByApi: false, tampered: false };
  }
}

export async function saveMerchantPaymentCredentials(
  tenantId: string,
  input: SaveMerchantPaymentInput
): Promise<{ publicConfig: Record<string, any>; hasRazorpaySecret: boolean; secretPreview: string }> {
  const existing = await getMerchantPaymentCredentials(tenantId);

  const nextKeyId =
    typeof input.razorpayKeyId === 'string' ? input.razorpayKeyId.trim() : existing.razorpayKeyId;
  const nextAccountId =
    typeof input.razorpayAccountId === 'string'
      ? input.razorpayAccountId.trim()
      : existing.razorpayAccountId;
  const nextUpiId = typeof input.upiId === 'string' ? input.upiId.trim() : existing.upiId;
  const nextUpiPayeeName =
    typeof input.upiPayeeName === 'string' ? input.upiPayeeName.trim() : existing.upiPayeeName;
  const nextMode =
    input.mode && ['online_deposit', 'full_online', 'pay_at_venue'].includes(input.mode)
      ? input.mode
      : existing.mode;
  const nextDepositReq =
    typeof input.depositRequired === 'boolean' ? input.depositRequired : existing.depositRequired;
  const nextDepositPct =
    typeof input.depositPercent === 'number'
      ? Math.min(100, Math.max(0, Math.round(input.depositPercent)))
      : existing.depositPercent;

  const incomingSecret = typeof input.razorpayKeySecret === 'string' ? input.razorpayKeySecret.trim() : '';
  const projectedSecret = input.clearRazorpaySecret
    ? ''
    : incomingSecret || existing.razorpayKeySecret;

  let nextProvider: PayoutProvider =
    input.payoutProvider && VALID_PROVIDERS.includes(input.payoutProvider)
      ? input.payoutProvider
      : nextKeyId && projectedSecret
      ? 'merchant_razorpay'
      : nextAccountId
      ? 'razorpay_route'
      : nextUpiId
      ? 'merchant_upi'
      : nextMode === 'pay_at_venue'
      ? 'pay_at_venue'
      : 'demo_sandbox';

  if (nextProvider === 'merchant_razorpay') {
    if (!nextKeyId || !/^rzp_(test|live)_[A-Za-z0-9]+$/.test(nextKeyId)) {
      throw new Error('Please enter a valid Razorpay Key ID (starts with rzp_test_ or rzp_live_).');
    }
    if (!projectedSecret) {
      throw new Error('Please enter your Razorpay Key Secret to connect online payments.');
    }
  }

  if (nextProvider === 'merchant_upi') {
    if (!nextUpiId || !/^[\w.-]+@[\w.-]+$/.test(nextUpiId)) {
      throw new Error('Please enter a valid UPI ID (example: yourstore@okicici).');
    }
  }

  if (nextProvider === 'razorpay_route' && (!nextAccountId || !nextAccountId.startsWith('acc_'))) {
    throw new Error('Please enter a valid Razorpay Linked Account ID (starts with acc_).');
  }

  let nextSecretPlain = existing.razorpayKeySecret;
  if (input.clearRazorpaySecret) {
    nextSecretPlain = '';
    await writeStoredSecretToVault(tenantId, '');
  } else if (incomingSecret) {
    nextSecretPlain = incomingSecret;
    const encrypted = encryptPaymentSecret(nextSecretPlain);
    await writeStoredSecretToVault(tenantId, encrypted);
  }

  // Sync non-secret public fields to merchant_payment_accounts too (if migration 004 exists)
  const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE !== 'false';
  if (!isDemo && isSupabaseConfigured()) {
    const client = getServiceRoleClient();
    await client
      .from('merchant_payment_accounts')
      .upsert(
        {
          tenant_id: tenantId,
          payout_provider: nextProvider,
          razorpay_key_id: nextKeyId || null,
          razorpay_account_id: nextAccountId || null,
          upi_id: nextUpiId || null,
          upi_payee_name: nextUpiPayeeName || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'tenant_id' }
      )
      .then(() => null, () => null);
  }

  const publicConfig: Record<string, any> = {
    ...(MODULE_REGISTRY.payments?.defaultConfig || {}),
    payout_provider: nextProvider,
    mode: nextMode,
    deposit_required: nextDepositReq,
    deposit_percent: nextDepositPct,
    razorpay_key_id: nextKeyId,
    razorpay_account_id: nextAccountId,
    upi_id: nextUpiId,
    upi_payee_name: nextUpiPayeeName,
    razorpay_configured: Boolean(nextKeyId && nextSecretPlain),
  };

  // Sync non-secret config in demoDb immediately for in-memory consistency
  const demoDb = getDemoDatabase();
  const demoMods = demoDb.tenantModules[tenantId] || [];
  const demoPay = demoMods.find((m) => m.module_id === 'payments');
  if (demoPay) {
    demoPay.config = publicConfig;
  } else {
    demoMods.push({
      id: `tm-${tenantId}-payments`,
      tenant_id: tenantId,
      module_id: 'payments',
      enabled: true,
      config: publicConfig,
      sort_order: demoMods.length + 1,
    });
    demoDb.tenantModules[tenantId] = demoMods;
  }

  return {
    publicConfig,
    hasRazorpaySecret: Boolean(nextSecretPlain),
    secretPreview: maskSecret(nextSecretPlain),
  };
}

export interface GatewayOrderResult {
  provider: PayoutProvider;
  razorpayKeyId: string | null;
  razorpayOrderId: string | null;
  upiUri: string | null;
  upiId: string | null;
  upiPayeeName: string | null;
  gatewayError?: string;
}

/**
 * Create a live Razorpay Order on THAT merchant's own Razorpay credentials
 * (or Razorpay Route Linked Account, or Direct Merchant UPI) so settlements
 * always route to THAT specific store owner.
 */
export async function createGatewayOrderForTenant(params: {
  tenantId: string;
  tenantName: string;
  amountMinorUnits: number;
  currency: string;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<GatewayOrderResult> {
  const creds = await getMerchantPaymentCredentials(params.tenantId);
  const amount = Math.max(0, Math.round(params.amountMinorUnits));
  const currency = (params.currency || 'INR').toUpperCase();

  // Case 1: Merchant's OWN Razorpay Key ID + Secret (100% direct to merchant bank account)
  if (creds.payoutProvider === 'merchant_razorpay') {
    if (!creds.razorpayKeyId || !creds.razorpayKeySecret) {
      return {
        provider: 'merchant_razorpay',
        razorpayKeyId: creds.razorpayKeyId || null,
        razorpayOrderId: null,
        upiUri: null,
        upiId: creds.upiId || null,
        upiPayeeName: creds.upiPayeeName || params.tenantName,
        gatewayError: 'Store Razorpay Key ID or Key Secret is missing. Check Merchant Admin -> Payments.',
      };
    }
    if (amount < 100) {
      return {
        provider: 'merchant_razorpay',
        razorpayKeyId: creds.razorpayKeyId,
        razorpayOrderId: null,
        upiUri: null,
        upiId: creds.upiId || null,
        upiPayeeName: creds.upiPayeeName || params.tenantName,
        gatewayError: 'Online Razorpay payments require at least ₹1.00.',
      };
    }
    try {
      const auth = Buffer.from(`${creds.razorpayKeyId}:${creds.razorpayKeySecret}`).toString('base64');
      const res = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount,
          currency,
          receipt: params.receipt.slice(0, 40),
          notes: {
            tenant_id: params.tenantId,
            tenant_name: params.tenantName,
            ...(params.notes || {}),
          },
        }),
      });
      const data = await res.json();
      if (res.ok && data?.id) {
        return {
          provider: 'merchant_razorpay',
          razorpayKeyId: creds.razorpayKeyId,
          razorpayOrderId: data.id,
          upiUri: null,
          upiId: creds.upiId || null,
          upiPayeeName: creds.upiPayeeName || params.tenantName,
        };
      }
      return {
        provider: 'merchant_razorpay',
        razorpayKeyId: creds.razorpayKeyId,
        razorpayOrderId: null,
        upiUri: null,
        upiId: creds.upiId || null,
        upiPayeeName: creds.upiPayeeName || params.tenantName,
        gatewayError: data?.error?.description || `Razorpay rejected order creation (${res.status})`,
      };
    } catch (err: any) {
      return {
        provider: 'merchant_razorpay',
        razorpayKeyId: creds.razorpayKeyId,
        razorpayOrderId: null,
        upiUri: null,
        upiId: creds.upiId || null,
        upiPayeeName: creds.upiPayeeName || params.tenantName,
        gatewayError: err?.message || 'Could not reach Razorpay API',
      };
    }
  }

  // Case 2: Platform Razorpay Route with Linked Account (acc_...) transfer directly to merchant
  const platformKeyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || '';
  const platformSecret = process.env.RAZORPAY_KEY_SECRET || '';
  if (creds.razorpayAccountId && platformKeyId && platformSecret && amount >= 100) {
    try {
      const auth = Buffer.from(`${platformKeyId}:${platformSecret}`).toString('base64');
      const res = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount,
          currency,
          receipt: params.receipt.slice(0, 40),
          transfers: [
            {
              account: creds.razorpayAccountId,
              amount,
              currency,
              notes: { tenant_id: params.tenantId, store: params.tenantName },
              on_hold: 0,
            },
          ],
        }),
      });
      const data = await res.json();
      if (res.ok && data?.id) {
        return {
          provider: 'razorpay_route',
          razorpayKeyId: platformKeyId,
          razorpayOrderId: data.id,
          upiUri: null,
          upiId: creds.upiId || null,
          upiPayeeName: creds.upiPayeeName || params.tenantName,
        };
      }
    } catch {
      // Fallback below
    }
  }

  // Case 3: Merchant Direct Zero-Fee UPI (VPA deep link + QR)
  if (creds.upiId) {
    const payee = creds.upiPayeeName || params.tenantName;
    const upiUri = generateUPIDeepLink({
      vpa: creds.upiId,
      merchantName: payee,
      amountMinorUnits: amount,
      orderId: params.receipt,
    });
    return {
      provider: 'merchant_upi',
      razorpayKeyId: null,
      razorpayOrderId: `upi_order_${Date.now()}`,
      upiUri,
      upiId: creds.upiId,
      upiPayeeName: payee,
    };
  }

  // Case 4: Demo sandbox fallback when no merchant settlement credentials are connected yet
  return {
    provider: 'demo_sandbox',
    razorpayKeyId: creds.razorpayKeyId || null,
    razorpayOrderId: `rzp_demo_${Date.now()}`,
    upiUri: null,
    upiId: null,
    upiPayeeName: params.tenantName,
  };
}

export interface PaymentReceiptData {
  receiptNumber: string;
  paymentId: string | null;
  razorpayOrderId: string | null;
  provider: string;
  method: string | null;
  cardLast4: string | null;
  vpa: string | null;
  bank?: string | null;
  wallet?: string | null;
  verified: boolean;
  amountPaid: number;
  totalAmount: number;
  balanceDue: number;
  currency: string;
  status: 'unpaid' | 'partial' | 'paid' | 'refunded';
  paidAt: string;
}

export function buildPaymentReceipt(params: {
  order: {
    id: string;
    public_token: string;
    total: number;
    deposit_due?: number;
    deposit_paid: number;
    payment_status: 'unpaid' | 'partial' | 'paid' | 'refunded';
    created_at?: string;
    updated_at?: string;
  };
  paymentRow?: {
    razorpay_order_id?: string | null;
    razorpay_payment_id?: string | null;
    amount?: number;
    currency?: string;
    status?: string;
    raw_event?: Record<string, any> | null;
    created_at?: string;
    updated_at?: string;
  } | null;
  currency?: string;
}): PaymentReceiptData | null {
  const { order, paymentRow, currency = 'INR' } = params;
  if (order.payment_status === 'unpaid' && !paymentRow?.razorpay_payment_id) {
    return null;
  }
  const raw = (paymentRow?.raw_event || {}) as Record<string, any>;
  const amountPaid = Math.max(0, order.deposit_paid || paymentRow?.amount || 0);
  const totalAmount = Math.max(amountPaid, order.total || 0);
  const cleanToken = String(order.public_token || order.id).replace(/^ord_/i, '');
  const receiptNumber = `RCP-${cleanToken.slice(-8).toUpperCase()}`;

  return {
    receiptNumber,
    paymentId: paymentRow?.razorpay_payment_id || null,
    razorpayOrderId: paymentRow?.razorpay_order_id || null,
    provider: String(raw.provider || (paymentRow?.razorpay_payment_id ? 'merchant_razorpay' : 'manual')),
    method: typeof raw.method === 'string' ? raw.method : null,
    cardLast4: typeof raw.cardLast4 === 'string' ? raw.cardLast4 : null,
    vpa: typeof raw.vpa === 'string' ? raw.vpa : null,
    bank: typeof raw.bank === 'string' ? raw.bank : null,
    wallet: typeof raw.wallet === 'string' ? raw.wallet : null,
    verified:
      Boolean(raw.verified) ||
      paymentRow?.status === 'captured' ||
      raw.provider === 'merchant_razorpay' ||
      raw.provider === 'razorpay_route',
    amountPaid,
    totalAmount,
    balanceDue: Math.max(0, totalAmount - amountPaid),
    currency: paymentRow?.currency || currency,
    status: order.payment_status,
    paidAt: paymentRow?.updated_at || paymentRow?.created_at || order.updated_at || order.created_at || new Date().toISOString(),
  };
}
