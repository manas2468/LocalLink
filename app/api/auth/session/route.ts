// ============================================================
// LocalLink — API: Sync OAuth Session & Check Auth Providers
// GET /api/auth/session | POST /api/auth/session
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  attachSessionCookie,
  ensureSupabaseProfile,
  getSupabaseAuthSettings,
} from '@/lib/services/auth-server';
import { isSuperAdminEmail } from '@/lib/services/admin-auth';
import { getServiceRoleClient, isSupabaseConfigured } from '@/lib/supabase/client';

export const dynamic = 'force-dynamic';

const syncSchema = z.object({
  userId: z.string().min(1),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  displayName: z.string().optional(),
  accessToken: z.string().optional(),
});

export async function GET() {
  const settings = await getSupabaseAuthSettings();
  const directGoogleConfigured = Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim()
  );
  const twilioConfigured = Boolean(
    process.env.TWILIO_ACCOUNT_SID?.trim() &&
      process.env.TWILIO_AUTH_TOKEN?.trim() &&
      process.env.TWILIO_PHONE_NUMBER?.trim()
  );

  return NextResponse.json({
    providers: {
      ...settings,
      directGoogleConfigured,
      twilioConfigured,
    },
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = syncSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid session payload' }, { status: 400 });
    }

    const email = parsed.data.email?.trim().toLowerCase();
    if (email && isSuperAdminEmail(email)) {
      if (!parsed.data.accessToken || !isSupabaseConfigured()) {
        return NextResponse.json(
          { error: 'Verified Google OAuth token required for Website Owner sign-in.' },
          { status: 403 }
        );
      }
      const admin = getServiceRoleClient();
      const { data: userData, error: userErr } = await admin.auth.getUser(parsed.data.accessToken);
      if (userErr || userData?.user?.email?.toLowerCase() !== email) {
        return NextResponse.json(
          { error: 'Could not verify Website Owner OAuth session.' },
          { status: 403 }
        );
      }
    }

    const profile = await ensureSupabaseProfile({
      existingUserId: parsed.data.userId,
      email,
      phone: parsed.data.phone,
      displayName: parsed.data.displayName,
    });

    const res = NextResponse.json({
      success: true,
      userId: profile.userId,
      source: profile.source,
    });
    attachSessionCookie(res, {
      userId: profile.userId,
      email: parsed.data.email,
      phone: parsed.data.phone,
    });
    return res;
  } catch {
    return NextResponse.json({ error: 'Failed to sync session' }, { status: 500 });
  }
}
