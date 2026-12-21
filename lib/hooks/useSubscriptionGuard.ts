'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { MerchantSubscriptionStatusView } from '@/lib/engines/subscriptions';

export function useSubscriptionGuard(currentPath: string) {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [allowed, setAllowed] = useState(false);
  const [subscription, setSubscription] = useState<MerchantSubscriptionStatusView | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function verify() {
      try {
        const res = await fetch('/api/subscriptions/status', { cache: 'no-store' });
        const data = res.ok ? await res.json() : null;
        if (cancelled) return;

        if (!data?.authenticated) {
          router.replace(`/auth/signup?next=${encodeURIComponent(`/subscribe?next=${encodeURIComponent(currentPath)}`)}`);
          return;
        }
        if (!data?.subscription?.active) {
          router.replace(`/subscribe?next=${encodeURIComponent(currentPath)}&reason=required`);
          return;
        }

        setSubscription(data.subscription);
        setAllowed(true);
      } catch {
        if (!cancelled) {
          router.replace(`/subscribe?next=${encodeURIComponent(currentPath)}&reason=required`);
        }
      } finally {
        if (!cancelled) setChecking(false);
      }
    }
    verify();
    return () => {
      cancelled = true;
    };
  }, [router, currentPath]);

  return { checking, allowed, subscription };
}
