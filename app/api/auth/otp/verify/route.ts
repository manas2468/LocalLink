// ============================================================
// LocalLink — API: Verify OTP (/api/auth/otp/verify)
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { supabase } from '@/lib/supabase/client';
import {
  attachSessionCookie,
  ensureSupabaseProfile,
  getSupabaseAuthSettings,
  normalizePhone,
  verifySandboxOtp,
} from '@/lib/services/auth-server';

const verifyOtpSchema = z.object({
  phone: z.string().min(10),
  code: z.string().length(6, 'Verification code must be 6 digits'),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = verifyOtpSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: {
            code: 'INVALID_INPUT',
            message: 'Verification code must be 6 digits',
            fields: parsed.error.flatten().fieldErrors,
          },
        },
        { status: 400 }
      );
    }

    const phone = normalizePhone(parsed.data.phone);
    const settings = await getSupabaseAuthSettings();

    if (settings.phoneEnabled && process.env.NEXT_PUBLIC_DEMO_MODE === 'false') {
      const { data, error } = await supabase.auth.verifyOtp({
        phone,
        token: parsed.data.code,
        type: 'sms',
      });
      if (error) {
        return NextResponse.json(
          { error: { code: 'OTP_INVALID', message: error.message || 'Invalid verification code' } },
          { status: 400 }
        );
      }
      const profile = await ensureSupabaseProfile({
        phone,
        existingUserId: data.user?.id,
      });
      const res = NextResponse.json({
        success: true,
        userId: profile.userId,
        source: profile.source,
      });
      attachSessionCookie(res, { userId: profile.userId, phone });
      return res;
    }

    const check = verifySandboxOtp(phone, parsed.data.code);
    if (!check.valid) {
      return NextResponse.json(
        { error: { code: 'OTP_INVALID', message: check.error || 'Invalid OTP code' } },
        { status: 400 }
      );
    }

    const profile = await ensureSupabaseProfile({ phone });
    const res = NextResponse.json({
      success: true,
      userId: profile.userId,
      source: profile.source,
    });
    attachSessionCookie(res, { userId: profile.userId, phone });
    return res;
  } catch {
    return NextResponse.json(
      { error: { code: 'SERVER_ERROR', message: 'Internal server error' } },
      { status: 500 }
    );
  }
}
