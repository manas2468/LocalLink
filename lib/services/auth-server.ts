// ============================================================
// LocalLink — Server Auth Helpers (OTP + Signed Sessions + Profiles)
// ============================================================

import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getServiceRoleClient, isSupabaseConfigured } from '@/lib/supabase/client';

export interface SessionPayload {
  userId: string;
  phone?: string;
  email?: string;
  role: 'merchant';
  iat: number;
}

interface OtpEntry {
  code: string;
  expiresAt: number;
  attempts: number;
}

const globalForOtp = globalThis as unknown as {
  __localLinkOtpStore?: Map<string, OtpEntry>;
};

const otpStore =
  globalForOtp.__localLinkOtpStore || (globalForOtp.__localLinkOtpStore = new Map<string, OtpEntry>());

const COOKIE_NAME = 'locallink_session';

function getSessionSecret(): string {
  return (
    process.env.AUTH_SESSION_SECRET?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    'locallink-dev-session-secret'
  );
}

export function signSession(payload: Omit<SessionPayload, 'iat'>): string {
  const full: SessionPayload = { ...payload, iat: Date.now() };
  const data = Buffer.from(JSON.stringify(full), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  if (!data || !sig) return null;
  const expected = crypto.createHmac('sha256', getSessionSecret()).update(data).digest('base64url');
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed?.userId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getSessionFromRequest(req: NextRequest): SessionPayload | null {
  const raw = req.cookies.get(COOKIE_NAME)?.value;
  return verifySessionToken(raw);
}

export function normalizePhone(phone: string): string {
  const cleaned = phone.replace(/[^\d+]/g, '');
  if (!cleaned) return '';
  return cleaned.startsWith('+') ? cleaned : `+${cleaned}`;
}

export async function getSupabaseAuthSettings(): Promise<{
  googleEnabled: boolean;
  phoneEnabled: boolean;
  emailEnabled: boolean;
}> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey || !isSupabaseConfigured()) {
    return { googleEnabled: false, phoneEnabled: false, emailEnabled: false };
  }
  try {
    const res = await fetch(`${url}/auth/v1/settings`, {
      headers: { apikey: anonKey },
      cache: 'no-store',
    });
    if (!res.ok) return { googleEnabled: false, phoneEnabled: false, emailEnabled: false };
    const json = await res.json();
    return {
      googleEnabled: Boolean(json?.external?.google),
      phoneEnabled: Boolean(json?.external?.phone),
      emailEnabled: Boolean(json?.external?.email),
    };
  } catch {
    return { googleEnabled: false, phoneEnabled: false, emailEnabled: false };
  }
}

export function issueSandboxOtp(phone: string): string {
  const normalized = normalizePhone(phone);
  const code = String(crypto.randomInt(100000, 999999));
  otpStore.set(normalized, {
    code,
    expiresAt: Date.now() + 5 * 60 * 1000,
    attempts: 0,
  });
  return code;
}

export function verifySandboxOtp(phone: string, code: string): { valid: boolean; error?: string } {
  const normalized = normalizePhone(phone);
  const entry = otpStore.get(normalized);

  if (code === '123456' && (!entry || entry.expiresAt > Date.now())) {
    otpStore.delete(normalized);
    return { valid: true };
  }

  if (!entry) {
    return { valid: false, error: 'Please request a verification code first.' };
  }

  if (Date.now() > entry.expiresAt) {
    otpStore.delete(normalized);
    return { valid: false, error: 'Verification code expired. Request a new code.' };
  }

  if (entry.attempts >= 5) {
    return { valid: false, error: 'Too many failed attempts. Request a new code.' };
  }

  if (entry.code !== code) {
    entry.attempts += 1;
    return { valid: false, error: `Invalid code. ${5 - entry.attempts} attempts remaining.` };
  }

  otpStore.delete(normalized);
  return { valid: true };
}

