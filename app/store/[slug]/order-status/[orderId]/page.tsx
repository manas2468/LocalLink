'use client';

// ============================================================
// LocalLink — Screen 8: Order & Session Tracker (/store/[slug]/order-status/[orderId])
// Loads live order & status updates directly via /api/orders/[token].
// ============================================================

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { generateIcsCalendarFile } from '@/lib/utils/ics';
import { formatCurrency } from '@/lib/utils/cn';
import { buildExactMapEmbedUrl, buildGoogleMapsDirectionsUrl } from '@/lib/utils/location';
import { isSupabaseConfigured, supabase } from '@/lib/supabase/client';
import {
  claimTrackedStatusTransition,
  dispatchCustomerOrderNotification,
  formatOrderNotificationCopy,
  requestCustomerAlertPermission,
  trackCustomerOrder,
} from '@/lib/utils/order-alerts';
import { toast } from '@/stores/toastStore';
import { Tenant, Order, OrderStatus, PaymentReceipt } from '@/types';
import {
  KeyRound,
  Eye,
  EyeOff,
  Calendar,
  MessageCircle,
  ArrowLeft,
  PackageCheck,
  Bell,
  CheckCircle2,
  MapPin,
  Navigation,
  Printer,
  Copy,
  ShieldCheck,
  Receipt,
} from 'lucide-react';

function deriveAccessPin(token: string): string {
  let hash = 0;
  for (let i = 0; i < token.length; i++) {
    hash = (hash * 31 + token.charCodeAt(i)) % 9000;
  }
  return String(1000 + Math.abs(hash)).slice(0, 4);
}

