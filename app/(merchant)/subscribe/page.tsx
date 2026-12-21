'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { SnapShoppLogo } from '@/components/shared/SnapShoppLogo';
import { Button } from '@/components/ui/Button';
import { toast } from '@/stores/toastStore';
import type {
  MerchantSubscriptionStatusView,
  SubscriptionPlanId,
  SubscriptionPlanSpec,
} from '@/lib/engines/subscriptions';
import {
  CheckCircle2,
  Crown,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  Store,
  Zap,
} from 'lucide-react';

declare global {
  interface Window {
    Razorpay?: any;
  }
}

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);

  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function safeNextTarget(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) {
    return '/onboarding/identity';
  }
  return raw;
}

export default function SubscribePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [userLabel, setUserLabel] = useState<string>('');
  const [plans, setPlans] = useState<SubscriptionPlanSpec[]>([]);
  const [gatewayReady, setGatewayReady] = useState(false);
  const [subscription, setSubscription] = useState<MerchantSubscriptionStatusView | null>(null);
  const [payingPlan, setPayingPlan] = useState<SubscriptionPlanId | null>(null);
  const [justActivated, setJustActivated] = useState(false);
  const [nextPath, setNextPath] = useState('/onboarding/identity');
  const [reasonRequired, setReasonRequired] = useState(false);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/subscriptions/status', { cache: 'no-store' });
      const data = await res.json();
      setAuthenticated(Boolean(data?.authenticated));
      setUserLabel(data?.user?.email || data?.user?.phone || '');
      setPlans(Array.isArray(data?.plans) ? data.plans : []);
      setGatewayReady(Boolean(data?.gatewayReady));
      setSubscription(data?.subscription || null);
    } catch {
      toast.error('Could not load membership plans.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      setNextPath(safeNextTarget(params.get('next')));
      setReasonRequired(params.get('reason') === 'required' || params.get('reason') === 'go_live');
    }
    loadStatus();
  }, [loadStatus]);

  const handleSubscribe = async (planId: SubscriptionPlanId) => {
    if (!authenticated) {
      const redirectTo = `/subscribe?next=${encodeURIComponent(nextPath)}`;
      router.push(`/auth/signup?next=${encodeURIComponent(redirectTo)}`);
      return;
    }

    setPayingPlan(planId);
    try {
      const loaded = await loadRazorpayScript();
      if (!loaded) {
        toast.error('Could not load Razorpay checkout. Check your internet connection.');
        setPayingPlan(null);
        return;
      }

      const orderRes = await fetch('/api/subscriptions/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId }),
      });
      const orderData = await orderRes.json();
      if (!orderRes.ok || !orderData?.orderId || !orderData?.keyId) {
        throw new Error(orderData?.error || 'Could not start membership payment');
      }

      const rzp = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amountPaise,
        currency: orderData.currency || 'INR',
        name: 'Snap Shopp',
        description: `${orderData.plan?.name || 'Merchant Membership'} — Create & Go Live`,
        order_id: orderData.orderId,
        prefill: {
          email: orderData.prefill?.email,
          contact: orderData.prefill?.contact,
        },
        theme: { color: '#0F0F0F' },
        modal: {
          ondismiss: () => {
            setPayingPlan(null);
          },
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verifyRes = await fetch('/api/subscriptions/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                planId,
                razorpayOrderId: response.razorpay_order_id,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySignature: response.razorpay_signature,
              }),
            });
            const verifyData = await verifyRes.json();
            if (!verifyRes.ok || !verifyData?.success) {
              throw new Error(verifyData?.error || 'Membership payment verification failed');
            }

            setSubscription(verifyData.subscription);
            setJustActivated(true);
            setPayingPlan(null);
            toast.success('Membership activated! Click below to launch your live site.');
          } catch (err: any) {
            toast.error(err?.message || 'Verification failed');
            setPayingPlan(null);
          }
        },
      });

      rzp.on('payment.failed', (resp: any) => {
        toast.error(resp?.error?.description || 'Payment failed or cancelled.');
        setPayingPlan(null);
      });

      rzp.open();
    } catch (err: any) {
      toast.error(err?.message || 'Unable to start Razorpay checkout');
      setPayingPlan(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F3EE] text-[#0F0F0F] flex flex-col">
      <header className="sticky top-0 z-30 bg-[#F5F3EE]/95 backdrop-blur border-b-[1.5px] border-[#0F0F0F]/15 px-3.5 sm:px-6 h-14 flex items-center justify-between gap-2">
        <Link href="/" className="shrink-0">
          <SnapShoppLogo size="sm" />
        </Link>
        <div className="flex items-center gap-2">
          <Link
            href="/"
            className="px-3 py-1.5 rounded-full bg-white border-[1.5px] border-[#0F0F0F] text-[11px] font-bold whitespace-nowrap"
          >
            Browse Free
          </Link>
          <Link
            href="/admin/live"
            className="px-3 py-1.5 rounded-full bg-[#0F0F0F] text-[#C8F53C] border-[1.5px] border-[#0F0F0F] text-[11px] font-bold whitespace-nowrap"
          >
            Portal
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto w-full px-3.5 sm:px-6 py-7 sm:py-10 flex flex-col gap-6">
        <div className="flex flex-col items-start sm:items-center sm:text-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#C8F53C] border-[1.5px] border-[#0F0F0F] text-[11px] sm:text-xs font-bold">
            <Zap className="w-3.5 h-3.5" />
            <span>Get a ready to use live site in just 67 seconds.</span>
          </span>
          <h1 className="font-display font-bold text-2xl sm:text-4xl tracking-[-0.035em] leading-tight">
            Snap Shopp Business Membership
          </h1>
          <p className="text-xs sm:text-sm text-[#55554F] max-w-xl">
            Visiting and buying from any live shop is <b>100% free for customers</b>. Choose a minimal monthly or yearly plan below to launch and keep your business site live with 0% commission.
          </p>
        </div>

        {reasonRequired && !subscription?.active && (
          <div className="p-3.5 sm:p-4 rounded-2xl bg-[#FFE98A] border-[1.5px] border-[#0F0F0F] flex items-start gap-2.5 text-xs font-semibold text-[#0F0F0F]">
            <Lock className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              An active Snap Shopp membership is required before a business owner can create a new website or switch a site live.
            </span>
          </div>
        )}

        {!loading && authenticated && subscription?.active && (
          <div className="p-5 rounded-[26px] bg-[#C8F53C] border-[1.5px] border-[#0F0F0F] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-[#0F0F0F] text-[#C8F53C] flex items-center justify-center shrink-0">
                <Crown className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#0F0F0F]">
                  {justActivated ? '✓ Payment Confirmed — Active Membership' : 'Active Membership'} • {subscription.planName}
                </div>
                <div className="text-sm font-bold text-[#0F0F0F] mt-0.5">
                  Valid for {subscription.daysRemaining} more day{subscription.daysRemaining === 1 ? '' : 's'}
                  {subscription.expiresAt
                    ? ` (until ${new Date(subscription.expiresAt).toLocaleDateString('en-IN')})`
                    : ''}
                </div>
                <div className="text-[11px] font-medium text-[#0F0F0F]/80 mt-0.5 flex flex-wrap gap-x-2">
                  <span>Account: {userLabel || 'Verified Merchant'}</span>
                  {subscription.paymentId && (
                    <span className="font-mono">• Payment ID: {subscription.paymentId}</span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => router.push(nextPath)}
              >
                <Store className="w-3.5 h-3.5 mr-1.5" />
                <span>{nextPath === '/admin/live' ? 'Go to Merchant Portal →' : 'Create Website →'}</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => router.push('/admin/live')}
              >
                Open Portal
              </Button>
            </div>
          </div>
        )}

        {!loading && authenticated && !subscription?.active && (
          <div className="p-3.5 rounded-2xl bg-white border-[1.5px] border-[#0F0F0F]/25 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[#5E5C56]">
              Signed in as <b className="text-[#0F0F0F]">{userLabel || 'Merchant'}</b>. Already paid via UPI?
            </span>
            <button
              type="button"
              onClick={loadStatus}
              className="px-3 py-1 rounded-full bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F] font-bold text-[11px] text-[#0F0F0F] hover:bg-[#C8F53C]"
            >
              Re-check Payment Status
            </button>
          </div>
        )}

        {!loading && !authenticated && (
          <div className="p-4 sm:p-5 rounded-[24px] bg-[#D9D2FF] border-[1.5px] border-[#0F0F0F] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-sm font-bold text-[#0F0F0F]">
                Step 1: Sign in as Business Owner
              </div>
              <p className="text-xs text-[#3B3B37] mt-0.5">
                Sign in with Google or mobile OTP first, then activate Monthly or Yearly membership.
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                router.push(`/auth/signup?next=${encodeURIComponent(`/subscribe?next=${encodeURIComponent(nextPath)}`)}`)
              }
            >
              Sign In / Create Account →
            </Button>
          </div>
        )}

        {loading ? (
          <div className="p-10 flex items-center justify-center gap-2 text-xs font-semibold text-[#5E5C56]">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading membership plans...</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
            {plans.map((plan) => {
              const isYearly = plan.id === 'yearly';
              const isPaying = payingPlan === plan.id;
              return (
                <div
                  key={plan.id}
                  className={`rounded-[28px] border-[1.5px] border-[#0F0F0F] p-5 sm:p-7 flex flex-col justify-between gap-5 ${
                    isYearly ? 'bg-[#0F0F0F] text-[#F5F3EE]' : 'bg-white text-[#0F0F0F]'
                  }`}
                >
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`px-3 py-1 rounded-full text-[11px] font-bold border border-[#0F0F0F] ${
                          isYearly
                            ? 'bg-[#C8F53C] text-[#0F0F0F]'
                            : 'bg-[#D9D2FF] text-[#0F0F0F]'
                        }`}
                      >
                        {plan.badge}
                      </span>
                      {isYearly && <Sparkles className="w-4 h-4 text-[#C8F53C]" />}
                    </div>

                    <div>
                      <h2 className="font-display font-bold text-xl sm:text-2xl">
                        {plan.name}
                      </h2>
                      <p className={`text-xs mt-1 ${isYearly ? 'text-[#CFCDC6]' : 'text-[#5E5C56]'}`}>
                        {plan.subtitle}
                      </p>
                    </div>

                    <div className="flex items-baseline gap-1.5 pt-1">
                      <span className="font-display font-bold text-4xl sm:text-5xl">
                        ₹{plan.priceInr}
                      </span>
                      <span className={`text-xs font-semibold ${isYearly ? 'text-[#CFCDC6]' : 'text-[#5E5C56]'}`}>
                        {plan.billingLabel}
                      </span>
                    </div>

                    <ul className="flex flex-col gap-2 pt-2 border-t border-current/15 text-xs">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2">
                          <CheckCircle2
                            className={`w-4 h-4 shrink-0 mt-0.5 ${
                              isYearly ? 'text-[#C8F53C]' : 'text-emerald-700'
                            }`}
                          />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    disabled={payingPlan !== null || (!gatewayReady && authenticated)}
                    onClick={() => handleSubscribe(plan.id)}
                    className={`w-full min-h-[48px] rounded-full font-bold text-sm border-[1.5px] transition-all flex items-center justify-center gap-2 active:scale-[0.99] disabled:opacity-60 ${
                      isYearly
                        ? 'bg-[#C8F53C] hover:bg-[#b8e62c] border-[#C8F53C] text-[#0F0F0F]'
                        : 'bg-[#0F0F0F] hover:bg-[#232320] border-[#0F0F0F] text-[#C8F53C]'
                    }`}
                  >
                    {isPaying ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Opening Secure Checkout...</span>
                      </>
                    ) : !authenticated ? (
                      <span>Sign In &amp; Pay ₹{plan.priceInr} →</span>
                    ) : subscription?.active ? (
                      <span>Extend with ₹{plan.priceInr} Plan →</span>
                    ) : (
                      <span>Activate for ₹{plan.priceInr} →</span>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <div className="p-4 rounded-2xl bg-white border-[1.5px] border-[#0F0F0F]/20 flex items-start gap-2.5 text-[11px] text-[#5E5C56]">
          <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          <span>
            Verified server-side with Razorpay Live Checkout &amp; cryptographic HMAC signature protection. Customer storefront visits remain 100% free forever.
          </span>
        </div>
      </main>
    </div>
  );
}
