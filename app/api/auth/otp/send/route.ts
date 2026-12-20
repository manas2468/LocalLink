// ============================================================
// Snap Shopp — API: Send OTP (/api/auth/otp/send)
// Priority:
//   1) Supabase Phone Auth (when enabled in Supabase Dashboard)
//   2) Direct Twilio SMS REST API (when TWILIO_* env vars are set)
//   3) Sandbox OTP fallback (returns previewCode for testing)
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { supabase } from '@/lib/supabase/client';
import {
  getSupabaseAuthSettings,
  issueSandboxOtp,
  normalizePhone,
} from '@/lib/services/auth-server';

const sendOtpSchema = z.object({
  phone: z.string().min(10, 'Valid phone number is required'),
});

async function sendViaTwilio(toPhone: string, code: string): Promise<{ sent: boolean; error?: string }> {
  const sid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const token = process.env.TWILIO_AUTH_TOKEN?.trim();
  const from = process.env.TWILIO_PHONE_NUMBER?.trim();
  if (!sid || !token || !from) {
    return { sent: false };
  }

  const endpoint = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`;
  const auth = Buffer.from(`${sid}:${token}`).toString('base64');

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      To: toPhone,
      From: from,
      Body: `Your Snap Shopp verification code is ${code}. Valid for 5 minutes.`,
    }),
  });

  if (!res.ok) {
    const errJson = await res.json().catch(() => null);
    return { sent: false, error: errJson?.message || `Twilio error (${res.status})` };
  }
  return { sent: true };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = sendOtpSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: {
            code: 'INVALID_INPUT',
            message: 'Please enter a valid 10-digit mobile number',
            fields: parsed.error.flatten().fieldErrors,
          },
        },
        { status: 400 }
      );
    }

    const phone = normalizePhone(parsed.data.phone);
    const settings = await getSupabaseAuthSettings();

    // 1. Supabase native Phone Auth (if enabled in Supabase Dashboard)
    if (settings.phoneEnabled && process.env.NEXT_PUBLIC_DEMO_MODE === 'false') {
      const { error } = await supabase.auth.signInWithOtp({ phone });
      if (!error) {
        return NextResponse.json({
          success: true,
          resendSeconds: 30,
          mode: 'supabase-sms',
          smsSentToPhone: true,
        });
      }
    }

    // 2. Direct Twilio SMS (if TWILIO_* credentials are configured)
    const otpCode = issueSandboxOtp(phone);
    const twilio = await sendViaTwilio(phone, otpCode);
    if (twilio.sent) {
      return NextResponse.json({
        success: true,
        resendSeconds: 30,
        mode: 'twilio-sms',
        smsSentToPhone: true,
      });
    }

    // 3. Sandbox fallback when no SMS carrier credentials are configured
    return NextResponse.json({
      success: true,
      resendSeconds: 30,
      mode: 'sandbox',
      smsSentToPhone: false,
      previewCode: otpCode,
      ...(twilio.error ? { smsError: twilio.error } : {}),
    });
  } catch {
    return NextResponse.json(
      { error: { code: 'SERVER_ERROR', message: 'Internal server error' } },
      { status: 500 }
    );
  }
}