export default function OrderTrackerPage({
  params,
}: {
  params: { slug: string; orderId: string };
}) {
  const router = useRouter();

  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [paymentReceipt, setPaymentReceipt] = useState<PaymentReceipt | null>(null);
  const [justPaid, setJustPaid] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [pinRevealed, setPinRevealed] = useState(false);
  const [pinHideSeconds, setPinHideSeconds] = useState(10);
  const [notifPermission, setNotifPermission] = useState<string>('default');
  const [liveAlert, setLiveAlert] = useState<{
    title: string;
    message: string;
    isError: boolean;
  } | null>(null);
  const seenStatusRef = useRef<OrderStatus | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      if ('Notification' in window) {
        setNotifPermission(Notification.permission);
      }
      const p = new URLSearchParams(window.location.search);
      if (p.get('paid') === '1') setJustPaid(true);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function handleIncomingOrder(nextOrder: Order, nextTenant?: Tenant | null) {
      if (!active) return;
      const tokenKey = nextOrder.public_token || nextOrder.id;
      const resolvedStoreName = nextTenant?.name || params.slug;

      if (!seenStatusRef.current) {
        seenStatusRef.current = nextOrder.status;
        trackCustomerOrder({
          token: tokenKey,
          slug: params.slug,
          storeName: resolvedStoreName,
          status: nextOrder.status,
        });
      } else if (seenStatusRef.current !== nextOrder.status) {
        seenStatusRef.current = nextOrder.status;
        const copy = formatOrderNotificationCopy(resolvedStoreName, nextOrder.status, tokenKey);
        setLiveAlert(copy);
        const claimed = claimTrackedStatusTransition(tokenKey, nextOrder.status, {
          slug: params.slug,
          storeName: resolvedStoreName,
        });
        if (claimed) {
          await dispatchCustomerOrderNotification({
            storeName: resolvedStoreName,
            token: tokenKey,
            slug: params.slug,
            status: nextOrder.status,
          });
        } else {
          // Even if global listener claimed transition milliseconds earlier, show inline banner
          if (copy.isError) toast.error(copy.message, copy.title);
          else toast.success(copy.message, copy.title);
        }
      }

      setOrder(nextOrder);
      if (nextTenant) setTenant(nextTenant);
      setNotFound(false);
    }

    async function loadData() {
      try {
        const res = await fetch(`/api/orders/${encodeURIComponent(params.orderId)}`, {
          cache: 'no-store',
        });
        if (res.status === 404) {
          if (active) setNotFound(true);
          return;
        }
        if (res.ok) {
          const data = await res.json();
          if (active && data.order) {
            setPaymentReceipt(data.paymentReceipt || null);
            await handleIncomingOrder(data.order, data.tenant);
          }
        }
      } catch {
        // Keep polling on transient network error
      }
    }

    void loadData();
    const interval = setInterval(() => {
      void loadData();
    }, 3000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [params.slug, params.orderId]);

  useEffect(() => {
    if (!order?.id || !isSupabaseConfigured()) return;
    const channel = supabase
      .channel(`order-status-${order.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'orders',
          filter: `id=eq.${order.id}`,
        },
        async (payload) => {
          const nextRow = payload.new as Partial<Order> | undefined;
          const nextStatus = nextRow?.status;
          if (!nextStatus || seenStatusRef.current === nextStatus) return;

          seenStatusRef.current = nextStatus;
          const tokenKey = order.public_token || order.id;
          const resolvedStoreName = tenant?.name || params.slug;
          const copy = formatOrderNotificationCopy(resolvedStoreName, nextStatus, tokenKey);
          setLiveAlert(copy);
          setOrder((prev) => (prev ? { ...prev, status: nextStatus } : prev));
          const claimed = claimTrackedStatusTransition(tokenKey, nextStatus, {
            slug: params.slug,
            storeName: resolvedStoreName,
          });
          if (claimed) {
            await dispatchCustomerOrderNotification({
              storeName: resolvedStoreName,
              token: tokenKey,
              slug: params.slug,
              status: nextStatus,
            });
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [order?.id, order?.public_token, tenant?.name, params.slug]);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (pinRevealed && pinHideSeconds > 0) {
      timer = setInterval(() => {
        setPinHideSeconds((prev) => prev - 1);
      }, 1000);
    } else if (pinHideSeconds === 0) {
      setPinRevealed(false);
      setPinHideSeconds(10);
    }
    return () => clearInterval(timer);
  }, [pinRevealed, pinHideSeconds]);

  if (notFound) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center min-h-[60vh] gap-3">
        <h1 className="font-display font-extrabold text-xl text-slate-900">Order Ticket Not Found</h1>
        <p className="text-xs text-slate-500 max-w-xs">
          We couldn&apos;t find a booking or order matching token{' '}
          <code className="font-mono font-bold text-slate-800">{params.orderId}</code>.
        </p>
        <Link
          href={`/store/${params.slug}`}
          className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold"
        >
          Back to Storefront
        </Link>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center min-h-[60vh] gap-3">
        <div className="w-8 h-8 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin" />
        <span className="text-xs font-semibold text-slate-500">Retrieving live order status...</span>
      </div>
    );
  }

  const storeName = tenant?.name || params.slug;
  const currency = tenant?.currency || 'INR';
  const items = order.items || [];
  const hasBookingItem = items.some((i) => i.item_type === 'booking');
  const primaryItem = items[0] || { name_snapshot: `Direct Order (${order.public_token})` };
  const doorPin = deriveAccessPin(order.public_token || order.id);

  const isDeclined = order.status === 'declined' || order.status === 'cancelled';
  const isAccepted = ['accepted', 'preparing', 'ready', 'completed'].includes(order.status);
  const isReadyOrDone = ['ready', 'completed'].includes(order.status);
  const isCompleted = order.status === 'completed';

  const stages = isDeclined
    ? [
        { title: 'Request Received', desc: `Order submitted to ${storeName}`, done: true, active: false },
        { title: 'Declined / Cancelled', desc: 'Please contact store owner for details', done: true, active: true },
      ]
    : [
        {
          title:
            order.payment_status === 'paid'
              ? 'Payment Confirmed'
              : order.payment_status === 'partial'
              ? 'Deposit Paid'
              : 'Request Submitted',
          desc:
            order.payment_status === 'unpaid'
              ? 'Pay at store or on confirmation'
              : `Confirmed ${formatCurrency(order.deposit_paid || order.deposit_due, currency)}`,
          done: true,
          active: order.status === 'pending',
        },
        {
          title: 'Confirmed by Store',
          desc: isAccepted ? `${storeName} accepted your order` : `Waiting for ${storeName} to accept`,
          done: isAccepted,
          active: order.status === 'accepted' || order.status === 'preparing',
        },
        {
          title: hasBookingItem ? 'Ready for Check-In' : 'Ready for Pickup / Dispatch',
          desc: isReadyOrDone ? 'Ready right now!' : 'Merchant is preparing your order',
          done: isReadyOrDone,
          active: order.status === 'ready',
        },
        {
          title: 'Completed',
          desc: isCompleted ? 'Fulfilled cleanly' : 'Final step upon handover',
          done: isCompleted,
          active: false,
        },
      ];

  const handleDownloadCalendar = () => {
    const start = new Date();
    start.setHours(start.getHours() + 1, 0, 0, 0);
    const end = new Date(start.getTime() + 60 * 60 * 1000);

    const icsContent = generateIcsCalendarFile({
      title: `${primaryItem.name_snapshot} at ${storeName}`,
      description: `Order Token: ${order.public_token}${hasBookingItem ? ` • Access PIN: ${doorPin}` : ''}`,
      location: tenant ? `${tenant.address}, ${tenant.city}` : storeName,
      startTimeUtc: start,
      endTimeUtc: end,
    });

    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `ticket-${params.orderId}.ics`;
    link.click();
    toast.success('Calendar event saved to downloads!');
  };

  const whatsappClean = (tenant?.whatsapp_number || tenant?.phone || '919876543210').replace(/\D/g, '');
  const showPaidReceipt =
    order.payment_status === 'paid' ||
    order.payment_status === 'partial' ||
    Boolean(paymentReceipt);
  const receiptNo =
    paymentReceipt?.receiptNumber ||
    `RCP-${String(order.public_token || order.id).replace(/^ord_/i, '').slice(-8).toUpperCase()}`;
  const amountPaid = Math.max(0, order.deposit_paid || paymentReceipt?.amountPaid || 0);
  const balanceDue = Math.max(0, order.total - amountPaid);
  const paidDateLabel = new Date(
    paymentReceipt?.paidAt || order.updated_at || order.created_at
  ).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const paymentMethodLabel = (() => {
    const m = paymentReceipt?.method?.toLowerCase();
    if (m === 'upi' || paymentReceipt?.provider === 'merchant_upi') {
      return paymentReceipt?.vpa ? `UPI (${paymentReceipt.vpa})` : 'UPI';
    }
    if (m === 'card') {
      return paymentReceipt?.cardLast4 ? `Card •••• ${paymentReceipt.cardLast4}` : 'Card';
    }
    if (m === 'netbanking') {
      return paymentReceipt?.bank ? `NetBanking (${paymentReceipt.bank})` : 'NetBanking';
    }
    if (m === 'wallet') {
      return paymentReceipt?.wallet ? `Wallet (${paymentReceipt.wallet})` : 'Wallet';
    }
    if (paymentReceipt?.provider === 'merchant_razorpay' || paymentReceipt?.provider === 'razorpay_route') {
      return 'Razorpay Online';
    }
    if (paymentReceipt?.provider === 'merchant_confirmed') {
      return 'Confirmed by Store';
    }
    return 'Online Payment';
  })();

  const handleCopyReceipt = async () => {
    const lines = [
      `PAID RECEIPT - ${storeName}`,
      `Receipt #: ${receiptNo}`,
      `Order Token: ${order.public_token}`,
      `Customer: ${order.customer_name} (${order.customer_phone})`,
      ...(paymentReceipt?.paymentId ? [`Payment ID: ${paymentReceipt.paymentId}`] : []),
      `Method: ${paymentMethodLabel}`,
      `Paid: ${formatCurrency(amountPaid, currency)} / Total: ${formatCurrency(order.total, currency)}`,
      `Status: ${order.payment_status.toUpperCase()}`,
      `Date: ${paidDateLabel}`,
    ];
    await navigator.clipboard.writeText(lines.join('\n'));
    toast.success('Receipt copied!');
  };

  return (
    <div className="flex flex-col px-3.5 sm:px-5 py-5 sm:py-6 gap-5 sm:gap-6 max-w-xl mx-auto w-full">
      <div className="flex items-center justify-between gap-2 print:hidden">
        <button
          onClick={() => router.push(`/store/${params.slug}`)}
          className="flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 min-w-0"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span className="truncate">Back to {storeName}</span>
        </button>
        <Badge
          variant={isDeclined ? 'red' : isReadyOrDone ? 'emerald' : 'indigo'}
          hasDot
        >
          <span className="capitalize">{order.status}</span>
        </Badge>
      </div>

      {/* Just-Paid Receipt Confirmation Banner */}
      {justPaid && showPaidReceipt && (
        <div className="p-4 rounded-[22px] bg-[#C8F53C] border-[1.5px] border-[#0F0F0F] flex items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-[#0F0F0F] text-[#C8F53C] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-extrabold text-[#0F0F0F]">
                Payment Successful — Paid Receipt Issued
              </div>
              <div className="text-[11px] font-semibold text-[#0F0F0F]/80">
                Receipt {receiptNo} • Save or print a PDF copy below anytime.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Live Status Update Notification Banner */}
      {liveAlert && (
        <div
          className={`p-3.5 rounded-2xl border flex items-start gap-3 shadow-sm ${
            liveAlert.isError
              ? 'bg-red-50 border-red-200 text-red-900'
              : 'bg-emerald-50 border-emerald-200 text-emerald-950'
          }`}
        >
          <CheckCircle2
            className={`w-5 h-5 shrink-0 mt-0.5 ${
              liveAlert.isError ? 'text-red-600' : 'text-emerald-600'
            }`}
          />
          <div className="flex-1 min-w-0">
            <div className="text-xs font-extrabold">{liveAlert.title}</div>
            <div className="text-[11px] opacity-90 mt-0.5">{liveAlert.message}</div>
          </div>
        </div>
      )}

      {/* Enable Live Browser Notifications Strip */}
      {notifPermission !== 'granted' && notifPermission !== 'unsupported' && order.status !== 'completed' && !isDeclined && (
        <div className="p-3.5 bg-[#D9D2FF] border-[1.5px] border-[#0F0F0F] rounded-[20px] flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 print:hidden">
          <div className="flex items-center gap-2 min-w-0">
            <Bell className="w-4 h-4 text-[#0F0F0F] shrink-0" />
            <span className="text-[11px] font-semibold text-[#0F0F0F]">
              Get instant alert sound &amp; popup when {storeName} accepts or prepares your order.
            </span>
          </div>
          <button
            type="button"
            onClick={async () => {
              const perm = await requestCustomerAlertPermission();
              setNotifPermission(perm);
              if (perm === 'granted') {
                toast.success('Live browser & device notifications enabled!');
              } else if (perm === 'denied') {
                toast.info('Browser notifications blocked; you will still see live in-page alerts.');
              }
            }}
            className="shrink-0 px-3.5 py-1.5 rounded-full bg-[#0F0F0F] text-[#C8F53C] text-[11px] font-bold"
          >
            Enable Alerts
          </button>
        </div>
      )}

      {/* Digital Pass / Order Summary Card */}
      <div className="relative bg-white border-[1.5px] border-[#0F0F0F] rounded-[28px] overflow-hidden flex flex-col print:hidden">
        <div className="p-4 bg-[#0F0F0F] text-[#F5F3EE] flex items-center justify-between">
          <div className="flex flex-col min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#C8F53C]">
              {storeName} • {hasBookingItem ? 'Digital Pass' : 'Live Order Ticket'}
            </span>
            <span className="font-display font-bold text-base leading-tight mt-0.5 truncate">
              {primaryItem.name_snapshot}
              {items.length > 1 ? ` + ${items.length - 1} more` : ''}
            </span>
          </div>
          <div className="w-10 h-10 rounded-full bg-[#C8F53C] text-[#0F0F0F] flex items-center justify-center shrink-0">
            <PackageCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 flex flex-col gap-3">
          {items.length > 0 && (
            <div className="flex flex-col gap-1.5 pb-2 border-b border-slate-100">
              {items.map((it, idx) => (
                <div key={it.id || idx} className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800">
                    {it.quantity}x {it.name_snapshot}
                  </span>
                  <span className="font-mono font-bold text-slate-900">
                    {formatCurrency(it.unit_price_snapshot * it.quantity, currency)}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="flex flex-col">
              <span className="text-slate-400 font-semibold text-[10px] uppercase">Ticket Token</span>
              <span className="font-mono font-bold text-slate-900 mt-0.5 truncate">{order.public_token}</span>
            </div>
            <div className="flex flex-col">
              <span className="text-slate-400 font-semibold text-[10px] uppercase">Customer Name</span>
              <span className="font-bold text-slate-900 mt-0.5 truncate">{order.customer_name}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-slate-100">
            <div className="flex flex-col">
              <span className="text-slate-400 font-semibold text-[10px] uppercase">Payment Status</span>
              <span className="font-bold text-emerald-700 capitalize">{order.payment_status}</span>
            </div>
            <div className="flex flex-col">
              <span className="text-slate-400 font-semibold text-[10px] uppercase">Order Total</span>
              <span className="font-mono font-bold text-slate-900">
                {formatCurrency(order.total, currency)}
                {order.deposit_paid > 0 ? ` (${formatCurrency(order.deposit_paid, currency)} paid)` : ''}
              </span>
            </div>
          </div>
        </div>

        {hasBookingItem && (
          <>
            <div className="relative flex items-center justify-between px-2 py-1">
              <div className="w-4 h-4 bg-[#F5F3EE] border-r-[1.5px] border-[#0F0F0F] rounded-full -ml-4" />
              <div className="flex-1 border-b-2 border-dashed border-[#0F0F0F]/20 mx-2" />
              <div className="w-4 h-4 bg-[#F5F3EE] border-l-[1.5px] border-[#0F0F0F] rounded-full -mr-4" />
            </div>

            <div className="p-4 bg-[#F5F3EE] flex flex-col items-center gap-2 text-center">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#5E5C56] flex items-center gap-1">
                <KeyRound className="w-3.5 h-3.5 text-[#0F0F0F]" />
                <span>Check-In Access PIN</span>
              </span>

              <div className="flex items-center gap-3">
                <div className="px-5 py-2.5 bg-white border-[1.5px] border-[#0F0F0F] rounded-2xl">
                  <span className="font-mono text-2xl font-extrabold tracking-widest text-[#0F0F0F]">
                    {pinRevealed ? doorPin : '• • • •'}
                  </span>
                </div>

                <button
                  onClick={() => {
                    setPinRevealed(!pinRevealed);
                    if (!pinRevealed) setPinHideSeconds(10);
                  }}
                  className="px-3.5 py-2 bg-[#C8F53C] border-[1.5px] border-[#0F0F0F] rounded-full text-xs font-bold text-[#0F0F0F] hover:bg-[#D5FF52] active:scale-95 transition-all flex items-center gap-1"
                >
                  {pinRevealed ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>Hide ({pinHideSeconds}s)</span>
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5" />
                      <span>Tap to Reveal</span>
                    </>
                  )}
                </button>
              </div>
              <span className="text-[10px] text-[#5E5C56]">
                Auto-locks and hides after 10 seconds for privacy.
              </span>
            </div>
          </>
        )}
      </div>

      {/* Official Paid Customer Receipt */}
      {showPaidReceipt && (
        <div
          id="payment-receipt"
          className="bg-white border-[1.5px] border-[#0F0F0F] rounded-[28px] overflow-hidden flex flex-col"
        >
          <div className="p-4 sm:p-5 bg-[#0F0F0F] text-[#F5F3EE] flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#C8F53C]">
                <Receipt className="w-3.5 h-3.5 shrink-0" />
                <span>Payment Receipt</span>
              </div>
              <h2 className="font-display font-bold text-lg mt-0.5 text-white break-words">
                {storeName}
              </h2>
              {tenant && (
                <p className="text-[11px] text-[#F5F3EE]/70 mt-0.5 break-words">
                  {[tenant.address, tenant.city].filter(Boolean).join(', ')} • {tenant.phone}
                </p>
              )}
              {tenant?.tax_settings?.tax_id && (
                <p className="text-[10px] font-mono text-[#F5F3EE]/70 mt-0.5">
                  {tenant.tax_settings.tax_name || 'Tax'} ID: {tenant.tax_settings.tax_id}
                </p>
              )}
            </div>

            <div className="flex flex-col items-end shrink-0 gap-1">
              <span
                className={`px-3 py-1 rounded-full text-xs font-extrabold border-[1.5px] ${
                  order.payment_status === 'paid'
                    ? 'bg-[#C8F53C] border-[#C8F53C] text-[#0F0F0F]'
                    : 'bg-[#FFE98A] border-[#FFE98A] text-[#0F0F0F]'
                }`}
              >
                {order.payment_status === 'paid'
                  ? '✓ PAID'
                  : paymentReceipt?.provider === 'merchant_upi' && !paymentReceipt.verified
                  ? 'UPI SUBMITTED'
                  : 'DEPOSIT PAID'}
              </span>
              <span className="font-mono text-[10px] text-[#F5F3EE]/75">{receiptNo}</span>
            </div>
          </div>

          <div className="p-4 sm:p-5 flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3 text-xs border-b border-[#0F0F0F]/10 pb-3">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase text-[#5E5C56]">Billed To</div>
                <div className="font-bold text-[#0F0F0F] mt-0.5 truncate">{order.customer_name}</div>
                <div className="text-[11px] text-[#5E5C56] break-all">{order.customer_phone}</div>
              </div>
              <div className="text-right min-w-0">
                <div className="text-[10px] font-bold uppercase text-[#5E5C56]">Paid Date</div>
                <div className="font-semibold text-[#0F0F0F] mt-0.5">{paidDateLabel}</div>
                <div className="text-[11px] text-[#5E5C56] font-mono break-words">
                  {paymentMethodLabel}
                </div>
              </div>
            </div>

            {/* Line Items Table */}
            <div className="flex flex-col gap-1.5 border-b border-[#0F0F0F]/10 pb-3">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase text-[#5E5C56]">
                <span>Item</span>
                <span>Amount</span>
              </div>
              {items.length > 0 ? (
                items.map((it, idx) => (
                  <div key={it.id || idx} className="flex items-center justify-between text-xs py-0.5">
                    <span className="font-medium text-[#0F0F0F]">
                      {it.quantity} × {it.name_snapshot}
                    </span>
                    <span className="font-mono font-bold text-[#0F0F0F]">
                      {formatCurrency(it.unit_price_snapshot * it.quantity, currency)}
                    </span>
                  </div>
                ))
              ) : (
                <div className="flex items-center justify-between text-xs py-0.5">
                  <span className="font-medium text-[#0F0F0F]">Order {order.public_token}</span>
                  <span className="font-mono font-bold text-[#0F0F0F]">
                    {formatCurrency(order.total, currency)}
                  </span>
                </div>
              )}
            </div>

            {/* Payment Breakdown */}
            <div className="flex flex-col gap-1.5 text-xs">
              <div className="flex items-center justify-between text-[#5E5C56]">
                <span>Order Total</span>
                <span className="font-mono font-semibold text-[#0F0F0F]">
                  {formatCurrency(order.total, currency)}
                </span>
              </div>
              <div className="flex items-center justify-between font-extrabold text-emerald-700 text-sm">
                <span>Amount Paid</span>
                <span className="font-mono">{formatCurrency(amountPaid, currency)}</span>
              </div>
              <div className="flex items-center justify-between text-[#5E5C56]">
                <span>Balance Due</span>
                <span className="font-mono font-bold text-[#0F0F0F]">
                  {balanceDue === 0
                    ? `${formatCurrency(0, currency)} (Settled)`
                    : `${formatCurrency(balanceDue, currency)} (Due at Store)`}
                </span>
              </div>
            </div>

            {/* Transaction Proof Strip */}
            <div className="p-3 rounded-2xl bg-[#F5F3EE] border border-[#0F0F0F]/15 flex items-start justify-between gap-2 flex-wrap text-[11px]">
              <div className="flex items-start gap-2 min-w-0 w-full">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-[#0F0F0F] break-words">
                    {paymentReceipt?.verified
                      ? `Verified directly via ${paymentMethodLabel}`
                      : paymentReceipt?.provider === 'merchant_upi'
                      ? 'UPI reference recorded — subject to store confirmation'
                      : `Payment recorded for ${storeName}`}
                  </div>
                  {paymentReceipt?.paymentId && (
                    <div className="font-mono text-[10px] text-[#5E5C56] mt-0.5 break-all">
                      Transaction ID: {paymentReceipt.paymentId}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Print & Copy Actions */}
            <div className="grid grid-cols-2 gap-2 pt-1 print:hidden">
              <Button
                type="button"
                size="sm"
                variant="primary"
                onClick={() => window.print()}
              >
                <Printer className="w-3.5 h-3.5 mr-1.5 shrink-0" />
                <span>Print Receipt</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleCopyReceipt}
              >
                <Copy className="w-3.5 h-3.5 mr-1.5 shrink-0" />
                <span>Copy Text</span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Live 4-Stage Stepper Tracker */}
      <div className="p-5 bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] flex flex-col gap-3 print:hidden">
        <span className="text-xs font-bold text-[#0F0F0F] uppercase tracking-wider">
          Live Progress
        </span>

        <div className="flex flex-col gap-3.5 relative pl-7">
          <div className="absolute left-3 top-2 bottom-2 w-0.5 bg-[#0F0F0F]/15" />

          {stages.map((st, idx) => (
            <div key={idx} className="relative flex items-start gap-3">
              <div
                className={`absolute -left-7 w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold border-[1.5px] ${
                  st.done
                    ? st.active
                      ? 'bg-[#C8F53C] border-[#0F0F0F] text-[#0F0F0F] ring-4 ring-[#C8F53C]/40'
                      : 'bg-[#0F0F0F] border-[#0F0F0F] text-[#C8F53C]'
                    : 'bg-[#F5F3EE] border-[#0F0F0F]/30 text-[#5E5C56]'
                }`}
              >
                {st.done ? '✓' : idx + 1}
              </div>

              <div className="flex flex-col">
                <span
                  className={`text-xs font-bold ${
                    st.active ? 'text-[#0F0F0F]' : st.done ? 'text-[#0F0F0F]' : 'text-[#8E8C84]'
                  }`}
                >
                  {st.title}
                </span>
                <span className="text-[11px] text-[#5E5C56]">{st.desc}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {tenant && (
        <div className="p-4 bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] flex flex-col gap-3 print:hidden">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#5E5C56] flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#0F0F0F]" />
                <span>Store Pickup / Visit Location</span>
              </span>
              <p className="text-xs font-bold text-[#0F0F0F] mt-0.5">
                {tenant.name} — {tenant.address}, {tenant.city}
              </p>
            </div>
            <a
              href={buildGoogleMapsDirectionsUrl({
                lat: tenant.lat,
                lng: tenant.lng,
                name: tenant.name,
                address: tenant.address,
                city: tenant.city,
              })}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#C8F53C] border-[1.5px] border-[#0F0F0F] hover:bg-[#D5FF52] text-xs font-bold text-[#0F0F0F] shrink-0"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>Directions ↗</span>
            </a>
          </div>
          <div className="w-full h-44 rounded-2xl border-[1.5px] border-[#0F0F0F] overflow-hidden bg-[#EDE9DE]">
            <iframe
              title={`Exact location map for ${tenant.name}`}
              src={buildExactMapEmbedUrl({
                lat: tenant.lat,
                lng: tenant.lng,
                name: tenant.name,
                address: tenant.address,
                city: tenant.city,
                mode: 'google',
                zoom: 16,
              })}
              className="w-full h-full border-0"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2.5 print:hidden">
        <Button
          onClick={handleDownloadCalendar}
          variant="outline"
          size="sm"
          className="w-full text-xs"
        >
          <Calendar className="w-3.5 h-3.5 mr-1.5 text-[#0F0F0F]" />
          <span>Add to Calendar</span>
        </Button>

        <a
          href={`https://wa.me/${whatsappClean}?text=${encodeURIComponent(
            `Hi ${storeName}, checking on order ${order.public_token}`
          )}`}
          target="_blank"
          rel="noopener noreferrer"
          className="min-h-[44px] px-3 bg-[#BFF0D4] border-[1.5px] border-[#0F0F0F] rounded-full flex items-center justify-center gap-1.5 text-xs font-bold text-[#0F0F0F] hover:bg-[#a6e7c2] transition-all"
        >
          <MessageCircle className="w-3.5 h-3.5 text-[#0F0F0F]" />
          <span>WhatsApp Help</span>
        </a>
      </div>
    </div>
  );
}
