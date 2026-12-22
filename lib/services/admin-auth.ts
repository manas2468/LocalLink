// ============================================================
// Snap Shopp — Platform Super Admin Auth & Verification
// Protects /admin & /api/admin/platform (+ /api/admin/approvals).
// Supports:
//   1. Owner Gmail login via signed merchant session cookie
//      (checked against PLATFORM_ADMIN_EMAILS)
//   2. Signed HttpOnly admin cookie unlocked with PLATFORM_ADMIN_PIN
// ============================================================

import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/services/auth-server';

const ADMIN_COOKIE_NAME = 'snapshopp_super_admin';
const DEFAULT_ADMIN_EMAILS = ['manasdipakkhadke@gmail.com', 'manaskhadke04@gmail.com'];

function getAdminSigningSecret(): string {
  return (
    process.env.PLATFORM_ADMIN_SESSION_SECRET?.trim() ||
    process.env.AUTH_SESSION_SECRET?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    'snapshopp-admin-dev-secret'
  );
}

export function getPlatformAdminEmails(): string[] {
  const raw = process.env.PLATFORM_ADMIN_EMAILS?.trim();
  if (!raw) return DEFAULT_ADMIN_EMAILS;
  const list = raw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return list.length > 0 ? list : DEFAULT_ADMIN_EMAILS;
}

export function isSuperAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return getPlatformAdminEmails().includes(email.trim().toLowerCase());
}

export function verifySuperAdminPin(candidate: string): boolean {
  const expected = process.env.PLATFORM_ADMIN_PIN?.trim() || '';
  const clean = candidate.trim();
  if (expected.length < 4 || !clean) return false;
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(clean, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function signSuperAdminToken(label = 'owner'): string {
  const payload = Buffer.from(
    JSON.stringify({ role: 'super_admin', label, iat: Date.now() }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', getAdminSigningSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySuperAdminToken(token: string | undefined): boolean {
  if (!token || !token.includes('.')) return false;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return false;
  const expected = crypto
    .createHmac('sha256', getAdminSigningSecret())
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (parsed?.role !== 'super_admin') return false;
    // Expire admin cookie after 7 days
    const maxAgeMs = 7 * 24 * 60 * 60 * 1000;
    return typeof parsed.iat === 'number' && Date.now() - parsed.iat <= maxAgeMs;
  } catch {
    return false;
  }
}

export function verifySuperAdminRequest(req: NextRequest): {
  authorized: boolean;
  via: 'owner_email' | 'admin_pin' | 'none';
  adminEmail: string | null;
} {
  const adminCookie = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
  if (verifySuperAdminToken(adminCookie)) {
    const session = getSessionFromRequest(req);
    return {
      authorized: true,
      via: 'admin_pin',
      adminEmail: session?.email || getPlatformAdminEmails()[0] || null,
    };
  }

  const session = getSessionFromRequest(req);
  if (session?.email && isSuperAdminEmail(session.email)) {
    return {
      authorized: true,
      via: 'owner_email',
      adminEmail: session.email,
    };
  }

  return { authorized: false, via: 'none', adminEmail: null };
}

export function attachSuperAdminCookie(res: NextResponse, label = 'owner') {
  const token = signSuperAdminToken(label);
  res.cookies.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
}

export function clearSuperAdminCookie(res: NextResponse) {
  res.cookies.delete(ADMIN_COOKIE_NAME);
}
