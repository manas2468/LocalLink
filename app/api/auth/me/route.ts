// ============================================================
// LocalLink — API: Current Authenticated Merchant (/api/auth/me)
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/services/auth-server';
import { isSuperAdminEmail } from '@/lib/services/admin-auth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ authenticated: false, user: null });
  }
  return NextResponse.json({
    authenticated: true,
    user: {
      userId: session.userId,
      email: session.email || null,
      phone: session.phone || null,
      role: session.role,
      isPlatformOwner: isSuperAdminEmail(session.email),
    },
  });
}
