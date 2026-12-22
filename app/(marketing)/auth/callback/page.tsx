'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';
import { useOnboardingStore } from '@/stores/onboardingStore';
import { toast } from '@/stores/toastStore';
import { Loader2, ShieldAlert } from 'lucide-react';
import Link from 'next/link';

export default function AuthCallbackPage() {
  const router = useRouter();
  const { setVerified, setAuthUser } = useOnboardingStore();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function finalizeOAuth() {
      try {
        const params = new URLSearchParams(window.location.search);
        const code = params.get('code');
        const errDesc = params.get('error_description');
        if (errDesc) {
          throw new Error(errDesc);
        }

        if (code) {
          const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeError) throw exchangeError;
        }

        const { data, error: sessionErr } = await supabase.auth.getSession();
        if (sessionErr) throw sessionErr;

        const user = data.session?.user;
        if (!user) {
          throw new Error('Could not complete Google sign-in session.');
        }

        const rawNext = params.get('next');
        const nextDest =
          rawNext && rawNext.startsWith('/') && !rawNext.startsWith('//')
            ? rawNext
            : '/onboarding/identity';

        await fetch('/api/auth/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: user.id,
            email: user.email,
            displayName: user.user_metadata?.full_name || user.email?.split('@')[0],
            accessToken: data.session?.access_token,
          }),
        });

        if (!cancelled) {
          setAuthUser({ userId: user.id, email: user.email || '' });
          setVerified(true);
          toast.success('Signed in with Google!');
          router.replace(nextDest);
        }
      } catch (err: any) {
        if (!cancelled) {
          setError(err?.message || 'Google sign-in failed');
        }
      }
    }

    finalizeOAuth();
    return () => {
      cancelled = true;
    };
  }, [router, setAuthUser, setVerified]);

  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center px-6 py-12 text-center gap-4">
      {error ? (
        <div className="max-w-sm bg-white border border-red-200 rounded-2xl p-6 flex flex-col items-center gap-3 shadow-sm">
          <ShieldAlert className="w-8 h-8 text-red-500" />
          <h1 className="font-display font-bold text-lg text-slate-900">Sign-In Interrupted</h1>
          <p className="text-xs text-slate-600">{error}</p>
          <Link
            href="/auth/signup"
            className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold"
          >
            Back to Sign Up
          </Link>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
          <p className="text-sm font-bold text-slate-800">Completing Google Sign-In...</p>
          <p className="text-xs text-slate-500">Syncing your merchant profile...</p>
        </div>
      )}
    </div>
  );
}
