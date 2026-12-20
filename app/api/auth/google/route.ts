// ============================================================
// LocalLink — API: Direct Google OAuth Redirect (/api/auth/google)
// Supports ?next=/admin/live or /onboarding/identity
// ============================================================

import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';

function safeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) {
    return '/onboarding/identity';
  }
  return raw;
}

export async function GET(req: NextRequest) {
  const reqUrl = new URL(req.url);
  const nextPath = safeNextPath(reqUrl.searchParams.get('next'));
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const fwdHost = req.headers.get('x-forwarded-host') || req.headers.get('host');
  const fwdProto = req.headers.get('x-forwarded-proto') || (fwdHost?.includes('localhost') ? 'http' : 'https');
  const headerOrigin = fwdHost ? `${fwdProto}://${fwdHost}` : reqUrl.origin;
  const envUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  const appUrl = envUrl && !envUrl.includes('localhost') ? envUrl : headerOrigin;

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      new URL(`/auth/signup?google=unconfigured&next=${encodeURIComponent(nextPath)}`, appUrl)
    );
  }

  const state = crypto.randomBytes(16).toString('hex');
  const redirectUri = `${appUrl}/api/auth/google/callback`;

  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', 'openid email profile');
  authUrl.searchParams.set('access_type', 'offline');
  authUrl.searchParams.set('prompt', 'select_account');
  authUrl.searchParams.set('state', state);

  const res = NextResponse.redirect(authUrl.toString());
  res.cookies.set('locallink_oauth_state', state, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 600,
  });
  res.cookies.set('locallink_oauth_next', nextPath, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 600,
  });
  return res;
}