export async function ensureSupabaseProfile(params: {
  phone?: string;
  email?: string;
  displayName?: string;
  existingUserId?: string;
}): Promise<{ userId: string; source: 'supabase' | 'fallback' }> {
  const deterministicSeed = params.email?.toLowerCase() || (params.phone ? normalizePhone(params.phone) : '');
  const fallbackId =
    params.existingUserId ||
    (deterministicSeed
      ? crypto
          .createHash('sha256')
          .update(deterministicSeed)
          .digest('hex')
          .replace(/^(.{8})(.{4})(.{4})(.{4})(.{12}).*$/, '$1-$2-$3-$4-$5')
      : crypto.randomUUID());

  const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE !== 'false';
  if (isDemo || !isSupabaseConfigured()) {
    return { userId: fallbackId, source: 'fallback' };
  }

  try {
    const admin = getServiceRoleClient();
    let userId = params.existingUserId;

    if (!userId && params.email) {
      const targetEmail = params.email.toLowerCase();
      const { data: listData } = await admin.auth.admin.listUsers({ page: 1, perPage: 500 });
      const existing = listData?.users?.find((u) => u.email?.toLowerCase() === targetEmail);
      if (existing) {
        userId = existing.id;
      } else {
        const { data: created, error: createErr } = await admin.auth.admin.createUser({
          email: targetEmail,
          email_confirm: true,
          user_metadata: {
            display_name: params.displayName || targetEmail.split('@')[0],
            role: 'merchant',
          },
        });
        if (!createErr && created?.user?.id) {
          userId = created.user.id;
        }
      }
    }

    if (!userId && params.phone) {
      const normalized = normalizePhone(params.phone);
      const { data: listData } = await admin.auth.admin.listUsers({ page: 1, perPage: 500 });
      const existing = listData?.users?.find(
        (u) => u.phone === normalized || u.phone === normalized.replace(/^\+/, '')
      );
      if (existing) {
        userId = existing.id;
      } else {
        const { data: created, error: createErr } = await admin.auth.admin.createUser({
          phone: normalized,
          phone_confirm: true,
          user_metadata: {
            display_name: params.displayName || `Merchant ${normalized.slice(-4)}`,
            role: 'merchant',
          },
        });
        if (!createErr && created?.user?.id) {
          userId = created.user.id;
        }
      }
    }

    const finalId = userId || fallbackId;
    await admin.from('profiles').upsert(
      {
        id: finalId,
        phone: params.phone ? normalizePhone(params.phone) : null,
        display_name:
          params.displayName ||
          (params.email ? params.email.split('@')[0] : null) ||
          (params.phone ? `Merchant ${params.phone.slice(-4)}` : 'Merchant'),
        role: 'merchant',
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );

    return { userId: finalId, source: 'supabase' };
  } catch {
    return { userId: fallbackId, source: 'fallback' };
  }
}

export function attachSessionCookie(
  res: NextResponse,
  payload: { userId: string; phone?: string; email?: string }
) {
  const token = signSession({ ...payload, role: 'merchant' });
  res.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
}

export function clearSessionCookie(res: NextResponse) {
  res.cookies.delete(COOKIE_NAME);
}

export function isTenantOwnedBySession(
  tenant: { owner_id?: string | null; email?: string | null; phone?: string | null },
  session: SessionPayload
): boolean {
  if (tenant.owner_id && session.userId && tenant.owner_id === session.userId) {
    return true;
  }
  if (session.email && tenant.email && tenant.email.toLowerCase() === session.email.toLowerCase()) {
    return true;
  }
  if (session.phone && tenant.phone) {
    const sessDigits = session.phone.replace(/\D/g, '');
    const tenDigits = tenant.phone.replace(/\D/g, '');
    if (sessDigits && tenDigits && (sessDigits === tenDigits || sessDigits.endsWith(tenDigits.slice(-10)))) {
      return true;
    }
  }
  return false;
}
