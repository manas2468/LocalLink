// ============================================================
// Snap Shopp — API: Platform Super Admin Authentication
// GET / POST / DELETE /api/admin/platform/auth
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  attachSuperAdminCookie,
  clearSuperAdminCookie,
  getPlatformAdminEmails,
  verifySuperAdminPin,
  verifySuperAdminRequest,
} from '@/lib/services/admin-auth';

export const dynamic = 'force-dynamic';

const loginSchema = z.object({
  pin: z.string().min(1),
});

export async function GET(req: NextRequest) {
  const auth = verifySuperAdminRequest(req);
  const pinEnabled = (process.env.PLATFORM_ADMIN_PIN?.trim() || '').length >= 4;
  return NextResponse.json({
    authorized: auth.authorized,
    via: auth.via,
    adminEmail: auth.adminEmail,
    pinEnabled,
    allowedOwnerEmails: auth.authorized ? getPlatformAdminEmails() : undefined,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Admin passcode required' }, { status: 400 });
    }

    if (!verifySuperAdminPin(parsed.data.pin)) {
      return NextResponse.json({ error: 'Invalid admin passcode' }, { status: 401 });
    }

    const res = NextResponse.json({ success: true });
    attachSuperAdminCookie(res, 'pin');
    return res;
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ success: true });
  clearSuperAdminCookie(res);
  return res;
}
