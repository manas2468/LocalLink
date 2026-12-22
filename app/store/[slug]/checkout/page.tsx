'use client';

// ============================================================
// LocalLink — Screen 7: Guest Checkout (/store/[slug]/checkout)
// ============================================================

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import QRCode from 'qrcode';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { useCartStore } from '@/stores/cartStore';
import { getTenantService } from '@/lib/services/factory';
import { calculatePricing } from '@/lib/engines/pricing';
import { formatCurrency } from '@/lib/utils/cn';
import { createTerminologyHelper } from '@/lib/i18n/terminology';
import { resolveModuleConfig } from '@/lib/modules/defaults';
import {
  requestCustomerAlertPermission,
  trackCustomerOrder,
} from '@/lib/utils/order-alerts';
import { toast } from '@/stores/toastStore';
import { OrderStatus, Tenant, TenantModule } from '@/types';
import {
  CreditCard,
  ShieldCheck,
  Lock,
  ArrowLeft,
  ChevronRight,
  CheckCircle2,
  Building,
  Smartphone,
  Wallet,
} from 'lucide-react';

export default function CheckoutPage({ params }: { params: { slug: string } }) {
  const router = useRouter();
  const tenantService = getTenantService();
  const cart = useCartStore();

  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [tenantModules, setTenantModules] = useState<TenantModule[]>([]);
  const [enabledModules, setEnabledModules] = useState<string[]>([]);
  const [name, setName] = useState(cart.customer_name || '');
  const [phone, setPhone] = useState(cart.customer_phone || '');
  const [paymentMode, setPaymentMode] = useState<'upi_card' | 'venue' | 'wallet'>('upi_card');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showMockRazorpaySheet, setShowMockRazorpaySheet] = useState(false);
  const [upiSheet, setUpiSheet] = useState<{
    orderToken: string;
    razorpayOrderId: string;
    upiUri: string;
    upiId: string;
    upiQrDataUrl: string;
    payeeName: string;
    amountMinor: number;
  } | null>(null);
  const [upiRefInput, setUpiRefInput] = useState('');
  const [confirmingUpi, setConfirmingUpi] = useState(false);

  useEffect(() => {
    cart.initCart(params.slug);

    async function loadTenant() {
      try {
        const res = await fetch(`/api/stores/${encodeURIComponent(params.slug)}`, { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (data.tenant) {
            setTenant(data.tenant);
            const mods: TenantModule[] = data.modules || [];
            setTenantModules(mods);
            setEnabledModules(mods.filter((m) => m.enabled).map((m) => m.module_id));
            return;
          }
        }
      } catch {
        // Fallback to tenantService
      }
      const t = await tenantService.getTenantBySlug(params.slug);
      if (t) {
        setTenant(t);
        const mods = await tenantService.getTenantModules(t.id);
        setTenantModules(mods);
        setEnabledModules(mods.filter((m) => m.enabled).map((m) => m.module_id));
      }
    }
    loadTenant();
  }, [params.slug]);

  if (!tenant) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center min-h-[60vh] gap-3">
        <div className="w-8 h-8 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin" />
        <span className="text-xs font-semibold text-slate-500">Preparing checkout...</span>
      </div>
    );
  }

  const t = createTerminologyHelper(tenant.terminology);
  const hasPayments = enabledModules.includes('payments');
  const payCfg = resolveModuleConfig(tenantModules, 'payments', tenant);
  const taxCfg = resolveModuleConfig(tenantModules, 'invoicing_tax', tenant);
  const hasConfiguredRazorpay =
    (payCfg.payout_provider === 'merchant_razorpay' && Boolean(payCfg.razorpay_key_id)) ||
    (payCfg.payout_provider === 'razorpay_route' && Boolean(payCfg.razorpay_account_id));
  const hasConfiguredUpi =
    payCfg.payout_provider === 'merchant_upi' && Boolean(payCfg.upi_id);
  const isDemoMode = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';
  const canPayOnline =
    hasPayments &&
    payCfg.mode !== 'pay_at_venue' &&
    payCfg.deposit_required !== false &&
    (hasConfiguredRazorpay || hasConfiguredUpi || (isDemoMode && payCfg.payout_provider !== 'pay_at_venue'));
  const effectiveMode = canPayOnline ? paymentMode : 'venue';
  const depositPercent = !canPayOnline || effectiveMode === 'venue'
    ? 0
    : payCfg.mode === 'full_online'
    ? 100
    : Number(payCfg.deposit_percent ?? 50);

  // Prepare line items for calculation
  const pricingItems = cart.items.map((it) => ({
    name: it.name,
    unitPrice: it.unit_price,
    quantity: it.quantity,
    addons: it.details?.addons?.map((a) => ({ name: a.name, price: a.price })),
  }));

  const pricing = calculatePricing({
    items: pricingItems,
    depositPercent,
    taxConfig: enabledModules.includes('invoicing_tax') || tenant.tax_settings
      ? {
          ratePercent: Number(taxCfg.rate_percent ?? tenant.tax_settings?.rate_percent ?? 5),
          inclusive: Boolean(taxCfg.inclusive ?? tenant.tax_settings?.inclusive ?? true),
          taxName: String(taxCfg.tax_name || tenant.tax_settings?.tax_name || 'GST'),
        }
      : undefined,
  });

  const loadRazorpayCheckoutScript = (): Promise<boolean> =>
    new Promise((resolve) => {
      if (typeof window === 'undefined') return resolve(false);
      if ((window as any).Razorpay) return resolve(true);
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });

  const completeCheckoutToTracker = (
    token: string,
    initialStatus: OrderStatus,
    message: string,
    justPaid = false
  ) => {
    trackCustomerOrder({
      token,
      slug: params.slug,
      storeName: tenant.name,
      status: initialStatus,
    });
    void requestCustomerAlertPermission();
    cart.clearCart();
    toast.success(message);
    router.push(
      `/store/${params.slug}/order-status/${token}${justPaid ? '?paid=1' : ''}`
    );
  };

  const handlePayAndConfirm = async () => {
    if (!name.trim()) {
      toast.error('Please enter your full name');
      return;
    }
    if (!phone.trim() || phone.replace(/\D/g, '').length < 10) {
      toast.error('Please enter a valid 10-digit mobile number');
      return;
    }

    if (cart.items.length === 0) {
      toast.error('Your cart is empty');
      router.push(`/store/${params.slug}`);
      return;
    }

    setIsSubmitting(true);

    try {
      // 1. Create order on server API & generate Razorpay / UPI intent for THIS merchant only
      const checkoutRes = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: params.slug,
          customerName: name,
          customerPhone: phone,
          items: cart.items,
          paymentMode: effectiveMode,
        }),
      });
      const checkoutData = await checkoutRes.json();
      if (!checkoutRes.ok || !checkoutData.order) {
        throw new Error(checkoutData?.error?.message || 'Failed to create order');
      }
      const {
        order,
        razorpayOrderId,
        razorpayKeyId,
        payoutProvider,
        upiUri,
        upiId,
        upiPayeeName,
      } = checkoutData;

      if (!hasPayments || effectiveMode === 'venue' || payoutProvider === 'pay_at_venue' || order.deposit_due <= 0) {
        completeCheckoutToTracker(order.public_token, order.status || 'pending', 'Order confirmed! Pay at store on pickup.');
        return;
      }

      // 2a. Real per-merchant Razorpay Checkout (uses THIS merchant's Key ID or Route order)
      if (payoutProvider === 'merchant_razorpay' || payoutProvider === 'razorpay_route') {
        if (!razorpayKeyId || !razorpayOrderId) {
          throw new Error(
            checkoutData.gatewayError ||
              'Store Razorpay payment could not start. Please choose Pay at Venue or contact the merchant.'
          );
        }
        const sdkLoaded = await loadRazorpayCheckoutScript();
        if (!sdkLoaded || !(window as any).Razorpay) {
          throw new Error('Could not load Razorpay Checkout window. Check your connection and retry.');
        }
        const rzp = new (window as any).Razorpay({
          key: razorpayKeyId,
          amount: order.deposit_due,
          currency: tenant.currency || 'INR',
          name: tenant.name,
          description: `Direct payment to ${tenant.name}`,
          order_id: razorpayOrderId,
          prefill: { name, contact: phone },
          theme: { color: tenant.brand_color || '#0F0F0F' },
          modal: {
            ondismiss: () => {
              setIsSubmitting(false);
              toast.info('Payment window closed');
            },
          },
          handler: async (response: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            try {
              const verRes = await fetch('/api/payments/verify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  orderId: order.public_token,
                  razorpayOrderId: response.razorpay_order_id,
                  razorpayPaymentId: response.razorpay_payment_id,
                  razorpaySignature: response.razorpay_signature,
                  mode: 'razorpay',
                }),
              });
              const verJson = await verRes.json();
              if (!verRes.ok || !verJson.success) {
                throw new Error(verJson?.error?.message || 'Verification failed');
              }
              completeCheckoutToTracker(
                order.public_token,
                order.status || 'pending',
                `Payment verified directly with ${tenant.name}! Receipt ready.`,
                true
              );
            } catch (err: any) {
              setIsSubmitting(false);
              toast.error(err?.message || 'Signature verification failed');
            }
          },
        });
        rzp.open();
        return;
      }

      // 2b. Direct Merchant UPI QR & Deep Link
      if (payoutProvider === 'merchant_upi' && upiUri && upiId) {
        const qr = await QRCode.toDataURL(upiUri, { width: 220, margin: 1 }).catch(() => '');
        setUpiSheet({
          orderToken: order.public_token,
          razorpayOrderId: razorpayOrderId || `upi_order_${Date.now()}`,
          upiUri,
          upiId,
          upiQrDataUrl: qr,
          payeeName: upiPayeeName || tenant.name,
          amountMinor: order.deposit_due,
        });
        setIsSubmitting(false);
        return;
      }

      if (!isDemoMode) {
        throw new Error('Online payment gateway is not active for this store yet. Select Pay at Venue to continue.');
      }

      // 2c. Explicit demo-only fallback when NEXT_PUBLIC_DEMO_MODE=true
      setShowMockRazorpaySheet(true);
      setTimeout(async () => {
        await fetch('/api/payments/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            orderId: order.public_token,
            razorpayOrderId: razorpayOrderId || `rzp_demo_${Date.now()}`,
            razorpayPaymentId: `pay_demo_${Date.now()}`,
            razorpaySignature: 'valid_sig_demo',
            mode: 'demo',
          }),
        });
        setShowMockRazorpaySheet(false);
        completeCheckoutToTracker(
          order.public_token,
          order.status || 'pending',
          'Payment recorded!',
          true
        );
      }, 1200);
    } catch (e: any) {
      setIsSubmitting(false);
      toast.error(e.message || 'Payment processing failed');
    }
  };

  const handleConfirmUpiPayment = async () => {
    if (!upiSheet) return;
    setConfirmingUpi(true);
    try {
      const res = await fetch('/api/payments/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: upiSheet.orderToken,
          razorpayOrderId: upiSheet.razorpayOrderId,
          razorpayPaymentId: upiRefInput.trim() || `upi_ref_${Date.now()}`,
          razorpaySignature: 'upi_confirmed',
          mode: 'upi_confirm',
        }),
      });
      if (!res.ok) throw new Error('Could not record UPI payment');
      setUpiSheet(null);
      completeCheckoutToTracker(
        upiSheet.orderToken,
        'pending',
        `UPI payment recorded for ${tenant.name}!`
      );
    } catch (err: any) {
      toast.error(err?.message || 'UPI confirmation failed');
    } finally {
      setConfirmingUpi(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F3EE]">
      <div className="flex flex-col px-4 sm:px-6 py-6 gap-5 max-w-xl mx-auto">
        {/* Header with Back button */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push(`/store/${params.slug}`)}
            className="w-10 h-10 rounded-full bg-white border-[1.5px] border-[#0F0F0F] flex items-center justify-center text-[#0F0F0F] hover:bg-[#EDE9DE]"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="font-display font-bold text-xl text-[#0F0F0F] tracking-[-0.03em]">
              Checkout &amp; Confirmation
            </h1>
            <span className="text-[11px] font-semibold text-[#55554F]">
              {tenant.name} • Snap Shopp
            </span>
          </div>
        </div>

        {/* Cart Line Items Summary */}
        <div className="p-4 bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] flex flex-col gap-3">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">
            Order Summary
          </span>
          <Badge variant="indigo">{cart.items.length} items</Badge>
        </div>

        <div className="flex flex-col gap-2.5">
          {cart.items.map((item) => (
            <div key={item.id} className="flex flex-col text-xs pb-2 border-b border-slate-50 last:border-none">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">
                  {item.quantity}x {item.name}
                </span>
                <span className="font-mono font-bold text-slate-900">
                  {formatCurrency(item.unit_price * item.quantity, tenant.currency)}
                </span>
              </div>

              {/* Sub-items (Addons) */}
              {item.details?.addons && item.details.addons.length > 0 && (
                <div className="flex flex-col pl-3 mt-1 text-slate-500 text-[11px]">
                  {item.details.addons.map((a) => (
                    <div key={a.id} className="flex justify-between">
                      <span>+ {a.name}</span>
                      <span className="font-mono">
                        {formatCurrency(a.price * item.quantity, tenant.currency)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Financial Breakdown Table */}
        <div className="pt-2 border-t border-slate-100 flex flex-col gap-1.5 text-xs text-slate-600">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span className="font-mono font-semibold">
              {formatCurrency(pricing.grossSubtotal, tenant.currency)}
            </span>
          </div>

          <div className="flex justify-between">
            <span>
              {pricing.taxName} ({enabledModules.includes('invoicing_tax') ? `${taxCfg.rate_percent ?? 5}%` : '5%'} {taxCfg.inclusive === false ? 'Exclusive' : 'Inclusive'})
            </span>
            <span className="font-mono font-semibold">
              {formatCurrency(pricing.taxAmount, tenant.currency)}
            </span>
          </div>

          <div className="flex justify-between text-slate-900 font-bold pt-1 border-t border-slate-100">
            <span>Total Value</span>
            <span className="font-mono text-sm">
              {formatCurrency(pricing.total, tenant.currency)}
            </span>
          </div>

          {hasPayments && depositPercent > 0 && (
            <div className="p-3 bg-[#C8F53C] border-[1.5px] border-[#0F0F0F] rounded-2xl flex items-center justify-between mt-1 text-[#0F0F0F] font-bold">
              <div className="flex flex-col">
                <span className="text-xs">Deposit Due Now ({depositPercent}%)</span>
                <span className="text-[10px] text-[#3B3B37] font-semibold">
                  Remaining {formatCurrency(pricing.balancePayableVenue, tenant.currency)} paid at venue
                </span>
              </div>
              <span className="font-mono text-sm text-[#0F0F0F]">
                {formatCurrency(pricing.depositDue, tenant.currency)}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Customer Details Form (Zero Passwords, Zero Accounts) */}
      <div className="p-4 bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] flex flex-col gap-3.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">
            Your Details (No password needed)
          </span>
          <Badge variant="emerald">Guest Checkout</Badge>
        </div>

        <Input
          label="Your Full Name *"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Enter your full name"
        />

        <Input
          label="Mobile Phone (for Door PIN & receipt) *"
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Enter 10-digit mobile number"
        />
      </div>

      {/* Payment Mode Selector */}
      {hasPayments && (
        <div className="p-4 bg-white border-[1.5px] border-[#0F0F0F] rounded-[24px] flex flex-col gap-3">
          <span className="text-xs font-bold text-[#0F0F0F] uppercase tracking-wider">
            Choose Payment Method
          </span>

          <div className="flex flex-col gap-2">
            {canPayOnline && (
              <label
                onClick={() => setPaymentMode('upi_card')}
                className={`p-3 rounded-2xl border-[1.5px] flex items-center justify-between cursor-pointer transition-all select-none ${
                  effectiveMode === 'upi_card'
                    ? 'bg-[#C8F53C] border-[#0F0F0F]'
                    : 'bg-[#F5F3EE] border-[#0F0F0F]/20 hover:border-[#0F0F0F]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <CreditCard className="w-5 h-5 text-[#0F0F0F]" />
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-[#0F0F0F]">
                      {hasConfiguredUpi
                        ? `Pay via Direct UPI (${payCfg.upi_id})`
                        : 'UPI, Cards, NetBanking (Razorpay)'}
                    </span>
                    <span className="text-[11px] text-[#0F0F0F]/70">
                      {hasConfiguredRazorpay
                        ? `Secured checkout straight to ${tenant.name}'s Razorpay + instant Paid Receipt`
                        : hasConfiguredUpi
                        ? `Direct 0% UPI transfer to ${payCfg.upi_payee_name || tenant.name}`
                        : 'Instant encrypted online checkout'}
                    </span>
                  </div>
                </div>
                <div
                  className={`w-4 h-4 rounded-full border-[1.5px] flex items-center justify-center ${
                    effectiveMode === 'upi_card' ? 'border-[#0F0F0F] bg-[#0F0F0F]' : 'border-[#0F0F0F]/40'
                  }`}
                >
                  {effectiveMode === 'upi_card' && <div className="w-1.5 h-1.5 bg-[#C8F53C] rounded-full" />}
                </div>
              </label>
            )}

            <label
              onClick={() => setPaymentMode('venue')}
              className={`p-3 rounded-2xl border-[1.5px] flex items-center justify-between cursor-pointer transition-all select-none ${
                effectiveMode === 'venue'
                  ? 'bg-[#C8F53C] border-[#0F0F0F]'
                  : 'bg-[#F5F3EE] border-[#0F0F0F]/20 hover:border-[#0F0F0F]'
              }`}
            >
              <div className="flex items-center gap-3">
                <Building className="w-5 h-5 text-[#0F0F0F]" />
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-[#0F0F0F]">
                    Pay at Store / On Arrival
                  </span>
                  <span className="text-[11px] text-[#0F0F0F]/70">
                    {canPayOnline
                      ? 'Pay via cash or store POS upon arrival'
                      : 'Online Razorpay not linked by store yet — pay directly on arrival'}
                  </span>
                </div>
              </div>
              <div
                className={`w-4 h-4 rounded-full border-[1.5px] flex items-center justify-center ${
                  effectiveMode === 'venue' ? 'border-[#0F0F0F] bg-[#0F0F0F]' : 'border-[#0F0F0F]/40'
                }`}
              >
                {effectiveMode === 'venue' && <div className="w-1.5 h-1.5 bg-[#C8F53C] rounded-full" />}
              </div>
            </label>
          </div>
        </div>
      )}

      {/* Per-Merchant Settlement Guarantee Notice */}
      <div className="p-3 bg-[#EDE9DE] border border-[#0F0F0F]/15 rounded-2xl flex items-start gap-2.5 text-xs text-[#0F0F0F]/80">
        <Lock className="w-4 h-4 text-[#0F0F0F] flex-shrink-0 mt-0.5" />
        <span>
          {payCfg.payout_provider === 'merchant_razorpay' && payCfg.razorpay_key_id
            ? `Direct Merchant Razorpay • Payment settles directly into ${tenant.name}'s account with an instant Paid Receipt.`
            : payCfg.payout_provider === 'razorpay_route' && payCfg.razorpay_account_id
            ? `Razorpay Linked Account • Settled directly to ${tenant.name}'s bank account.`
            : payCfg.payout_provider === 'merchant_upi' && payCfg.upi_id
            ? `Direct 0% Merchant UPI (${payCfg.upi_id}) • Paid straight to ${payCfg.upi_payee_name || tenant.name}.`
            : `Pay at Store • Place your order now and settle directly with ${tenant.name} at pickup.`}
        </span>
      </div>

      {/* Floating Confirm & Pay Action */}
      <div className="pt-2">
        <Button
          onClick={handlePayAndConfirm}
          isLoading={isSubmitting}
          variant="primary"
          className="w-full min-h-[50px] justify-between"
        >
          <span>
            {canPayOnline && effectiveMode !== 'venue' && pricing.depositDue > 0
              ? `Pay ${formatCurrency(pricing.depositDue, tenant.currency)} Online & Confirm`
              : 'Confirm Order (Pay at Store)'}
          </span>
          <span className="font-mono">
            {canPayOnline && effectiveMode !== 'venue' && pricing.depositDue > 0
              ? `${formatCurrency(pricing.depositDue, tenant.currency)} →`
              : 'Confirm →'}
          </span>
        </Button>
      </div>

      {/* Direct Merchant UPI QR Modal */}
      {upiSheet && (
        <div className="fixed inset-0 bg-[#0F0F0F]/60 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white border-[1.5px] border-[#0F0F0F] rounded-[28px] p-6 shadow-2xl flex flex-col gap-4 text-center">
            <div className="flex items-center justify-between border-b border-[#0F0F0F]/15 pb-3">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-[#0F0F0F]" />
                <span className="text-xs font-bold text-[#0F0F0F]">Direct Merchant UPI</span>
              </div>
              <Badge variant="emerald">0% Fee</Badge>
            </div>

            <div>
              <div className="text-xs text-[#5E5C56]">Pay {upiSheet.payeeName}</div>
              <div className="text-2xl font-mono font-extrabold text-[#0F0F0F] mt-0.5">
                {formatCurrency(upiSheet.amountMinor, tenant.currency)}
              </div>
              <div className="text-[11px] font-mono font-bold text-[#0F0F0F] bg-[#EDE9DE] inline-block px-2.5 py-0.5 rounded-full mt-1">{upiSheet.upiId}</div>
            </div>

            {upiSheet.upiQrDataUrl && (
              <img
                src={upiSheet.upiQrDataUrl}
                alt={`UPI QR for ${upiSheet.payeeName}`}
                className="w-44 h-44 mx-auto rounded-2xl border-[1.5px] border-[#0F0F0F] p-2 bg-white"
              />
            )}

            <a
              href={upiSheet.upiUri}
              className="w-full py-2.5 rounded-full bg-[#C8F53C] hover:bg-[#D5FF52] border-[1.5px] border-[#0F0F0F] text-[#0F0F0F] text-xs font-bold block transition-colors"
            >
              Open UPI App (GPay / PhonePe / Paytm)
            </a>

            <input
              value={upiRefInput}
              onChange={(e) => setUpiRefInput(e.target.value)}
              placeholder="Optional 12-digit UPI UTR / Reference No."
              className="px-3.5 py-2.5 rounded-full border-[1.5px] border-[#0F0F0F]/30 text-xs font-mono outline-none focus:border-[#0F0F0F] bg-[#F5F3EE]"
            />

            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setUpiSheet(null)}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                variant="secondary"
                size="sm"
                isLoading={confirmingUpi}
                onClick={handleConfirmUpiPayment}
                className="flex-1"
              >
                I Have Paid →
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Mock Razorpay Payment Modal Sheet */}
      {showMockRazorpaySheet && (
        <div className="fixed inset-0 bg-[#0F0F0F]/60 backdrop-blur-sm z-50 flex items-end justify-center p-4">
          <div className="w-full max-w-sm bg-white border-[1.5px] border-[#0F0F0F] rounded-[28px] p-6 shadow-2xl flex flex-col gap-4 text-center animate-in slide-in-from-bottom duration-200">
            <div className="flex items-center justify-between border-b border-[#0F0F0F]/15 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 bg-[#0F0F0F] text-[#C8F53C] rounded-full flex items-center justify-center font-bold text-xs">
                  R
                </div>
                <span className="text-xs font-bold text-[#0F0F0F]">Razorpay Trusted Checkout</span>
              </div>
              <Badge variant="emerald">Test Mode</Badge>
            </div>

            <div className="flex flex-col gap-1 py-2">
              <span className="text-xs text-[#5E5C56]">Paying {tenant.name}</span>
              <span className="text-2xl font-mono font-extrabold text-[#0F0F0F]">
                {formatCurrency(pricing.depositDue, tenant.currency)}
              </span>
            </div>

            <div className="p-3 bg-[#BFF0D4] border-[1.5px] border-[#0F0F0F] rounded-2xl flex items-center gap-3 text-left">
              <CheckCircle2 className="w-5 h-5 text-[#0F0F0F] flex-shrink-0" />
              <div className="text-xs text-[#0F0F0F]">
                <b>Verifying Payment...</b>
                <div className="text-[11px] text-[#0F0F0F]/75">Simulating bank UPI authorization</div>
              </div>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
