// ============================================================
// LocalLink — API: Direct Google OAuth Callback (/api/auth/google/callback)
// Exchanges code for Google user profile, syncs into Supabase
// auth.users + public.profiles, and redirects to nextPath.
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import { attachSessionCookie, ensureSupabaseProfile } from '@/lib/services/auth-server';

export const dynamic = 'force-dynamic';

function safeNextPath(raw: string | undefined): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) {
    return '/onboarding/identity';
  }
  return raw;
}

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const fwdHost = req.headers.get('x-forwarded-host') || req.headers.get('host');
  const fwdProto = req.headers.get('x-forwarded-proto') || (fwdHost?.includes('localhost') ? 'http' : 'https');
  const headerOrigin = fwdHost ? `${fwdProto}://${fwdHost}` : url.origin;
  const envUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  const appUrl = envUrl && !envUrl.includes('localhost') ? envUrl : headerOrigin;
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const expectedState = req.cookies.get('locallink_oauth_state')?.value;
  const nextPath = safeNextPath(req.cookies.get('locallink_oauth_next')?.value);
  const oauthError = url.searchParams.get('error');

  if (oauthError || !code) {
    return NextResponse.redirect(
      new URL(`/auth/login?google_error=${encodeURIComponent(oauthError || 'missing_code')}`, appUrl)
    );
  }

  if (expectedState && state !== expectedState) {
    return NextResponse.redirect(
      new URL('/auth/login?google_error=invalid_state', appUrl)
    );
  }

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(new URL('/auth/login?google=unconfigured', appUrl));
  }

  try {
    const redirectUri = `${appUrl}/api/auth/google/callback`;
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    const tokenJson = await tokenRes.json();
    if (!tokenRes.ok || !tokenJson.access_token) {
      throw new Error(tokenJson.error_description || 'Token exchange failed');
    }

    const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    const googleUser = await userRes.json();
    if (!userRes.ok || !googleUser.email) {
      throw new Error('Could not retrieve Google user email');
    }

    const profile = await ensureSupabaseProfile({
      email: googleUser.email,
      displayName: googleUser.name || googleUser.email.split('@')[0],
    });

    const dest = new URL(nextPath, appUrl);
    dest.searchParams.set('auth', 'google');
    dest.searchParams.set('email', googleUser.email);
    dest.searchParams.set('userId', profile.userId);

    const res = NextResponse.redirect(dest.toString());
    res.cookies.delete('locallink_oauth_state');
    res.cookies.delete('locallink_oauth_next');
    attachSessionCookie(res, { userId: profile.userId, email: googleUser.email });
    return res;
  } catch (err: any) {
    return NextResponse.redirect(
      new URL(`/auth/login?google_error=${encodeURIComponent(err?.message || 'oauth_failed')}`, appUrl)
    );
  }
}
