// ============================================================
// LocalLink — API: Email / Google Fallback Sign-In (/api/auth/email)
// Creates or loads a real Supabase user + public.profiles row
// when Google OAuth redirect is not yet enabled in Supabase Dashboard.
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { attachSessionCookie, ensureSupabaseProfile } from '@/lib/services/auth-server';
import { isSuperAdminEmail } from '@/lib/services/admin-auth';

const emailAuthSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  displayName: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = emailAuthSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Valid email is required' },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    if (isSuperAdminEmail(email)) {
      return NextResponse.json(
        {
          error:
            'Website owner account must sign in with verified Google OAuth or the Super Admin Passcode at /admin.',
        },
        { status: 403 }
      );
    }

    const profile = await ensureSupabaseProfile({
      email,
      displayName: parsed.data.displayName?.trim() || email.split('@')[0],
    });

    const res = NextResponse.json({
      success: true,
      userId: profile.userId,
      email,
      source: profile.source,
    });
    attachSessionCookie(res, { userId: profile.userId, email });
    return res;
  } catch {
    return NextResponse.json({ error: 'Failed to sign in with email' }, { status: 500 });
  }
}
