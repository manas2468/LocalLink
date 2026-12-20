'use client';

// ============================================================
// Snap Shopp — Screen 10: Marketing Center (/admin/marketing)
// ============================================================

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { SnapShoppLogo } from '@/components/shared/SnapShoppLogo';
import { getPushService } from '@/lib/services/factory';
import { toast } from '@/stores/toastStore';
import {
  Bell,
  Users,
  Send,
  Star,
  Award,
  Smartphone,
  Calendar,
  Layers,
  Radio,
  Megaphone,
  Check,
  TrendingUp,
} from 'lucide-react';

export default function MarketingPage() {
  const router = useRouter();
  const pushService = getPushService();

  // Push notification composer state
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [sendMode, setSendMode] = useState<'now' | 'scheduled'>('now');
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [subscribersCount, setSubscribersCount] = useState(0);
  const [firebaseReady, setFirebaseReady] = useState(false);
  const [broadcastSent, setBroadcastSent] = useState(false);

  // Loyalty card rule state
  const [requiredPunches, setRequiredPunches] = useState(5);
  const [rewardText, setRewardText] = useState('1 Free Session / Reward');
  const [savingLoyalty, setSavingLoyalty] = useState(false);

  const [tenantSlug, setTenantSlug] = useState('');
  const [tenantName, setTenantName] = useState('');
  const [tenantId, setTenantId] = useState('');
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    async function loadOwnedStore() {
      const params = new URLSearchParams(window.location.search);
      const s = params.get('slug') || localStorage.getItem('locallink_last_slug') || '';
      const res = await fetch(
        s ? `/api/admin/store?slug=${encodeURIComponent(s)}` : '/api/admin/store'
      );
      if (res.status === 401) {
        router.replace('/auth/login?next=/admin/marketing');
        return;
      }
      const data = await res.json();
      if (data?.tenant) {
        setTenantId(data.tenant.id);
        setTenantSlug(data.tenant.slug);
        setTenantName(data.tenant.name);
        if (data.loyaltyProgram) {
          setRequiredPunches(Number(data.loyaltyProgram.required_count || 5));
          setRewardText(data.loyaltyProgram.reward_text || '1 Free Reward');
        }
        const subRes = await fetch(`/api/push/subscribe?tenantId=${encodeURIComponent(data.tenant.id)}`).catch(() => null);
        if (subRes?.ok) {
          const subJson = await subRes.json();
          setSubscribersCount(Number(subJson.subscriberCount || 0));
          setFirebaseReady(Boolean(subJson.firebaseConfigured));
        }
      }
      setAuthChecked(true);
    }
    loadOwnedStore();
  }, [router]);

  const handleBroadcast = async () => {
    if (!title.trim() || !body.trim()) {
      toast.error('Please enter notification title and message');
      return;
    }

    const confirmed = window.confirm(
      `Send push broadcast & store offer alert for ${tenantName || 'your store'}?`
    );
    if (!confirmed) return;

    setIsBroadcasting(true);
    try {
      const res = await fetch('/api/push/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId,
          title,
          body,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setBroadcastSent(true);
        toast.success(`Dispatched campaign to ${data.sentCount} subscribed devices & live store banner!`, 'FCM Web Push Sent');
        setTimeout(() => setBroadcastSent(false), 4000);
      } else {
        throw new Error(data?.error?.message || data?.error || 'Broadcast failed');
      }
    } catch (e: any) {
      toast.error(e?.message || 'Failed to send broadcast');
    } finally {
      setIsBroadcasting(false);
    }
  };

  if (!authChecked) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-8 text-xs font-semibold text-slate-500">
        Verifying merchant session...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F3EE] text-[#0F0F0F] pb-24">
      <header className="sticky top-0 z-30 bg-[#F5F3EE]/95 backdrop-blur border-b-[1.5px] border-[#0F0F0F]/15 px-4 sm:px-6 h-14 flex items-center justify-between">
        <Link href="/">
          <SnapShoppLogo size="sm" />
        </Link>
        <span className="px-3 py-1 rounded-full bg-white border-[1.5px] border-[#0F0F0F] text-[11px] font-bold">
          Marketing Center
        </span>
      </header>

      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 flex flex-col gap-6">
        {/* Header */}
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#5E5C56]">
            {tenantName}
          </span>
          <h1 className="font-display font-bold text-2xl text-[#0F0F0F] tracking-tight">
            Customer Marketing Center
          </h1>
        </div>

        {/* Hero Metric: PWA Subscribers */}
        <div className="p-5 bg-[#C8F53C] border-[1.5px] border-[#0F0F0F] rounded-[24px] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#0F0F0F] flex items-center justify-center text-[#C8F53C] flex-shrink-0">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <div className="font-mono text-2xl font-extrabold text-[#0F0F0F]">
                {subscribersCount.toLocaleString()}
              </div>
              <div className="text-xs font-bold text-[#0F0F0F]/80">
                Local Customers Installed Your PWA
              </div>
            </div>
          </div>

          {subscribersCount > 0 && (
            <span className="px-3 py-1 bg-white border-[1.5px] border-[#0F0F0F] rounded-full text-xs font-bold text-[#0F0F0F] flex items-center gap-1">
              <TrendingUp className="w-3 h-3" /> Active Audience
            </span>
          )}
        </div>

        {/* Push Notification Composer */}
        <div className="p-5 bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold text-[#0F0F0F] uppercase tracking-wider flex items-center gap-1.5">
              <Bell className="w-4 h-4 text-[#0F0F0F]" />
              <span>Lock-Screen Push Broadcast</span>
            </h2>
            <Badge variant={firebaseReady ? 'emerald' : 'indigo'}>
              {firebaseReady ? 'Push Alerts Ready' : 'Web Push'}
            </Badge>
          </div>

          {/* Inputs with character counters */}
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-xs font-semibold text-[#0F0F0F]">
                <label>Notification Headline</label>
                <span className={`text-[10px] ${title.length > 65 ? 'text-red-600 font-bold' : 'text-[#5E5C56]'}`}>
                  {title.length} / 65
                </span>
              </div>
              <input
                type="text"
                maxLength={65}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full min-h-[42px] px-4 bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F]/25 rounded-full text-xs font-bold text-[#0F0F0F] outline-none focus:border-[#0F0F0F] focus:bg-white"
              />
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-xs font-semibold text-[#0F0F0F]">
                <label>Message Body</label>
                <span className={`text-[10px] ${body.length > 178 ? 'text-red-600 font-bold' : 'text-[#5E5C56]'}`}>
                  {body.length} / 178
                </span>
              </div>
              <textarea
                maxLength={178}
                rows={3}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="w-full p-3.5 bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F]/25 rounded-2xl text-xs font-medium text-[#0F0F0F] outline-none focus:border-[#0F0F0F] focus:bg-white resize-none"
              />
            </div>
          </div>

          {/* Live Lock-Screen Simulation Preview */}
          <div className="flex flex-col gap-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#5E5C56] flex items-center gap-1">
              <Smartphone className="w-3.5 h-3.5" /> Live Customer Lock-Screen Preview
            </span>

            <div className="p-3.5 bg-[#0F0F0F] text-[#F5F3EE] rounded-2xl flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#C8F53C] flex items-center justify-center text-[#0F0F0F] text-xs font-bold flex-shrink-0">
                S
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#F5F3EE]/75">{tenantName || 'Your Store'}</span>
                  <span className="text-[10px] text-[#F5F3EE]/50">now</span>
                </div>
                <div className="text-xs font-bold text-white truncate mt-0.5">{title}</div>
                <div className="text-[11px] text-[#F5F3EE]/80 line-clamp-2 mt-0.5 leading-snug">
                  {body}
                </div>
              </div>
            </div>
          </div>

          {/* Schedule Mode Selector */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => setSendMode('now')}
              className={`p-2.5 rounded-full border-[1.5px] text-xs font-bold transition-all text-center ${
                sendMode === 'now'
                  ? 'bg-[#0F0F0F] border-[#0F0F0F] text-[#C8F53C]'
                  : 'bg-[#F5F3EE] border-[#0F0F0F]/25 text-[#0F0F0F]'
              }`}
            >
              Send Immediately
            </button>

            <button
              type="button"
              onClick={() => setSendMode('scheduled')}
              className={`p-2.5 rounded-full border-[1.5px] text-xs font-bold transition-all text-center ${
                sendMode === 'scheduled'
                  ? 'bg-[#0F0F0F] border-[#0F0F0F] text-[#C8F53C]'
                  : 'bg-[#F5F3EE] border-[#0F0F0F]/25 text-[#0F0F0F]'
              }`}
            >
              Tomorrow at 9:00 AM
            </button>
          </div>

          {/* Send Broadcast Action */}
          <Button
            onClick={handleBroadcast}
            isLoading={isBroadcasting}
            variant="primary"
            className="w-full min-h-[48px]"
          >
            <Send className="w-4 h-4 mr-2" />
            <span>🚀 Broadcast Push to Lock Screens</span>
          </Button>
        </div>

        {/* Digital Loyalty Stamp Card Manager */}
        <div className="p-5 bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold text-[#0F0F0F] uppercase tracking-wider flex items-center gap-1.5">
              <Award className="w-4 h-4 text-[#0F0F0F]" />
              <span>Digital Loyalty Punch Card</span>
            </h2>
            <Badge variant="orange">{subscribersCount} Subscribers</Badge>
          </div>

          {/* Stepper for required punches */}
          <div className="flex items-center justify-between p-3 bg-[#F5F3EE] border-[1.5px] border-[#0F0F0F]/20 rounded-2xl">
            <div className="flex flex-col">
              <span className="text-xs font-bold text-[#0F0F0F]">Required Punches for Reward</span>
              <span className="text-[10px] text-[#5E5C56]">Auto-stamped when sessions complete</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setRequiredPunches(Math.max(3, requiredPunches - 1))}
                className="w-8 h-8 rounded-full bg-white border-[1.5px] border-[#0F0F0F] font-bold text-sm text-[#0F0F0F]"
              >
                -
              </button>
              <span className="font-mono text-sm font-bold w-6 text-center">{requiredPunches}</span>
              <button
                onClick={() => setRequiredPunches(Math.min(10, requiredPunches + 1))}
                className="w-8 h-8 rounded-full bg-white border-[1.5px] border-[#0F0F0F] font-bold text-sm text-[#0F0F0F]"
              >
                +
              </button>
            </div>
          </div>

          {/* Visual Punch Card Preview */}
          <div className="p-4 bg-[#FFE98A] border-[1.5px] border-[#0F0F0F] rounded-2xl flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#0F0F0F]">
                Rule: Complete {requiredPunches} visits, Get {rewardText}
              </span>
              <Star className="w-4 h-4 text-[#0F0F0F] fill-[#0F0F0F]" />
            </div>

            <div className="flex justify-between items-center gap-2 py-1 flex-wrap">
              {Array.from({ length: requiredPunches }).map((_, idx) => (
                <div
                  key={idx}
                  className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold transition-all border-[1.5px] border-[#0F0F0F] bg-white border-dashed text-[#5E5C56]"
                >
                  {idx + 1}
                </div>
              ))}
            </div>

            <span className="text-[10px] text-[#0F0F0F]/80 font-medium">
              Customers collect 1 stamp per order until {requiredPunches} stamps unlock {rewardText}.
            </span>
          </div>

          <Button
            type="button"
            size="sm"
            variant="outline"
            isLoading={savingLoyalty}
            onClick={async () => {
              if (!tenantId) return;
              setSavingLoyalty(true);
              try {
                const res = await fetch('/api/admin/store', {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    action: 'save_module_config',
                    tenantId,
                    moduleId: 'loyalty',
                    config: {
                      required_count: requiredPunches,
                      reward_text: rewardText,
                      rule_text: `Complete ${requiredPunches} visits & unlock ${rewardText}`,
                    },
                  }),
                });
                if (res.ok) {
                  toast.success('Loyalty rule saved!');
                } else {
                  toast.error('Could not save loyalty rule');
                }
              } finally {
                setSavingLoyalty(false);
              }
            }}
          >
            Save Loyalty Rules →
          </Button>
        </div>

        {/* Admin Bottom Nav Bar */}
        <div className="fixed bottom-3 left-1/2 -translate-x-1/2 w-[92%] max-w-md bg-[#0F0F0F] border-[1.5px] border-[#0F0F0F] rounded-full px-4 py-2.5 flex items-center justify-around z-40 shadow-xl">
          <button
            onClick={() => router.push('/admin/live')}
            className="flex flex-col items-center gap-0.5 text-[#F5F3EE]/65 hover:text-[#F5F3EE] font-bold text-[10px]"
          >
            <Radio className="w-4 h-4" />
            <span>Live</span>
          </button>

          <button
            onClick={() => router.push(`/store/${tenantSlug}`)}
            className="flex flex-col items-center gap-0.5 text-[#F5F3EE]/65 hover:text-[#F5F3EE] font-bold text-[10px]"
          >
            <Calendar className="w-4 h-4" />
            <span>Storefront</span>
          </button>

          <button
            onClick={() => router.push('/onboarding/catalog')}
            className="flex flex-col items-center gap-0.5 text-[#F5F3EE]/65 hover:text-[#F5F3EE] font-bold text-[10px]"
          >
            <Layers className="w-4 h-4" />
            <span>Menu</span>
          </button>

          <button
            onClick={() => router.push('/admin/marketing')}
            className="flex flex-col items-center gap-0.5 text-[#C8F53C] font-bold text-[10px]"
          >
            <Megaphone className="w-4 h-4" />
            <span>Marketing</span>
          </button>
        </div>
      </div>
    </div>
  );
}
